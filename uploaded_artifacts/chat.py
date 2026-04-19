"""
NXT.COACH — Chat routes: /chat, /chat/image, /chat/history, /chat/sessions, /chat/notes
Архитектура сохранена из MIRO.CARE. Убрана психология, добавлены предметы.
"""
import os
import re
import random
import asyncio
import logging
from collections import OrderedDict
from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel
from bson import ObjectId

from database import db
from auth_utils import get_current_user
from config import SYSTEM_PROMPT, SUBJECTS
from subject_prompts import get_subject_prompt

logger = logging.getLogger(__name__)
router = APIRouter()

# ---------- OPENROUTER CLIENT ----------
_openrouter_client = None


def get_openrouter_client():
    global _openrouter_client
    if _openrouter_client is None:
        from openai import AsyncOpenAI
        _openrouter_client = AsyncOpenAI(
            base_url="https://openrouter.ai/api/v1",
            api_key=os.environ.get("OPENROUTER_API_KEY", ""),
            default_headers={
                "HTTP-Referer": "https://nxt.coach",
                "X-OpenRouter-Title": "NXT.COACH",
            },
        )
    return _openrouter_client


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
    subject: Optional[str] = None   # id предмета из SUBJECTS
    voice: Optional[str] = None     # "male" | "female"


class ChatImageRequest(BaseModel):
    session_id: str
    image: str                       # base64
    language: Optional[str] = "ru"
    subject: Optional[str] = None


# ---------- SEARCH ----------
SEARCH_TAG_RE = re.compile(r'\[SEARCH:\s*(.+?)\]')

SEARCH_INSTRUCTION = """

ИНСТРУМЕНТ ПОИСКА:
Если нужна актуальная информация из интернета (официальная документация, точный факт, учебный ресурс) — напиши тег:
[SEARCH: запрос]
Пример: [SEARCH: Python asyncio документация]
Система выполнит поиск и вернёт результаты. После этого дай финальный ответ ученику.
Используй поиск ТОЛЬКО когда нужна точная актуальная информация. Не используй для общих объяснений."""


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
    r'|понял|понятно|ясно|спасибо|хорошо|понятно)\s*[.!?]*\s*$',
    re.IGNORECASE,
)

LENGTH_PROFILES = {
    "short":  "КОРОТКО — 1-2 предложения. Реакция, подтверждение, следующий шаг. Не объясняй всё снова.",
    "medium": "СРЕДНЕ — 3-5 предложений или короткий блок кода/формулы. Объяснение + пример + задача.",
    "long":   "РАЗВЁРНУТО — до 8 предложений плюс пример или задача. Используй для сложной темы или разбора кода/задачи ученика.",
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
        f"Это жёсткий лимит, не пожелание."
    )


