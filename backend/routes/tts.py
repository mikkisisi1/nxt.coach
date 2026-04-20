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

# Xiaomi MiMo-V2-TTS has a single base voice (mimo_default) — gender/personality
# differentiation is achieved via <style>...</style> tags inserted at the BEGINNING
# of the target text (per official Xiaomi MiMo docs). These tags also adjust pace,
# emotion, and expression. Recommended for the "professor" persona:
#   — male (Проф. Генри):  Calm — measured, deliberate, authoritative
#   — female (Проф. Линда): Happy — warm, encouraging, expressive
MIMO_VOICE_MAP = {
    "male":   "mimo_default",
    "female": "mimo_default",
    "ru":     "mimo_default",
    "en":     "default_en",
    "zh":     "default_zh",
}

MIMO_PROFESSOR_STYLE = {
    "male":   "<style>Calm</style>",   # Проф. Генри — сдержанный академический тон
    "female": "<style>Happy</style>",  # Проф. Линда — тёплый поддерживающий тон
}


async def synthesize_mimo(text: str, voice: str, language: str) -> bytes:
    key = os.environ.get("MIMO_API_KEY", "").strip()
    if not key:
        raise HTTPException(503, "MIMO_API_KEY не настроен в backend/.env")

    voice_id = MIMO_VOICE_MAP.get(voice.lower(), "mimo_default")

    # Prepend the persona style tag (if the caller hasn't already added one)
    if "<style>" not in text:
        style_prefix = MIMO_PROFESSOR_STYLE.get(voice.lower(), "")
        styled_text = f"{style_prefix}{text}" if style_prefix else text
    else:
        styled_text = text

    # Xiaomi MiMo TTS: текст идёт в assistant-роль, стиль регулируется через <style> тег в начале
    payload = {
        "model": "mimo-v2-tts",
        "messages": [{"role": "assistant", "content": styled_text}],
        "modalities": ["text", "audio"],
        "audio": {"voice": voice_id, "format": "mp3"},
    }
    headers = {
        "api-key": key,
        "Content-Type": "application/json",
    }

    async with httpx.AsyncClient(timeout=60.0) as client:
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
            try:
                audio_bytes = await synthesize_mimo(text, voice, language)
            except Exception as e_mimo:
                logger.warning(f"MiMo failed, falling back to OpenAI: {e_mimo}")
                audio_bytes = await synthesize_openai(text, voice)
        else:
            try:
                audio_bytes = await synthesize_openai(text, voice)
            except Exception as e_oa:
                logger.warning(f"OpenAI TTS failed, falling back to MiMo: {e_oa}")
                audio_bytes = await synthesize_mimo(text, voice, language)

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
                "description": "Единый базовый голос MiMo + авто-стили для м/ж преподавателя",
                "voices": [
                    {"id": "male", "name": "Проф. Генри (MiMo)", "voice_id": "mimo_default", "style_tag": "<style>Calm</style>", "note": "Сдержанный, академический темп"},
                    {"id": "female", "name": "Проф. Линда (MiMo)", "voice_id": "mimo_default", "style_tag": "<style>Happy</style>", "note": "Тёплый, поддерживающий тон"},
                ],
            },
        ],
        "default_provider": "openai",
    }
