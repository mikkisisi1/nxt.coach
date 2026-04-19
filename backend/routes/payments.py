"""
NXT.COACH — Payments stub.
Заглушки тарифов: Free, Month, Year. Реальная интеграция (Stripe/YooKassa) — в следующей итерации.
"""
import logging
from datetime import datetime, timezone
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel
from bson import ObjectId

from database import db
from auth_utils import get_current_user

logger = logging.getLogger(__name__)
router = APIRouter()


TARIFFS = [
    {
        "id": "free",
        "name": "Бесплатно",
        "price_rub": 0,
        "minutes": 0,
        "messages": 12,
        "features": [
            "12 бесплатных сообщений",
            "Базовый чат с ИИ-ментором",
            "Выбор из 10 предметов",
        ],
    },
    {
        "id": "month",
        "name": "Месяц",
        "price_rub": 1490,
        "minutes": 500,
        "messages": 0,
        "features": [
            "500 минут занятий",
            "Все предметы и оба голоса",
            "История занятий и ДЗ",
            "Озвучка ответов (TTS)",
            "Голосовой ввод (STT)",
        ],
        "recommended": True,
    },
    {
        "id": "year",
        "name": "Год",
        "price_rub": 12900,
        "minutes": 7200,
        "messages": 0,
        "features": [
            "7200 минут занятий",
            "Всё из месячного тарифа",
            "Экономия 28%",
            "Приоритетная поддержка",
        ],
    },
]


class ActivateRequest(BaseModel):
    tariff_id: str


@router.get("/payments/tariffs")
async def list_tariffs():
    return {"tariffs": TARIFFS}


@router.post("/payments/activate")
async def activate_stub(req: ActivateRequest, request: Request):
    """
    STUB: имитация успешной оплаты. Возвращает успех и активирует тариф.
    В production должно быть: создание платёжной сессии -> редирект -> webhook от провайдера.
    """
    user = await get_current_user(request)
    tariff = next((t for t in TARIFFS if t["id"] == req.tariff_id), None)
    if not tariff:
        raise HTTPException(404, "Tariff not found")

    if tariff["id"] == "free":
        raise HTTPException(400, "Free plan is already active by default")

    upd = {
        "tariff": tariff["id"],
        "minutes_total": tariff["minutes"],
        "minutes_left": tariff["minutes"],
        "minutes_used": 0,
        "is_paid_session_active": True,
        "tariff_activated_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.users.update_one({"_id": ObjectId(user["_id"])}, {"$set": upd})
    logger.info(f"[STUB] Tariff activated: user={user['_id']} tariff={tariff['id']}")

    return {
        "ok": True,
        "status": "activated",
        "tariff": tariff["id"],
        "minutes_left": tariff["minutes"],
        "stub": True,
        "message": "STUB: тариф активирован без реальной оплаты. Интеграция провайдера — в следующей итерации.",
    }
