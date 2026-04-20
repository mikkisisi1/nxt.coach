"""
NXT.COACH — Chat routes: /chat, /chat/image, /chat/history, /chat/sessions, /chat/notes
Менторы: Генри (male) и Линда (female).
Провайдер: OpenRouter (primary), Emergent LLM Key (fallback — Claude Sonnet 4.5).
"""
import os
import re
import random
import asyncio
import logging
from collections import OrderedDict
from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, HTTPException, Request, UploadFile, File, Form
from pydantic import BaseModel
from bson import ObjectId

from database import db
from auth_utils import get_current_user
from config import SYSTEM_PROMPT, SUBJECTS
from subject_prompts import get_subject_prompt

logger = logging.getLogger(__name__)
router = APIRouter()


# ---------- CLIENT SELECTION ----------
_openrouter_client = None
_emergent_client = None


def get_llm_client():
    """Return (client, model, provider_name). Prefer OpenRouter if key set, else Emergent LLM Key."""
    global _openrouter_client, _emergent_client
    openrouter_key = os.environ.get("OPENROUTER_API_KEY", "").strip()
    emergent_key = os.environ.get("EMERGENT_LLM_KEY", "").strip()

    if openrouter_key:
        if _openrouter_client is None:
            from openai import AsyncOpenAI
            _openrouter_client = AsyncOpenAI(
                base_url="https://openrouter.ai/api/v1",
                api_key=openrouter_key,
                default_headers={
                    "HTTP-Referer": "https://nxt.coach",
                    "X-OpenRouter-Title": "NXT.COACH",
                },
            )
        return _openrouter_client, "anthropic/claude-sonnet-4.5", "openrouter"

    if emergent_key:
        if _emergent_client is None:
            from openai import AsyncOpenAI
            _emergent_client = AsyncOpenAI(
                base_url="https://integrations.emergentagent.com/llm",
                api_key=emergent_key,
            )
        return _emergent_client, "claude-sonnet-4-5-20250929", "emergent"

    return None, None, None


# ---------- IN-MEMORY SESSION HISTORIES (LRU-capped) ----------
MAX_SESSIONS = 500
chat_histories: "OrderedDict[str, list]" = OrderedDict()


def _touch_session(sid: str) -> None:
    if sid in chat_histories:
        chat_histories.move_to_end(sid)
    while len(chat_histories) > MAX_SESSIONS:
        chat_histories.popitem(last=False)


# ---------- MODELS ----------
class ChatRequest(BaseModel):
    message: str
    session_id: str
    agent_id: Optional[str] = None
    language: Optional[str] = "ru"
    subject: Optional[str] = None
    voice: Optional[str] = None


class ChatImageRequest(BaseModel):
    session_id: str
    image: str  # base64
    language: Optional[str] = "ru"
    subject: Optional[str] = None


# ---------- PERSONA ----------
def find_subject_context(subject: Optional[str]) -> str:
    if not subject:
        return ""
    for s in SUBJECTS:
        if s["id"] == subject:
            return (
                f"\n\nПредмет занятия: {s['name']}. "
                f"Всё обучение строй вокруг этого предмета."
                + get_subject_prompt(subject)
            )
    return get_subject_prompt(subject)


# ---------- DYNAMIC RESPONSE LENGTH ----------
SHORT_USER_RE = re.compile(
    r'^\s*(да|нет|ага|угу|ок|ок\.|ладно|не\s*знаю|нз|возможно|хм|м+|ok|yes|no'
    r'|понял|понятно|ясно|спасибо|хорошо)\s*[.!?]*\s*$',
    re.IGNORECASE,
)

LENGTH_PROFILES = {
    "short":  "КОРОТКО — 1-2 предложения. Реакция, подтверждение, следующий шаг.",
    "medium": "СРЕДНЕ — 3-5 предложений или короткий блок кода/формулы. Объяснение + пример + задача.",
    "long":   "РАЗВЁРНУТО — до 8 предложений плюс пример или задача. Для сложной темы или разбора.",
}
LENGTH_TOKEN_LIMITS = {"short": 100, "medium": 300, "long": 700}


def pick_length_mode(msg: str) -> str:
    text = (msg or "").strip()
    if len(text) <= 12 or SHORT_USER_RE.match(text):
        return "short"
    if len(text) > 200:
        return random.choices(["medium", "long"], weights=[40, 60], k=1)[0]
    return random.choices(["short", "medium", "long"], weights=[25, 55, 20], k=1)[0]