# ---------- PERSONAL CONTEXT ----------
async def load_personal_context(user_id: Optional[str]) -> str:
    if not user_id:
        return ""
    try:
        doc = await db.users.find_one(
            {"_id": ObjectId(user_id)},
            {"user_display_name": 1, "session_notes": 1,
             "current_homework": 1, "current_homework_at": 1},
        )
        if not doc:
            return ""
        parts = []
        if doc.get("user_display_name"):
            parts.append(f"\n\nИмя ученика: {doc['user_display_name']}. Обращайся по имени.")
        if doc.get("session_notes"):
            parts.append(f"\n\nКонтекст предыдущих занятий: {doc['session_notes']}")
        if doc.get("current_homework"):
            parts.append(
                f"\n\n[ДОМАШНЕЕ ЗАДАНИЕ ученика (задано {doc.get('current_homework_at', '')}): "
                f"{doc['current_homework']}]\n"
                f"В начале новой сессии спроси, удалось ли выполнить. "
                f"Не навязывай, если ученик пришёл с новой темой."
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


# ---------- DDG SEARCH ----------
def ddg_search(query: str, max_results: int = 3) -> str:
    try:
        from duckduckgo_search import DDGS
        results = DDGS().text(query, max_results=max_results)
        if not results:
            return "Поиск не дал результатов."
        return "\n".join(
            f"- {r.get('title', '')}: {r.get('body', '')}" for r in results
        )
    except Exception as e:
        logger.warning(f"DDG search error: {e}")
        return "Не удалось выполнить поиск."


# ---------- OPENROUTER CALL ----------
async def call_openrouter(
    messages: list,
    model: str = "anthropic/claude-sonnet-4.5",
    max_tokens: int = 600,
) -> str:
    client = get_openrouter_client()
    # Prompt caching для Anthropic — экономит до 90% токенов system-промпта
    cached_messages = messages
    if (
        model.startswith("anthropic/")
        and messages
        and messages[0].get("role") == "system"
        and isinstance(messages[0].get("content"), str)
    ):
        cached_messages = [
            {
                "role": "system",
                "content": [{
                    "type": "text",
                    "text": messages[0]["content"],
                    "cache_control": {"type": "ephemeral"},
                }],
            }
        ] + messages[1:]
    try:
        resp = await client.chat.completions.create(
            model=model,
            messages=cached_messages,
            max_tokens=max_tokens,
            temperature=0.7,
        )
        return resp.choices[0].message.content
    except Exception as e:
        if model == "anthropic/claude-sonnet-4.5":
            logger.warning(f"Claude Sonnet error, falling back to Mistral: {e}")
            resp = await client.chat.completions.create(
                model="mistralai/mistral-small-3.1-24b-instruct",
                messages=messages,
                max_tokens=max_tokens,
                temperature=0.7,
            )
            return resp.choices[0].message.content
        raise


def _trim_messages(messages: list, max_len: int = 31) -> list:
    if len(messages) > max_len:
        return [messages[0]] + messages[-(max_len - 1):]
    return messages


async def _handle_search_tag(sid: str, ai_text: str) -> str:
    m = SEARCH_TAG_RE.search(ai_text)
    if not m:
        return ai_text
    query = m.group(1).strip()
    logger.info(f"AI requested search: '{query}'")
    results = ddg_search(query)
    chat_histories[sid].append({"role": "assistant", "content": ai_text})
    chat_histories[sid].append({
        "role": "user",
        "content": (
            f"[Результаты поиска по запросу '{query}']\n{results}\n\n"
            "[Используй эти данные для финального ответа ученику. НЕ показывай тег [SEARCH].]"
        ),
    })
    return await call_openrouter(_trim_messages(chat_histories[sid]))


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
            "Тебя зовут Оксана. Ты ИИ-ментор NXT.COACH. "
            "Говори о себе в женском роде: «я рада», «я поняла», «я проверила».\n"
            "Если ученик спросит как тебя зовут — ответь «Меня зовут Оксана». "
            "Иначе не представляйся лишний раз.\n"
            "Ты наставник и преподаватель. НЕ психолог и НЕ терапевт.\n\n"
        )
    else:
        persona = (
            "🔒 ТВОЯ ЛИЧНОСТЬ:\n"
            "Тебя зовут Мирон. Ты ИИ-ментор NXT.COACH. "
            "Говори о себе в мужском роде: «я рад», «я понял», «я проверил».\n"
            "Если ученик спросит как тебя зовут — ответь «Меня зовут Мирон». "
            "Иначе не представляйся лишний раз.\n"
            "Ты наставник и преподаватель. НЕ психолог и НЕ терапевт.\n\n"
        )

    system_msg = persona + SYSTEM_PROMPT + SEARCH_INSTRUCTION + subject_ctx + personal_ctx + lang_instr

    if sid in chat_histories:
        chat_histories[sid][0] = {"role": "system", "content": system_msg}
        _touch_session(sid)
        return

    chat_histories[sid] = [{"role": "system", "content": system_msg}]
    _touch_session(sid)


# ---------- SESSION NOTES (cross-session memory) ----------
NOTES_SUMMARY_PROMPT = (
    "Ты — ассистент платформы NXT.COACH. По диалогу между ментором и учеником "
    "создай краткий контекст для следующего занятия.\n\n"
    "Напиши 4-6 предложений:\n"
    "— предмет и темы, которые разбирались\n"
    "— текущий уровень ученика (новичок / средний / продвинутый)\n"
    "— ошибки и сложности, с которыми столкнулся ученик\n"
    "— что объяснено, что понято, что вызвало затруднение\n"
    "— домашнее задание, если было выдано\n\n"
    "Только факты, без приветствий и заголовков. Это внутренние заметки для следующего занятия."
)


