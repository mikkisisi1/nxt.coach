"""
NXT.COACH — STT route: /stt
Распознавание речи ученика через openai/gpt-audio-mini (OpenRouter).
Fallback: Web Speech API на фронте (Chrome).
"""
import os
import io
import logging
import httpx
from fastapi import APIRouter, HTTPException, Request, UploadFile, File, Form
from typing import Optional

logger = logging.getLogger(__name__)
router = APIRouter()

OPENROUTER_API_KEY = os.environ.get("OPENROUTER_API_KEY", "")
# OpenRouter проксирует Whisper / gpt-audio-mini через стандартный OpenAI Audio endpoint
OPENROUTER_STT_URL = "https://openrouter.ai/api/v1/audio/transcriptions"


@router.post("/stt")
async def stt_endpoint(
    audio: UploadFile = File(...),
    language: Optional[str] = Form("ru"),
    session_id: Optional[str] = Form(None),
):
    """
    Принимает аудио-файл (webm/mp4/wav/ogg), возвращает транскрипцию.
    Модель: openai/gpt-audio-mini через OpenRouter.
    Авторизация мягкая — работает и без токена.
    """
    if not OPENROUTER_API_KEY:
        raise HTTPException(503, "OPENROUTER_API_KEY не настроен.")

    audio_bytes = await audio.read()
    if not audio_bytes:
        raise HTTPException(400, "Аудио-файл пустой.")

    # Ограничение размера — 25 MB (лимит Whisper)
    if len(audio_bytes) > 25 * 1024 * 1024:
        raise HTTPException(413, "Файл слишком большой (максимум 25 MB).")

    filename = audio.filename or "audio.webm"
    content_type = audio.content_type or "audio/webm"

    headers = {
        "Authorization": f"Bearer {OPENROUTER_API_KEY}",
        "HTTP-Referer": "https://nxt.coach",
        "X-OpenRouter-Title": "NXT.COACH",
    }

    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(
                OPENROUTER_STT_URL,
                headers=headers,
                files={"file": (filename, io.BytesIO(audio_bytes), content_type)},
                data={
                    "model": "openai/gpt-4o-audio-preview",  # gpt-audio-mini через OpenRouter
                    "language": language or "ru",
                    "response_format": "json",
                },
            )

            if response.status_code != 200:
                logger.error(
                    f"STT error: status={response.status_code} body={response.text[:300]}"
                )
                raise HTTPException(502, f"STT провайдер вернул ошибку: {response.status_code}")

            data = response.json()
            text = data.get("text", "").strip()

            logger.info(f"STT | lang={language} | bytes={len(audio_bytes)} | result='{text[:60]}'")

            return {"text": text, "language": language}

    except httpx.TimeoutException:
        logger.error("STT timeout")
        raise HTTPException(504, "STT провайдер не ответил (timeout).")
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"STT unexpected error: {e}")
        raise HTTPException(500, f"STT error: {str(e)}")
