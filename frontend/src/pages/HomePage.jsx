import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "@/lib/api";
import henryPhoto from "@/assets/henry.jpg";
import lindaPhoto from "@/assets/linda.jpg";
import {
  Code2, Sigma, Atom, FlaskConical, Dna, Languages,
  Landmark, BookOpen, TrendingUp, Check,
} from "lucide-react";

const ICONS = {
  Code2, Sigma, Atom, FlaskConical, Dna, Languages, Landmark, BookOpen, TrendingUp,
};

const VARIANT_PATTERN = [
  "neutral", "warm", "brass",
  "charcoal", "tan", "neutral",
  "brass", "warm", "charcoal",
];

export default function HomePage() {
  const [subjects, setSubjects] = useState([]);
  const [subject, setSubject] = useState(null);
  const [voice, setVoice] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    api.get("/subjects").then(({ data }) => setSubjects(data.subjects || []));
  }, []);

  // Авто-переход когда оба выбраны
  useEffect(() => {
    if (subject && voice) {
      localStorage.setItem("nxt_subject", subject.id);
      localStorage.setItem("nxt_voice", voice);
      const t = setTimeout(() => {
        navigate(`/chat?subject=${subject.id}&voice=${voice}`);
      }, 220);
      return () => clearTimeout(t);
    }
  }, [subject, voice, navigate]);

  const mentors = [
    { id: "male", name: "Генри", photo: henryPhoto },
    { id: "female", name: "Линда", photo: lindaPhoto },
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
        <button
          onClick={() => setMenuOpen((v) => !v)}
          data-testid="home-burger-btn"
          className="burger-btn"
          aria-label="Меню"
        >
          <span />
          <span />
        </button>
      </nav>

      {/* ─── MAIN ─── */}
      <main className="home-main">
        {/* ─── PROFESSOR ROW (vertical cards) ─── */}
        <div className="mentor-row">
          {mentors.map((m) => {
            const active = voice === m.id;
            return (
              <button
                key={m.id}
                onClick={() => setVoice(m.id)}
                data-testid={`mentor-select-${m.id}`}
                className={`mentor-card ${active ? "is-active" : ""}`}
              >
                <div className="mentor-photo-wrap">
                  <img
                    src={m.photo}
                    alt={m.name}
                    className="mentor-photo"
                  />
                  {active && (
                    <div className="nxt-check mentor-check">
                      <Check size={12} strokeWidth={3} />
                    </div>
                  )}
                </div>
                <div className="mentor-name-btn">
                  {m.name}
                </div>
              </button>
            );
          })}
        </div>

        {/* ─── SUBJECT GRID 3×3 ─── */}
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

        {/* Bottom caption */}
        <p className="home-caption" data-testid="home-caption">
          Выбери предмет и преподавателя
        </p>
      </main>

      {/* Burger menu panel */}
      {menuOpen && (
        <div className="burger-panel" data-testid="home-burger-panel">
          <div style={{ fontSize: 10, letterSpacing: ".18em", fontWeight: 700, color: "var(--muted-tan-dk)", marginBottom: 8 }}>
            NXT.COACH · ТЕСТ-РЕЖИМ
          </div>
          <div style={{ fontSize: 12, color: "var(--charcoal-dk)", lineHeight: 1.5 }}>
            AI-преподаватели для школьников и студентов.<br/>
            Выбери предмет и ментора — начнётся занятие.
          </div>
        </div>
      )}

      <style>{`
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
          padding: 10px 14px;
          z-index: 10;
          background: linear-gradient(180deg, rgba(226, 218, 208, .9) 60%, rgba(226, 218, 208, 0) 100%);
          backdrop-filter: blur(6px);
        }
        .home-topbar .nxt-topbar-pill {
          padding: 6px 12px;
          font-size: 11px;
          gap: 7px;
        }

        .burger-btn {
          width: 38px; height: 38px;
          display: flex; flex-direction: column;
          align-items: center; justify-content: center;
          gap: 5px;
          background: transparent;
          border: none;
          cursor: pointer;
          padding: 0;
        }
        .burger-btn span {
          display: block;
          width: 20px;
          height: 1.5px;
          background: var(--charcoal-dk);
          border-radius: 2px;
          transition: transform .2s;
        }
        .burger-btn:hover span { background: var(--brass-dk); }

        .burger-panel {
          position: absolute;
          top: 58px;
          right: 14px;
          width: min(280px, calc(100vw - 28px));
          padding: 14px 16px;
          background: var(--off-white-lt);
          border: 1px solid var(--warm-grey);
          border-radius: 14px;
          box-shadow: 0 12px 32px rgba(46, 43, 40, .18);
          z-index: 20;
        }

        .home-main {
          flex: 1;
          min-height: 0;
          padding: 6px 12px 12px;
          display: flex; flex-direction: column;
          gap: 10px;
          position: relative; z-index: 2;
        }

        /* ─── MENTOR ROW: vertical cards, photo fills, name button at bottom ─── */
        .mentor-row {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 10px;
          flex-shrink: 0;
        }
        .mentor-card {
          position: relative;
          padding: 0;
          margin: 0;
          border: 1px solid var(--warm-grey-dk);
          border-radius: 16px;
          overflow: hidden;
          background: var(--off-white-lt);
          cursor: pointer;
          display: flex;
          flex-direction: column;
          transition: transform .15s, box-shadow .25s, border-color .2s;
          box-shadow: 0 2px 6px rgba(46, 43, 40, .08), 0 10px 22px rgba(46, 43, 40, .1);
        }
        .mentor-card:hover {
          transform: translateY(-1px);
          box-shadow: 0 4px 10px rgba(46, 43, 40, .14), 0 14px 30px rgba(46, 43, 40, .16);
        }
        .mentor-card.is-active {
          border-color: var(--brass);
          box-shadow: 0 4px 10px rgba(66, 62, 59, .22),
                      0 18px 44px rgba(155, 127, 84, .32),
                      inset 0 0 0 2px var(--brass);
        }
        .mentor-photo-wrap {
          position: relative;
          flex: 1;
          width: 100%;
          aspect-ratio: 3/4;
          overflow: hidden;
          background: var(--warm-grey-lt);
        }
        .mentor-photo {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: center 18%;
        }
        .mentor-check {
          top: 8px !important;
          right: 8px !important;
          width: 22px !important;
          height: 22px !important;
        }
        .mentor-name-btn {
          flex-shrink: 0;
          width: 100%;
          padding: 11px 10px;
          text-align: center;
          background: linear-gradient(180deg, #423E3B 0%, #2E2B28 100%);
          color: var(--off-white);
          font-family: 'Inter', sans-serif;
          font-weight: 700;
          font-size: 14px;
          letter-spacing: .02em;
        }
        .mentor-card.is-active .mentor-name-btn {
          background: linear-gradient(180deg, #C8AF84 0%, #9B7F54 100%);
          color: #2E2B28;
        }

        /* ─── SUBJECTS 3×3 ─── */
        .subjects-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          grid-auto-rows: 1fr;
          gap: 8px;
          flex: 1;
          min-height: 0;
        }

        .nxt-card {
          padding: 10px 10px !important;
          border-radius: 14px;
          gap: 6px;
          min-height: 0;
        }
        .nxt-check {
          top: 6px !important;
          right: 6px !important;
          width: 18px !important;
          height: 18px !important;
        }
        .subject-label {
          font-weight: 600;
          font-size: 11px;
          line-height: 1.15;
        }

        .home-caption {
          flex-shrink: 0;
          text-align: center;
          font-family: 'Inter', sans-serif;
          font-size: 12px;
          letter-spacing: .02em;
          color: var(--muted-tan-dk);
          margin: 2px 0 0;
          padding: 4px 0 4px;
        }

        /* Чуть больший мобильный */
        @media (min-height: 720px) {
          .subject-label { font-size: 12px; }
          .nxt-card { padding: 12px 12px !important; }
          .mentor-name-btn { font-size: 15px; padding: 13px 10px; }
          .home-caption { font-size: 13px; }
        }

        /* ≥ 768px: tablet / desktop */
        @media (min-width: 768px) {
          .home-topbar { padding: 18px 40px; }
          .home-topbar .nxt-topbar-pill { padding: 10px 18px; font-size: 13px; }
          .burger-btn { width: 44px; height: 44px; }
          .burger-btn span { width: 26px; height: 1.5px; }

          .home-main {
            padding: 10px clamp(24px, 4vw, 56px) 20px;
            gap: 18px;
            justify-content: center;
          }

          .mentor-row {
            gap: 18px;
            width: min(100%, 720px);
            margin: 0 auto;
          }
          .mentor-name-btn { font-size: 18px; padding: 16px 10px; letter-spacing: .03em; }

          .subjects-grid {
            grid-template-columns: repeat(3, minmax(0,1fr));
            gap: 14px;
            width: min(100%, 960px);
            margin: 0 auto;
          }
          .nxt-card { padding: 18px 16px !important; border-radius: 18px; }
          .nxt-check { top: 10px !important; right: 10px !important; width: 22px !important; height: 22px !important; }
          .subject-label { font-size: 15px; }

          .home-caption { font-size: 14px; padding: 8px 0 4px; }
        }
      `}</style>
    </div>
  );
}
