import { useEffect, useRef, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { api, API } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import henryPhoto from "@/assets/henry.jpg";
import lindaPhoto from "@/assets/linda.jpg";
import { ArrowLeft, Send, Mic, Volume2, VolumeX, BookOpen, Settings2 } from "lucide-react";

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
  const { user, logout, reload } = useAuth();
  const navigate = useNavigate();
  const [sessionId] = useState(() => genSessionId());
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [recording, setRecording] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [ttsProvider, setTtsProvider] = useState("openai"); // "openai" | "mimo"
  const [error, setError] = useState("");
  const [needsTariff, setNeedsTariff] = useState(false);

  const messagesEndRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const currentAudioRef = useRef(null);

  const voice = user?.selected_voice || "male";
  const subject = user?.selected_subject || null;
  const mentorName = voice === "female" ? "Проф. Линда" : "Проф. Генри";
  const mentorPhoto = voice === "female" ? lindaPhoto : henryPhoto;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (!subject) {
      navigate("/subjects");
    }
  }, [subject, navigate]);

  const playTTS = async (text) => {
    if (!ttsEnabled) return;
    try {
      currentAudioRef.current?.pause();
      const token = localStorage.getItem("nxt_token");
      const resp = await fetch(`${API}/tts`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ text: text.slice(0, 1000), voice, language: "ru", session_id: sessionId, provider: ttsProvider }),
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
    const userMsg = { role: "user", content: msg, ts: new Date().toISOString() };
    setMessages((m) => [...m, userMsg]);

    try {
      const { data } = await api.post("/chat", {
        message: msg,
        session_id: sessionId,
        subject,
        voice,
        language: "ru",
      });

      if (data.needs_tariff) setNeedsTariff(true);
      const aiMsg = { role: "assistant", content: data.message, ts: new Date().toISOString() };
      setMessages((m) => [...m, aiMsg]);
      playTTS(data.message);
      reload();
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
          const token = localStorage.getItem("nxt_token");
          const resp = await fetch(`${API}/stt`, {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` },
            body: fd,
          });
          const data = await resp.json();
          if (resp.ok && data.text) {
            send(data.text);
          } else {
            setError(data.detail || "STT не распознал голос.");
          }
        } catch (e) {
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

  const freeUsed = user?.free_messages_count || 0;
  const freeLimit = 12;

  return (
    <div className="min-h-screen flex flex-col">
      <nav className="px-4 md:px-10 py-4 flex items-center justify-between border-b" style={{borderColor:"rgba(232,160,32,.12)", background:"rgba(10,8,4,.7)", backdropFilter:"blur(18px)"}}>
        <div className="flex items-center gap-3">
          <Link to="/subjects" className="nxt-dark-btn w-9 h-9 rounded-full flex items-center justify-center" data-testid="chat-back-btn">
            <ArrowLeft size={16}/>
          </Link>
          <img src={mentorPhoto} alt={mentorName} className="w-10 h-10 rounded-full object-cover" style={{objectPosition:"center 10%", border:"1px solid rgba(232,160,32,.3)"}}/>
          <div>
            <div className="text-sm font-semibold flex items-center gap-2">
              {mentorName}
              <span className="live-dot live-dot-anim" style={{width:6, height:6, borderRadius:"50%", background:"#22c55e", boxShadow:"0 0 6px #22c55e"}}/>
            </div>
            <div className="text-[11px] text-white/50 flex items-center gap-1">
              <BookOpen size={10}/> {SUBJECTS_MAP[subject] || "—"}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setTtsProvider(ttsProvider === "openai" ? "mimo" : "openai")}
            className="nxt-dark-btn rounded-full px-3 py-2 text-[10px] uppercase tracking-wider font-semibold hidden md:flex items-center gap-1.5"
            title={`Провайдер TTS: ${ttsProvider === "openai" ? "OpenAI (раздельные голоса)" : "Xiaomi MiMo (единый голос)"}`}
            data-testid="chat-tts-provider"
          >
            {ttsProvider === "openai" ? "OpenAI" : "MiMo"}
          </button>
          <button
            onClick={() => setTtsEnabled(!ttsEnabled)}
            className="nxt-dark-btn w-9 h-9 rounded-full flex items-center justify-center"
            title={ttsEnabled ? "Выключить озвучку" : "Включить озвучку"}
            data-testid="chat-tts-toggle"
          >
            {ttsEnabled ? <Volume2 size={16}/> : <VolumeX size={16}/>}
          </button>
          <button
            onClick={() => navigate("/subjects")}
            className="nxt-dark-btn rounded-full px-3 py-2 text-xs hidden sm:flex items-center gap-1.5"
            data-testid="chat-settings-btn"
          >
            <Settings2 size={13}/> Настройки
          </button>
        </div>
      </nav>

      {/* Free counter bar */}
      {user && (
        <div className="px-4 md:px-10 py-2 border-b text-[11px] text-white/50 flex items-center justify-between" style={{borderColor:"rgba(232,160,32,.08)"}}>
          <div>
            {freeUsed < freeLimit ? (
              <>Бесплатных сообщений: <span className="nxt-amber font-semibold">{Math.max(0, freeLimit - freeUsed)}</span> / {freeLimit}</>
            ) : (
              <>Минут осталось: <span className="nxt-amber font-semibold">{user?.minutes_left || 0}</span></>
            )}
          </div>
          {needsTariff && (
            <button onClick={() => navigate("/pricing")} className="nxt-amber hover:underline" data-testid="chat-upgrade-link">
              Выбрать тариф →
            </button>
          )}
        </div>
      )}

      {/* MESSAGES */}
      <div className="flex-1 overflow-y-auto px-4 md:px-10 py-6">
        <div className="max-w-3xl mx-auto flex flex-col gap-4">
          {messages.length === 0 && (
            <div className="text-center py-14" data-testid="chat-empty-state">
              <img src={mentorPhoto} alt={mentorName} className="w-24 h-24 rounded-full mx-auto mb-4 object-cover" style={{objectPosition:"center 10%", border:"2px solid rgba(232,160,32,.3)", boxShadow:"0 0 40px rgba(232,160,32,.2)"}}/>
              <h2 className="text-2xl font-bold mb-2">Привет! Я {mentorName.replace("Проф. ","")}</h2>
              <p className="text-white/55 text-sm max-w-md mx-auto">
                Предмет: <span className="nxt-amber">{SUBJECTS_MAP[subject]}</span><br/>
                Напиши или скажи, с чего начнём — темы, задачи, вопросы.
              </p>
              <div className="mt-6 flex flex-wrap gap-2 justify-center max-w-lg mx-auto">
                {[
                  "Объясни основы",
                  "Проверь моё решение",
                  "Дай задачу на отработку",
                ].map((q) => (
                  <button
                    key={q}
                    onClick={() => send(q)}
                    className="nxt-dark-btn rounded-full px-4 py-2 text-xs"
                    data-testid={`quick-prompt-${q.slice(0, 10)}`}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m, i) => (
            <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
              <div
                className={`max-w-[85%] md:max-w-[70%] px-4 py-3 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap ${
                  m.role === "user"
                    ? "text-[#120800] font-medium"
                    : m.role === "system"
                    ? "text-red-200 bg-red-950/40 border border-red-900/50"
                    : "text-white/90"
                }`}
                style={
                  m.role === "user"
                    ? { background: "linear-gradient(180deg, #fac840 0%, #e09010 100%)", borderBottomRightRadius: 6, boxShadow:"0 8px 22px rgba(200,120,0,.3)" }
                    : m.role === "assistant"
                    ? { background: "linear-gradient(160deg, rgba(28,22,10,.9), rgba(14,11,5,.95))", border: "1px solid rgba(232,160,32,.12)", borderBottomLeftRadius: 6, boxShadow:"0 6px 18px rgba(0,0,0,.4)" }
                    : {}
                }
                data-testid={`chat-message-${m.role}`}
              >
                {m.content}
              </div>
            </div>
          ))}

          {sending && (
            <div className="flex justify-start">
              <div className="px-4 py-3 rounded-2xl" style={{ background: "linear-gradient(160deg, rgba(28,22,10,.9), rgba(14,11,5,.95))", border: "1px solid rgba(232,160,32,.12)", borderBottomLeftRadius: 6 }}>
                <span className="typing-dot"/><span className="typing-dot"/><span className="typing-dot"/>
              </div>
            </div>
          )}
          <div ref={messagesEndRef}/>
        </div>
      </div>

      {/* INPUT */}
      <div className="border-t px-4 md:px-10 py-4" style={{borderColor:"rgba(232,160,32,.12)", background:"rgba(10,8,4,.8)", backdropFilter:"blur(16px)"}}>
        <div className="max-w-3xl mx-auto">
          {error && (
            <div className="text-xs text-red-300 mb-2" data-testid="chat-error">{error}</div>
          )}
          <div className="flex items-center gap-2">
            <button
              onClick={recording ? stopRecording : startRecording}
              disabled={sending}
              className={`w-12 h-12 rounded-full flex items-center justify-center transition-all flex-shrink-0 ${recording ? "nxt-gold-btn" : "nxt-dark-btn"}`}
              title={recording ? "Остановить запись" : "Голосовой ввод"}
              data-testid="chat-mic-btn"
              style={recording ? { animation: "livePulse 1.2s ease-in-out infinite" } : {}}
            >
              <Mic size={18}/>
            </button>
            <form
              onSubmit={(e) => { e.preventDefault(); send(); }}
              className="flex-1 flex items-center gap-2"
            >
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={recording ? "Говори…" : "Напиши вопрос или задачу…"}
                disabled={sending || recording}
                className="nxt-input flex-1"
                data-testid="chat-input"
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                className="nxt-gold-btn w-12 h-12 rounded-full flex items-center justify-center flex-shrink-0"
                data-testid="chat-send-btn"
              >
                <Send size={16}/>
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
