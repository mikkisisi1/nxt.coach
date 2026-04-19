"""
NXT.COACH — TTS route: /tts
Поддерживает двух провайдеров:
  provider="openai" (по умолчанию) — OpenAI TTS-1 через Emergent Universal Key.
      voice=male → onyx (Проф. Генри, глубокий)
      voice=female → nova (Проф. Линда, энергичный)
  provider="mimo" — Xiaomi MiMo-V2-TTS (единый голос mimo_default — без гендерного разделения).
"""
import os
import io
import base64
import logging
import httpx
from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from typing import Optional

from emergentintegrations.llm.openai import OpenAITextToSpeech

logger = logging.getLogger(__name__)
router = APIRouter()

# ---------- OpenAI TTS (via Emergent) ----------
_openai_tts: Optional[OpenAITextToSpeech] = None


def get_openai_tts() -> OpenAITextToSpeech:
    global _openai_tts
    if _openai_tts is None:
        key = os.environ.get("EMERGENT_LLM_KEY", "").strip()
        if not key:
            raise HTTPException(503, "EMERGENT_LLM_KEY не настроен в backend/.env")
        _openai_tts = OpenAITextToSpeech(api_key=key)
    return _openai_tts


OPENAI_VOICE_MAP = {
    "male":   "onyx",     # Проф. Генри
    "female": "nova",     # Проф. Линда
}


async def synthesize_openai(text: str, voice: str) -> bytes:
    client = get_openai_tts()
    voice_id = OPENAI_VOICE_MAP.get(voice.lower(), "onyx")
    return await client.generate_speech(
        text=text,
        model="tts-1",
        voice=voice_id,
        response_format="mp3",
    )


# ---------- Xiaomi MiMo TTS ----------
MIMO_API_URL = "https://api.xiaomimimo.com/v1/chat/completions"
MIMO_VOICE_MAP = {
    "male":   "mimo_default",
    "female": "mimo_default",  # MiMo пока не имеет отдельного женского голоса
    "ru":     "mimo_default",
    "en":     "default_en",
    "zh":     "default_zh",
}


async def synthesize_mimo(text: str, voice: str, language: str) -> bytes:
    key = os.environ.get("MIMO_API_KEY", "").strip()
    if not key:
        raise HTTPException(503, "MIMO_API_KEY не настроен в backend/.env")

    # Xiaomi MiMo TTS: специфика — текст идёт в assistant-роль, аудио выбирается через params
    voice_id = MIMO_VOICE_MAP.get(voice.lower(), "mimo_default")

    payload = {
        "model": "mimo-v2-tts",
        "messages": [{"role": "assistant", "content": text}],
        "modalities": ["text", "audio"],
        "audio": {"voice": voice_id, "format": "mp3"},
    }
    headers = {
        "api-key": key,
        "Content-Type": "application/json",
    }

    async with httpx.AsyncClient(timeout=30.0) as client:
        resp = await client.post(MIMO_API_URL, json=payload, headers=headers)
        if resp.status_code != 200:
            logger.error(f"MiMo TTS error: status={resp.status_code} body={resp.text[:300]}")
            raise HTTPException(502, f"Xiaomi MiMo вернул ошибку: {resp.status_code}")

        data = resp.json()
        try:
            audio_b64 = data["choices"][0]["message"]["audio"]["data"]
        except (KeyError, IndexError, TypeError):
            logger.error(f"MiMo TTS: unexpected response shape: {str(data)[:300]}")
            raise HTTPException(502, "Xiaomi MiMo: неожиданный формат ответа")

        try:
            return base64.b64decode(audio_b64)
        except Exception as e:
            raise HTTPException(502, f"Xiaomi MiMo: ошибка декодирования аудио: {e}")


# ---------- REQUEST MODEL ----------
class TTSRequest(BaseModel):
    text: str
    voice: Optional[str] = "male"
    language: Optional[str] = "ru"
    session_id: Optional[str] = None
    provider: Optional[str] = "openai"  # "openai" | "mimo"


# ---------- ENDPOINT ----------
@router.post("/tts")
async def tts_endpoint(req: TTSRequest):
    text = (req.text or "").strip()
    if not text:
        raise HTTPException(400, "Текст не может быть пустым.")

    text = text[:4000]
    provider = (req.provider or "openai").lower()
    voice = (req.voice or "male").lower()
    language = req.language or "ru"

    try:
        if provider == "mimo":
            audio_bytes = await synthesize_mimo(text, voice, language)
        else:
            audio_bytes = await synthesize_openai(text, voice)

        if not audio_bytes:
            raise HTTPException(502, "TTS провайдер вернул пустой ответ.")

        logger.info(
            f"TTS | provider={provider} | voice={voice} | lang={language} | "
            f"chars={len(text)} | bytes={len(audio_bytes)}"
        )

        return StreamingResponse(
            io.BytesIO(audio_bytes),
            media_type="audio/mpeg",
            headers={
                "Content-Length": str(len(audio_bytes)),
                "X-TTS-Provider": provider,
            },
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"TTS unexpected error ({provider}): {e}")
        raise HTTPException(500, f"TTS error: {str(e)}")


@router.get("/tts/voices")
async def get_voices():
    return {
        "providers": [
            {
                "id": "openai",
                "name": "OpenAI TTS-1",
                "description": "Раздельные голоса для Генри и Линды",
                "voices": [
                    {"id": "male", "name": "Проф. Генри", "voice_id": "onyx"},
                    {"id": "female", "name": "Проф. Линда", "voice_id": "nova"},
                ],
            },
            {
                "id": "mimo",
                "name": "Xiaomi MiMo-V2-TTS",
                "description": "Единый голос MiMo (без гендерного различия)",
                "voices": [
                    {"id": "male", "name": "Проф. Генри (MiMo)", "voice_id": "mimo_default"},
                    {"id": "female", "name": "Проф. Линда (MiMo)", "voice_id": "mimo_default"},
                ],
            },
        ],
        "default_provider": "openai",
    }
