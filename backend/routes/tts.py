"""
NXT.COACH — TTS route: /tts
Провайдер: OpenAI TTS-1 через Emergent LLM Key (emergentintegrations).
voice="male"  → Проф. Генри (голос "onyx", глубокий)
voice="female" → Проф. Линда (голос "nova", энергичный)
"""
import os
import io
import logging
from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from typing import Optional

from emergentintegrations.llm.openai import OpenAITextToSpeech

logger = logging.getLogger(__name__)
router = APIRouter()

_tts_client: Optional[OpenAITextToSpeech] = None


def get_tts_client() -> OpenAITextToSpeech:
    global _tts_client
    if _tts_client is None:
        key = os.environ.get("EMERGENT_LLM_KEY", "").strip()
        if not key:
            raise HTTPException(503, "EMERGENT_LLM_KEY не настроен в backend/.env")
        _tts_client = OpenAITextToSpeech(api_key=key)
    return _tts_client


VOICE_MAP = {
    "male":   "onyx",     # Проф. Генри
    "female": "nova",     # Проф. Линда
}


class TTSRequest(BaseModel):
    text: str
    voice: Optional[str] = "male"
    language: Optional[str] = "ru"
    session_id: Optional[str] = None


@router.post("/tts")
async def tts_endpoint(req: TTSRequest):
    text = (req.text or "").strip()
    if not text:
        raise HTTPException(400, "Текст не может быть пустым.")

    # OpenAI TTS лимит — 4096 chars
    text = text[:4000]

    voice_id = VOICE_MAP.get((req.voice or "male").lower(), VOICE_MAP["male"])
    client = get_tts_client()

    try:
        audio_bytes = await client.generate_speech(
            text=text,
            model="tts-1",
            voice=voice_id,
            response_format="mp3",
        )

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

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"TTS unexpected error: {e}")
        raise HTTPException(500, f"TTS error: {str(e)}")


@router.get("/tts/voices")
async def get_voices():
    return {
        "voices": [
            {"id": "male",   "name": "Проф. Генри", "provider": "openai/tts-1", "voice_id": "onyx"},
            {"id": "female", "name": "Проф. Линда", "provider": "openai/tts-1", "voice_id": "nova"},
        ]
    }