def build_length_directive(mode: str) -> str:
    return (
        f"\n\n🔒 ПРАВИЛО ДЛИНЫ ЭТОГО ОТВЕТА:\n"
        f"{LENGTH_PROFILES.get(mode, LENGTH_PROFILES['medium'])}\n"
        f"Это жёсткий лимит."
    )


# ---------- PERSONAL CONTEXT ----------
async def load_personal_context(user_id: Optional[str]) -> str:
    if not user_id:
        return ""
    try:
        doc = await db.users.find_one(
            {"_id": ObjectId(user_id)},
            {"user_display_name": 1, "session_notes": 1,
             "current_homework": 1, "current_homework_at": 1, "name": 1},
        )
        if not doc:
            return ""
        parts = []
        display = doc.get("user_display_name") or doc.get("name")
        if display:
            parts.append(f"\n\nИмя ученика: {display}. Обращайся по имени.")
        if doc.get("session_notes"):
            parts.append(f"\n\nКонтекст предыдущих занятий: {doc['session_notes']}")
        if doc.get("current_homework"):
            parts.append(
                f"\n\n[ДОМАШНЕЕ ЗАДАНИЕ ученика (задано {doc.get('current_homework_at', '')}): "
                f"{doc['current_homework']}]"
            )
        return "".join(parts)
    except Exception:
        return ""


def extract_user_name(message: str) -> Optional[str]:
    msg_lower = message.lower().strip()
    for pattern in ["меня зовут ", "я — ", "я - ", "зовите меня ",
                    "my name is ", "i'm ", "i am "]:
        if pattern in msg_lower:
            after = message[msg_lower.index(pattern) + len(pattern):].strip()
            candidate = after.split()[0].strip(".,!?;:") if after else None
            if candidate and 1 < len(candidate) < 30:
                return candidate.capitalize()
    return None


# ---------- LLM CALL ----------
async def call_llm(messages: list, max_tokens: int = 600) -> str:
    """Try OpenRouter first; on failure fall back to Emergent LLM Key."""
    client, model, provider = get_llm_client()
    if client is None:
        raise HTTPException(
            503,
            "LLM провайдер не настроен. Добавьте OPENROUTER_API_KEY или EMERGENT_LLM_KEY в backend/.env",
        )
    try:
        resp = await client.chat.completions.create(
            model=model,
            messages=messages,
            max_tokens=max_tokens,
            temperature=0.7,
        )
        return resp.choices[0].message.content
    except Exception as e:
        logger.warning(f"LLM call failed ({provider}/{model}): {e}")

        # Fallback to Emergent if primary was OpenRouter
        if provider == "openrouter":
            emergent_key = os.environ.get("EMERGENT_LLM_KEY", "").strip()
            if emergent_key:
                try:
                    from openai import AsyncOpenAI
                    global _emergent_client
                    if _emergent_client is None:
                        _emergent_client = AsyncOpenAI(
                            base_url="https://integrations.emergentagent.com/llm",
                            api_key=emergent_key,
                        )
                    logger.info("Falling back to Emergent LLM Key (claude-sonnet-4-5)")
                    resp = await _emergent_client.chat.completions.create(
                        model="claude-sonnet-4-5-20250929",
                        messages=messages,
                        max_tokens=max_tokens,
                        temperature=0.7,
                    )
                    return resp.choices[0].message.content
                except Exception as e2:
                    logger.error(f"Emergent fallback also failed: {e2}")
                    raise
        raise


def _trim_messages(messages: list, max_len: int = 31) -> list:
    if len(messages) > max_len:
        return [messages[0]] + messages[-(max_len - 1):]
    return messages


