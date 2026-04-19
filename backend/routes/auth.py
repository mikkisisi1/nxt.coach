"""
NXT.COACH — Auth routes (регистрация, логин, me).
Стаб: email + password с JWT-токеном.
"""
import logging
from datetime import datetime, timezone
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, EmailStr
from bson import ObjectId

from database import db
from auth_utils import hash_password, verify_password, create_access_token, get_current_user
from config import SUBJECTS

logger = logging.getLogger(__name__)
router = APIRouter()


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str
    name: str | None = None


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


def _default_user_doc(email: str, password: str, name: str | None) -> dict:
    return {
        "email": email.lower().strip(),
        "password_hash": hash_password(password),
        "name": (name or email.split("@")[0]).strip(),
        "role": "student",
        "created_at": datetime.now(timezone.utc).isoformat(),
        "tariff": "free",
        "minutes_total": 0,
        "minutes_used": 0,
        "minutes_left": 0,
        "test_used": False,
        "selected_subject": None,
        "selected_voice": "male",
        "selected_language": "ru",
        "theme": "dark",
        "last_plan": None,
        "is_paid_session_active": True,
        "free_messages_count": 0,
        "session_notes": None,
        "session_notes_updated_at": None,
        "current_homework": None,
        "current_homework_at": None,
        "user_display_name": None,
    }


@router.post("/auth/register")
async def register(req: RegisterRequest):
    if len(req.password) < 6:
        raise HTTPException(400, "Password must be at least 6 characters")

    existing = await db.users.find_one({"email": req.email.lower().strip()})
    if existing:
        raise HTTPException(400, "Email already registered")

    doc = _default_user_doc(req.email, req.password, req.name)
    result = await db.users.insert_one(doc)
    user_id = str(result.inserted_id)

    token = create_access_token(user_id)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "id": user_id,
            "email": doc["email"],
            "name": doc["name"],
            "role": doc["role"],
            "free_messages_count": 0,
            "minutes_left": 0,
        },
    }


@router.post("/auth/login")
async def login(req: LoginRequest):
    doc = await db.users.find_one({"email": req.email.lower().strip()})
    if not doc or not verify_password(req.password, doc.get("password_hash", "")):
        raise HTTPException(401, "Invalid email or password")

    user_id = str(doc["_id"])
    token = create_access_token(user_id)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "id": user_id,
            "email": doc["email"],
            "name": doc.get("name"),
            "role": doc.get("role", "student"),
            "free_messages_count": doc.get("free_messages_count", 0),
            "minutes_left": doc.get("minutes_left", 0),
            "selected_subject": doc.get("selected_subject"),
            "selected_voice": doc.get("selected_voice", "male"),
        },
    }


@router.get("/auth/me")
async def me(request: Request):
    user = await get_current_user(request)
    return {
        "id": user["_id"],
        "email": user["email"],
        "name": user.get("name"),
        "role": user.get("role", "student"),
        "free_messages_count": user.get("free_messages_count", 0),
        "minutes_left": user.get("minutes_left", 0),
        "minutes_total": user.get("minutes_total", 0),
        "selected_subject": user.get("selected_subject"),
        "selected_voice": user.get("selected_voice", "male"),
        "current_homework": user.get("current_homework"),
        "session_notes": user.get("session_notes"),
        "tariff": user.get("tariff", "free"),
    }


class UpdatePrefsRequest(BaseModel):
    selected_subject: str | None = None
    selected_voice: str | None = None
    selected_language: str | None = None


@router.post("/auth/prefs")
async def update_prefs(req: UpdatePrefsRequest, request: Request):
    user = await get_current_user(request)
    upd = {k: v for k, v in req.model_dump(exclude_none=True).items()}
    if upd:
        await db.users.update_one({"_id": ObjectId(user["_id"])}, {"$set": upd})
    return {"ok": True, "updated": upd}


@router.get("/subjects")
async def list_subjects():
    return {"subjects": SUBJECTS}
