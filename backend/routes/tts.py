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
        # Инициализируем локально, затем присваиваем в глобал — чтобы при ошибке
        # конструктора глобал остался None (без «полуинициализированного» состояния).
        client = OpenAITextToSpeech(api_key=key)
        _openai_tts = client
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


# ---------- Fish Audio TTS ----------
FISH_AUDIO_BASE_URL = "https://api.fish.audio"

# Default voice references (recommended for professor personas, support RU).
# Overridable via FISH_AUDIO_MALE_ID / FISH_AUDIO_FEMALE_ID env vars.
FISH_DEFAULT_MALE_ID = "a23a7b1e5fdb472bba2afdd821cf6f4f"   # Проф. Генри — голос «Познер» (выбрал пользователь)
FISH_DEFAULT_FEMALE_ID = "691b6f447dca46a58f3f1e1c04217840"  # Проф. Линда — голос «Девушка» (выбрал пользователь)

FISH_PROFESSOR_STYLE = {
    "male":   "",   # Без принудительного стиля — естественная натуральная речь
    "female": "",
}


def _fish_voice_id(voice: str) -> str:
    v = (voice or "male").lower()
    if v == "female":
        return os.environ.get("FISH_AUDIO_FEMALE_ID", "").strip() or FISH_DEFAULT_FEMALE_ID
    return os.environ.get("FISH_AUDIO_MALE_ID", "").strip() or FISH_DEFAULT_MALE_ID


async def synthesize_fish(text: str, voice: str) -> bytes:
    """Non-streaming variant (used by fallback chain)."""
    chunks = []
    async for ch in synthesize_fish_stream(text, voice):
        chunks.append(ch)
    return b"".join(chunks)


async def synthesize_fish_stream(text: str, voice: str):
    """Stream MP3 chunks from Fish Audio. Async generator."""
    key = os.environ.get("FISH_AUDIO_API_KEY", "").strip()
    if not key:
        raise HTTPException(503, "FISH_AUDIO_API_KEY не настроен в backend/.env")

    reference_id = _fish_voice_id(voice)
    style_prefix = FISH_PROFESSOR_STYLE.get((voice or "male").lower(), "")
    styled_text = f"{style_prefix} {text}" if style_prefix and "[" not in text else text

    payload = {
        "text": styled_text,
        "reference_id": reference_id,
        "format": "mp3",
        "mp3_bitrate": 128,
        "latency": "balanced",
        "temperature": 0.65,
        "top_p": 0.7,
    }
    headers = {
        "Authorization": f"Bearer {key}",
        "Content-Type": "application/json",
        "model": "s2-pro",
    }

    async with httpx.AsyncClient(timeout=60.0) as client:
        async with client.stream("POST", f"{FISH_AUDIO_BASE_URL}/v1/tts", json=payload, headers=headers) as resp:
            if resp.status_code != 200:
                body = await resp.aread()
                logger.error(f"Fish Audio error: status={resp.status_code} body={body[:300]!r}")
                raise HTTPException(502, f"Fish Audio вернул ошибку: {resp.status_code}")
            async for chunk in resp.aiter_bytes(chunk_size=4096):
                if chunk:
                    yield chunk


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
    provider: Optional[str] = "fish"  # "fish" | "mimo" | "openai"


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
        # Streaming path for Fish Audio (низкая задержка — первый чанк ~300 мс)
        if provider == "fish":
            try:
                stream_gen = synthesize_fish_stream(text, voice)
                logger.info(f"TTS | provider=fish (stream) | voice={voice} | chars={len(text)}")
                return StreamingResponse(
                    stream_gen,
                    media_type="audio/mpeg",
                    headers={"X-TTS-Provider": "fish", "Cache-Control": "no-cache"},
                )
            except HTTPException:
                raise
            except Exception as e_fish:
                logger.warning(f"Fish Audio stream failed, falling back to MiMo: {e_fish}")
                try:
                    audio_bytes = await synthesize_mimo(text, voice, language)
                except Exception as e_mimo:
                    logger.warning(f"MiMo also failed, falling back to OpenAI: {e_mimo}")
                    audio_bytes = await synthesize_openai(text, voice)
        elif provider == "mimo":
            try:
                audio_bytes = await synthesize_mimo(text, voice, language)
            except Exception as e_mimo:
                logger.warning(f"MiMo failed, falling back to Fish Audio: {e_mimo}")
                audio_bytes = await synthesize_fish(text, voice)
        else:
            try:
                audio_bytes = await synthesize_openai(text, voice)
            except Exception as e_oa:
                logger.warning(f"OpenAI TTS failed, falling back to Fish Audio: {e_oa}")
                audio_bytes = await synthesize_fish(text, voice)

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
