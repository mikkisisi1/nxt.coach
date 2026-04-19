import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import henryPhoto from "@/assets/henry.jpg";
import lindaPhoto from "@/assets/linda.jpg";
import {
  Code2, Sigma, Atom, FlaskConical, Dna, Languages,
  Landmark, BookOpen, TrendingUp, Scale, LogOut,
} from "lucide-react";

const ICONS = {
  Code2, Sigma, Atom, FlaskConical, Dna, Languages, Landmark, BookOpen, TrendingUp, Scale,
};

export default function SubjectsPage() {
  const [subjects, setSubjects] = useState([]);
  const [selectedSubject, setSelectedSubject] = useState(null);
  const { user, updatePrefs, logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    api.get("/subjects").then(({ data }) => setSubjects(data.subjects || []));
  }, []);

  const selectSubject = (id) => setSelectedSubject(id);

  const startWithMentor = async (voice) => {
    if (!selectedSubject) return;
    await updatePrefs({ selected_subject: selectedSubject, selected_voice: voice });
    navigate("/chat");
  };

  const selectedSubjectObj = subjects.find((s) => s.id === selectedSubject);

  const mentors = [
    { id: "male", name: "Проф. Генри", subtitle: "STEM · структурный, сфокусированный", photo: henryPhoto },
    { id: "female", name: "Проф. Линда", subtitle: "Гуманитарные · тёплая, поддерживающая", photo: lindaPhoto },
  ];

  return (
    <div className="min-h-screen">
      <nav className="px-6 lg:px-12 py-6 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center nxt-gold-gradient" style={{ boxShadow: "0 0 24px rgba(232,160,32,.35)" }}>
            <span style={{ color: "#120800", fontWeight: 800, fontSize: 16 }}>N</span>
          </div>
          <div style={{ fontWeight: 700, letterSpacing: ".18em", fontSize: 13 }}>NXT.COACH</div>
        </Link>
        <div className="flex items-center gap-3 text-sm">
          <span className="hidden sm:block text-white/50">{user?.name}</span>
          <button onClick={logout} className="nxt-dark-btn rounded-full px-4 py-2 flex items-center gap-1.5" data-testid="logout-btn">
            <LogOut size={14} /> Выйти
          </button>
        </div>
      </nav>

      <div className="max-w-5xl mx-auto px-6 py-6 md:py-10">
        <div className="text-center mb-10">
          <div className="text-[11px] uppercase tracking-[0.2em] nxt-amber font-semibold mb-3">ВЫБЕРИ ПРЕДМЕТ И ПРЕПОДАВАТЕЛЯ</div>
          <h1 className="text-3xl md:text-5xl font-bold tracking-tight mb-3">
            Что будем <span className="nxt-gold-text">изучать</span>?
          </h1>
          <p className="text-white/55 text-sm md:text-base">
            Выбери предмет → нажми на преподавателя → начнётся занятие.
          </p>
        </div>

        {/* SUBJECTS GRID */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 md:gap-4 mb-12">
          {subjects.map((s) => {
            const Icon = ICONS[s.icon] || BookOpen;
            const active = selectedSubject === s.id;
            return (
              <button
                key={s.id}
                onClick={() => selectSubject(s.id)}
                data-testid={`subject-card-${s.id}`}
                className="nxt-glass-card p-5 flex flex-col items-center text-center gap-3 transition-all duration-200 hover:-translate-y-1"
                style={{
                  borderColor: active ? "rgba(250,200,64,.6)" : undefined,
                  boxShadow: active
                    ? "0 0 0 1px rgba(250,200,64,.4), 0 12px 36px rgba(200,120,0,.35), 0 0 40px rgba(232,160,32,.25)"
                    : undefined,
                }}
              >
                <div
                  className="w-12 h-12 rounded-xl flex items-center justify-center"
                  style={{
                    background: active ? "linear-gradient(180deg, #fac840, #e09010)" : "rgba(232,160,32,.08)",
                    border: active ? "1px solid rgba(250,200,64,.5)" : "1px solid rgba(232,160,32,.18)",
                  }}
                >
                  <Icon size={22} color={active ? "#120800" : "#e8a020"} strokeWidth={2} />
                </div>
                <div className={`text-sm font-semibold ${active ? "text-white" : "text-white/80"}`}>
                  {s.name}
                </div>
              </button>
            );
          })}
        </div>

        {/* MENTORS — appear after subject is picked */}
        {selectedSubjectObj && (
          <div data-testid="mentor-section" className="animate-in">
            <div className="text-center mb-8">
              <div className="text-[11px] uppercase tracking-[0.2em] text-white/40 font-semibold mb-2">ПРЕДМЕТ</div>
              <div className="text-xl md:text-2xl font-semibold">
                <span className="nxt-gold-text">{selectedSubjectObj.name}</span>
              </div>
              <div className="text-xs text-white/50 mt-3">Нажми на преподавателя — сразу начнётся занятие</div>
            </div>

            <div className="grid sm:grid-cols-2 gap-5 max-w-3xl mx-auto">
              {mentors.map((m) => (
                <button
                  key={m.id}
                  onClick={() => startWithMentor(m.id)}
                  data-testid={`mentor-avatar-${m.id}`}
                  className="nxt-glass-card overflow-hidden text-left group relative transition-all duration-200 hover:-translate-y-2 cursor-pointer"
                  style={{ padding: 0 }}
                >
                  <div className="relative h-64 overflow-hidden">
                    <img
                      src={m.photo}
                      alt={m.name}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      style={{ objectPosition: "center 10%", filter: "brightness(.92) contrast(1.05)" }}
                    />
                    <div className="absolute inset-0" style={{ background: "linear-gradient(0deg, rgba(10,8,4,.96) 0%, transparent 55%)" }} />
                    <div className="absolute top-4 right-4 flex items-center gap-1.5 px-2.5 py-1 rounded-full" style={{ background: "rgba(0,0,0,.45)", backdropFilter: "blur(10px)", border: "1px solid rgba(255,255,255,.1)" }}>
                      <div className="live-dot live-dot-anim" style={{ background: "#22c55e", boxShadow: "0 0 6px #22c55e" }} />
                      <span className="text-[9px] uppercase tracking-widest text-white/80 font-semibold">Онлайн</span>
                    </div>
                  </div>
                  <div className="p-5 pt-3">
                    <div className="text-xl font-bold mb-1">{m.name}</div>
                    <div className="text-xs nxt-amber mb-3">{m.subtitle}</div>
                    <div
                      className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider nxt-gold-text opacity-90 group-hover:opacity-100 transition"
                    >
                      Начать занятие <span style={{ transition: "transform .2s" }} className="group-hover:translate-x-1 inline-block">→</span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <style>{`
        .animate-in {
          animation: slideUp .35s ease;
        }
        @keyframes slideUp {
          from { opacity: 0; transform: translateY(12px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
