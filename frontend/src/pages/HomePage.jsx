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

// 10 предметов распределены между 5 вариантами
const VARIANT_PATTERN = [
  "neutral", "amber",
  "violet",  "black",
  "green",   "neutral",
  "amber",   "violet",
  "neutral", "black",
];

export default function HomePage() {
  const [subjects, setSubjects] = useState([]);
  const [subject, setSubject] = useState(null);
  const [voice, setVoice] = useState(null);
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
    { id: "male", name: "Проф. Генри", subtitle: "STEM · структурный", photo: henryPhoto },
    { id: "female", name: "Проф. Линда", subtitle: "Гуманитарные · тёплая", photo: lindaPhoto },
  ];

  return (
    <div className="nxt-grain home-mobile" style={{ minHeight: "100vh", position: "relative" }}>
      {/* ─── TOP BAR ─── */}
      <nav className="home-topbar">
        <div className="nxt-topbar-pill" data-testid="nav-logo">
          <div
            style={{
              width: 24, height: 24, borderRadius: 6,
              background: "linear-gradient(135deg, #F2A95C, #E08232)",
              display: "flex", alignItems: "center", justifyContent: "center",
              fontWeight: 800, fontSize: 12, color: "#120800",
            }}
          >N</div>
          NXT.COACH
        </div>

        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <button
            className="nxt-icon-pill"
            onClick={() => setFilterOpen(true)}
            data-testid="nav-search-btn"
            aria-label="Поиск"
            style={{ width: 38, height: 38 }}
          >
            <Search size={15} color="#111" strokeWidth={2.2} />
          </button>
        </div>
      </nav>

      {/* ─── MAIN ─── */}
      <main className="home-main">
        <div style={{ textAlign: "center" }}>
          <h1
            className="nxt-display home-h1"
            data-testid="home-h1"
          >
            Выбери <span style={{ color: "#6B5FFF" }}>профессора</span><br/>и предмет
          </h1>
          <p className="nxt-label-sm home-subtitle">
            {voice && subject
              ? "Готово — жми «Начать»"
              : voice && !subject
              ? "Теперь выбери предмет ↓"
              : subject && !voice
              ? "Теперь выбери преподавателя ↑"
              : "1. Нажми на преподавателя   2. Выбери предмет"}
          </p>
        </div>

        {/* ─── PROFESSOR ROW ─── */}
        <div className="mentor-row">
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
                    ? "0 4px 10px rgba(40,20,120,.25), 0 18px 44px rgba(90,70,230,.4), 0 38px 80px rgba(90,70,230,.3), 0 0 30px 10px rgba(138,123,255,.7), 0 0 80px 22px rgba(138,123,255,.4), inset 1.5px 1.5px 0 rgba(220,215,255,.55)"
                    : undefined,
                }}
              >
                <div style={{ position: "relative", aspectRatio: "1/1", overflow: "hidden" }}>
                  <img
                    src={m.photo}
                    alt={m.name}
                    style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "center 12%" }}
                  />
                  {active && (
                    <div className="nxt-check" style={{ top: 10, right: 10 }}>
                      <Check size={13} strokeWidth={3} />
                    </div>
                  )}
                  <div
                    style={{
                      position: "absolute", bottom: 8, left: 8,
                      padding: "3px 8px", borderRadius: 999,
                      background: "rgba(255,255,255,.9)", backdropFilter: "blur(6px)",
                      fontSize: 8, letterSpacing: ".14em", fontWeight: 700,
                      display: "flex", alignItems: "center", gap: 5,
                    }}
                  >
                    <span style={{ width: 5, height: 5, borderRadius: "50%", background: "#22c55e", boxShadow: "0 0 5px #22c55e" }} />
                    ОНЛАЙН
                  </div>
                </div>
                <div style={{ padding: "10px 12px" }}>
                  <div
                    style={{
                      fontSize: 9, letterSpacing: ".14em", textTransform: "uppercase",
                      fontWeight: 700, color: active ? "#6B5FFF" : "#7A7266",
                      marginBottom: 2,
                    }}
                  >
                    {active ? "✓ ВЫБРАН" : "ИИ-МЕНТОР"}
                  </div>
                  <div className="nxt-display mentor-name">{m.name}</div>
                  <div className="nxt-label-sm" style={{ marginTop: 2, fontSize: 11 }}>{m.subtitle}</div>
                </div>
              </button>
            );
          })}
        </div>

        {/* ─── SUBJECT GRID 2×5 ─── */}
        <div className="subjects-grid">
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
              >
                {active && (
                  <div className="nxt-check">
                    <Check size={12} strokeWidth={3} />
                  </div>
                )}
                <Icon size={22} color={iconColor} strokeWidth={2} />
                <div>
                  <div className="nxt-label subject-label">
                    {s.name}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Sticky Start button */}
        <div className="start-sticky">
          <button
            onClick={start}
            disabled={!bothSelected}
            data-testid="start-cta-btn"
            className="start-btn-big"
          >
            {bothSelected ? (
              <>Начать занятие <ArrowRight size={18} /></>
            ) : (
              <>Выбери преподавателя и предмет</>
            )}
          </button>
          <div className="nxt-label-sm" data-testid="home-mode-badge" style={{
            marginTop: 10, textAlign: "center",
            letterSpacing: ".18em", textTransform: "uppercase", fontSize: 9,
          }}>
            ТЕСТОВЫЙ РЕЖИМ · БЕЗ РЕГИСТРАЦИИ
          </div>
        </div>
      </main>

      {/* ─── FILTER / SEARCH PANEL ─── */}
      {filterOpen && (
        <div className="nxt-overlay" onClick={() => setFilterOpen(false)} data-testid="filter-modal">
          <div
            className="nxt-modal"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: 440, padding: "26px 22px" }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <div className="nxt-display" style={{ fontSize: 24 }}>Поиск</div>
              <button onClick={() => setFilterOpen(false)} className="nxt-icon-pill" aria-label="Закрыть">
                <X size={15} />
              </button>
            </div>
            <input
              autoFocus
              type="text"
              placeholder="Математика, физика…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="chat-input"
              data-testid="search-input"
              style={{ width: "100%" }}
            />
            <div style={{ marginTop: 12, display: "flex", flexWrap: "wrap", gap: 6 }}>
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
            <div style={{ marginTop: 18, display: "flex", gap: 8, justifyContent: "flex-end" }}>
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
        .home-mobile { padding-bottom: 120px; }

        .home-topbar {
          position: sticky; top: 0;
          display: flex; align-items: center; justify-content: space-between;
          padding: 12px 16px;
          z-index: 10;
          background: linear-gradient(180deg, rgba(232,217,196,.92) 60%, rgba(232,217,196,0) 100%);
          backdrop-filter: blur(6px);
        }

        .home-main {
          padding: 6px 16px 16px;
          display: flex; flex-direction: column; gap: 18px;
          position: relative; z-index: 2;
        }

        .home-h1 {
          font-size: clamp(32px, 9vw, 56px);
          line-height: 1.02;
        }

        .home-subtitle {
          margin-top: 6px;
          font-size: 13px;
        }

        .mentor-row {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 12px;
        }

        .mentor-name {
          font-size: clamp(15px, 4.6vw, 20px);
          color: #111;
          line-height: 1.05;
          letter-spacing: -.02em;
        }

        .subjects-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 12px;
        }

        .nxt-card {
          aspect-ratio: 1.35 / 1;
          padding: 14px 14px;
        }

        .subject-label {
          font-weight: 600;
          font-size: 13px;
        }

        /* Sticky bottom "start" button */
        .start-sticky {
          position: fixed;
          bottom: 0; left: 0; right: 0;
          padding: 14px 16px 18px;
          background: linear-gradient(0deg, rgba(232,217,196,.96) 50%, rgba(232,217,196,0) 100%);
          backdrop-filter: blur(10px);
          z-index: 20;
        }

        .start-btn-big {
          width: 100%;
          height: 58px;
          border-radius: 999px;
          border: 1px solid rgba(255,255,255,.12);
          background: linear-gradient(180deg, #1a1a1a 0%, #0E0E0E 100%);
          color: #fff;
          font-family: 'Inter', sans-serif;
          font-weight: 700;
          font-size: 15px;
          letter-spacing: -.01em;
          cursor: pointer;
          display: flex; align-items: center; justify-content: center; gap: 8px;
          box-shadow:
            0 4px 10px rgba(0,0,0,.2),
            0 18px 44px rgba(0,0,0,.3),
            inset 0 1px 0 rgba(255,255,255,.08);
          transition: transform .15s, box-shadow .25s;
        }
        .start-btn-big:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 6px 14px rgba(0,0,0,.24), 0 22px 54px rgba(0,0,0,.36), inset 0 1px 0 rgba(255,255,255,.12);
        }
        .start-btn-big:disabled {
          opacity: .55;
          cursor: not-allowed;
          background: linear-gradient(180deg, #4a4540 0%, #38322d 100%);
        }

        /* ≥ 768px: desktop tablet — 2 rows of 5 subjects */
        @media (min-width: 768px) {
          .home-mobile { padding-bottom: 0; min-height: 100vh; }
          .home-topbar { padding: 18px 40px; }
          .home-main {
            min-height: 100vh;
            padding: 80px clamp(24px, 4vw, 56px) 32px;
            gap: clamp(22px, 3vh, 38px);
            justify-content: center;
          }
          .home-h1 { font-size: clamp(44px, 6vw, 84px); }
          .home-subtitle { font-size: 15px; }
          .mentor-row {
            gap: 24px;
            width: min(100%, 1240px);
            margin: 0 auto;
          }
          .mentor-card { display: flex; flex-direction: row; height: clamp(200px, 28vh, 260px); }
          .mentor-card > div:first-child { width: 50%; aspect-ratio: auto !important; }
          .mentor-card > div:last-child { flex: 1; padding: 22px 26px !important; display: flex; flex-direction: column; justify-content: center; }
          .mentor-name { font-size: clamp(22px, 2.4vw, 32px); }
          .subjects-grid {
            grid-template-columns: repeat(5, minmax(0,1fr));
            gap: 20px;
            width: min(100%, 1240px);
            margin: 0 auto;
          }
          .nxt-card { aspect-ratio: 1.05 / 1; padding: 22px 20px; }
          .subject-label { font-size: 15px; }
          .start-sticky {
            position: static;
            background: none;
            backdrop-filter: none;
            padding: 0;
            text-align: center;
          }
          .start-btn-big { max-width: 320px; margin: 0 auto; }
        }
      `}</style>
    </div>
  );
}
