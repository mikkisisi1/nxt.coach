import { useEffect, useRef, useState, Fragment } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { api, API } from "@/lib/api";
import { useSpeechRecognition } from "@/hooks/useSpeechRecognition";
import henryPhoto from "@/assets/henry.jpg";
import lindaPhoto from "@/assets/linda.jpg";
import {
  Mic, Send, X, ArrowLeft, Camera, Volume2, VolumeX, NotebookPen,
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
          provider: "openai",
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

  const sendMessage = async (messageText) => {
    const text = messageText ?? input;
    if (!text || !text.trim() || sending) return;
    const userText = text.trim();
    const msgId = Date.now();
    setMessages((prev) => [...prev, { role: "user", content: userText, id: msgId }]);
    setInput("");
    setError("");
    setSending(true);

    try {
      const { data } = await api.post("/chat", {
        message: userText,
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
                {msg.content}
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
                placeholder="Напиши сообщение…"
                className="chat-text-input-inner"
                data-testid="chat-input"
                disabled={sending}
              />
            )}
            {!isListening && !showRunningText && (
              <button
                className="camera-inline-btn"
                onClick={() => {
                  setError("Фото подключим позже.");
                  setTimeout(() => setError(""), 2000);
                }}
                disabled={sending}
                data-testid="camera-inline-btn"
                aria-label="Камера"
              >
                <Camera size={19} strokeWidth={1.5} />
              </button>
            )}
          </div>

          {!isListening && !showRunningText && (
            <button
              className="send-btn"
              onClick={() => sendMessage()}
              disabled={!input.trim() || sending}
              data-testid="chat-send-btn"
              aria-label="Отправить"
            >
              <Send size={16} strokeWidth={1.5} />
            </button>
          )}

          <button
            className={`mic-btn ${isListening ? "recording" : ""}`}
            onClick={handleMicClick}
            disabled={sending || !isSupported}
            data-testid="chat-mic-btn"
            aria-label={isListening ? "Остановить запись" : "Голосовой ввод"}
            title={!isSupported ? "Браузер не поддерживает распознавание речи" : ""}
          >
            <Mic size={20} strokeWidth={1.5} />
          </button>
        </div>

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
          color: var(--brass-lt);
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

        .camera-inline-btn {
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
        .camera-inline-btn:hover { color: var(--off-white); }
        .camera-inline-btn:disabled { opacity: 0.3; cursor: not-allowed; }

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
      `}</style>
    </div>
  );
}