# ---------- SESSION INIT ----------
async def _init_session(
    sid: str,
    subject: Optional[str],
    language: str,
    user_id: Optional[str],
    voice: Optional[str] = None,
) -> None:
    language = language or "ru"
    subject_ctx = find_subject_context(subject)
    personal_ctx = await load_personal_context(user_id)
    lang_instr = f"\n\nОтвечай на языке: {language}"

    voice = (voice or "male").lower()
    if voice == "female":
        persona = (
            "🔒 ТВОЯ ЛИЧНОСТЬ:\n"
            "Тебя зовут Линда (Проф. Линда). Ты ИИ-ментор NXT.COACH. "
            "Говори о себе в женском роде: «я рада», «я поняла», «я проверила».\n"
            "Если ученик спросит как тебя зовут — ответь «Меня зовут Линда». "
            "Иначе не представляйся лишний раз.\n"
            "Ты наставник и преподаватель. НЕ психолог и НЕ терапевт.\n\n"
        )
    else:
        persona = (
            "🔒 ТВОЯ ЛИЧНОСТЬ:\n"
            "Тебя зовут Генри (Проф. Генри). Ты ИИ-ментор NXT.COACH. "
            "Говори о себе в мужском роде: «я рад», «я понял», «я проверил».\n"
            "Если ученик спросит как тебя зовут — ответь «Меня зовут Генри». "
            "Иначе не представляйся лишний раз.\n"
            "Ты наставник и преподаватель. НЕ психолог и НЕ терапевт.\n\n"
        )

    system_msg = persona + SYSTEM_PROMPT + subject_ctx + personal_ctx + lang_instr

    if sid in chat_histories:
        chat_histories[sid][0] = {"role": "system", "content": system_msg}
        _touch_session(sid)
        return

    chat_histories[sid] = [{"role": "system", "content": system_msg}]
    _touch_session(sid)


# ---------- HOMEWORK ----------
HOMEWORK_RE = re.compile(
    r"📝\s*(?:домашнее\s*задание|задание|на\s+эту\s+неделю|на\s+следующий\s+раз)\s*[:—-]?\s*(.+)",
    re.IGNORECASE | re.DOTALL,
)


def extract_homework(text: str) -> Optional[str]:
    if not text or "📝" not in text:
        return None
    m = HOMEWORK_RE.search(text)
    if not m:
        return None
    hw = m.group(1).strip()
    return hw[:400] if hw else None


async def save_homework(user_id: str, homework: str) -> None:
    try:
        await db.users.update_one(
            {"_id": ObjectId(user_id)},
            {"$set": {
                "current_homework": homework,
                "current_homework_at": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
            }},
        )
    except Exception as e:
        logger.warning(f"save_homework failed: {e}")


# ---------- ACCESS CONTROL ----------
def check_user_access(user: dict) -> tuple:
    free_count = user.get("free_messages_count", 0)
    has_minutes = (user.get("minutes_left", 0) or 0) > 0
    is_free_phase = free_count < 12
    return is_free_phase, has_minutes, free_count


def build_counter_updates(user: dict, is_free_phase: bool, free_count: int, ai_response: str) -> dict:
    upd = {}
    if is_free_phase:
        upd["free_messages_count"] = free_count + 2
    else:
        upd["minutes_used"] = (user.get("minutes_used", 0) or 0) + 1
        upd["minutes_left"] = max(0, (user.get("minutes_left", 0) or 0) - 1)
    return upd


# =========================================================
# ENDPOINTS
# =========================================================

