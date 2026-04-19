"""
NXT.COACH — TTS route: /tts
Xiaomi MiMo-V2-TTS через OpenRouter.
Заменяет Fish Audio из MIRO.CARE.
voice="male"  → голос Мирон
voice="female" → голос Оксана
"""
import os
import io
import logging
import httpx
from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from typing import Optional

from auth_utils import get_current_user

logger = logging.getLogger(__name__)
router = APIRouter()

OPENROUTER_API_KEY = os.environ.get("OPENROUTER_API_KEY", "")
OPENROUTER_TTS_URL = "https://openrouter.ai/api/v1/audio/speech"

# Маппинг voice параметра в конкретный голос MiMo
# Уточни названия голосов когда появится официальная документация OpenRouter для MiMo
VOICE_MAP = {
    "male":   "mimo_male",    # Мирон
    "female": "mimo_female",  # Оксана
}


class TTSRequest(BaseModel):
    text: str
    voice: Optional[str] = "male"   # "male" | "female"
    language: Optional[str] = "ru"
    session_id: Optional[str] = None


@router.post("/tts")
async def tts_endpoint(req: TTSRequest, request: Request):
    """
    Генерирует аудио через Xiaomi MiMo-V2-TTS (OpenRouter).
    Возвращает audio/mpeg поток.
    Авторизация мягкая: работает и без токена (гостевой режим).
    """
    if not OPENROUTER_API_KEY:
        raise HTTPException(503, "OPENROUTER_API_KEY не настроен.")

    text = (req.text or "").strip()
    if not text:
        raise HTTPException(400, "Текст не может быть пустым.")

    # Ограничение длины — MiMo лучше работает с фрагментами до 1000 символов
    text = text[:1000]

    voice_id = VOICE_MAP.get((req.voice or "male").lower(), VOICE_MAP["male"])

    payload = {
        "model": "xiaomi/mimo-v2-tts",
        "input": text,
        "voice": voice_id,
    }

    headers = {
        "Authorization": f"Bearer {OPENROUTER_API_KEY}",
        "Content-Type": "application/json",
        "HTTP-Referer": "https://nxt.coach",
        "X-OpenRouter-Title": "NXT.COACH",
    }

    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(
                OPENROUTER_TTS_URL,
                json=payload,
                headers=headers,
            )
            if response.status_code != 200:
                logger.error(
                    f"MiMo TTS error: status={response.status_code} body={response.text[:300]}"
                )
                raise HTTPException(
                    502,
                    f"TTS провайдер вернул ошибку: {response.status_code}",
                )

            audio_bytes = response.content
            if not audio_bytes:
                raise HTTPException(502, "TTS провайдер вернул пустой ответ.")

            logger.info(
                f"TTS | voice={voice_id} | lang={req.language} | "
                f"chars={len(text)} | bytes={len(audio_bytes)}"
            )

            return StreamingResponse(
                io.BytesIO(audio_bytes),
                media_type="audio/mpeg",
                headers={"Content-Length": str(len(audio_bytes))},
            )

    except httpx.TimeoutException:
        logger.error("MiMo TTS timeout")
        raise HTTPException(504, "TTS провайдер не ответил (timeout).")
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"TTS unexpected error: {e}")
        raise HTTPException(500, f"TTS error: {str(e)}")


@router.get("/tts/voices")
async def get_voices():
    """Список доступных голосов."""
    return {
        "voices": [
            {"id": "male",   "name": "Мирон", "provider": "xiaomi/mimo-v2-tts"},
            {"id": "female", "name": "Оксана", "provider": "xiaomi/mimo-v2-tts"},
        ]
    }
