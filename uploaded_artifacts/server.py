"""
NXT.COACH — главный FastAPI-сервер.
Роуты: auth, chat, tts, stt, payments.
Bookings удалены (нет записи к живому специалисту).
"""
from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

import os
import asyncio
import logging
from datetime import datetime, timezone
from fastapi import FastAPI, APIRouter
from starlette.middleware.cors import CORSMiddleware

from database import client, db
from auth_utils import hash_password
from routes.auth import router as auth_router
from routes.chat import router as chat_router
from routes.tts import router as tts_router
from routes.stt import router as stt_router
from routes.payments import router as payments_router

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
)
logger = logging.getLogger(__name__)

app = FastAPI(title="NXT.COACH API", version="1.0.0")


# ---------- HEALTH ----------
@app.get("/")
@app.get("/health")
@app.get("/healthz")
@app.get("/ready")
@app.get("/readyz")
@app.get("/api")
@app.get("/api/")
@app.get("/api/health")
@app.get("/api/healthz")
async def health():
    return {"status": "ok", "service": "nxt.coach"}


# ---------- ROUTER ----------
api_router = APIRouter(prefix="/api")
api_router.include_router(auth_router)
api_router.include_router(chat_router)
api_router.include_router(tts_router)
api_router.include_router(stt_router)
api_router.include_router(payments_router)


# ---------- STARTUP ----------
async def _bg_init():
    try:
        await db.users.create_index("email", unique=True)
        await _seed_admin()
        logger.info("NXT.COACH backend init complete")
    except Exception as e:
        logger.error(f"Background init failed: {e}")


@app.on_event("startup")
async def startup():
    asyncio.create_task(_bg_init())
    logger.info("NXT.COACH backend started")


async def _seed_admin():
    admin_email = os.environ.get("ADMIN_EMAIL", "admin@nxt.coach")
    admin_password = os.environ.get("ADMIN_PASSWORD", "NxtCoach2026!")
    if await db.users.find_one({"email": admin_email}):
        return
    await db.users.insert_one({
        "email": admin_email,
        "password_hash": hash_password(admin_password),
        "name": "Admin",
        "role": "admin",
        "created_at": datetime.now(timezone.utc).isoformat(),
        "tariff": "month",
        "minutes_total": 99999,
        "minutes_used": 0,
        "minutes_left": 99999,
        "test_used": False,
        # Учебный контекст (вместо психологического)
        "selected_subject": None,
        "selected_voice": None,
        "selected_language": "ru",
        "theme": "system",
        "last_plan": None,
        "is_paid_session_active": True,
        "free_messages_count": 0,
        # Память между занятиями
        "session_notes": None,
        "session_notes_updated_at": None,
        "current_homework": None,
        "current_homework_at": None,
        "user_display_name": None,
    })
    logger.info(f"Admin seeded: {admin_email}")


@app.on_event("shutdown")
async def shutdown():
    client.close()


# ---------- CORS ----------
app.include_router(api_router)

cors_origins = os.environ.get("CORS_ORIGINS", "*").split(",")
frontend_url = os.environ.get("FRONTEND_URL", "")
if frontend_url and frontend_url not in cors_origins:
    cors_origins.append(frontend_url)

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
