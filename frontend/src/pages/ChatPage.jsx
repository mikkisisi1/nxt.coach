import { useEffect, useRef, useState, Fragment } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { api, API } from "@/lib/api";
import { useSpeechRecognition } from "@/hooks/useSpeechRecognition";
import henryPhoto from "@/assets/henry.jpg";
import lindaPhoto from "@/assets/linda.jpg";
import {
  Menu, NotebookPen, Mic, Send, X, ArrowLeft, Camera, Volume2, VolumeX,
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

export default function ChatPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [sessionId] = useState(() => genSessionId());
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const [menuOpen, setMenuOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);

  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playingMessageId, setPlayingMessageId] = useState(null);

  const [showRunningText, setShowRunningText] = useState(false);
  const [runningText, setRunningText] = useState("");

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

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    const t = setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }), 250);
    return () => clearTimeout(t);
  }, [messages, sending]);

  useEffect(() => {
    if (!subject) navigate("/");
  }, [subject, navigate]);

  // Пауза 3 сек при диктовке — показать бегущую строку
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

  // Сброс при остановке
  useEffect(() => {
    if (!isListening && !transcript) {
      setShowRunningText(false);
      setRunningText("");
      lastTranscriptRef.current = "";
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    }
  }, [isListening, transcript]);

  // Распознавание завершено → показать бегущую строку и отправить
  useEffect(() => {
    if (!isListening && transcript && transcript.trim()) {
      setRunningText(transcript);
      setShowRunningText(true);
      send(transcript);
      const hide = setTimeout(() => {
        setShowRunningText(false);
        setRunningText("");
      }, 8000);
      return () => clearTimeout(hide);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isListening, transcript]);

  const playTTS = async (text, messageId) => {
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
          provider: "openai",
        }),
      });
      if (!resp.ok) return;
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const audio = audioRef.current || new Audio();
      audioRef.current = audio;
      audio.src = url;
      setIsPlaying(true);
      setPlayingMessageId(messageId);
      audio.onended = () => {
        setIsPlaying(false);
        setPlayingMessageId(null);
        URL.revokeObjectURL(url);
      };
      await audio.play().catch(() => {});
    } catch {
      /* silent */
    }
  };

  const toggleMessageAudio = (messageId, text) => {
    if (playingMessageId === messageId && isPlaying) {
      audioRef.current?.pause();
      setIsPlaying(false);
      setPlayingMessageId(null);
      return;
    }
    playTTS(text, messageId);
  };

  const send = async (text) => {
    const msg = (text ?? input).trim();
    if (!msg || sending) return;
    setError("");
    setInput("");
    setSending(true);
    const userMsgId = Date.now();
    setMessages((m) => [...m, { role: "user", content: msg, id: userMsgId }]);

    try {
      const { data } = await api.post("/chat", {
        message: msg,
        session_id: sessionId,
        subject,
        voice,
        language: "ru",
      });
      const aiMsgId = Date.now() + 1;
      setMessages((m) => [...m, { role: "assistant", content: data.message, id: aiMsgId }]);
      playTTS(data.message, aiMsgId);
    } catch (e) {
      const detail = e?.response?.data?.detail || "Ошибка отправки. Попробуй ещё раз.";
      setError(detail);
      setMessages((m) => [...m, { role: "system", content: detail, id: Date.now() + 2 }]);
    } finally {
      setSending(false);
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

  const onSubmit = (e) => {
    e.preventDefault();
    send();
  };

  const notesText = messages
    .filter((m) => m.role === "assistant")
    .map((m, i) => `${i + 1}. ${m.content}`)
    .join("\n\n");

  return (
    <div className="chat-shell nxt-grain" style={{ position: "relative" }}>
      {/* ─── HEADER ─── */}
      <header className="chat-head">
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <button
            onClick={() => setMenuOpen(true)}
            className="nxt-icon-pill"
            aria-label="Меню"
            data-testid="chat-menu-btn"
          >
            <Menu size={18} color="var(--charcoal-dk)" strokeWidth={2.2} />
          </button>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ position: "relative" }}>
              <img
                src={mentorPhoto}
                alt={mentorFullName}
                data-testid="chat-avatar"
                style={{
                  width: 44, height: 44, borderRadius: "50%",
                  objectFit: "cover", objectPosition: "center 10%",
                  border: "2px solid var(--off-white)",
                  boxShadow: "0 6px 18px rgba(66, 62, 59, 0.22), 0 0 0 1px rgba(155, 140, 120, 0.28)",
                }}
              />
              <span className="online-dot" />
            </div>
            <div>
              <div className="chat-mentor-name" data-testid="chat-mentor-name">{mentorFullName}</div>
              <div className="chat-mentor-sub">{SUBJECTS_MAP[subject] || "—"}</div>
            </div>
          </div>
        </div>

        <div style={{ display: "flex", gap: 8 }}>
          <button
            onClick={() => setVoiceEnabled((v) => !v)}
            className="nxt-icon-pill"
            aria-label={voiceEnabled ? "Выключить звук" : "Включить звук"}
            data-testid="chat-voice-toggle-btn"
          >
            {voiceEnabled
              ? <Volume2 size={18} color="var(--charcoal-dk)" strokeWidth={2.2} />
              : <VolumeX size={18} color="var(--muted-tan-dk)" strokeWidth={2.2} />}
          </button>
          <button
            onClick={() => setNotesOpen(true)}
            className="nxt-icon-pill"
            aria-label="Записи"
            data-testid="chat-notes-btn"
            style={{ position: "relative" }}
          >
            <NotebookPen size={18} color="var(--charcoal-dk)" strokeWidth={2.2} />
            {messages.filter((m) => m.role === "assistant").length > 0 && (
              <span className="notes-badge">
                {messages.filter((m) => m.role === "assistant").length}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* ─── MESSAGES ─── */}
      <main className="chat-messages nxt-scroll" data-testid="chat-messages">
        {messages.length === 0 && (
          <div className="chat-empty" data-testid="chat-empty">
            <img src={mentorPhoto} alt={mentorFullName} className="chat-empty-avatar" />
            <div className="nxt-display chat-hello">Привет! Я {mentorName}.</div>
            <p className="chat-empty-p">
              Сегодня у нас <span style={{ color: "var(--brass-dk)", fontWeight: 600 }}>{SUBJECTS_MAP[subject]}</span>.<br/>
              Напиши или скажи голосом — с чего начнём?
            </p>
            <div className="chat-quick-row">
              {["Объясни основы", "Проверь моё решение", "Дай задачу"].map((q) => (
                <button
                  key={q}
                  onClick={() => send(q)}
                  data-testid={`quick-${q.slice(0, 6)}`}
                  className="chat-quick-pill"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m, idx) => (
          <Fragment key={m.id || idx}>
            <div
              className={`chat-message ${m.role}`}
              data-testid={`chat-msg-${m.role}`}
            >
              {m.role === "assistant" && (
                <img src={mentorPhoto} alt="" className="chat-msg-avatar" />
              )}
              <div className="chat-bubble">
                <span>{m.content}</span>
                {m.role === "assistant" && (
                  <button
                    className={`msg-speaker-btn ${playingMessageId === m.id ? "playing" : ""}`}
                    onClick={() => toggleMessageAudio(m.id, m.content)}
                    data-testid={`speaker-btn-${idx}`}
                    aria-label="Озвучить"
                  >
                    {playingMessageId === m.id && isPlaying
                      ? <VolumeX size={14} strokeWidth={2} />
                      : <Volume2 size={14} strokeWidth={2} />}
                  </button>
                )}
              </div>
            </div>
          </Fragment>
        ))}

        {sending && (
          <div className="chat-message assistant">
            <img src={mentorPhoto} alt="" className="chat-msg-avatar" />
            <div className="chat-bubble typing">
              <span className="dot"/><span className="dot"/><span className="dot"/>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </main>

      {/* ─── INPUT BAR (ported from Xicon) ─── */}
      <div className="chat-input-area" data-testid="chat-input-area">
        {error && (
          <div className="chat-err" data-testid="chat-error">{error}</div>
        )}
        <form onSubmit={onSubmit} className="chat-form">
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
                placeholder="Напиши или нажми микрофон…"
                disabled={sending}
                className="chat-text-input-inner"
                data-testid="chat-input"
              />
            )}
            {!isListening && !showRunningText && (
              <button
                type="button"
                className="camera-inline-btn"
                onClick={() => {
                  // Заглушка — камера появится позже
                  setError("Загрузка фото подключится на следующем этапе.");
                  setTimeout(() => setError(""), 2200);
                }}
                disabled={sending}
                data-testid="camera-inline-btn"
                aria-label="Камера"
              >
                <Camera size={18} strokeWidth={1.6} />
              </button>
            )}
          </div>

          {!isListening && !showRunningText && (
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="send-btn"
              aria-label="Отправить"
              data-testid="chat-send-btn"
            >
              <Send size={16} strokeWidth={1.6} />
            </button>
          )}

          <button
            type="button"
            className={`mic-btn ${isListening ? "recording" : ""}`}
            onClick={handleMicClick}
            disabled={sending || !isSupported}
            data-testid="chat-mic-btn"
            aria-label={isListening ? "Остановить запись" : "Голосовой ввод"}
            title={!isSupported ? "Браузер не поддерживает распознавание речи" : ""}
          >
            <Mic size={18} strokeWidth={1.6} />
          </button>
        </form>
      </div>

      <audio ref={audioRef} style={{ display: "none" }} />

      {/* ─── BURGER MENU ─── */}
      {menuOpen && (
        <div className="nxt-overlay" onClick={() => setMenuOpen(false)} data-testid="menu-modal">
          <div className="nxt-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 420 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
              <div className="nxt-display" style={{ fontSize: 26, color: "var(--charcoal-dk)" }}>Меню</div>
              <button onClick={() => setMenuOpen(false)} className="nxt-icon-pill" aria-label="Закрыть">
                <X size={16} />
              </button>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <MenuRow
                icon={<ArrowLeft size={18} />}
                label="Сменить преподавателя или предмет"
                onClick={() => { setMenuOpen(false); navigate("/"); }}
                testId="menu-change-btn"
              />
              <MenuRow
                icon={<NotebookPen size={18} />}
                label={`Записи занятия (${messages.filter((m) => m.role === "assistant").length})`}
                onClick={() => { setMenuOpen(false); setNotesOpen(true); }}
                testId="menu-notes-btn"
              />
              <MenuRow
                icon={<X size={18} />}
                label="Очистить диалог"
                onClick={() => { setMessages([]); setMenuOpen(false); }}
                testId="menu-clear-btn"
              />
            </div>
            <div className="nxt-label-sm" style={{ marginTop: 18, fontSize: 11, letterSpacing: ".15em", textTransform: "uppercase", textAlign: "center" }}>
              Тестовый режим
            </div>
          </div>
        </div>
      )}

      {/* ─── NOTES MODAL ─── */}
      {notesOpen && (
        <div className="nxt-overlay" onClick={() => setNotesOpen(false)} data-testid="notes-modal">
          <div className="nxt-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 680 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 }}>
              <div>
                <div className="nxt-label-sm" style={{ letterSpacing: ".18em", textTransform: "uppercase", fontSize: 10, fontWeight: 700 }}>
                  ЗАПИСИ {mentorName.toUpperCase()}
                </div>
                <div className="nxt-display" style={{ fontSize: 26, color: "var(--charcoal-dk)", marginTop: 2 }}>
                  Записи занятия
                </div>
              </div>
              <button onClick={() => setNotesOpen(false)} className="nxt-icon-pill" aria-label="Закрыть">
                <X size={16} />
              </button>
            </div>
            <div className="notes-body nxt-scroll" data-testid="notes-content">
              {notesText || <span style={{ color: "var(--muted-tan-dk)" }}>Пока пусто. Начни занятие — здесь появятся все ответы профессора в виде конспекта.</span>}
            </div>
            {notesText && (
              <div style={{ marginTop: 14, display: "flex", justifyContent: "flex-end" }}>
                <button
                  onClick={() => { navigator.clipboard?.writeText(notesText); }}
                  className="nxt-topbar-pill"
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
        .chat-shell {
          display: grid;
          grid-template-rows: auto 1fr auto;
          height: 100vh;
          max-height: 100vh;
          overflow: hidden;
        }

        .chat-head {
          display: flex; align-items: center; justify-content: space-between;
          padding: 10px 14px;
          background: rgba(246, 244, 242, 0.85);
          backdrop-filter: blur(14px);
          border-bottom: 1px solid rgba(155, 140, 120, 0.22);
          z-index: 5; position: relative;
          flex-shrink: 0;
        }
        .online-dot {
          position: absolute; bottom: 0; right: 0;
          width: 11px; height: 11px; border-radius: 50%;
          background: var(--brass);
          box-shadow: 0 0 6px var(--brass-lt);
          border: 2px solid var(--off-white);
        }
        .chat-mentor-name {
          font-weight: 700; font-size: 14px; color: var(--charcoal-dk); line-height: 1.1;
        }
        .chat-mentor-sub {
          font-size: 11px; color: var(--muted-tan-dk); margin-top: 1px;
        }
        .notes-badge {
          position: absolute; top: -4px; right: -4px;
          background: var(--brass); color: var(--off-white);
          border-radius: 999px; font-size: 9px; font-weight: 700;
          padding: 2px 6px; min-width: 18px; text-align: center;
          box-shadow: 0 2px 6px rgba(155, 127, 84, 0.4);
        }

        .chat-messages {
          overflow-y: auto;
          padding: 14px clamp(12px, 3vw, 24px) 10px;
          display: flex; flex-direction: column; gap: 10px;
          position: relative;
        }

        .chat-empty {
          text-align: center; margin: auto; max-width: 480px;
        }
        .chat-empty-avatar {
          width: 92px; height: 92px; border-radius: 50%;
          object-fit: cover; object-position: center 10%;
          box-shadow: 0 12px 40px rgba(66, 62, 59, 0.22);
          border: 3px solid var(--off-white);
          margin: 0 auto 12px;
        }
        .chat-hello {
          font-size: 26px; color: var(--charcoal-dk);
        }
        .chat-empty-p {
          font-family: 'Inter', sans-serif;
          font-size: 13px; color: var(--muted-tan-dk); margin-top: 6px;
          line-height: 1.5;
        }
        .chat-quick-row {
          margin-top: 16px; display: flex; flex-wrap: wrap; gap: 8px; justify-content: center;
        }
        .chat-quick-pill {
          padding: 8px 14px; border-radius: 999px;
          background: var(--off-white-lt); border: 1px solid rgba(155, 140, 120, 0.28);
          font-size: 12px; color: var(--charcoal-dk); cursor: pointer;
          box-shadow: var(--sh-soft);
          transition: transform .15s, box-shadow .2s;
        }
        .chat-quick-pill:hover { transform: translateY(-1px); }

        .chat-message {
          display: flex; align-items: flex-end; gap: 8px;
          animation: bubbleIn .28s cubic-bezier(.2,.8,.2,1);
        }
        .chat-message.user { justify-content: flex-end; }
        .chat-message.system { justify-content: center; }
        .chat-msg-avatar {
          width: 28px; height: 28px; border-radius: 50%;
          object-fit: cover; object-position: center 10%;
          border: 2px solid var(--off-white);
          flex-shrink: 0;
        }
        @keyframes bubbleIn {
          from { opacity: 0; transform: translateY(6px); }
          to   { opacity: 1; transform: translateY(0); }
        }

        .chat-bubble {
          position: relative;
          padding: 10px 14px;
          font-size: 14px; line-height: 1.5;
          max-width: 72%;
          word-wrap: break-word; white-space: pre-wrap;
          display: inline-flex; gap: 8px;
          align-items: flex-end;
        }
        .chat-message.user .chat-bubble {
          background: linear-gradient(145deg, #5A5551 0%, #423E3B 100%);
          color: var(--off-white);
          border-radius: 18px 18px 4px 18px;
          box-shadow: 0 6px 18px rgba(66, 62, 59, 0.28);
        }
        .chat-message.assistant .chat-bubble {
          background: var(--off-white-lt);
          color: var(--charcoal-dk);
          border-radius: 18px 18px 18px 4px;
          border: 1px solid rgba(155, 140, 120, 0.22);
          box-shadow: var(--sh-soft);
        }
        .chat-message.system .chat-bubble {
          background: var(--warm-grey-lt);
          color: var(--charcoal-dk);
          border: 1px solid var(--muted-tan);
          border-radius: 12px;
          font-size: 13px;
        }

        .msg-speaker-btn {
          flex-shrink: 0;
          width: 22px; height: 22px;
          border-radius: 50%;
          border: 1px solid rgba(155, 140, 120, 0.28);
          background: var(--off-white);
          color: var(--muted-tan-dk);
          cursor: pointer;
          display: inline-flex; align-items: center; justify-content: center;
          transition: all .2s;
          margin-bottom: -2px;
        }
        .msg-speaker-btn:hover { color: var(--brass-dk); border-color: var(--brass); }
        .msg-speaker-btn.playing {
          background: var(--brass);
          color: var(--off-white);
          border-color: var(--brass-dk);
        }

        .chat-bubble.typing {
          display: inline-flex; gap: 4px; padding: 12px 14px;
          background: var(--off-white-lt);
          border: 1px solid rgba(155, 140, 120, 0.22);
          border-radius: 18px 18px 18px 4px;
          box-shadow: var(--sh-soft);
        }
        .chat-bubble.typing .dot {
          width: 6px; height: 6px; border-radius: 50%;
          background: var(--muted-tan);
          display: inline-block;
          animation: typingBounce 1.2s ease-in-out infinite;
        }
        .chat-bubble.typing .dot:nth-child(2) { animation-delay: .15s; }
        .chat-bubble.typing .dot:nth-child(3) { animation-delay: .3s; }
        @keyframes typingBounce {
          0%,80%,100% { transform: translateY(0); opacity: .4; }
          40% { transform: translateY(-4px); opacity: 1; }
        }

        /* ─── INPUT AREA (ported from Xicon, palette-adapted) ─── */
        .chat-input-area {
          display: flex; flex-direction: column; gap: 6px;
          padding: 10px 14px 14px;
          border-top: 1px solid rgba(155, 140, 120, 0.22);
          background: rgba(246, 244, 242, 0.92);
          backdrop-filter: blur(12px);
          flex-shrink: 0;
          position: relative;
          z-index: 10;
        }
        .chat-err {
          font-size: 12px;
          color: var(--charcoal-dk);
          background: var(--warm-grey-lt);
          border: 1px solid var(--muted-tan);
          border-radius: 10px;
          padding: 6px 10px;
          text-align: center;
        }
        .chat-form {
          display: flex; align-items: center; gap: 8px;
          max-width: 920px; margin: 0 auto; width: 100%;
        }

        .input-container {
          flex: 1;
          height: 44px;
          border-radius: 22px;
          border: 1px solid rgba(155, 140, 120, 0.4);
          background: var(--off-white-lt);
          display: flex; align-items: center;
          overflow: hidden;
          padding-left: 4px;
          position: relative;
          transition: border-color .15s, box-shadow .15s;
        }
        .input-container:focus-within {
          border-color: var(--brass);
          box-shadow: 0 0 0 3px rgba(180, 152, 107, 0.18);
        }

        .chat-text-input-inner {
          width: 100%; height: 100%;
          padding: 0 36px 0 12px;
          border: none; background: transparent;
          color: var(--charcoal-dk);
          font-size: 14px;
          outline: none;
          font-family: 'Inter', sans-serif;
        }
        .chat-text-input-inner::placeholder { color: rgba(66, 62, 59, 0.42); }

        .camera-inline-btn {
          position: absolute; right: 8px; top: 50%;
          transform: translateY(-50%);
          background: transparent; border: none;
          padding: 4px; cursor: pointer;
          color: var(--muted-tan-dk);
          display: flex; align-items: center; justify-content: center;
          transition: color .2s;
        }
        .camera-inline-btn:hover { color: var(--brass-dk); }
        .camera-inline-btn:disabled { opacity: .4; cursor: not-allowed; }

        /* Wave visualiser — 2 пересекающихся линии */
        .wave-inner {
          width: 100%; height: 100%;
          display: flex; align-items: center; justify-content: center;
          padding: 0 12px;
        }
        .wave-inner svg { width: 100%; height: 24px; }
        .wave-path-1 {
          fill: none;
          stroke: var(--brass);
          stroke-width: 1;
          stroke-linecap: round;
          animation: wave1 0.8s ease-in-out infinite;
        }
        .wave-path-2 {
          fill: none;
          stroke: var(--brass-dk);
          stroke-width: 0.75;
          stroke-linecap: round;
          opacity: 0.55;
          animation: wave2 0.8s ease-in-out infinite;
        }
        @keyframes wave1 {
          0%,100% { d: path("M0,15 Q20,5 40,15 Q60,25 80,15 Q100,5 120,15 Q140,25 160,15 Q180,5 200,15 Q220,25 240,15 Q260,5 280,15 Q300,25 320,15"); }
          50%     { d: path("M0,15 Q20,25 40,15 Q60,5 80,15 Q100,25 120,15 Q140,5 160,15 Q180,25 200,15 Q220,5 240,15 Q260,25 280,15 Q300,5 320,15"); }
        }
        @keyframes wave2 {
          0%,100% { d: path("M0,15 Q20,25 40,15 Q60,5 80,15 Q100,25 120,15 Q140,5 160,15 Q180,25 200,15 Q220,5 240,15 Q260,25 280,15 Q300,5 320,15"); }
          50%     { d: path("M0,15 Q20,5 40,15 Q60,25 80,15 Q100,5 120,15 Q140,25 160,15 Q180,5 200,15 Q220,25 240,15 Q260,5 280,15 Q300,25 320,15"); }
        }

        /* Бегущая строка */
        .running-text-inner {
          display: inline-block;
          white-space: nowrap;
          color: var(--brass-dk);
          font-size: 11px;
          padding: 0 14px;
          letter-spacing: 0.02em;
          font-weight: 500;
          animation: marquee 8s linear forwards;
        }
        @keyframes marquee {
          0%   { transform: translateX(20%); }
          100% { transform: translateX(-100%); }
        }

        /* Send & mic */
        .send-btn, .mic-btn {
          width: 44px; height: 44px;
          border-radius: 50%;
          display: flex; align-items: center; justify-content: center;
          cursor: pointer;
          transition: all .2s;
          flex-shrink: 0;
        }
        .send-btn {
          background: linear-gradient(180deg, #5A5551 0%, #2E2B28 100%);
          color: var(--off-white);
          border: none;
          box-shadow: 0 6px 18px rgba(46, 43, 40, 0.3);
        }
        .send-btn:hover:not(:disabled) { transform: translateY(-1px); }
        .send-btn:disabled { opacity: .4; cursor: not-allowed; }

        .mic-btn {
          background: var(--off-white-lt);
          color: var(--charcoal-dk);
          border: 1px solid rgba(155, 140, 120, 0.35);
          box-shadow: var(--sh-soft);
        }
        .mic-btn:hover:not(:disabled) { transform: translateY(-1px); border-color: var(--brass); }
        .mic-btn:disabled { opacity: .4; cursor: not-allowed; }
        .mic-btn.recording {
          background: var(--brass);
          color: var(--off-white);
          border-color: var(--brass-dk);
          box-shadow: 0 0 0 0 rgba(180, 152, 107, 0.55);
          animation: micPulse 1.3s ease-in-out infinite;
        }
        .mic-btn.recording svg { animation: micBreathe 1.5s ease-in-out infinite; }
        @keyframes micPulse {
          0%,100% { box-shadow: 0 0 0 0 rgba(180, 152, 107, 0.55); }
          50%     { box-shadow: 0 0 0 12px rgba(180, 152, 107, 0); }
        }
        @keyframes micBreathe {
          0%,100% { transform: scale(1);   opacity: .9; }
          50%     { transform: scale(1.08); opacity: 1;  }
        }

        /* Notes body */
        .notes-body {
          max-height: 55vh; overflow-y: auto;
          background: var(--off-white-lt);
          padding: 16px;
          border-radius: 14px;
          border: 1px solid rgba(155, 140, 120, 0.22);
          font-size: 13px; line-height: 1.6;
          color: var(--charcoal-dk);
          white-space: pre-wrap;
        }
      `}</style>
    </div>
  );
}

function MenuRow({ icon, label, onClick, testId }) {
  return (
    <button
      onClick={onClick}
      data-testid={testId}
      style={{
        display: "flex", alignItems: "center", gap: 12,
        padding: "14px 16px",
        background: "var(--off-white-lt)",
        border: "1px solid rgba(155, 140, 120, 0.22)",
        borderRadius: 14,
        cursor: "pointer",
        fontFamily: "Inter, sans-serif",
        fontSize: 14, fontWeight: 500,
        color: "var(--charcoal-dk)",
        textAlign: "left",
        transition: "transform .15s, box-shadow .2s",
      }}
      onMouseDown={(e) => e.currentTarget.style.transform = "scale(0.98)"}
      onMouseUp={(e) => e.currentTarget.style.transform = ""}
    >
      <span style={{ color: "var(--charcoal-dk)", display: "flex" }}>{icon}</span>
      {label}
    </button>
  );
}
