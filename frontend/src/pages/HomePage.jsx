import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "@/lib/api";
import henryPhoto from "@/assets/henry.jpg";
import lindaPhoto from "@/assets/linda.jpg";
import {
  Code2, Sigma, Atom, FlaskConical, Dna, Languages,
  Landmark, BookOpen, TrendingUp, Scale, Search, X, Check, ArrowRight,
} from "lucide-react";

const ICONS = {
  Code2, Sigma, Atom, FlaskConical, Dna, Languages, Landmark, BookOpen, TrendingUp, Scale,
};

// 10 предметов → распределены по 5 вариантам карточек
const VARIANT_PATTERN = [
  "neutral", "amber",   "neutral", "violet",  "green",
  "neutral", "amber",   "black",   "neutral", "violet",
];

export default function HomePage() {
  const [subjects, setSubjects] = useState([]);
  const [subject, setSubject] = useState(null); // {id, name}
  const [voice, setVoice] = useState(null);     // "male" | "female"
  const [filterOpen, setFilterOpen] = useState(false);
  const [search, setSearch] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    api.get("/subjects").then(({ data }) => setSubjects(data.subjects || []));
  }, []);

  const visibleSubjects = subjects.filter((s) =>
    search ? s.name.toLowerCase().includes(search.toLowerCase()) : true
  );

  const bothSelected = subject && voice;

  const start = () => {
    if (!bothSelected) return;
    localStorage.setItem("nxt_subject", subject.id);
    localStorage.setItem("nxt_voice", voice);
    navigate(`/chat?subject=${subject.id}&voice=${voice}`);
  };

  const mentors = [
    { id: "male", name: "Проф. Генри", subtitle: "STEM · структурный, сфокусированный", photo: henryPhoto },
    { id: "female", name: "Проф. Линда", subtitle: "Гуманитарные · тёплая, поддерживающая", photo: lindaPhoto },
  ];

  return (
    <div className="nxt-grain" style={{ height: "100vh", overflow: "hidden", position: "relative" }}>
      {/* ─── TOP BAR ─── */}
      <nav
        style={{
          position: "absolute", top: 0, left: 0, right: 0, zIndex: 10,
          display: "flex", alignItems: "center", justifyContent: "space-between",
          padding: "18px clamp(16px, 3vw, 40px)",
        }}
      >
        <div className="nxt-topbar-pill" data-testid="nav-logo">
          <div
            style={{
              width: 26, height: 26, borderRadius: 7,
              background: "linear-gradient(135deg, #F2A95C, #E08232)",
              display: "flex", alignItems: "center", justifyContent: "center",
              fontWeight: 800, fontSize: 13, color: "#120800",
            }}
          >N</div>
          NXT.COACH
        </div>

        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <button
            className="nxt-icon-pill"
            onClick={() => setFilterOpen(!filterOpen)}
            data-testid="nav-search-btn"
            aria-label="Поиск"
          >
            <Search size={16} color="#111" strokeWidth={2.2} />
          </button>
          {bothSelected && (
            <button
              className="nxt-topbar-pill"
              onClick={start}
              data-testid="start-cta-btn"
              style={{ background: "#0E0E0E" }}
            >
              Начать занятие <ArrowRight size={14} />
            </button>
          )}
        </div>
      </nav>

      {/* ─── MAIN ─── */}
      <main
        style={{
          height: "100vh",
          display: "flex", flexDirection: "column", justifyContent: "center",
          padding: "80px clamp(24px, 4vw, 56px) 32px",
          position: "relative", zIndex: 2,
          gap: "clamp(22px, 3vh, 38px)",
        }}
      >
        {/* Hero title (compact) */}
        <div style={{ textAlign: "center" }}>
          <h1
            className="nxt-display"
            data-testid="home-h1"
            style={{ fontSize: "clamp(32px, 4.2vw, 56px)", lineHeight: 1 }}
          >
            Выбери <span style={{ color: "#6B5FFF" }}>профессора</span> и предмет
          </h1>
          <p className="nxt-label-sm" style={{ marginTop: 6, fontSize: 13 }}>
            {voice && subject
              ? "Готово — жми «Начать занятие»"
              : voice && !subject
              ? "Теперь выбери предмет ↓"
              : subject && !voice
              ? "Теперь выбери преподавателя ↑"
              : "1. Нажми на фото преподавателя     2. Выбери предмет"}
          </p>
        </div>

        {/* ─── PROFESSOR ROW (2 BIG CARDS) ─── */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "clamp(20px, 2.4vw, 32px)",
            width: "min(100%, 1240px)",
            margin: "0 auto",
            flexShrink: 0,
          }}
          className="mentor-row"
        >
          {mentors.map((m) => {
            const active = voice === m.id;
            return (
              <button
                key={m.id}
                onClick={() => setVoice(m.id)}
                data-testid={`mentor-select-${m.id}`}
                className="mentor-card"
                style={{
                  padding: 0,
                  textAlign: "left",
                  borderColor: active ? "#6B5FFF" : undefined,
                  boxShadow: active
                    ? "0 4px 10px rgba(40,20,120,.25), 0 18px 44px rgba(90,70,230,.38), 0 38px 80px rgba(90,70,230,.28), 0 0 32px 10px rgba(138,123,255,.65), 0 0 80px 24px rgba(138,123,255,.35), inset 1.5px 1.5px 0 rgba(220,215,255,.55)"
                    : undefined,
                  height: "clamp(190px, 30vh, 260px)",
                  display: "flex",
                  flexDirection: "row",
                }}
              >
                <div style={{ position: "relative", width: "50%", minWidth: 120, overflow: "hidden" }}>
                  <img
                    src={m.photo}
                    alt={m.name}
                    style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "center 10%" }}
                  />
                  {active && (
                    <div className="nxt-check" style={{ top: 12, right: 12 }}>
                      <Check size={14} strokeWidth={3} />
                    </div>
                  )}
                </div>
                <div style={{ flex: 1, padding: "clamp(14px, 2vw, 26px)", display: "flex", flexDirection: "column", justifyContent: "center" }}>
                  <div
                    style={{
                      fontSize: 10, letterSpacing: ".18em", textTransform: "uppercase",
                      fontWeight: 700, color: active ? "#6B5FFF" : "#7A7266", marginBottom: 6,
                    }}
                  >
                    {active ? "✓ ВЫБРАН" : "ИИ-МЕНТОР"}
                  </div>
                  <div className="nxt-display" style={{ fontSize: "clamp(22px, 2.6vw, 34px)", color: "#111", lineHeight: 1.05 }}>
                    {m.name}
                  </div>
                  <div className="nxt-label-sm" style={{ marginTop: 8, fontSize: 12 }}>{m.subtitle}</div>
                  <div style={{ marginTop: 12, display: "flex", alignItems: "center", gap: 6 }}>
                    <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#22c55e", boxShadow: "0 0 8px #22c55e" }} />
                    <span style={{ fontSize: 10, letterSpacing: ".15em", textTransform: "uppercase", fontWeight: 600, color: "#7A7266" }}>
                      Онлайн
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* ─── SUBJECT GRID 5×2 ─── */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(5, minmax(0, 1fr))",
            gap: "clamp(14px, 1.8vw, 22px)",
            width: "min(100%, 1240px)",
            margin: "0 auto",
          }}
          className="subjects-grid"
        >
          {visibleSubjects.map((s, idx) => {
            const Icon = ICONS[s.icon] || BookOpen;
            const active = subject?.id === s.id;
            const variant = VARIANT_PATTERN[idx % VARIANT_PATTERN.length];

            const iconColor =
              active ? "#fff" :
              variant === "amber" ? "#2a1a08" :
              variant === "violet" ? "#fff" :
              variant === "black" ? "#22E07A" :
              variant === "green" ? "#22E07A" :
              "#111";

            const activeVariant = active ? "violet" : variant;

            return (
              <button
                key={s.id}
                onClick={() => setSubject(s)}
                data-testid={`subject-card-${s.id}`}
                className={`nxt-card nxt-card--${activeVariant}`}
                style={{
                  aspectRatio: "1.05 / 1",
                  minHeight: 0,
                }}
              >
                {active && (
                  <div className="nxt-check">
                    <Check size={13} strokeWidth={3} />
                  </div>
                )}
                <Icon size={24} color={iconColor} strokeWidth={2} />
                <div>
                  <div className="nxt-label" style={{ fontWeight: 600, fontSize: "clamp(12px, 1.1vw, 15px)" }}>
                    {s.name}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Footer mode badge */}
        <div style={{ textAlign: "center" }}>
          <span className="nxt-label-sm" data-testid="home-mode-badge" style={{ letterSpacing: ".2em", textTransform: "uppercase", fontSize: 10 }}>
            ТЕСТОВЫЙ РЕЖИМ · БЕЗ РЕГИСТРАЦИИ
          </span>
        </div>
      </main>

      {/* ─── FILTER / SEARCH PANEL ─── */}
      {filterOpen && (
        <div className="nxt-overlay" onClick={() => setFilterOpen(false)} data-testid="filter-modal">
          <div
            className="nxt-modal"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: 460 }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <div className="nxt-display" style={{ fontSize: 28 }}>Поиск предмета</div>
              <button onClick={() => setFilterOpen(false)} className="nxt-icon-pill" aria-label="Закрыть">
                <X size={16} />
              </button>
            </div>
            <input
              autoFocus
              type="text"
              placeholder="Математика, физика, английский…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="chat-input"
              data-testid="search-input"
              style={{ width: "100%" }}
            />
            <div style={{ marginTop: 14, display: "flex", flexWrap: "wrap", gap: 6 }}>
              {subjects.slice(0, 6).map((s) => (
                <button
                  key={s.id}
                  onClick={() => { setSearch(s.name); }}
                  style={{
                    padding: "6px 12px", borderRadius: 999,
                    background: "#FBF8F3", border: "1px solid rgba(120,100,70,0.14)",
                    fontSize: 12, color: "#111", cursor: "pointer",
                  }}
                >{s.name}</button>
              ))}
            </div>
            <div style={{ marginTop: 20, display: "flex", gap: 8, justifyContent: "flex-end" }}>
              <button
                onClick={() => { setSearch(""); }}
                className="nxt-topbar-pill"
                style={{ background: "#FBF8F3", color: "#111", border: "1px solid rgba(120,100,70,0.14)" }}
              >
                Сбросить
              </button>
              <button
                onClick={() => setFilterOpen(false)}
                className="nxt-topbar-pill"
                data-testid="filter-apply-btn"
              >
                <Check size={14} /> Готово
              </button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @media (max-width: 900px) {
          .mentor-row { grid-template-columns: 1fr 1fr !important; }
          .subjects-grid { grid-template-columns: repeat(3, minmax(0,1fr)) !important; }
        }
        @media (max-width: 640px) {
          .mentor-row { grid-template-columns: 1fr !important; }
          .subjects-grid { grid-template-columns: repeat(2, minmax(0,1fr)) !important; }
        }
      `}</style>
    </div>
  );
}
