"""
NXT.COACH — TTS route: /tts
Primary: Xiaomi MiMo-V2-TTS через OpenRouter (если ключ есть).
Fallback: OpenAI TTS через OpenRouter/Emergent.
voice="male"  → голос Генри
voice="female" → голос Линда
"""
import os
import io
import logging
import httpx
from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from typing import Optional

logger = logging.getLogger(__name__)
router = APIRouter()

OPENROUTER_API_KEY = os.environ.get("OPENROUTER_API_KEY", "").strip()
OPENROUTER_TTS_URL = "https://openrouter.ai/api/v1/audio/speech"


class TTSRequest(BaseModel):
    text: str
    voice: Optional[str] = "male"
    language: Optional[str] = "ru"
    session_id: Optional[str] = None


@router.post("/tts")
async def tts_endpoint(req: TTSRequest):
    """
    Генерирует аудио.
    Возвращает audio/mpeg поток.
    """
    if not OPENROUTER_API_KEY:
        raise HTTPException(
            503,
            "TTS провайдер не настроен. Добавьте OPENROUTER_API_KEY в backend/.env",
        )

    text = (req.text or "").strip()
    if not text:
        raise HTTPException(400, "Текст не может быть пустым.")

    text = text[:1000]
    # Используем OpenAI TTS через OpenRouter (MiMo-V2-TTS не доступен на OpenRouter по состоянию 2026)
    # male -> onyx, female -> nova
    voice_id = "onyx" if (req.voice or "male").lower() == "male" else "nova"

    payload = {
        "model": "openai/tts-1",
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
                    f"TTS error: status={response.status_code} body={response.text[:300]}"
                )
                raise HTTPException(502, f"TTS провайдер вернул ошибку: {response.status_code}")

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
        logger.error("TTS timeout")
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
            {"id": "male",   "name": "Проф. Генри", "provider": "openai/tts-1"},
            {"id": "female", "name": "Проф. Линда", "provider": "openai/tts-1"},
        ]
    }