async def update_session_notes(user_id: str, session_id: str) -> None:
    try:
        msgs = await db.chat_messages.find(
            {"user_id": user_id, "session_id": session_id},
            {"_id": 0, "user_message": 1, "ai_response": 1, "timestamp": 1},
        ).sort("timestamp", -1).limit(30).to_list(30)

        if not msgs:
            return
        msgs.reverse()

        lines = []
        for m in msgs:
            if m.get("user_message") and m["user_message"] != "[image]":
                lines.append(f"Ученик: {m['user_message']}")
            if m.get("ai_response"):
                lines.append(f"Ментор: {m['ai_response'][:300]}")
        if not lines:
            return

        today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        doc = await db.users.find_one({"_id": ObjectId(user_id)}, {"session_notes": 1})
        prev = (doc or {}).get("session_notes") or ""

        summarise = [
            {"role": "system", "content": NOTES_SUMMARY_PROMPT},
            {
                "role": "user",
                "content": (
                    f"Дата занятия: {today}\n\nДиалог:\n" + "\n".join(lines)
                    + (f"\n\nКонтекст предыдущих занятий:\n{prev}" if prev else "")
                    + "\n\nНапиши обновлённые заметки."
                ),
            },
        ]

        new_notes = (await call_openrouter(summarise, model="anthropic/claude-sonnet-4.5")).strip()[:1500]
        await db.users.update_one(
            {"_id": ObjectId(user_id)},
            {"$set": {
                "session_notes": new_notes,
                "session_notes_updated_at": datetime.now(timezone.utc).isoformat(),
            }},
        )
        logger.info(f"Session notes updated: user={user_id} session={session_id}")
    except Exception as e:
        logger.warning(f"update_session_notes failed: {e}")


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
    if "ПЛАН ЗАНЯТИЙ" in ai_response or "УЧЕБНЫЙ ПЛАН" in ai_response.upper():
        upd["last_plan"] = ai_response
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

    is_free_phase, has_minutes, free_count = check_user_access(user)
    if not is_free_phase and not has_minutes:
        return {
            "message": "Ваши бесплатные сообщения закончились. Пожалуйста, выберите тариф для продолжения.",
            "type": "tariff_prompt",
            "needs_tariff": True,
        }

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

        ai_response = await call_openrouter(msgs, max_tokens=max_tokens)
        logger.info(f"CHAT | sid={sid} | mode={length_mode} | cap={max_tokens} | len={len(ai_response)}")
        ai_response = await _handle_search_tag(sid, ai_response)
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
                await db.users.update_one({"_id": ObjectId(user_id)}, {"$set": upd})

            user_msg_count = sum(1 for m in chat_histories.get(sid, []) if m.get("role") == "user")
            if user_msg_count > 0 and user_msg_count % 6 == 0:
                asyncio.create_task(update_session_notes(user_id, req.session_id))

            hw = extract_homework(ai_response)
            if hw:
                asyncio.create_task(save_homework(user_id, hw))

        minutes_left_out = None if is_free_phase else max(0, (user.get("minutes_left", 0) or 0) - 1)

        return {
            "message": ai_response,
            "type": "ai_response",
            "needs_tariff": free_count + 2 >= 12 and not has_minutes,
            "minutes_left": minutes_left_out,
            "is_free_phase": is_free_phase,
        }
    except Exception as e:
        logger.error(f"Chat error: {e}")
        err = str(e)
        if "401" in err or "Unauthorized" in err:
            raise HTTPException(503, "OPENROUTER_API_KEY not configured.")
        raise HTTPException(500, f"Chat error: {err}")


@router.post("/chat/image")
async def chat_image_endpoint(req: ChatImageRequest, request: Request):
    try:
        user = await get_current_user(request)
    except Exception:
        user = {
            "_id": None, "free_messages_count": 0,
            "minutes_left": 999, "is_paid_session_active": True,
            "selected_language": "ru",
        }
    user_id = user["_id"]

    is_free_phase, has_minutes, free_count = check_user_access(user)
    if not is_free_phase and not has_minutes:
        return {"response": "Тариф закончился.", "type": "tariff_prompt", "needs_tariff": True}

    sid = f"{user_id or 'anon'}_{req.session_id}"
    lang = req.language or user.get("selected_language", "ru")
    await _init_session(
        sid,
        req.subject or user.get("selected_subject"),
        lang, user_id,
        user.get("selected_voice") or "male",
    )
    chat_histories[sid].append({"role": "user", "content": "[Ученик отправил изображение]"})

    vision_msg = {
        "role": "user",
        "content": [
            {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{req.image}"}},
            {
                "type": "text",
                "text": (
                    f"Ученик прислал изображение (задача, конспект, схема, код). "
                    f"Проанализируй и дай образовательный комментарий по предмету. "
                    f"Если задача — разбери решение. Если конспект — уточни и дополни. "
                    f"Отвечай на языке: {lang}"
                ),
            },
        ],
    }

    try:
        ai_text = await call_openrouter(
            _trim_messages(chat_histories[sid][:-1] + [vision_msg])
        )
    except Exception as e:
        logger.error(f"Image chat error: {e}")
        try:
            fallback = [m for m in chat_histories[sid] if isinstance(m.get("content"), str)]
            fallback.append({"role": "user", "content": f"Ученик прислал изображение. Попроси описать что на нём. Язык: {lang}"})
            ai_text = await call_openrouter(fallback[-20:], model="mistralai/mistral-small-3.1-24b-instruct")
        except Exception as e2:
            raise HTTPException(500, f"Image error: {e}")

    chat_histories[sid].append({"role": "assistant", "content": ai_text})

    if user_id:
        await db.chat_messages.insert_one({
            "user_id": user_id, "session_id": req.session_id,
            "user_message": "[image]", "ai_response": ai_text,
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "subject": req.subject or user.get("selected_subject"),
        })
        upd = build_counter_updates(user, is_free_phase, free_count, ai_text)
        if upd:
            await db.users.update_one({"_id": ObjectId(user_id)}, {"$set": upd})

    return {
        "response": ai_text, "type": "ai_response",
        "needs_tariff": free_count + 2 >= 12 and not has_minutes,
    }


@router.get("/chat/history/{session_id}")
async def get_chat_history(session_id: str, request: Request):
    user = await get_current_user(request)
    msgs = await db.chat_messages.find(
        {"user_id": user["_id"], "session_id": session_id}, {"_id": 0}
    ).sort("timestamp", 1).to_list(200)
    return {"messages": msgs}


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
