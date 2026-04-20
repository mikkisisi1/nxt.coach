# NXT.COACH — PRD

## Original Problem Statement
Собрать AI-платформу NXT.COACH: два ИИ-ментора (Проф. Генри / Проф. Линда) по 10 школьным/вузовским предметам. Пользователь прислал готовый iPhone-mockup лендинг (React/CSS) и backend-файлы (server.py, chat.py, tts.py, stt.py, subject_prompts.py, config.py, database.py). Имена менторов — Генри и Линда. Оплата и регистрация — заглушки. Ключ OpenRouter пользователь пришлёт позже.

## Architecture
- **Backend**: FastAPI + MongoDB (motor). JWT (HS256) + bcrypt. Ключ LLM берётся из `OPENROUTER_API_KEY` (приоритет) или `EMERGENT_LLM_KEY` (fallback, Claude Sonnet 4.5 через `integrations.emergentagent.com/llm`). Все роуты под `/api`.
- **Frontend**: React 19 + Tailwind + framer-motion. Шрифт Nunito. Тёмная радиальная подложка `#3a2810 → #080602` с золотым акцентом `#fac840 → #c87808`. React Router v7.
- **Routes frontend**: `/` (лендинг), `/auth`, `/subjects`, `/voice`, `/chat`, `/pricing`.
- **Routes backend**: `/api/auth/{register,login,me,prefs}`, `/api/subjects`, `/api/chat`, `/api/chat/history/:sid`, `/api/chat/sessions`, `/api/chat/notes`, `/api/tts`, `/api/tts/voices`, `/api/stt`, `/api/payments/{tariffs,activate}`.

## User Personas
- **Студент / школьник** — хочет готовиться к ЕГЭ / экзаменам / контрольным с помощью 24/7 ИИ-ментора.
- **Родитель** — ищет доступную альтернативу репетитору.
- **Самоучка** — изучает программирование, языки, экономику в своём темпе.

## Core Requirements (Static)
1. Два голоса ИИ-менторов: Проф. Генри (male) и Проф. Линда (female).
2. 10 предметов: программирование, математика, физика, химия, биология, английский, история, литература, экономика, право/ОБЖ.
3. Чат (текст + TTS ответа + голосовой ввод через STT) с памятью между занятиями и трекингом ДЗ.
4. 12 бесплатных сообщений → платный тариф.
5. JWT-авторизация (email+пароль).

## Implemented (2026-01-19)
- ✅ Лендинг 1:1 по дизайну пользователя (iPhone-mockup + фичи + менторы + CTA + футер).
- ✅ `/auth` — логин/регистрация с переключателем.
- ✅ `/subjects` — сетка 10 предметов с Lucide-иконками.
- ✅ `/voice` — выбор между Проф. Генри и Проф. Линда (с фото).
- ✅ `/chat` — полный интерфейс: текст, микрофон (STT), озвучка ответа (TTS), счётчик бесплатных сообщений, quick-prompts.
- ✅ `/pricing` — 3 тарифа (Free / Month / Year) с STUB-активацией.
- ✅ Бэкенд: auth (JWT+bcrypt), chat (Claude Sonnet 4.5 через Emergent LLM Key), payments stub.
- ✅ **TTS** — два провайдера с переключателем в чате:
  - **OpenAI TTS-1** (через Emergent Key) — onyx для Генри, nova для Линды. Раздельные гендерные голоса.
  - **Xiaomi MiMo-V2-TTS** (через `api.xiaomimimo.com/v1/chat/completions` с параметром `audio.voice=mimo_default`) — единый голос.
- ✅ **STT** (OpenAI Whisper-1 через Emergent): распознаёт русскую речь корректно.
- ✅ OpenRouter ключ пользователя сохранён в `.env` на случай перехода (но все LLM/TTS/STT сейчас через Emergent Integration — стабильнее).
- ✅ Админ-пользователь auto-seed: `admin@nxt.coach` / `NxtCoach2026!`.
- ✅ Динамическая длина ответов + извлечение имени ученика + домашки.
- ✅ Backend testing 22/22 — 100% pass (до добавления TTS/STT живыми).

## Implemented (2026-02-20)
- ✅ **Тестовый режим** (без регистрации / биллинга) — 2-экранное приложение.
- ✅ **HomePage**: выбор ментора + 10 предметов (сетка 5×2), помещается полностью на экран телефона без прокрутки.
- ✅ **ChatPage**: чат + TTS (Xiaomi primary, Emergent fallback) + STT, помещается на экран.
- ✅ **Палитра строго из 5 цветов пользователя** (и их светлее/темнее оттенки):
  - Off White `#F6F4F2`
  - Warm Grey `#D3C9BD`
  - Muted Tan `#AB9E8E`
  - Antique Brass `#B4986B`
  - Dark Charcoal `#423E3B`
- ✅ Полностью убраны старые неоновые цвета: violet `#6B5FFF`, amber `#F2A95C`, green `#22E07A`, зелёный индикатор онлайн → brass.
- ✅ Пузыри чата, кнопки, тени, индикаторы, состояния активации — всё в рамках палитры.

## Implemented (2026-02-20 — порт UI/UX из Xicon.online)
- ✅ Новый хук `useSpeechRecognition` (Web Speech API) — STT в браузере, без backend.
- ✅ **Панель ввода** из Xicon: круглая «капсула» + встроенная кнопка камеры + send + mic, всё перекрашено под палитру (brass/charcoal).
- ✅ **Анимация волны** во время записи голоса: 2 SVG-path с анимацией пересечения (brass-оттенки).
- ✅ **Бегущая строка** (marquee) распознанного текста: появляется после 3 сек паузы диктовки, длится 8 сек.
- ✅ **Пузыри диалога**: user = charcoal-градиент, assistant = off-white + кнопка-динамик для озвучивания.
- ✅ Кнопки «Voice On/Off» и «Speaker per-message» (play/pause конкретного ответа).
- ✅ Старый MediaRecorder + `/api/stt` больше не нужен в чате (STT через браузер).

## Prioritized Backlog

### P1
- Реальные платежи (Stripe / ЮKassa) вместо STUB.
- Google OAuth через Emergent Auth (альтернатива email+паролю).
- Xiaomi MiMo-V2-TTS как опциональный провайдер (требует ключ `MIMO_API_KEY` с platform.xiaomimimo.com).
- Загрузка изображений в чат (`/chat/image` — vision-модель).

### P2
- Экспорт сессионных заметок и истории занятий в PDF.
- Прогресс-трекинг по темам внутри предмета.
- Напоминания о домашке (email / web push).
- Мобильное приложение (PWA).

## Environment Keys
- `MONGO_URL` (protected) — mongodb://localhost:27017
- `DB_NAME` (protected) — nxt_coach_db
- `JWT_SECRET` — рандомный, сменить на проде
- `ADMIN_EMAIL` / `ADMIN_PASSWORD` — начальный админ
- `OPENROUTER_API_KEY` — пустой, пользователь добавит
- `EMERGENT_LLM_KEY` — уже установлен (sk-emergent-…)

## Known Limitations
- TTS/STT работают только с ключом OpenRouter (fallback через Emergent Key для audio не сделан — можно добавить при запросе).
- Payments — STUB. Тариф активируется без реальной оплаты.
- Xiaomi MiMo-V2-TTS недоступен на OpenRouter (подтверждено web-search Jan 2026) — заменён на openai/tts-1 с голосами onyx (male) / nova (female).
