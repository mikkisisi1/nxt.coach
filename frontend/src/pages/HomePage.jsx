import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "@/lib/api";
import henryPhoto from "@/assets/henry.jpg";
import lindaPhoto from "@/assets/linda.jpg";
import {
  Code2, Sigma, Atom, FlaskConical, Dna, Languages,
  Landmark, BookOpen, TrendingUp, Scale, Check, ArrowRight,
} from "lucide-react";

const ICONS = {
  Code2, Sigma, Atom, FlaskConical, Dna, Languages, Landmark, BookOpen, TrendingUp, Scale,
};

// Чередование только из 5 вариантов нашей палитры
const VARIANT_PATTERN = [
  "neutral", "warm",
  "brass",   "charcoal",
  "tan",     "neutral",
  "brass",   "warm",
  "charcoal","tan",
];

export default function HomePage() {
  const [subjects, setSubjects] = useState([]);
  const [subject, setSubject] = useState(null);
  const [voice, setVoice] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    api.get("/subjects").then(({ data }) => setSubjects(data.subjects || []));
  }, []);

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
    <div className="nxt-grain home-mobile" style={{ position: "relative" }}>
      {/* ─── TOP BAR ─── */}
      <nav className="home-topbar">
        <div className="nxt-topbar-pill" data-testid="nav-logo">
          <div
            style={{
              width: 22, height: 22, borderRadius: 6,
              background: "linear-gradient(135deg, #C8AF84, #9B7F54)",
              display: "flex", alignItems: "center", justifyContent: "center",
              fontWeight: 800, fontSize: 11, color: "#2E2B28",
            }}
          >N</div>
          NXT.COACH
        </div>
        <div data-testid="home-mode-badge" style={{
          fontSize: 9, letterSpacing: ".18em", textTransform: "uppercase",
          fontWeight: 700, color: "var(--muted-tan-dk)",
        }}>
          ТЕСТ-РЕЖИМ
        </div>
      </nav>

      {/* ─── MAIN ─── */}
      <main className="home-main">
        <div style={{ textAlign: "center" }}>
          <h1 className="nxt-display home-h1" data-testid="home-h1">
            Выбери <span style={{ color: "var(--brass-dk)" }}>профессора</span><br/>и предмет
          </h1>
          <p className="nxt-label-sm home-subtitle">
            {voice && subject
              ? "Готово — жми «Начать»"
              : voice && !subject
              ? "Теперь выбери предмет ↓"
              : subject && !voice
              ? "Теперь выбери преподавателя ↑"
              : "1. Преподаватель   2. Предмет"}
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
                  borderColor: active ? "var(--brass)" : undefined,
                  boxShadow: active
                    ? "0 4px 10px rgba(66, 62, 59, .22), 0 18px 44px rgba(155, 127, 84, .32), 0 38px 80px rgba(155, 127, 84, .2), inset 0 0 0 2px var(--brass)"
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
                    <div className="nxt-check" style={{ top: 8, right: 8, width: 20, height: 20 }}>
                      <Check size={12} strokeWidth={3} />
                    </div>
                  )}
                  <div
                    style={{
                      position: "absolute", bottom: 6, left: 6,
                      padding: "2px 7px", borderRadius: 999,
                      background: "rgba(246, 244, 242, .92)", backdropFilter: "blur(6px)",
                      fontSize: 8, letterSpacing: ".14em", fontWeight: 700,
                      display: "flex", alignItems: "center", gap: 4,
                      color: "var(--charcoal-dk)",
                    }}
                  >
                    <span style={{ width: 5, height: 5, borderRadius: "50%", background: "var(--brass)", boxShadow: "0 0 5px var(--brass-lt)" }} />
                    ОНЛАЙН
                  </div>
                </div>
                <div style={{ padding: "8px 10px" }}>
                  <div
                    style={{
                      fontSize: 8, letterSpacing: ".14em", textTransform: "uppercase",
                      fontWeight: 700, color: active ? "var(--brass-dk)" : "var(--muted-tan-dk)",
                      marginBottom: 2,
                    }}
                  >
                    {active ? "✓ ВЫБРАН" : "ИИ-МЕНТОР"}
                  </div>
                  <div className="nxt-display mentor-name">{m.name}</div>
                  <div className="nxt-label-sm mentor-sub">{m.subtitle}</div>
                </div>
              </button>
            );
          })}
        </div>

        {/* ─── SUBJECT GRID 2×5 ─── */}
        <div className="subjects-grid">
          {subjects.map((s, idx) => {
            const Icon = ICONS[s.icon] || BookOpen;
            const active = subject?.id === s.id;
            const variant = VARIANT_PATTERN[idx % VARIANT_PATTERN.length];
            const activeVariant = active ? "brass" : variant;

            const iconColor =
              active ? "#2E2B28" :
              variant === "neutral" || variant === "warm" ? "var(--charcoal-dk)" :
              variant === "brass" ? "#2E2B28" :
              /* tan / charcoal */  "var(--off-white)";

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
                <Icon size={20} color={active ? "#2E2B28" : iconColor} strokeWidth={2} />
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
              <>Начать занятие <ArrowRight size={16} /></>
            ) : (
              <>Выбери преподавателя и предмет</>
            )}
          </button>
        </div>
      </main>

      <style>{`
        /* Mobile: всё должно помещаться в 100vh без прокрутки */
        .home-mobile {
          min-height: 100vh;
          height: 100vh;
          max-height: 100vh;
          display: flex;
          flex-direction: column;
          overflow: hidden;
        }

        .home-topbar {
          flex-shrink: 0;
          display: flex; align-items: center; justify-content: space-between;
          padding: 8px 14px;
          z-index: 10;
          background: linear-gradient(180deg, rgba(226, 218, 208, .9) 60%, rgba(226, 218, 208, 0) 100%);
          backdrop-filter: blur(6px);
        }
        .home-topbar .nxt-topbar-pill {
          padding: 6px 12px;
          font-size: 11px;
          gap: 7px;
        }

        .home-main {
          flex: 1;
          min-height: 0;
          padding: 4px 12px 10px;
          display: flex; flex-direction: column;
          gap: 10px;
          position: relative; z-index: 2;
        }

        .home-h1 {
          font-size: clamp(22px, 6.5vw, 34px);
          line-height: 1.04;
        }
        .home-subtitle {
          margin-top: 3px;
          font-size: 11px;
        }

        .mentor-row {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 8px;
          flex-shrink: 0;
        }
        .mentor-card { display: flex; flex-direction: row; align-items: stretch; }
        .mentor-card > div:first-child {
          width: 40%;
          aspect-ratio: auto !important;
          min-height: 76px;
        }
        .mentor-card > div:last-child {
          flex: 1;
          padding: 8px 10px !important;
          display: flex; flex-direction: column; justify-content: center;
        }
        .mentor-name {
          font-size: 13px;
          color: var(--charcoal-dk);
          line-height: 1.05;
          letter-spacing: -.02em;
        }
        .mentor-sub {
          margin-top: 2px;
          font-size: 10px;
        }

        .subjects-grid {
          display: grid;
          grid-template-columns: repeat(5, minmax(0, 1fr));
          grid-auto-rows: 1fr;
          gap: 7px;
          flex: 1;
          min-height: 0;
        }

        .nxt-card {
          padding: 8px 8px !important;
          border-radius: 14px;
          gap: 4px;
          min-height: 0;
        }
        .nxt-check {
          top: 5px !important;
          right: 5px !important;
          width: 16px !important;
          height: 16px !important;
        }

        .subject-label {
          font-weight: 600;
          font-size: 10px;
          line-height: 1.1;
        }

        .start-sticky {
          flex-shrink: 0;
          padding: 4px 0 6px;
        }

        .start-btn-big {
          width: 100%;
          height: 46px;
          border-radius: 999px;
          border: 1px solid rgba(246, 244, 242, .08);
          background: linear-gradient(180deg, #5A5551 0%, #2E2B28 100%);
          color: var(--off-white);
          font-family: 'Inter', sans-serif;
          font-weight: 700;
          font-size: 13px;
          letter-spacing: -.01em;
          cursor: pointer;
          display: flex; align-items: center; justify-content: center; gap: 7px;
          box-shadow:
            0 4px 10px rgba(46, 43, 40, .22),
            0 14px 30px rgba(46, 43, 40, .28),
            inset 0 1px 0 rgba(246, 244, 242, .08);
          transition: transform .15s, box-shadow .25s;
        }
        .start-btn-big:hover:not(:disabled) {
          transform: translateY(-1px);
          background: linear-gradient(180deg, #423E3B 0%, #2E2B28 100%);
        }
        .start-btn-big:disabled {
          opacity: .65;
          cursor: not-allowed;
          background: linear-gradient(180deg, #AB9E8E 0%, #8F8374 100%);
          color: var(--off-white);
        }

        /* Чуть больший мобильный (≥ 420px, высокие экраны) */
        @media (min-height: 720px) {
          .home-h1 { font-size: clamp(26px, 7vw, 38px); }
          .mentor-card > div:first-child { min-height: 90px; }
          .subject-label { font-size: 11px; }
          .nxt-card { padding: 10px 10px !important; }
        }

        /* ≥ 768px: tablet / desktop — 2 ряда по 5 */
        @media (min-width: 768px) {
          .home-mobile {
            min-height: 100vh;
            height: 100vh;
            max-height: 100vh;
            overflow: hidden;
          }
          .home-topbar { padding: 18px 40px; }
          .home-topbar .nxt-topbar-pill { padding: 10px 18px; font-size: 13px; }
          .home-main {
            padding: 8px clamp(24px, 4vw, 56px) 24px;
            gap: clamp(14px, 2vh, 24px);
            justify-content: center;
          }
          .home-h1 { font-size: clamp(36px, 5vw, 64px); }
          .home-subtitle { font-size: 14px; }

          .mentor-row {
            gap: 18px;
            width: min(100%, 1240px);
            margin: 0 auto;
          }
          .mentor-card { height: clamp(140px, 22vh, 200px); }
          .mentor-card > div:first-child { width: 46%; }
          .mentor-card > div:last-child { padding: 16px 22px !important; }
          .mentor-name { font-size: clamp(18px, 2.2vw, 26px); }
          .mentor-sub { font-size: 12px; }

          .subjects-grid {
            grid-template-columns: repeat(5, minmax(0,1fr));
            grid-template-rows: repeat(2, 1fr);
            gap: 14px;
            width: min(100%, 1240px);
            margin: 0 auto;
          }
          .nxt-card { padding: 14px 14px !important; border-radius: 18px; }
          .nxt-check { top: 10px !important; right: 10px !important; width: 20px !important; height: 20px !important; }
          .subject-label { font-size: 14px; }
          .start-sticky {
            padding: 0;
            text-align: center;
          }
          .start-btn-big { max-width: 320px; margin: 0 auto; height: 52px; font-size: 14px; }
        }
      `}</style>
    </div>
  );
}
