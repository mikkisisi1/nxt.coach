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
        <div className="home-logo" data-testid="nav-logo">
          <span className="logo-mark">N</span>
          <span className="logo-text">NXT.COACH</span>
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
                  <div className="mentor-name-btn">
                    {m.name}
                  </div>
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
          ВЫБЕРИ ПРЕДМЕТ И ПРЕПОДАВАТЕЛЯ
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
          padding: 12px 16px;
          z-index: 10;
          background: transparent;
        }
        .home-logo {
          display: flex; align-items: center; gap: 8px;
          font-family: 'Inter', sans-serif;
          font-weight: 800;
          font-size: 13px;
          letter-spacing: .04em;
          color: var(--charcoal-dk);
        }
        .home-logo .logo-mark {
          width: 22px; height: 22px;
          border-radius: 6px;
          background: linear-gradient(135deg, #C8AF84, #9B7F54);
          display: inline-flex; align-items: center; justify-content: center;
          font-weight: 800; font-size: 11px;
          color: #2E2B28;
          box-shadow: 0 1px 2px rgba(46,43,40,.18), inset 0 1px 0 rgba(255,255,255,.3);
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
          width: 22px;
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

        /* ─── MENTOR ROW: объёмные кнопки-карточки ─── */
        .mentor-row {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 12px;
          flex-shrink: 0;
        }
        .mentor-card {
          position: relative;
          padding: 0;
          margin: 0;
          border: 0.5px solid var(--charcoal-dk);
          border-radius: 20px;
          overflow: hidden;
          background: var(--off-white-lt);
          cursor: pointer;
          display: flex;
          flex-direction: column;
          transition: transform .18s cubic-bezier(.2,.7,.2,1), box-shadow .25s, border-color .2s;
          box-shadow:
            0 1px 0 rgba(255,255,255,.6) inset,
            0 -2px 4px rgba(46,43,40,.06) inset,
            0 4px 8px rgba(46, 43, 40, .16),
            0 12px 24px rgba(46, 43, 40, .22),
            0 26px 52px rgba(46, 43, 40, .22),
            0 44px 88px rgba(46, 43, 40, .18);
        }
        .mentor-card:hover {
          transform: translateY(-2px);
          box-shadow:
            0 1px 0 rgba(255,255,255,.7) inset,
            0 -2px 4px rgba(46,43,40,.06) inset,
            0 6px 12px rgba(46, 43, 40, .2),
            0 16px 32px rgba(46, 43, 40, .28),
            0 32px 64px rgba(46, 43, 40, .26),
            0 54px 108px rgba(46, 43, 40, .22);
        }
        .mentor-card:active { transform: translateY(0); }
        .mentor-card.is-active {
          border-color: var(--brass);
          box-shadow:
            0 1px 0 rgba(255,255,255,.7) inset,
            inset 0 0 0 2px var(--brass),
            0 6px 12px rgba(66, 62, 59, .28),
            0 18px 36px rgba(155, 127, 84, .36),
            0 36px 72px rgba(155, 127, 84, .32),
            0 56px 112px rgba(155, 127, 84, .22);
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
          top: 10px !important;
          right: 10px !important;
          width: 24px !important;
          height: 24px !important;
        }
        .mentor-name-btn {
          position: absolute;
          left: 50%;
          bottom: 12px;
          transform: translateX(-50%);
          padding: 7px 16px;
          min-width: 0;
          text-align: center;
          border-radius: 999px;
          background: linear-gradient(180deg, #5A5551 0%, #2E2B28 100%);
          color: var(--off-white);
          font-family: 'Inter', sans-serif;
          font-weight: 700;
          font-size: 11.5px;
          letter-spacing: .03em;
          white-space: nowrap;
          box-shadow:
            inset 0 1px 0 rgba(246, 244, 242, .14),
            inset 0 -1px 0 rgba(0, 0, 0, .3),
            0 2px 4px rgba(46, 43, 40, .28),
            0 6px 14px rgba(46, 43, 40, .32),
            0 14px 28px rgba(46, 43, 40, .24);
          transition: transform .18s cubic-bezier(.2,.7,.2,1), background .18s, color .18s, box-shadow .22s;
        }
        .mentor-card:hover .mentor-name-btn {
          transform: translate(-50%, -2px);
          box-shadow:
            inset 0 1px 0 rgba(246, 244, 242, .18),
            inset 0 -1px 0 rgba(0, 0, 0, .3),
            0 4px 8px rgba(46, 43, 40, .32),
            0 10px 20px rgba(46, 43, 40, .36),
            0 20px 40px rgba(46, 43, 40, .26);
        }
        .mentor-card:active .mentor-name-btn,
        .mentor-card.is-active .mentor-name-btn {
          background: linear-gradient(180deg, #D9BE90 0%, #B4986B 55%, #9B7F54 100%);
          color: #2E2B28;
          box-shadow:
            inset 0 1px 0 rgba(255, 255, 255, .5),
            inset 0 -1px 0 rgba(0, 0, 0, .18),
            0 2px 4px rgba(66, 62, 59, .28),
            0 8px 18px rgba(155, 127, 84, .42),
            0 18px 36px rgba(155, 127, 84, .28);
        }

        /* ─── SUBJECTS 3×3 ─── */
        .subjects-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          grid-auto-rows: 1fr;
          gap: 10px;
          flex: 1;
          min-height: 0;
        }

        .subjects-grid .nxt-card {
          position: relative;
          padding: 10px 10px !important;
          border-radius: 16px;
          gap: 6px;
          min-height: 0;
          border: 0.5px solid var(--charcoal-dk) !important;
          transition: transform .18s cubic-bezier(.2,.7,.2,1), box-shadow .25s;
          box-shadow:
            inset 0 1px 0 rgba(255, 255, 255, .35),
            inset 0 -1px 0 rgba(46, 43, 40, .06),
            0 2px 4px rgba(46, 43, 40, .14),
            0 8px 18px rgba(46, 43, 40, .18),
            0 18px 36px rgba(46, 43, 40, .18),
            0 34px 68px rgba(46, 43, 40, .14);
        }
        /* Мягкий внутренний цветовой градиент — диагональный блик + вуаль снизу */
        .subjects-grid .nxt-card::after {
          content: '';
          position: absolute;
          inset: 0;
          border-radius: inherit;
          pointer-events: none;
          background:
            radial-gradient(140% 90% at 8% 6%, rgba(255, 255, 255, .28) 0%, rgba(255, 255, 255, 0) 55%),
            radial-gradient(120% 80% at 95% 100%, rgba(46, 43, 40, .18) 0%, rgba(46, 43, 40, 0) 60%);
          mix-blend-mode: soft-light;
        }
        .subjects-grid .nxt-card > * { position: relative; z-index: 1; }
        .subjects-grid .nxt-card:hover {
          transform: translateY(-2px);
          box-shadow:
            inset 0 1px 0 rgba(255, 255, 255, .4),
            inset 0 -1px 0 rgba(46, 43, 40, .08),
            0 4px 8px rgba(46, 43, 40, .18),
            0 12px 26px rgba(46, 43, 40, .24),
            0 26px 52px rgba(46, 43, 40, .22),
            0 44px 88px rgba(46, 43, 40, .18);
        }
        .subjects-grid .nxt-card:active { transform: translateY(0); }

        .nxt-check {
          top: 6px !important;
          right: 6px !important;
          width: 18px !important;
          height: 18px !important;
        }
        .subject-label {
          font-weight: 600;
          font-size: 9.5px;
          line-height: 1.1;
          letter-spacing: -.01em;
        }

        .home-caption {
          flex-shrink: 0;
          text-align: center;
          font-family: 'Inter', sans-serif;
          font-size: 13px;
          font-weight: 700;
          letter-spacing: .16em;
          color: var(--charcoal-dk);
          margin: 2px 0 0;
          padding: 6px 0 6px;
        }

        /* Чуть больший мобильный */
        @media (min-height: 720px) {
          .subject-label { font-size: 10.5px; }
          .subjects-grid .nxt-card { padding: 12px 10px !important; }
          .mentor-name-btn { font-size: 12px; padding: 8px 18px; bottom: 14px; }
          .home-caption { font-size: 14px; }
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
          .mentor-name-btn { font-size: 13px; padding: 9px 22px; bottom: 18px; letter-spacing: .04em; }

          .subjects-grid {
            grid-template-columns: repeat(3, minmax(0,1fr));
            gap: 14px;
            width: min(100%, 960px);
            margin: 0 auto;
          }
          .subjects-grid .nxt-card { padding: 18px 16px !important; border-radius: 18px; }
          .nxt-check { top: 10px !important; right: 10px !important; width: 22px !important; height: 22px !important; }
          .subject-label { font-size: 14px; }

          .home-caption { font-size: 15px; padding: 8px 0 4px; }
        }
      `}</style>
    </div>
  );
}