@router.post("/chat")
async def chat_endpoint(req: ChatRequest, request: Request):
    try:
        user = await get_current_user(request)
    except Exception:
        user = {
            "_id": None, "free_messages_count": 0,
            "minutes_left": 999, "is_paid_session_active": True,
            "selected_language": "ru",
        }
    user_id = user["_id"]

    # ТЕСТОВЫЙ РЕЖИМ: без лимитов и без тарифных заглушек
    is_free_phase = True
    has_minutes = True
    free_count = 0

    sid = f"{user_id or 'anon'}_{req.session_id}"
    try:
        await _init_session(
            sid,
            req.subject or user.get("selected_subject"),
            req.language or user.get("selected_language", "ru"),
            user_id,
            req.voice or user.get("selected_voice") or "male",
        )

        chat_histories[sid].append({"role": "user", "content": req.message})

        length_mode = pick_length_mode(req.message)
        max_tokens = LENGTH_TOKEN_LIMITS.get(length_mode, 300)
        msgs = [dict(m) for m in _trim_messages(chat_histories[sid])]
        if msgs and msgs[0].get("role") == "system":
            msgs[0]["content"] += build_length_directive(length_mode)

        ai_response = await call_llm(msgs, max_tokens=max_tokens)
        logger.info(f"CHAT | sid={sid} | mode={length_mode} | len={len(ai_response)}")
        chat_histories[sid].append({"role": "assistant", "content": ai_response})

        if user_id:
            await db.chat_messages.insert_one({
                "user_id": user_id,
                "session_id": req.session_id,
                "user_message": req.message,
                "ai_response": ai_response,
                "timestamp": datetime.now(timezone.utc).isoformat(),
                "subject": req.subject or user.get("selected_subject"),
            })

            if not user.get("user_display_name"):
                name = extract_user_name(req.message)
                if name:
                    await db.users.update_one(
                        {"_id": ObjectId(user_id)},
                        {"$set": {"user_display_name": name}},
                    )

            upd = build_counter_updates(user, is_free_phase, free_count, ai_response)
            if upd:
                # В тестовом режиме счётчики оставляем, но не блокируем
                await db.users.update_one({"_id": ObjectId(user_id)}, {"$set": upd})

            hw = extract_homework(ai_response)
            if hw:
                asyncio.create_task(save_homework(user_id, hw))

        return {
            "message": ai_response,
            "type": "ai_response",
            "needs_tariff": False,
            "minutes_left": None,
            "is_free_phase": True,
            "free_messages_used": 0,
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Chat error: {e}")
        err = str(e)
        if "401" in err or "Unauthorized" in err:
            raise HTTPException(503, "LLM API key invalid or not configured.")
        raise HTTPException(500, f"Chat error: {err}")


# ---------- ATTACH ENDPOINT: photos + docs (PDF/DOCX/TXT/CSV/MD) ----------
ATTACH_MAX_BYTES = 8 * 1024 * 1024  # 8 MB
ATTACH_TEXT_LIMIT = 8000  # chars of extracted doc text to include
IMG_MIME = {"image/jpeg", "image/jpg", "image/png", "image/webp", "image/gif", "image/heic", "image/heif"}


def _extract_doc_text(raw: bytes, filename: str, content_type: str) -> str:
    """Extract plain text from PDF / DOCX / TXT-like files. Returns '' if unsupported."""
    name = (filename or "").lower()
    ct = (content_type or "").lower()

    # PDF
    if name.endswith(".pdf") or ct == "application/pdf":
        try:
            import io
            from pypdf import PdfReader
            reader = PdfReader(io.BytesIO(raw))
            parts = []
            for page in reader.pages[:40]:
                try:
                    parts.append(page.extract_text() or "")
                except Exception:
                    continue
            return "\n".join(parts).strip()
        except Exception as e:
            logger.warning(f"PDF extract failed: {e}")
            return ""

    # DOCX
    if name.endswith(".docx") or "wordprocessingml" in ct:
        try:
            import io
            from docx import Document
            doc = Document(io.BytesIO(raw))
            return "\n".join(p.text for p in doc.paragraphs).strip()
        except Exception as e:
            logger.warning(f"DOCX extract failed: {e}")
            return ""

    # Plain text / CSV / MD
    if name.endswith((".txt", ".md", ".csv", ".log", ".json", ".xml", ".html")) or ct.startswith("text/"):
        try:
            return raw.decode("utf-8", errors="ignore").strip()
        except Exception:
            return ""

    return ""


@router.post("/chat/attach")
async def chat_attach_endpoint(
    request: Request,
    file: UploadFile = File(...),
    session_id: str = Form(...),
    message: str = Form(""),
    subject: Optional[str] = Form(None),
    voice: Optional[str] = Form("male"),
    language: Optional[str] = Form("ru"),
):
    """Accept an image or document, send it for analysis to the LLM (vision for images, extracted text for docs)."""
    try:
        user = await get_current_user(request)
    except Exception:
        user = {
            "_id": None, "free_messages_count": 0,
            "minutes_left": 999, "is_paid_session_active": True,
            "selected_language": "ru",
        }
    user_id = user["_id"]

    raw = await file.read()
    if len(raw) > ATTACH_MAX_BYTES:
        raise HTTPException(413, "Файл слишком большой (макс. 8 МБ).")
    if not raw:
        raise HTTPException(400, "Файл пуст.")

    filename = file.filename or "attachment"
    content_type = (file.content_type or "").lower()
    user_message = (message or "").strip() or "Посмотри, пожалуйста, этот материал и разбери его."

    sid = f"{user_id or 'anon'}_{session_id}"
    await _init_session(
        sid,
        subject or user.get("selected_subject"),
        language or "ru",
        user_id,
        voice or user.get("selected_voice") or "male",
    )

    is_image = content_type in IMG_MIME or filename.lower().endswith((".jpg", ".jpeg", ".png", ".webp", ".gif", ".heic", ".heif"))

    if is_image:
        # ── VISION: build multimodal content block ──
        import base64 as _b64
        b64 = _b64.b64encode(raw).decode("ascii")
        mime = content_type if content_type.startswith("image/") else "image/jpeg"
        data_url = f"data:{mime};base64,{b64}"

        user_turn = {
            "role": "user",
            "content": [
                {"type": "text", "text": user_message},
                {"type": "image_url", "image_url": {"url": data_url}},
            ],
        }
        chat_histories[sid].append({
            "role": "user",
            "content": f"[Загрузил изображение: {filename}] {user_message}",
        })
        # Build messages: keep text history but replace last user turn with multimodal
        msgs = [dict(m) for m in _trim_messages(chat_histories[sid][:-1])]
        msgs.append(user_turn)

        ai_response = await call_llm(msgs, max_tokens=700)
    else:
        extracted = _extract_doc_text(raw, filename, content_type)
        if not extracted:
            raise HTTPException(
                415,
                "Формат не поддерживается. Принимаем: изображения (jpg/png/webp), PDF, DOCX, TXT, MD, CSV.",
            )
        trimmed = extracted[:ATTACH_TEXT_LIMIT]
        truncated_note = "\n\n[Текст обрезан до 8000 символов для анализа.]" if len(extracted) > ATTACH_TEXT_LIMIT else ""

        wrapped = (
            f"Пользователь прикрепил файл «{filename}». Вот его содержимое:\n"
            f"---\n{trimmed}{truncated_note}\n---\n\n"
            f"Задача ученика: {user_message}"
        )
        chat_histories[sid].append({
            "role": "user",
            "content": f"[Загрузил файл: {filename}] {user_message}",
        })
        msgs = [dict(m) for m in _trim_messages(chat_histories[sid][:-1])]
        msgs.append({"role": "user", "content": wrapped})

        ai_response = await call_llm(msgs, max_tokens=700)

    chat_histories[sid].append({"role": "assistant", "content": ai_response})

    if user_id:
        try:
            await db.chat_messages.insert_one({
                "user_id": user_id,
                "session_id": session_id,
                "user_message": f"[attachment:{filename}] {user_message}",
                "ai_response": ai_response,
                "timestamp": datetime.now(timezone.utc).isoformat(),
                "subject": subject or user.get("selected_subject"),
                "attachment_name": filename,
                "attachment_type": "image" if is_image else "document",
            })
        except Exception as e:
            logger.warning(f"attach db save failed: {e}")

    return {
        "message": ai_response,
        "type": "ai_response",
        "attachment_kind": "image" if is_image else "document",
        "attachment_name": filename,
        "needs_tariff": False,
        "minutes_left": None,
        "is_free_phase": True,
        "free_messages_used": 0,
    }


@router.get("/chat/history/{session_id}")
async def get_chat_history(session_id: str, request: Request):
    user = await get_current_user(request)
    msgs = await db.chat_messages.find(
        {"user_id": user["_id"], "session_id": session_id}, {"_id": 0}
    ).sort("timestamp", 1).to_list(200)
    return {"messages": msgs}


@router.get("/chat/sessions")
async def get_chat_sessions(request: Request):
    user = await get_current_user(request)
    pipeline = [
        {"$match": {"user_id": user["_id"]}},
        {"$sort": {"timestamp": -1}},
        {"$group": {
            "_id": "$session_id",
            "last_timestamp": {"$first": "$timestamp"},
            "last_message": {"$first": "$user_message"},
            "message_count": {"$sum": 1},
            "subject": {"$first": "$subject"},
        }},
        {"$sort": {"last_timestamp": -1}},
        {"$limit": 10},
    ]
    sessions = await db.chat_messages.aggregate(pipeline).to_list(10)
    return {"sessions": [
        {
            "session_id": s["_id"],
            "last_timestamp": s["last_timestamp"],
            "preview": (s.get("last_message") or "")[:60],
            "count": s["message_count"],
            "subject": s.get("subject"),
        }
        for s in sessions
    ]}


@router.get("/chat/notes")
async def get_session_notes(request: Request):
    user = await get_current_user(request)
    doc = await db.users.find_one(
        {"_id": ObjectId(user["_id"])},
        {"_id": 0, "session_notes": 1, "session_notes_updated_at": 1},
    )
    return {
        "notes": (doc or {}).get("session_notes") or "",
        "updated_at": (doc or {}).get("session_notes_updated_at"),
    }


@router.delete("/chat/notes")
async def clear_session_notes(request: Request):
    user = await get_current_user(request)
    await db.users.update_one(
        {"_id": ObjectId(user["_id"])},
        {"$unset": {"session_notes": "", "session_notes_updated_at": ""}},
    )
    return {"message": "Session notes cleared"}
