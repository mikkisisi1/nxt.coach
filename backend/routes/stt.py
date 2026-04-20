"""
NXT.COACH — STT route: /stt
Провайдер: OpenAI Whisper-1 через Emergent LLM Key (emergentintegrations).
"""
import os
import io
import tempfile
import logging
from fastapi import APIRouter, HTTPException, UploadFile, File, Form
from typing import Optional

from emergentintegrations.llm.openai import OpenAISpeechToText

logger = logging.getLogger(__name__)
router = APIRouter()

_stt_client: Optional[OpenAISpeechToText] = None


def get_stt_client() -> OpenAISpeechToText:
    global _stt_client
    if _stt_client is None:
        key = os.environ.get("EMERGENT_LLM_KEY", "").strip()
        if not key:
            raise HTTPException(503, "EMERGENT_LLM_KEY не настроен в backend/.env")
        client = OpenAISpeechToText(api_key=key)
        _stt_client = client
    return _stt_client


SUPPORTED_FORMATS = {"mp3", "mp4", "mpeg", "mpga", "m4a", "wav", "webm"}


@router.post("/stt")
async def stt_endpoint(
    audio: UploadFile = File(...),
    language: Optional[str] = Form("ru"),
    session_id: Optional[str] = Form(None),
):
    audio_bytes = await audio.read()
    if not audio_bytes:
        raise HTTPException(400, "Аудио-файл пустой.")

    if len(audio_bytes) > 25 * 1024 * 1024:
        raise HTTPException(413, "Файл слишком большой (максимум 25 MB).")

    filename = audio.filename or "audio.webm"
    # Нормализуем расширение под поддерживаемые форматы
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else "webm"
    if ext not in SUPPORTED_FORMATS:
        ext = "webm"

    client = get_stt_client()

    # Whisper/emergentintegrations требует файлоподобный объект с атрибутом name
    # Используем именованный временный файл для надёжности
    tmp = tempfile.NamedTemporaryFile(suffix=f".{ext}", delete=False)
    try:
        tmp.write(audio_bytes)
        tmp.flush()
        tmp.close()

        with open(tmp.name, "rb") as f:
            result = await client.transcribe(
                file=f,
                model="whisper-1",
                response_format="json",
                language=language or "ru",
            )

        if isinstance(result, dict):
            text = (result.get("text") or "").strip()
        elif hasattr(result, "text"):
            text = (result.text or "").strip()
        else:
            text = str(result).strip()

        logger.info(f"STT | lang={language} | bytes={len(audio_bytes)} | result='{text[:60]}'")
        return {"text": text, "language": language}

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"STT unexpected error: {e}")
        raise HTTPException(500, f"STT error: {str(e)}")
    finally:
        try:
            os.unlink(tmp.name)
        except Exception:
            pass
