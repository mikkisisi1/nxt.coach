import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { api, API } from "@/lib/api";
import henryPhoto from "@/assets/henry.jpg";
import lindaPhoto from "@/assets/linda.jpg";
import { Menu, NotebookPen, Mic, Send, X, ArrowLeft } from "lucide-react";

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
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState("");

  const [menuOpen, setMenuOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);

  const ttsEnabled = true;
  const ttsProvider = "openai";

  const messagesEndRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const currentAudioRef = useRef(null);

  const subject = params.get("subject") || localStorage.getItem("nxt_subject") || null;
  const voice = params.get("voice") || localStorage.getItem("nxt_voice") || "male";
  const mentorName = voice === "female" ? "Линда" : "Генри";
  const mentorFullName = voice === "female" ? "Проф. Линда" : "Проф. Генри";
  const mentorPhoto = voice === "female" ? lindaPhoto : henryPhoto;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  useEffect(() => {
    if (!subject) navigate("/");
  }, [subject, navigate]);

  const playTTS = async (text) => {
    if (!ttsEnabled) return;
    try {
      currentAudioRef.current?.pause();
      const resp = await fetch(`${API}/tts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: text.slice(0, 1000),
          voice,
          language: "ru",
          session_id: sessionId,
          provider: ttsProvider,
        }),
      });
      if (!resp.ok) return;
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      currentAudioRef.current = audio;
      audio.play().catch(() => {});
    } catch {
      /* silent */
    }
  };

  const send = async (text) => {
    const msg = (text ?? input).trim();
    if (!msg || sending) return;
    setError("");
    setInput("");
    setSending(true);
    setMessages((m) => [...m, { role: "user", content: msg, ts: new Date().toISOString() }]);

    try {
      const { data } = await api.post("/chat", {
        message: msg,
        session_id: sessionId,
        subject,
        voice,
        language: "ru",
      });
      setMessages((m) => [...m, { role: "assistant", content: data.message, ts: new Date().toISOString() }]);
      playTTS(data.message);
    } catch (e) {
      const detail = e?.response?.data?.detail || "Ошибка отправки. Попробуй ещё раз.";
      setError(detail);
      setMessages((m) => [...m, { role: "system", content: detail }]);
    } finally {
      setSending(false);
    }
  };

  const startRecording = async () => {
    setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      mediaRecorderRef.current = mr;
      audioChunksRef.current = [];
      mr.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };
      mr.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        const fd = new FormData();
        fd.append("audio", blob, "voice.webm");
        fd.append("language", "ru");
        fd.append("session_id", sessionId);
        try {
          const resp = await fetch(`${API}/stt`, { method: "POST", body: fd });
          const data = await resp.json();
          if (resp.ok && data.text) {
            send(data.text);
          } else {
            setError(data.detail || "STT не распознал голос.");
          }
        } catch {
          setError("Не удалось отправить аудио.");
        }
      };
      mr.start();
      setRecording(true);
    } catch {
      setError("Нет доступа к микрофону.");
    }
  };

  const stopRecording = () => {
    mediaRecorderRef.current?.stop();
    setRecording(false);
  };

  // Notes = only assistant messages concatenated
  const notesText = messages
    .filter((m) => m.role === "assistant")
    .map((m, i) => `${i + 1}. ${m.content}`)
    .join("\n\n");

  return (
    <div className="chat-shell nxt-grain" style={{ position: "relative" }}>
      {/* ─── HEADER ─── */}
      <header
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "14px clamp(16px, 3vw, 32px)",
          background: "rgba(251,248,243,0.82)",
          backdropFilter: "blur(14px)",
          borderBottom: "1px solid rgba(120,100,70,0.14)",
          zIndex: 5,
          position: "relative",
        }}
      >
        {/* LEFT: burger + avatar + name */}
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <button
            onClick={() => setMenuOpen(true)}
            className="nxt-icon-pill"
            aria-label="Меню"
            data-testid="chat-menu-btn"
          >
            <Menu size={18} color="#111" strokeWidth={2.2} />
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
                  border: "2px solid #FBF8F3",
                  boxShadow: "0 6px 18px rgba(90,60,30,0.22), 0 0 0 1px rgba(120,100,70,0.2)",
                }}
              />
              <span style={{
                position: "absolute", bottom: 0, right: 0,
                width: 11, height: 11, borderRadius: "50%",
                background: "#22c55e", boxShadow: "0 0 6px #22c55e",
                border: "2px solid #FBF8F3",
              }} />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: 15, color: "#111", lineHeight: 1.1 }} data-testid="chat-mentor-name">
                {mentorFullName}
              </div>
              <div className="nxt-label-sm" style={{ fontSize: 11 }}>
                {SUBJECTS_MAP[subject] || "—"}
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT: notebook */}
        <button
          onClick={() => setNotesOpen(true)}
          className="nxt-icon-pill"
          aria-label="Записи"
          data-testid="chat-notes-btn"
          style={{ position: "relative" }}
        >
          <NotebookPen size={18} color="#111" strokeWidth={2.2} />
          {messages.filter((m) => m.role === "assistant").length > 0 && (
            <span style={{
              position: "absolute", top: -4, right: -4,
              background: "#6B5FFF", color: "#fff",
              borderRadius: 999, fontSize: 9, fontWeight: 700,
              padding: "2px 6px", minWidth: 18, textAlign: "center",
              boxShadow: "0 2px 6px rgba(107,95,255,0.4)",
            }}>
              {messages.filter((m) => m.role === "assistant").length}
            </span>
          )}
        </button>
      </header>

      {/* ─── MESSAGES ─── */}
      <main
        className="nxt-scroll"
        style={{
          overflowY: "auto",
          padding: "20px clamp(16px, 3vw, 32px)",
          display: "flex", flexDirection: "column", gap: 12,
          position: "relative",
        }}
      >
        {messages.length === 0 && (
          <div style={{ textAlign: "center", margin: "auto", maxWidth: 480 }} data-testid="chat-empty">
            <img
              src={mentorPhoto}
              alt={mentorFullName}
              style={{
                width: 104, height: 104, borderRadius: "50%",
                objectFit: "cover", objectPosition: "center 10%",
                boxShadow: "0 12px 40px rgba(90,60,30,0.22)",
                border: "3px solid #FBF8F3",
                margin: "0 auto 16px",
              }}
            />
            <div className="nxt-display" style={{ fontSize: 28, color: "#111" }}>
              Привет! Я {mentorName}.
            </div>
            <p className="nxt-label-sm" style={{ marginTop: 6, fontSize: 14 }}>
              Сегодня у нас <span style={{ color: "#6B5FFF", fontWeight: 600 }}>{SUBJECTS_MAP[subject]}</span>.<br/>
              Напиши или скажи голосом — с чего начнём?
            </p>
            <div style={{ marginTop: 18, display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "center" }}>
              {["Объясни основы", "Проверь моё решение", "Дай задачу"].map((q) => (
                <button
                  key={q}
                  onClick={() => send(q)}
                  data-testid={`quick-${q.slice(0, 6)}`}
                  style={{
                    padding: "8px 16px", borderRadius: 999,
                    background: "#FBF8F3", border: "1px solid rgba(120,100,70,0.18)",
                    fontSize: 13, color: "#111", cursor: "pointer",
                    boxShadow: "var(--sh-soft)",
                  }}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m, i) => (
          <div
            key={i}
            style={{
              display: "flex",
              justifyContent: m.role === "user" ? "flex-end" : "flex-start",
              alignItems: "flex-end",
              gap: 8,
            }}
          >
            {m.role === "assistant" && (
              <img
                src={mentorPhoto}
                alt=""
                style={{
                  width: 28, height: 28, borderRadius: "50%",
                  objectFit: "cover", objectPosition: "center 10%",
                  border: "2px solid #FBF8F3",
                  flexShrink: 0,
                }}
              />
            )}
            <div
              className={
                m.role === "user" ? "chat-bubble-user" :
                m.role === "system" ? "chat-bubble-sys" :
                "chat-bubble-ai"
              }
              data-testid={`chat-msg-${m.role}`}
            >
              {m.content}
            </div>
          </div>
        ))}

        {sending && (
          <div style={{ display: "flex", justifyContent: "flex-start", alignItems: "flex-end", gap: 8 }}>
            <img
              src={mentorPhoto}
              alt=""
              style={{ width: 28, height: 28, borderRadius: "50%", objectFit: "cover", objectPosition: "center 10%", border: "2px solid #FBF8F3", flexShrink: 0 }}
            />
            <div className="chat-bubble-ai">
              <div className="chat-typing"><span/><span/><span/></div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </main>

      {/* ─── INPUT BAR ─── */}
      <div className="chat-input-bar">
        {error && (
          <div className="nxt-label-sm" style={{ color: "#7a1f1f", marginBottom: 6, textAlign: "center", fontSize: 12 }} data-testid="chat-error">
            {error}
          </div>
        )}
        <form
          onSubmit={(e) => { e.preventDefault(); send(); }}
          style={{
            display: "flex", alignItems: "center", gap: 10,
            maxWidth: 920, margin: "0 auto",
          }}
        >
          <button
            type="button"
            onClick={recording ? stopRecording : startRecording}
            disabled={sending}
            className={`chat-mic-btn ${recording ? "recording" : ""}`}
            aria-label={recording ? "Остановить запись" : "Голосовой ввод"}
            data-testid="chat-mic-btn"
          >
            <Mic size={20} />
          </button>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={recording ? "Говори…" : "Напиши или нажми микрофон…"}
            disabled={sending || recording}
            className="chat-input"
            data-testid="chat-input"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="chat-send-btn"
            aria-label="Отправить"
            data-testid="chat-send-btn"
          >
            <Send size={18} />
          </button>
        </form>
      </div>

      {/* ─── BURGER MENU MODAL ─── */}
      {menuOpen && (
        <div className="nxt-overlay" onClick={() => setMenuOpen(false)} data-testid="menu-modal">
          <div className="nxt-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 420 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
              <div className="nxt-display" style={{ fontSize: 26 }}>Меню</div>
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
                danger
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
                <div className="nxt-label-sm" style={{ letterSpacing: ".18em", textTransform: "uppercase", fontSize: 10, fontWeight: 700 }}>ЗАПИСИ {mentorName.toUpperCase()}</div>
                <div className="nxt-display" style={{ fontSize: 26, color: "#111", marginTop: 2 }}>
                  Записи занятия
                </div>
              </div>
              <button onClick={() => setNotesOpen(false)} className="nxt-icon-pill" aria-label="Закрыть">
                <X size={16} />
              </button>
            </div>
            <div
              className="nxt-scroll"
              style={{
                maxHeight: "55vh", overflowY: "auto",
                background: "#fff",
                padding: 18,
                borderRadius: 14,
                border: "1px solid rgba(120,100,70,0.14)",
                fontSize: 13,
                lineHeight: 1.6,
                color: "#111",
                whiteSpace: "pre-wrap",
              }}
              data-testid="notes-content"
            >
              {notesText || <span style={{ color: "#7A7266" }}>Пока пусто. Начни занятие — здесь появятся все ответы профессора в виде конспекта.</span>}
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
    </div>
  );
}

function MenuRow({ icon, label, onClick, testId, danger }) {
  return (
    <button
      onClick={onClick}
      data-testid={testId}
      style={{
        display: "flex", alignItems: "center", gap: 12,
        padding: "14px 16px",
        background: "#fff",
        border: "1px solid rgba(120,100,70,0.14)",
        borderRadius: 14,
        cursor: "pointer",
        fontFamily: "Inter, sans-serif",
        fontSize: 14, fontWeight: 500,
        color: danger ? "#7a1f1f" : "#111",
        textAlign: "left",
        transition: "transform .15s, box-shadow .2s",
      }}
      onMouseDown={(e) => e.currentTarget.style.transform = "scale(0.98)"}
      onMouseUp={(e) => e.currentTarget.style.transform = ""}
    >
      <span style={{ color: danger ? "#7a1f1f" : "#111", display: "flex" }}>{icon}</span>
      {label}
    </button>
  );
}
