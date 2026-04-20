/* =================================================================
 * 🔒 FROZEN DIALOG WINDOW — 2026-02-20
 * Окно диалога (ChatPage) согласовано пользователем и зафиксировано.
 * Менять ТОЛЬКО по точечному запросу пользователя. Никаких массовых
 * правок стилей, лэйаута, логики или переименований без явного указания.
 * Любые улучшения — только с явного «да» пользователя.
 * ================================================================= */
import { useEffect, useRef, useState, Fragment } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { api, API } from "@/lib/api";
import { useSpeechRecognition } from "@/hooks/useSpeechRecognition";
import henryPhoto from "@/assets/henry.jpg";
import lindaPhoto from "@/assets/linda.jpg";
import {
  Mic, Send, X, ArrowLeft, Paperclip, Volume2, VolumeX, NotebookPen, Image as ImageIcon, FileText, Camera,
} from "lucide-react";

function genSessionId() {
  return `s_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

const SUBJECTS_MAP = {
  programming: "Программирование и ИИ",
  math: "Математика",
  physics: "Физика",
  chemistry: "Химия",
  biology: "Биология",
  english: "Английский язык",
  history: "История",
  literature: "Литература",
  economics: "Экономика",
  law: "Право / ОБЖ",
};

// ─── QUIZ CONFIG ───
const QUIZ_INTRO = "Давай я уточню несколько вопросов — так я пойму, с чего нам начать. Это займёт полминуты.";

const FOCUS_OPTIONS_BY_SUBJECT = {
  math:        ["Арифметика", "Алгебра", "Геометрия", "Уравнения", "Функции", "Тригонометрия", "Подготовка к экзамену"],
  programming: ["Основы", "Алгоритмы", "Python", "JavaScript", "Web", "ИИ и ML", "Проекты"],
  physics:     ["Механика", "Электричество", "Оптика", "Термодинамика", "Задачи на экзамен"],
  chemistry:   ["Неорганика", "Органика", "Реакции", "Задачи", "Экзамен"],
  biology:     ["Клетка", "Генетика", "Анатомия", "Экология", "Экзамен"],
  english:     ["Грамматика", "Разговорный", "Чтение", "Письмо", "Аудирование", "Экзамены"],
  history:     ["Древний мир", "Средние века", "Новое время", "XX век", "Экзамен"],
  literature:  ["Анализ текста", "Сочинения", "Классика", "Современная", "Экзамен"],
  economics:   ["Макро", "Микро", "Финансы", "Бизнес", "Задачи"],
  law:         ["ОБЖ", "Право РФ", "Конституция", "Экзамен"],
};

const buildQuiz = (subjectId) => [
  { id: "age",   type: "single", prompt: "Сколько тебе лет?", options: ["10–13", "14–17", "18–21", "22+"] },
  { id: "level", type: "single", prompt: "Как оцениваешь свой уровень по теме?", options: ["Начинающий", "Средний", "Продвинутый"] },
  { id: "pace",  type: "single", prompt: "В каком темпе тебе комфортно заниматься?", options: ["Размеренный", "Обычный", "Ускоренный"] },
  {
    id: "focus", type: "multi", prompt: "Что хочешь подтянуть? Можно несколько + свой вариант.",
    options: FOCUS_OPTIONS_BY_SUBJECT[subjectId] || ["Основы", "Практика", "Теория", "Экзамен"],
  },
];

export default function ChatPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [sessionId] = useState(() => genSessionId());
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const [notesOpen, setNotesOpen] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playingMessageId, setPlayingMessageId] = useState(null);

  const [showRunningText, setShowRunningText] = useState(false);
  const [runningText, setRunningText] = useState("");

  const [attachOpen, setAttachOpen] = useState(false);
  const [pendingAttach, setPendingAttach] = useState(null); // { file, kind, preview }
  const [uploading, setUploading] = useState(false);

  // 0 = греетинг не отправлен, 1 = ждём имя, 2 = приветствие завершено, 3 = квиз активен, 4 = квиз завершён
  const [onboardStep, setOnboardStep] = useState(0);
  const [studentName, setStudentName] = useState("");
  const [quizIdx, setQuizIdx] = useState(-1);        // -1 = не начат, 0..N-1 = текущий вопрос, N = финал
  const [quizAnswers, setQuizAnswers] = useState({});
  const [multiSelected, setMultiSelected] = useState([]);
  const [multiExtra, setMultiExtra] = useState("");

  const cameraInputRef = useRef(null);
  const galleryInputRef = useRef(null);
  const fileInputRef = useRef(null);

  const subject = params.get("subject") || localStorage.getItem("nxt_subject") || null;
  const voice = params.get("voice") || localStorage.getItem("nxt_voice") || "male";
  const mentorName = voice === "female" ? "Линда" : "Генри";
  const mentorFullName = voice === "female" ? "Проф. Линда" : "Проф. Генри";
  const mentorPhoto = voice === "female" ? lindaPhoto : henryPhoto;

  const messagesEndRef = useRef(null);
  const audioRef = useRef(null);
  const silenceTimerRef = useRef(null);
  const lastTranscriptRef = useRef("");

  const {
    isListening, transcript, isSupported,
    startListening, stopListening,
  } = useSpeechRecognition("ru-RU");

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
    const t = setTimeout(scrollToBottom, 300);
    return () => clearTimeout(t);
  }, [messages, sending]);

  useEffect(() => {
    if (!subject) navigate("/");
  }, [subject, navigate]);

  // ─── AUDIO GREETING on chat open ───
  const greetingFirstText = voice === "female"
    ? "Здравствуй. Я — профессор Линда, твоя наставница. Как я могу к тебе обращаться?"
    : "Здравствуй. Я — профессор Генри, твой наставник. Как я могу к тебе обращаться?";

  useEffect(() => {
    if (!subject) return;
    if (onboardStep !== 0) return;
    if (messages.length > 0) return;
    const greetId = Date.now();
    setMessages([{ role: "assistant", content: greetingFirstText, id: greetId }]);
    setOnboardStep(1);
    // Небольшая задержка, чтобы UI успел отрисоваться
    const t = setTimeout(() => playAudio(greetingFirstText, greetId), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subject]);

  // ─── Pause 3s → running text ───
  useEffect(() => {
    if (isListening && transcript) {
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
      if (transcript !== lastTranscriptRef.current) {
        lastTranscriptRef.current = transcript;
        setShowRunningText(false);
        silenceTimerRef.current = setTimeout(() => {
          if (transcript && transcript.trim()) {
            setRunningText(transcript);
            setShowRunningText(true);
          }
        }, 3000);
      }
    }
    return () => { if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current); };
  }, [isListening, transcript]);

  useEffect(() => {
    if (!isListening && !transcript) {
      setShowRunningText(false);
      setRunningText("");
      lastTranscriptRef.current = "";
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    }
  }, [isListening, transcript]);

  useEffect(() => {
    if (!isListening && transcript && transcript.trim()) {
      setRunningText(transcript);
      setShowRunningText(true);
      sendMessage(transcript);
      const hide = setTimeout(() => {
        setShowRunningText(false);
        setRunningText("");
      }, 8000);
      return () => clearTimeout(hide);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isListening, transcript]);

  const playAudio = async (text, messageId) => {
    if (!voiceEnabled) return;
    try {
      audioRef.current?.pause();
      const resp = await fetch(`${API}/tts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: text.slice(0, 1000),
          voice,
          language: "ru",
          session_id: sessionId,
          provider: "fish",
        }),
      });
      if (!resp.ok) return;
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const audio = audioRef.current;
      if (audio) {
        audio.src = url;
        setIsPlaying(true);
        setPlayingMessageId(messageId);
        audio.onended = () => {
          setIsPlaying(false);
          setPlayingMessageId(null);
          URL.revokeObjectURL(url);
        };
        await audio.play().catch(() => {});
      }
    } catch { /* silent */ }
  };

  const toggleMessageAudio = (messageId, text) => {
    if (playingMessageId === messageId && isPlaying) {
      audioRef.current?.pause();
      setIsPlaying(false);
      setPlayingMessageId(null);
      return;
    }
    playAudio(text, messageId);
  };

  // ── Извлечение имени из первого ответа ученика ──
  const extractName = (raw) => {
    let s = (raw || "").trim();
    // Очистка пунктуации по краям
    s = s.replace(/^[.,!?;:"'«»\s-]+/, "").replace(/[.,!?;:"'«»\s-]+$/, "");

    // Итеративно чистим префиксы (обращения, приветствия, "я/меня зовут" и т.п.)
    const STRIPPERS = [
      /^(здравствуй(?:те)?|привет(?:ик)?|здорово|салют|добрый\s+(?:день|вечер|утро)|доброго\s+(?:дня|вечера|утра))[\s,.!-]*/i,
      // Обращение к наставнику — не часть имени ученика
      /^(господин\s+)?професс?ор(?:\s+генри|\s+линда)?[\s,.!-]*/i,
      /^проф\.?\s*(?:генри|линда)?[\s,.!-]*/i,
      /^(ген(?:ри)?|линд[аы])[\s,.!-]*/i,
      /^(учитель|наставник|мастер|сэр|сер)[\s,.!-]*/i,
      /^меня\s+зовут\s+/i,
      /^зовут\s+меня\s+/i,
      /^моё?\s+имя\s+[—–-]?\s*/i,
      /^я\s+[—–-]?\s*/i,
      /^это\s+/i,
      /^зови(?:те)?\s+меня\s+/i,
      /^можно\s+(?:просто\s+)?/i,
      /^(ну|вот|так|короче|слушай(?:те)?)[\s,.!-]+/i,
    ];
    for (let i = 0; i < 6; i++) {
      const before = s;
      for (const rx of STRIPPERS) s = s.replace(rx, "");
      s = s.replace(/^[.,!?;:"'«»\s-]+/, "").trim();
      if (s === before) break;
    }

    const first = (s.split(/\s+/)[0] || "").replace(/[.,!?;:"'«»]+$/, "");
    if (!first) return "Друг";
    // Защита: если всё-таки осталось обращение — используем запасное
    if (/^(професс?ор|проф|учитель|наставник|сэр)$/i.test(first)) return "Друг";
    return first.charAt(0).toUpperCase() + first.slice(1).toLowerCase();
  };

  const subjectLabel = SUBJECTS_MAP[subject] || "выбранный предмет";
  const QUIZ = buildQuiz(subject);

  // ── Квиз: показать следующий вопрос ──
  const showQuizQuestion = (idx) => {
    if (idx >= QUIZ.length) {
      finishQuiz();
      return;
    }
    const q = QUIZ[idx];
    const id = Date.now() + idx * 17;
    setMessages((prev) => [...prev, {
      role: "assistant",
      content: q.prompt,
      id,
      quiz: { id: q.id, type: q.type, options: q.options, answered: false },
    }]);
    playAudio(q.prompt, id);
    setMultiSelected([]);
    setMultiExtra("");
  };

  // ── Квиз: отметить ответ и перейти дальше ──
  const answerSingle = (qId, option) => {
    const nextAnswers = { ...quizAnswers, [qId]: option };
    setQuizAnswers(nextAnswers);
    setMessages((prev) => {
      const last = [...prev];
      for (let i = last.length - 1; i >= 0; i--) {
        if (last[i].quiz && last[i].quiz.id === qId) {
          last[i] = { ...last[i], quiz: { ...last[i].quiz, answered: true, picked: option } };
          break;
        }
      }
      return [...last, { role: "user", content: option, id: Date.now() + 1 }];
    });
    setTimeout(() => {
      const nextIdx = quizIdx + 1;
      setQuizIdx(nextIdx);
      showQuizQuestionOrFinish(nextIdx, nextAnswers);
    }, 280);
  };

  const answerMulti = (qId) => {
    const combined = [
      ...multiSelected,
      ...(multiExtra.trim() ? [multiExtra.trim()] : []),
    ];
    if (combined.length === 0) return;
    const value = combined.join(", ");
    const nextAnswers = { ...quizAnswers, [qId]: combined };
    setQuizAnswers(nextAnswers);
    setMessages((prev) => {
      const last = [...prev];
      for (let i = last.length - 1; i >= 0; i--) {
        if (last[i].quiz && last[i].quiz.id === qId) {
          last[i] = { ...last[i], quiz: { ...last[i].quiz, answered: true, picked: combined } };
          break;
        }
      }
      return [...last, { role: "user", content: value, id: Date.now() + 1 }];
    });
    setMultiSelected([]);
    setMultiExtra("");
    setTimeout(() => {
      const nextIdx = quizIdx + 1;
      setQuizIdx(nextIdx);
      showQuizQuestionOrFinish(nextIdx, nextAnswers);
    }, 280);
  };

  const toggleMulti = (option) => {
    setMultiSelected((prev) => prev.includes(option) ? prev.filter((x) => x !== option) : [...prev, option]);
  };

  // ── Квиз: финал — сводка + 3 кнопки ──
  const finishQuiz = (finalAnswers = null) => {
    const a = finalAnswers || quizAnswers;
    const summary = [
      a.age   && `возраст ${a.age}`,
      a.level && `уровень — ${String(a.level).toLowerCase()}`,
      a.pace  && `темп — ${String(a.pace).toLowerCase()}`,
      a.focus && Array.isArray(a.focus) && a.focus.length
        ? `фокус — ${a.focus.join(", ").toLowerCase()}`
        : null,
    ].filter(Boolean).join("; ");

    const finalText = `Отлично. Вот что я понял: ${summary}. Этого достаточно. Я подготовлю план под твой уровень и темп — и мы начнём.`;
    const fId = Date.now() + 999;
    setMessages((prev) => [...prev, {
      role: "assistant",
      content: finalText,
      id: fId,
      finalActions: true,
    }]);
    playAudio(finalText, fId);
    setOnboardStep(4);
  };

  // Показ следующего вопроса с учётом актуальных ответов (для финала)
  const showQuizQuestionOrFinish = (idx, answersForFinal) => {
    if (idx >= QUIZ.length) {
      finishQuiz(answersForFinal);
      return;
    }
    showQuizQuestion(idx);
  };

  // ── Действия финальных кнопок ──
  const runFinalAction = (action) => {
    if (action === "start") {
      sendMessage(`Отлично, ${studentName || ""}, давай начнём первый урок. Объясни первую тему по списку, коротко и понятно.`);
    } else if (action === "task") {
      sendMessage("Дай мне одну задачу по нашей теме, чтобы я попробовал решить.");
    } else if (action === "upload") {
      setAttachOpen(true);
    }
    // Снять финальные кнопки с последнего пузыря, чтобы не давать повторно
    setMessages((prev) => prev.map((m) => m.finalActions ? { ...m, finalActions: false } : m));
  };

  const sendMessage = async (messageText) => {
    const text = messageText ?? input;
    if (!text || !text.trim() || sending) return;
    const userText = text.trim();
    const msgId = Date.now();
    setMessages((prev) => [...prev, { role: "user", content: userText, id: msgId }]);
    setInput("");
    setError("");

    // ── Onboarding шаг 1: ждём имя ──
    if (onboardStep === 1) {
      const name = extractName(userText);
      setStudentName(name);
      const glad = voice === "female" ? "Рада" : "Рад";
      const secondText = `${glad} знакомству, ${name}! Вижу, ты выбрал предмет «${subjectLabel}». Давай для начала я задам несколько вопросов, чтобы понять твой уровень знаний. Готов?`;
      const secondId = Date.now() + 1;
      setTimeout(() => {
        setMessages((prev) => [...prev, { role: "assistant", content: secondText, id: secondId }]);
        playAudio(secondText, secondId);
        setOnboardStep(2);
      }, 350);
      return;
    }

    // ── Onboarding шаг 2: любой ответ → запуск квиза ──
    if (onboardStep === 2) {
      const introId = Date.now() + 5;
      setTimeout(() => {
        setMessages((prev) => [...prev, { role: "assistant", content: QUIZ_INTRO, id: introId }]);
        playAudio(QUIZ_INTRO, introId);
        setOnboardStep(3);
        setQuizIdx(0);
        setTimeout(() => showQuizQuestion(0), 1200);
      }, 350);
      return;
    }

    // ── Обычный диалог ──
    setSending(true);
    try {
      const enrichedMessage = studentName && onboardStep >= 2
        ? `(Меня зовут ${studentName}) ${userText}`
        : userText;
      const { data } = await api.post("/chat", {
        message: enrichedMessage,
        session_id: sessionId,
        subject,
        voice,
        language: "ru",
      });
      const aiMsgId = Date.now() + 1;
      setMessages((prev) => [...prev, { role: "assistant", content: data.message, id: aiMsgId }]);
      setSending(false);
      playAudio(data.message, aiMsgId);
    } catch (e) {
      const detail = e?.response?.data?.detail || "Ошибка. Попробуй ещё раз.";
      setError(detail);
      setSending(false);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const handleMicClick = () => {
    if (!isSupported) {
      setError("Браузер не поддерживает распознавание речи. Используй Chrome или Safari.");
      return;
    }
    if (isListening) stopListening();
    else startListening();
  };

  // ─── ATTACHMENTS ───
  const handleFileSelected = (e, kind) => {
    const f = e.target.files?.[0];
    e.target.value = ""; // allow re-selecting same file
    if (!f) return;
    if (f.size > 8 * 1024 * 1024) {
      setError("Файл слишком большой (макс. 8 МБ).");
      return;
    }
    setError("");
    const isImg = (f.type || "").startsWith("image/") || /\.(jpe?g|png|webp|gif|heic|heif)$/i.test(f.name);
    const attach = { file: f, kind: isImg ? "image" : "document", name: f.name };
    if (isImg) {
      const reader = new FileReader();
      reader.onload = () => {
        attach.preview = reader.result;
        setPendingAttach(attach);
      };
      reader.readAsDataURL(f);
    } else {
      setPendingAttach(attach);
    }
    setAttachOpen(false);
  };

  const sendAttach = async () => {
    if (!pendingAttach || uploading) return;
    setUploading(true);
    setError("");
    const attach = pendingAttach;
    const userText = input.trim();
    const userMsgId = Date.now();

    setMessages((prev) => [...prev, {
      role: "user",
      content: userText || `📎 ${attach.name}`,
      id: userMsgId,
      attachment: { name: attach.name, kind: attach.kind, preview: attach.preview },
    }]);
    setInput("");
    setPendingAttach(null);

    try {
      const fd = new FormData();
      fd.append("file", attach.file, attach.name);
      fd.append("session_id", sessionId);
      fd.append("message", userText);
      fd.append("subject", subject || "");
      fd.append("voice", voice);
      fd.append("language", "ru");
      const resp = await fetch(`${API}/chat/attach`, { method: "POST", body: fd });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.detail || "Не удалось обработать файл.");
      }
      const aiMsgId = Date.now() + 1;
      setMessages((prev) => [...prev, { role: "assistant", content: data.message, id: aiMsgId }]);
      playAudio(data.message, aiMsgId);
    } catch (e) {
      setError(e.message || "Ошибка загрузки файла.");
    } finally {
      setUploading(false);
    }
  };

  const notesText = messages
    .filter((m) => m.role === "assistant")
    .map((m, i) => `${i + 1}. ${m.content}`)
    .join("\n\n");

  return (
    <div className="chat-modal" data-testid="voice-chat-modal">
      <div className="chat-modal-content">
        {/* ─── HEADER (порт из Xicon) ─── */}
        <div className="chat-header">
          <div className="chat-agent-info">
            <div className="chat-avatar-wrapper">
              <img
                src={mentorPhoto}
                alt={mentorFullName}
                className="chat-avatar"
                data-testid="chat-avatar"
              />
              <div className="chat-online-dot" />
            </div>
            <div>
              <h3 data-testid="chat-subject">{SUBJECTS_MAP[subject] || "NXT.COACH"}</h3>
              <p data-testid="chat-mentor-name">{mentorFullName}</p>
            </div>
          </div>

          <div className="header-right-section">
            <button
              className="header-btn"
              onClick={() => setVoiceEnabled((v) => !v)}
              data-testid="chat-voice-toggle-btn"
              aria-label={voiceEnabled ? "Выключить звук" : "Включить звук"}
              title={voiceEnabled ? "Звук включён" : "Звук выключен"}
            >
              {voiceEnabled
                ? <Volume2 size={16} strokeWidth={1.4} />
                : <VolumeX size={16} strokeWidth={1.4} />}
            </button>
            <button
              className="header-btn"
              onClick={() => setNotesOpen(true)}
              data-testid="chat-notes-btn"
              aria-label="Записи"
              title="Записи"
            >
              <NotebookPen size={16} strokeWidth={1.4} />
              {messages.filter((m) => m.role === "assistant").length > 0 && (
                <span className="notes-count">
                  {messages.filter((m) => m.role === "assistant").length}
                </span>
              )}
            </button>
            <button
              className="close-btn"
              onClick={() => navigate("/")}
              data-testid="close-chat-btn"
              aria-label="Закрыть"
            >
              <ArrowLeft size={18} strokeWidth={1.6} />
            </button>
          </div>
        </div>

        {/* ─── MESSAGES ─── */}
        <div className="chat-messages" data-testid="chat-messages">
          {messages.length === 0 && (
            <div className="chat-empty" data-testid="chat-empty">
              <p>Привет! Я {mentorName}.</p>
              <span className="hint">Сегодня у нас {SUBJECTS_MAP[subject]}. Напиши или нажми микрофон.</span>
            </div>
          )}

          {messages.map((msg, idx) => (
            <Fragment key={msg.id || idx}>
              <div
                className={`chat-message ${msg.role}`}
                data-testid={`chat-message-${idx}`}
              >
                {msg.attachment?.kind === "image" && msg.attachment.preview && (
                  <img
                    src={msg.attachment.preview}
                    alt={msg.attachment.name}
                    className="chat-attach-preview"
                  />
                )}
                {msg.attachment?.kind === "document" && (
                  <div className="chat-attach-file" data-testid={`chat-attach-file-${idx}`}>
                    <FileText size={16} strokeWidth={1.6} />
                    <span>{msg.attachment.name}</span>
                  </div>
                )}
                {msg.content}

                {/* ── Quiz: single-choice options ── */}
                {msg.quiz && msg.quiz.type === "single" && !msg.quiz.answered && (
                  <div className="quiz-options" data-testid={`quiz-options-${msg.quiz.id}`}>
                    {msg.quiz.options.map((opt) => (
                      <button
                        key={opt}
                        className="quiz-opt-btn"
                        onClick={() => answerSingle(msg.quiz.id, opt)}
                        data-testid={`quiz-opt-${msg.quiz.id}-${opt}`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                )}

                {/* ── Quiz: multi-choice + free text ── */}
                {msg.quiz && msg.quiz.type === "multi" && !msg.quiz.answered && (
                  <div className="quiz-multi" data-testid={`quiz-multi-${msg.quiz.id}`}>
                    <div className="quiz-options">
                      {msg.quiz.options.map((opt) => {
                        const sel = multiSelected.includes(opt);
                        return (
                          <button
                            key={opt}
                            className={`quiz-opt-btn ${sel ? "selected" : ""}`}
                            onClick={() => toggleMulti(opt)}
                            data-testid={`quiz-opt-${msg.quiz.id}-${opt}`}
                          >
                            {sel && <span className="quiz-check">✓</span>}
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                    <input
                      type="text"
                      className="quiz-extra"
                      placeholder="Свой вариант…"
                      value={multiExtra}
                      onChange={(e) => setMultiExtra(e.target.value)}
                      onKeyPress={(e) => { if (e.key === "Enter") answerMulti(msg.quiz.id); }}
                      data-testid={`quiz-extra-${msg.quiz.id}`}
                    />
                    <button
                      className="quiz-done-btn"
                      disabled={multiSelected.length === 0 && !multiExtra.trim()}
                      onClick={() => answerMulti(msg.quiz.id)}
                      data-testid={`quiz-done-${msg.quiz.id}`}
                    >
                      Готово
                    </button>
                  </div>
                )}

                {/* ── Final action buttons ── */}
                {msg.finalActions && (
                  <div className="quiz-final-actions" data-testid="final-actions">
                    <button className="final-btn primary" onClick={() => runFinalAction("start")} data-testid="final-start-btn">
                      Начать первый урок
                    </button>
                    <button className="final-btn" onClick={() => runFinalAction("task")} data-testid="final-task-btn">
                      Дай мне задачу
                    </button>
                    <button className="final-btn" onClick={() => runFinalAction("upload")} data-testid="final-upload-btn">
                      Загрузить задание
                    </button>
                  </div>
                )}

                {msg.role === "assistant" && (
                  <button
                    className={`msg-speaker-btn ${playingMessageId === msg.id ? "playing" : ""} ${!voiceEnabled ? "muted" : ""}`}
                    onClick={() => toggleMessageAudio(msg.id, msg.content)}
                    data-testid={`speaker-btn-${idx}`}
                    aria-label="Озвучить"
                  >
                    {playingMessageId === msg.id && isPlaying ? (
                      <VolumeX size={16} strokeWidth={1.5} />
                    ) : (
                      <Volume2 size={16} strokeWidth={1.5} />
                    )}
                  </button>
                )}
              </div>
            </Fragment>
          ))}

          {sending && (
            <div className="chat-message assistant typing">
              <span className="dot" />
              <span className="dot" />
              <span className="dot" />
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* ─── INPUT AREA (порт из Xicon) ─── */}
        <div className="chat-input-area" data-testid="chat-input-area">
          {error && <div className="chat-err">{error}</div>}

          {pendingAttach && (
            <div className="attach-preview" data-testid="attach-preview">
              {pendingAttach.kind === "image" && pendingAttach.preview ? (
                <img src={pendingAttach.preview} alt={pendingAttach.name} />
              ) : (
                <div className="attach-doc-icon">
                  <FileText size={22} strokeWidth={1.4} />
                </div>
              )}
              <div className="attach-info">
                <div className="attach-name">{pendingAttach.name}</div>
                <div className="attach-kind">
                  {pendingAttach.kind === "image" ? "Изображение" : "Документ"}
                </div>
              </div>
              <button
                className="attach-remove"
                onClick={() => setPendingAttach(null)}
                aria-label="Убрать"
                data-testid="attach-remove-btn"
              >
                <X size={14} />
              </button>
              <button
                className="attach-send"
                onClick={sendAttach}
                disabled={uploading}
                data-testid="attach-send-btn"
              >
                {uploading ? "…" : <Send size={14} strokeWidth={1.8} />}
              </button>
            </div>
          )}

          <div className="input-container">
            {showRunningText && runningText ? (
              <span className="running-text-inner">{runningText}</span>
            ) : isListening ? (
              <div className="wave-inner" data-testid="voice-wave">
                <svg viewBox="0 0 320 30" preserveAspectRatio="none">
                  <path className="wave-path-1" d="M0,15 Q20,5 40,15 Q60,25 80,15 Q100,5 120,15 Q140,25 160,15 Q180,5 200,15 Q220,25 240,15 Q260,5 280,15 Q300,25 320,15" />
                  <path className="wave-path-2" d="M0,15 Q20,25 40,15 Q60,5 80,15 Q100,25 120,15 Q140,5 160,15 Q180,25 200,15 Q220,5 240,15 Q260,25 280,15 Q300,5 320,15" />
                </svg>
              </div>
            ) : (
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder={pendingAttach ? "Сопроводи вопросом (опц.)…" : "Напиши сообщение…"}
                className="chat-text-input-inner"
                data-testid="chat-input"
                disabled={sending || uploading}
              />
            )}
            {!isListening && !showRunningText && (
              <button
                className="attach-inline-btn"
                onClick={() => setAttachOpen(true)}
                disabled={sending || uploading}
                data-testid="attach-inline-btn"
                aria-label="Прикрепить"
                title="Прикрепить фото или документ"
              >
                <Paperclip size={19} strokeWidth={1.5} />
              </button>
            )}
          </div>

          {!isListening && !showRunningText && (
            <button
              className="send-btn"
              onClick={() => sendMessage()}
              disabled={!input.trim() || sending || pendingAttach}
              data-testid="chat-send-btn"
              aria-label="Отправить"
            >
              <Send size={16} strokeWidth={1.5} />
            </button>
          )}

          <button
            className={`mic-btn ${isListening ? "recording" : ""}`}
            onClick={handleMicClick}
            disabled={sending || !isSupported || uploading}
            data-testid="chat-mic-btn"
            aria-label={isListening ? "Остановить запись" : "Голосовой ввод"}
            title={!isSupported ? "Браузер не поддерживает распознавание речи" : ""}
          >
            <Mic size={20} strokeWidth={1.5} />
          </button>

          {/* Скрытые input'ы */}
          <input
            type="file"
            ref={cameraInputRef}
            accept="image/*"
            capture="environment"
            style={{ display: "none" }}
            onChange={(e) => handleFileSelected(e, "camera")}
            data-testid="attach-input-camera"
          />
          <input
            type="file"
            ref={galleryInputRef}
            accept="image/*"
            style={{ display: "none" }}
            onChange={(e) => handleFileSelected(e, "gallery")}
            data-testid="attach-input-gallery"
          />
          <input
            type="file"
            ref={fileInputRef}
            accept=".pdf,.docx,.txt,.md,.csv,.log,.json,.xml,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/*"
            style={{ display: "none" }}
            onChange={(e) => handleFileSelected(e, "file")}
            data-testid="attach-input-file"
          />
        </div>

        {/* ─── ATTACH PICKER (3 опции) ─── */}
        {attachOpen && (
          <div className="attach-overlay" onClick={() => setAttachOpen(false)} data-testid="attach-modal">
            <div className="attach-sheet" onClick={(e) => e.stopPropagation()}>
              <div className="attach-sheet-head">
                <div className="attach-sheet-title">Что прикрепим?</div>
                <button className="header-btn" onClick={() => setAttachOpen(false)} aria-label="Закрыть">
                  <X size={16} />
                </button>
              </div>
              <button
                className="attach-option"
                onClick={() => cameraInputRef.current?.click()}
                data-testid="attach-opt-camera"
              >
                <Camera size={22} strokeWidth={1.5} />
                <div>
                  <div className="attach-opt-label">Камера</div>
                  <div className="attach-opt-sub">Сфотографировать задачу</div>
                </div>
              </button>
              <button
                className="attach-option"
                onClick={() => galleryInputRef.current?.click()}
                data-testid="attach-opt-gallery"
              >
                <ImageIcon size={22} strokeWidth={1.5} />
                <div>
                  <div className="attach-opt-label">Фото из галереи</div>
                  <div className="attach-opt-sub">JPG, PNG, WebP, HEIC</div>
                </div>
              </button>
              <button
                className="attach-option"
                onClick={() => fileInputRef.current?.click()}
                data-testid="attach-opt-file"
              >
                <FileText size={22} strokeWidth={1.5} />
                <div>
                  <div className="attach-opt-label">Документ</div>
                  <div className="attach-opt-sub">PDF, DOCX, TXT, CSV, MD</div>
                </div>
              </button>
              <div className="attach-foot">Макс. 8 МБ. Профессор изучит и разберёт.</div>
            </div>
          </div>
        )}

        <audio ref={audioRef} style={{ display: "none" }} />
      </div>

      {/* ─── NOTES MODAL ─── */}
      {notesOpen && (
        <div className="notes-overlay" onClick={() => setNotesOpen(false)} data-testid="notes-modal">
          <div className="notes-card" onClick={(e) => e.stopPropagation()}>
            <div className="notes-head">
              <div>
                <div className="notes-kicker">ЗАПИСИ {mentorName.toUpperCase()}</div>
                <div className="notes-title">Записи занятия</div>
              </div>
              <button className="header-btn" onClick={() => setNotesOpen(false)} aria-label="Закрыть">
                <X size={16} />
              </button>
            </div>
            <div className="notes-body" data-testid="notes-content">
              {notesText || <span style={{ color: "var(--muted-tan-dk)" }}>Пока пусто. Начни занятие — здесь появятся все ответы профессора.</span>}
            </div>
            {notesText && (
              <div style={{ marginTop: 12, display: "flex", justifyContent: "flex-end" }}>
                <button
                  onClick={() => navigator.clipboard?.writeText(notesText)}
                  className="notes-copy"
                  data-testid="notes-copy-btn"
                >
                  Скопировать конспект
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <style>{`
        /* ═════════════════════════════════════════════════
           XICON CHAT PORT — палитра NXT.COACH
           ═════════════════════════════════════════════════ */
        .chat-modal {
          position: fixed;
          inset: 0;
          z-index: 100;
          background: var(--charcoal-dk);
          display: flex;
          align-items: flex-end;
          justify-content: center;
          overflow: hidden;
        }
        .chat-modal::before {
          content: '';
          position: absolute; inset: 0;
          background:
            radial-gradient(ellipse 80% 60% at 20% 10%, rgba(180, 152, 107, 0.12) 0%, transparent 55%),
            radial-gradient(ellipse 55% 45% at 90% 15%, rgba(246, 244, 242, 0.06) 0%, transparent 60%);
          pointer-events: none;
        }

        .chat-modal-content {
          width: 100%;
          max-width: 500px;
          height: 100%;
          max-height: 100dvh;
          background: transparent;
          display: flex;
          flex-direction: column;
          position: relative;
          z-index: 1;
        }

        /* ─── HEADER ─── */
        .chat-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 0 16px;
          height: 64px;
          border-bottom: 1px solid rgba(246, 244, 242, 0.08);
          flex-shrink: 0;
          background: rgba(46, 43, 40, 0.88);
          backdrop-filter: blur(12px);
        }
        .chat-agent-info {
          display: flex; align-items: center; gap: 12px;
        }
        .chat-avatar-wrapper {
          position: relative; width: 48px; height: 48px;
        }
        .chat-avatar {
          width: 100%; height: 100%;
          border-radius: 50%;
          object-fit: cover; object-position: center 10%;
          border: 0.5px solid rgba(180, 152, 107, 0.75);
        }
        .chat-online-dot {
          position: absolute; bottom: 3px; right: 3px;
          width: 6px; height: 6px;
          background: var(--brass);
          border-radius: 50%;
          border: 1px solid rgba(246, 244, 242, 0.55);
          box-shadow: 0 0 6px var(--brass-lt);
        }
        .chat-agent-info h3 {
          margin: 0;
          font-size: 8px; font-weight: 500;
          color: rgba(246, 244, 242, 0.55);
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }
        .chat-agent-info p {
          margin: 2px 0 0;
          font-size: 13px; font-weight: 400;
          color: var(--off-white);
          letter-spacing: -0.01em;
        }

        .header-right-section {
          display: flex; align-items: center; gap: 6px;
        }
        .header-btn, .close-btn {
          width: 32px; height: 32px;
          display: flex; align-items: center; justify-content: center;
          background: rgba(180, 152, 107, 0.1);
          border: 1px solid rgba(180, 152, 107, 0.45);
          color: var(--brass-lt);
          cursor: pointer;
          border-radius: 8px;
          transition: all 0.25s ease;
          position: relative;
          padding: 0;
        }
        .header-btn:hover, .close-btn:hover {
          background: rgba(180, 152, 107, 0.2);
          border-color: var(--brass);
          color: var(--off-white);
        }
        .notes-count {
          position: absolute; top: -5px; right: -5px;
          background: var(--brass);
          color: var(--charcoal-dk);
          border-radius: 999px;
          font-size: 9px; font-weight: 700;
          padding: 1px 5px;
          min-width: 16px; text-align: center;
          line-height: 1.3;
        }

        /* ─── MESSAGES ─── */
        .chat-messages {
          flex: 1;
          overflow-y: auto;
          padding: 16px;
          padding-bottom: 24px;
          display: flex;
          flex-direction: column;
          gap: 10px;
        }
        .chat-messages::-webkit-scrollbar { width: 4px; }
        .chat-messages::-webkit-scrollbar-thumb {
          background: rgba(180, 152, 107, 0.25); border-radius: 2px;
        }

        .chat-empty {
          flex: 1;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          text-align: center;
          color: rgba(246, 244, 242, 0.45);
          gap: 8px;
        }
        .chat-empty p {
          font-size: 15px;
          margin: 0;
          color: var(--off-white);
          font-weight: 500;
        }
        .chat-empty .hint {
          font-size: 12px;
          color: rgba(246, 244, 242, 0.45);
          max-width: 280px;
          line-height: 1.5;
        }

        /* 🔒 BUBBLES — точно как Xicon (padding, radius, font), цвета — палитра */
        .chat-message {
          max-width: 85%;
          padding: 14px 18px;
          border-radius: 20px;
          font-size: 13px;
          line-height: 1.55;
          font-weight: 400;
          word-wrap: break-word;
          white-space: pre-wrap;
        }
        .chat-message.user {
          align-self: flex-end;
          background: rgba(211, 201, 189, 0.16);
          backdrop-filter: blur(20px);
          color: var(--off-white);
          border: 1px solid rgba(180, 152, 107, 0.5);
          border-bottom-right-radius: 4px;
        }
        .chat-message.assistant {
          align-self: flex-start;
          background: rgba(46, 43, 40, 0.82);
          backdrop-filter: blur(6px);
          color: var(--off-white);
          border: 1px solid rgba(180, 152, 107, 0.4);
          border-bottom-left-radius: 4px;
          position: relative;
          padding-bottom: 32px;
        }

        /* Speaker inside bubble — точно как Xicon */
        .msg-speaker-btn {
          position: absolute;
          bottom: 6px;
          right: 8px;
          width: 22px; height: 22px;
          border-radius: 50%;
          background: transparent;
          border: none;
          color: rgba(180, 152, 107, 0.6);
          cursor: pointer;
          display: flex; align-items: center; justify-content: center;
          transition: all 0.2s ease;
          padding: 0;
        }
        .msg-speaker-btn:hover { color: var(--brass); }
        .msg-speaker-btn.playing {
          color: var(--brass);
          animation: speakerPulse 1s ease-in-out infinite;
        }
        .msg-speaker-btn.muted { color: rgba(246, 244, 242, 0.35); }
        @keyframes speakerPulse {
          0%, 100% { opacity: 1; }
          50%      { opacity: 0.45; }
        }

        .chat-message.typing {
          display: flex;
          gap: 4px;
          padding: 14px 18px;
          align-items: center;
        }
        .chat-message.typing .dot {
          width: 6px; height: 6px;
          background: var(--brass-lt);
          border-radius: 50%;
          animation: typingDot 1.4s infinite ease-in-out;
        }
        .chat-message.typing .dot:nth-child(1) { animation-delay: 0s; }
        .chat-message.typing .dot:nth-child(2) { animation-delay: 0.2s; }
        .chat-message.typing .dot:nth-child(3) { animation-delay: 0.4s; }
        @keyframes typingDot {
          0%, 80%, 100% { transform: scale(0.6); opacity: .5; }
          40%           { transform: scale(1);   opacity: 1; }
        }

        /* ─── INPUT AREA (порт Xicon) ─── */
        .chat-input-area {
          display: flex; align-items: center; gap: 10px;
          padding: 12px 16px;
          padding-bottom: 28px;
          border-top: 1px solid rgba(246, 244, 242, 0.08);
          background: rgba(46, 43, 40, 0.92);
          backdrop-filter: blur(12px);
          flex-shrink: 0;
          position: relative;
          z-index: 1000;
        }
        .chat-err {
          position: absolute;
          top: -32px; left: 16px; right: 16px;
          font-size: 11px;
          color: var(--brass-lt);
          background: rgba(46, 43, 40, 0.95);
          border: 1px solid rgba(180, 152, 107, 0.4);
          border-radius: 10px;
          padding: 6px 10px;
          text-align: center;
        }

        .input-container {
          flex: 1;
          height: 40px;
          border-radius: 20px;
          border: 0.5px solid var(--brass);
          background: rgba(66, 62, 59, 0.75);
          display: flex;
          align-items: center;
          overflow: hidden;
          padding-left: 4px;
          position: relative;
        }
        .chat-text-input-inner {
          width: 100%; height: 100%;
          padding: 0 30px 0 10px;
          border: none;
          background: transparent;
          color: var(--off-white);
          font-size: 14px;
          outline: none;
          font-family: 'Inter', sans-serif;
        }
        .chat-text-input-inner::placeholder {
          color: rgba(246, 244, 242, 0.4);
        }

        .camera-inline-btn,
        .attach-inline-btn {
          position: absolute;
          right: 8px;
          top: 50%;
          transform: translateY(-50%);
          background: transparent;
          border: none;
          cursor: pointer;
          padding: 4px;
          display: flex; align-items: center; justify-content: center;
          color: rgba(246, 244, 242, 0.55);
          transition: color 0.2s ease;
        }
        .camera-inline-btn:hover,
        .attach-inline-btn:hover { color: var(--brass); }
        .camera-inline-btn:disabled,
        .attach-inline-btn:disabled { opacity: 0.3; cursor: not-allowed; }

        /* Wave — 2 перекрещивающиеся волны */
        .wave-inner {
          width: 100%; height: 100%;
          display: flex; align-items: center; justify-content: center;
          padding: 0 10px;
        }
        .wave-inner svg { width: 100%; height: 24px; }
        .wave-path-1 {
          fill: none;
          stroke: var(--brass);
          stroke-width: 0.75;
          stroke-linecap: round;
          animation: wave1Move 0.8s ease-in-out infinite;
        }
        .wave-path-2 {
          fill: none;
          stroke: var(--brass);
          stroke-width: 0.5;
          stroke-linecap: round;
          opacity: 0.55;
          animation: wave2Move 0.8s ease-in-out infinite;
        }
        @keyframes wave1Move {
          0%,100% { d: path("M0,15 Q20,5 40,15 Q60,25 80,15 Q100,5 120,15 Q140,25 160,15 Q180,5 200,15 Q220,25 240,15 Q260,5 280,15 Q300,25 320,15"); }
          50%     { d: path("M0,15 Q20,25 40,15 Q60,5 80,15 Q100,25 120,15 Q140,5 160,15 Q180,25 200,15 Q220,5 240,15 Q260,25 280,15 Q300,5 320,15"); }
        }
        @keyframes wave2Move {
          0%,100% { d: path("M0,15 Q20,25 40,15 Q60,5 80,15 Q100,25 120,15 Q140,5 160,15 Q180,25 200,15 Q220,5 240,15 Q260,25 280,15 Q300,5 320,15"); }
          50%     { d: path("M0,15 Q20,5 40,15 Q60,25 80,15 Q100,5 120,15 Q140,25 160,15 Q180,5 200,15 Q220,25 240,15 Q260,5 280,15 Q300,25 320,15"); }
        }

        .running-text-inner {
          display: inline-block;
          white-space: nowrap;
          color: var(--brass-lt);
          font-size: 10px;
          padding: 0 14px;
          letter-spacing: 0.04em;
          text-transform: uppercase;
          animation: marquee 8s linear forwards;
        }
        @keyframes marquee {
          0%   { transform: translateX(0); }
          100% { transform: translateX(-100%); }
        }

        /* ─── Send & mic ─── */
        .send-btn, .mic-btn {
          width: 40px; height: 40px;
          border-radius: 50%;
          display: flex; align-items: center; justify-content: center;
          background: rgba(66, 62, 59, 0.8);
          color: rgba(246, 244, 242, 0.65);
          border: 0.5px solid var(--brass);
          cursor: pointer;
          transition: all 0.2s ease;
          flex-shrink: 0;
        }
        .send-btn:hover:not(:disabled),
        .mic-btn:hover:not(:disabled) {
          border-color: var(--brass-lt);
          color: var(--off-white);
        }
        .send-btn:disabled {
          opacity: 1;
          cursor: pointer;
          color: rgba(246, 244, 242, 0.25);
        }
        .mic-btn:disabled { opacity: 0.3; cursor: not-allowed; }
        .mic-btn.recording {
          border: 0.5px solid rgba(180, 180, 180, 0.3);
          color: var(--brass);
        }
        .mic-btn.recording svg { animation: micBreathe 1.5s ease-in-out infinite; }
        @keyframes micBreathe {
          0%,100% { transform: scale(1);    opacity: 0.8; }
          50%     { transform: scale(1.12); opacity: 1;   }
        }

        /* ─── Notes overlay ─── */
        .notes-overlay {
          position: fixed; inset: 0;
          background: rgba(20, 18, 16, 0.8);
          backdrop-filter: blur(10px);
          z-index: 200;
          display: flex; align-items: center; justify-content: center;
          animation: fadeIn .2s ease;
          padding: 20px;
        }
        .notes-card {
          background: rgba(46, 43, 40, 0.98);
          border: 1px solid rgba(180, 152, 107, 0.35);
          border-radius: 18px;
          padding: 22px 20px;
          max-width: 560px;
          width: 100%;
          box-shadow: 0 40px 100px rgba(0, 0, 0, 0.6);
        }
        .notes-head {
          display: flex; justify-content: space-between; align-items: flex-start;
          margin-bottom: 14px;
        }
        .notes-kicker {
          font-size: 9px; letter-spacing: 0.18em; font-weight: 700;
          text-transform: uppercase;
          color: var(--brass);
        }
        .notes-title {
          font-size: 20px; font-weight: 700;
          color: var(--off-white);
          margin-top: 4px;
          letter-spacing: -0.01em;
        }
        .notes-body {
          max-height: 56vh;
          overflow-y: auto;
          background: rgba(66, 62, 59, 0.45);
          border: 1px solid rgba(180, 152, 107, 0.2);
          border-radius: 12px;
          padding: 14px;
          font-size: 13px; line-height: 1.6;
          color: var(--off-white);
          white-space: pre-wrap;
        }
        .notes-copy {
          background: var(--brass);
          color: var(--charcoal-dk);
          border: none;
          border-radius: 999px;
          padding: 8px 16px;
          font-size: 12px; font-weight: 600;
          cursor: pointer;
          transition: transform .15s;
        }
        .notes-copy:hover { transform: translateY(-1px); }

        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }

        /* ─── ATTACH: picker bottom sheet ─── */
        .attach-overlay {
          position: fixed; inset: 0;
          background: rgba(20, 18, 16, 0.7);
          backdrop-filter: blur(8px);
          z-index: 300;
          display: flex; align-items: flex-end; justify-content: center;
          animation: fadeIn .18s ease;
          padding: 0 12px 12px;
        }
        .attach-sheet {
          width: 100%;
          max-width: 480px;
          background: rgba(46, 43, 40, 0.98);
          border: 1px solid rgba(180, 152, 107, 0.4);
          border-radius: 22px;
          padding: 18px 16px 20px;
          box-shadow: 0 -20px 60px rgba(0, 0, 0, 0.5);
          animation: sheetUp .28s cubic-bezier(.2, 1, .36, 1);
        }
        @keyframes sheetUp {
          from { transform: translateY(30px); opacity: 0; }
          to   { transform: translateY(0);    opacity: 1; }
        }
        .attach-sheet-head {
          display: flex; justify-content: space-between; align-items: center;
          margin-bottom: 14px;
        }
        .attach-sheet-title {
          font-size: 15px; font-weight: 600;
          color: var(--off-white);
          letter-spacing: -0.01em;
        }
        .attach-option {
          width: 100%;
          display: flex; align-items: center; gap: 14px;
          padding: 14px 14px;
          margin-bottom: 8px;
          background: rgba(66, 62, 59, 0.55);
          border: 1px solid rgba(180, 152, 107, 0.25);
          border-radius: 14px;
          color: var(--off-white);
          text-align: left;
          cursor: pointer;
          transition: all .2s;
        }
        .attach-option:hover {
          background: rgba(180, 152, 107, 0.18);
          border-color: var(--brass);
          transform: translateY(-1px);
        }
        .attach-option svg { color: var(--brass); flex-shrink: 0; }
        .attach-opt-label { font-size: 14px; font-weight: 600; }
        .attach-opt-sub {
          font-size: 11px; color: rgba(246, 244, 242, 0.48);
          margin-top: 2px;
        }
        .attach-foot {
          margin-top: 8px;
          font-size: 10px;
          text-align: center;
          color: rgba(246, 244, 242, 0.38);
          letter-spacing: 0.02em;
        }

        /* ─── ATTACH: preview before send ─── */
        .attach-preview {
          position: relative;
          display: flex; align-items: center; gap: 10px;
          padding: 8px 44px 8px 8px;
          margin-bottom: 8px;
          background: rgba(66, 62, 59, 0.6);
          border: 1px solid rgba(180, 152, 107, 0.3);
          border-radius: 14px;
        }
        .attach-preview img {
          width: 44px; height: 44px;
          object-fit: cover;
          border-radius: 10px;
          border: 1px solid rgba(180, 152, 107, 0.3);
          flex-shrink: 0;
        }
        .attach-doc-icon {
          width: 44px; height: 44px;
          border-radius: 10px;
          background: rgba(180, 152, 107, 0.15);
          border: 1px solid rgba(180, 152, 107, 0.3);
          display: flex; align-items: center; justify-content: center;
          color: var(--brass);
          flex-shrink: 0;
        }
        .attach-info {
          flex: 1; min-width: 0;
        }
        .attach-name {
          font-size: 12px; font-weight: 500;
          color: var(--off-white);
          overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
        }
        .attach-kind {
          font-size: 10px;
          color: rgba(246, 244, 242, 0.4);
          margin-top: 2px;
          letter-spacing: 0.02em;
        }
        .attach-remove {
          position: absolute; top: 6px; right: 6px;
          width: 22px; height: 22px;
          border-radius: 50%;
          border: none;
          background: rgba(66, 62, 59, 0.9);
          color: rgba(246, 244, 242, 0.6);
          cursor: pointer;
          display: flex; align-items: center; justify-content: center;
          transition: all .2s;
        }
        .attach-remove:hover { color: var(--off-white); background: rgba(180, 152, 107, 0.3); }
        .attach-send {
          position: absolute; bottom: 6px; right: 6px;
          width: 32px; height: 32px;
          border-radius: 50%;
          background: var(--brass);
          color: var(--charcoal-dk);
          border: none;
          cursor: pointer;
          display: flex; align-items: center; justify-content: center;
          box-shadow: 0 4px 12px rgba(155, 127, 84, 0.4);
          transition: all .2s;
        }
        .attach-send:hover:not(:disabled) { transform: translateY(-1px); }
        .attach-send:disabled { opacity: .5; cursor: not-allowed; }

        /* ─── ATTACH: bubble preview (user side) ─── */
        .chat-attach-preview {
          display: block;
          max-width: 220px;
          max-height: 220px;
          border-radius: 12px;
          margin-bottom: 8px;
          border: 1px solid rgba(180, 152, 107, 0.3);
        }
        .chat-attach-file {
          display: inline-flex; align-items: center; gap: 8px;
          padding: 8px 12px;
          margin-bottom: 8px;
          background: rgba(46, 43, 40, 0.5);
          border: 1px solid rgba(180, 152, 107, 0.3);
          border-radius: 12px;
          font-size: 12px;
          color: var(--brass-lt);
        }
        .chat-attach-file svg { color: var(--brass); flex-shrink: 0; }

        /* ─── QUIZ: option buttons ─── */
        .quiz-options {
          display: flex; flex-wrap: wrap; gap: 6px;
          margin-top: 10px;
        }
        .quiz-opt-btn {
          display: inline-flex; align-items: center; gap: 6px;
          padding: 8px 14px;
          border-radius: 999px;
          background: rgba(66, 62, 59, 0.55);
          border: 1px solid rgba(180, 152, 107, 0.45);
          color: var(--off-white);
          font-family: 'Inter', sans-serif;
          font-size: 12px; font-weight: 500;
          letter-spacing: -0.005em;
          cursor: pointer;
          transition: all .18s ease;
          -webkit-tap-highlight-color: transparent;
          animation: quizPop .22s cubic-bezier(.2,1.4,.4,1);
        }
        .quiz-opt-btn:hover {
          border-color: var(--brass);
          background: rgba(180, 152, 107, 0.2);
          transform: translateY(-1px);
        }
        .quiz-opt-btn.selected {
          background: var(--brass);
          color: var(--charcoal-dk);
          border-color: var(--brass);
          font-weight: 600;
        }
        .quiz-check { font-size: 11px; font-weight: 800; }

        @keyframes quizPop {
          from { opacity: 0; transform: translateY(4px) scale(0.96); }
          to   { opacity: 1; transform: translateY(0)  scale(1); }
        }

        .quiz-multi { margin-top: 10px; display: flex; flex-direction: column; gap: 10px; }
        .quiz-extra {
          width: 100%;
          padding: 9px 12px;
          border-radius: 14px;
          background: rgba(66, 62, 59, 0.75);
          border: 1px solid rgba(180, 152, 107, 0.35);
          color: var(--off-white);
          font-size: 12px;
          font-family: 'Inter', sans-serif;
          outline: none;
          transition: border-color .15s;
        }
        .quiz-extra::placeholder { color: rgba(246, 244, 242, 0.38); }
        .quiz-extra:focus { border-color: var(--brass); }
        .quiz-done-btn {
          align-self: flex-end;
          padding: 8px 18px;
          border-radius: 999px;
          background: var(--brass);
          color: var(--charcoal-dk);
          border: none;
          font-size: 12px; font-weight: 600;
          cursor: pointer;
          transition: transform .15s, opacity .2s;
        }
        .quiz-done-btn:hover:not(:disabled) { transform: translateY(-1px); }
        .quiz-done-btn:disabled { opacity: .4; cursor: not-allowed; }

        /* ─── FINAL ACTIONS ─── */
        .quiz-final-actions {
          margin-top: 12px;
          display: flex; flex-wrap: wrap; gap: 6px;
        }
        .final-btn {
          padding: 9px 14px;
          border-radius: 999px;
          background: rgba(66, 62, 59, 0.6);
          border: 1px solid rgba(180, 152, 107, 0.45);
          color: var(--off-white);
          font-family: 'Inter', sans-serif;
          font-size: 12px; font-weight: 500;
          cursor: pointer;
          transition: all .18s;
          animation: quizPop .28s cubic-bezier(.2,1.4,.4,1);
        }
        .final-btn:hover { transform: translateY(-1px); border-color: var(--brass); }
        .final-btn.primary {
          background: var(--brass);
          color: var(--charcoal-dk);
          border-color: var(--brass);
          font-weight: 600;
        }
      `}</style>
    </div>
  );
}
