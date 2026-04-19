import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import henryPhoto from "@/assets/henry.jpg";
import lindaPhoto from "@/assets/linda.jpg";

export default function LandingPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [activeVoice, setActiveVoice] = useState("male");
  const [activeTab, setActiveTab] = useState(0);

  const tabs = ["Программирование", "Математика", "Физика", "Английский"];

  const goStart = () => {
    if (user) navigate("/subjects");
    else navigate("/auth");
  };

  return (
    <>
      <style>{`
        .scene { perspective: 1400px; perspective-origin: 50% 40%; }
        .phone-wrap {
          transform: rotateX(12deg) rotateY(-18deg) rotateZ(3deg);
          transform-style: preserve-3d;
          filter: drop-shadow(-40px 60px 80px rgba(0,0,0,.85)) drop-shadow(-8px 16px 30px rgba(0,0,0,.6));
          animation: phoneFloat 6s ease-in-out infinite;
        }
        @keyframes phoneFloat {
          0%,100% { transform: rotateX(12deg) rotateY(-18deg) rotateZ(3deg) translateY(0); }
          50%      { transform: rotateX(11deg) rotateY(-17deg) rotateZ(3deg) translateY(-8px); }
        }
        .phone {
          width: 340px; background: #0c0a04; border-radius: 52px;
          padding: 10px; position: relative;
          border: 1px solid rgba(255,255,255,.12);
          box-shadow: inset 0 0 0 1px rgba(255,255,255,.06), inset 0 1px 0 rgba(255,255,255,.15);
        }
        .phone::before {
          content:''; position:absolute; inset:-1px; border-radius:53px;
          background: linear-gradient(160deg, rgba(255,255,255,.08) 0%, rgba(255,255,255,.02) 40%, transparent 60%, rgba(0,0,0,.3) 100%);
          pointer-events:none; z-index:20;
        }
        .screen { background:#080602; border-radius:44px; overflow:hidden; position:relative; }
        .island {
          position:absolute; top:12px; left:50%; transform:translateX(-50%);
          width:88px; height:28px; background:#000; border-radius:20px;
          z-index:30; box-shadow:0 0 0 1px rgba(255,255,255,.08);
        }
        .hero {
          height:200px; position:relative; overflow:hidden; background:#0a0a0a;
        }
        .hero-photo {
          position:absolute; inset:0; width:100%; height:100%;
          object-fit:cover; object-position:center 8%; display:block;
          filter: brightness(.88) contrast(1.05) saturate(.9);
          transition: opacity .4s ease;
        }
        .hero::before {
          content:''; position:absolute; inset:0; z-index:1;
          background: linear-gradient(90deg, rgba(8,8,8,.6) 0%, transparent 30%, transparent 70%, rgba(8,8,8,.6) 100%);
        }
        .hero::after {
          content:''; position:absolute; inset:0; z-index:1;
          background:
            linear-gradient(0deg, #0a0a0a 0%, rgba(10,10,10,.9) 14%, rgba(10,10,10,.35) 42%, transparent 65%),
            linear-gradient(180deg, rgba(8,8,8,.65) 0%, transparent 28%);
        }
        .hero-grade {
          position:absolute; inset:0; z-index:2; pointer-events:none;
          background: linear-gradient(160deg, rgba(40,20,0,.12) 0%, transparent 55%, rgba(20,8,0,.2) 100%);
        }
        .hero-bar {
          position:absolute; top:0; left:0; right:0;
          padding:50px 22px 0; display:flex; justify-content:space-between; align-items:flex-start; z-index:10;
        }
        .hero-label { font-size:10px; font-weight:300; color:rgba(255,255,255,.4); letter-spacing:.1em; text-transform:uppercase; }
        .hero-title { font-size:22px; font-weight:600; color:#fff; letter-spacing:-.01em; line-height:1.1; margin-top:2px; }
        .live-badge {
          display:flex; align-items:center; gap:5px;
          padding:5px 10px; background:rgba(255,255,255,.08);
          border:1px solid rgba(255,255,255,.1); border-radius:20px; backdrop-filter:blur(10px);
        }
        .live-dot { width:5px; height:5px; border-radius:50%; background:#e8a020; box-shadow:0 0 6px #e8a020; }
        .live-text { font-size:10px; font-weight:400; color:rgba(255,255,255,.7); letter-spacing:.05em; }

        .body-phone {
          padding:16px 16px 24px; display:flex; flex-direction:column; gap:14px;
          background: linear-gradient(180deg, rgba(10,8,4,.98) 0%, rgba(8,6,2,.99) 100%);
          position:relative;
        }
        .body-phone::before {
          content:''; position:absolute; top:0; left:0; right:0; height:40px;
          background: linear-gradient(0deg, transparent 0%, rgba(232,160,32,.03) 100%);
          pointer-events:none; z-index:0;
        }

        .stats-row {
          display:flex; align-items:flex-start; gap:0; position:relative; z-index:2;
          background: linear-gradient(135deg, rgba(35,28,14,.92) 0%, rgba(18,14,6,.96) 60%, rgba(22,17,8,.94) 100%);
          border-radius:20px; border:1px solid rgba(232,160,32,.14); overflow:hidden;
          box-shadow: 0 0 0 1px rgba(232,160,32,.06), 0 24px 60px rgba(0,0,0,.65),
                      0 8px 20px rgba(0,0,0,.5), inset 0 1px 0 rgba(255,255,255,.07),
                      inset 0 -1px 0 rgba(0,0,0,.4), 0 0 50px rgba(232,160,32,.04);
          backdrop-filter: blur(20px);
        }
        .stats-row::after {
          content:''; position:absolute; top:0; left:10%; right:10%; height:1px;
          background: linear-gradient(90deg, transparent, rgba(232,160,32,.3), transparent);
        }
        .stat { flex:1; padding:18px 20px; position:relative; }
        .stat-value { font-size:36px; font-weight:600; color:#fff; letter-spacing:-.04em; line-height:1; font-variant-numeric: tabular-nums; }
        .stat-label { font-size:10px; font-weight:300; color:rgba(255,255,255,.38); letter-spacing:.08em; text-transform:uppercase; margin-top:5px; }
        .stat-delta { display:inline-flex; align-items:center; gap:3px; font-size:10px; font-weight:600; color:#e8a020; margin-top:3px; }
        .stat-divider { width:1px; height:44px; background:rgba(255,255,255,.08); margin:4px 20px 0; flex-shrink:0; }

        .btn-row { display:flex; gap:7px; }
        .pill-btn {
          flex:1; height:44px; border-radius:22px; border:none; cursor:pointer;
          font-family:'Nunito', sans-serif; font-size:12px; font-weight:400;
          display:flex; align-items:center; justify-content:center; gap:6px;
          transition: transform .1s ease, box-shadow .1s ease; position:relative;
        }
        .pill-dark {
          background: linear-gradient(180deg, rgba(38,30,14,.95) 0%, rgba(18,14,6,.98) 100%);
          color: rgba(255,255,255,.75);
          border:1px solid rgba(232,160,32,.12); backdrop-filter:blur(8px);
          box-shadow: 0 0 0 1px rgba(232,160,32,.04), 0 10px 28px rgba(0,0,0,.6),
                      inset 0 1px 0 rgba(255,255,255,.08), inset 0 -2px 5px rgba(0,0,0,.45);
        }
        .pill-icon {
          width:44px; flex:none;
          background: linear-gradient(180deg, rgba(38,30,14,.95) 0%, rgba(18,14,6,.98) 100%);
          color: rgba(232,160,32,.7);
          border:1px solid rgba(232,160,32,.12); backdrop-filter:blur(8px);
        }

        .quick-row {
          display:flex; position:relative; z-index:2;
          background: linear-gradient(160deg, rgba(28,22,10,.9) 0%, rgba(14,11,5,.95) 100%);
          border-radius:18px; border:1px solid rgba(232,160,32,.1); overflow:hidden;
          box-shadow: 0 0 0 1px rgba(232,160,32,.05), 0 20px 50px rgba(0,0,0,.6),
                      inset 0 1px 0 rgba(255,255,255,.06), inset 0 -1px 0 rgba(0,0,0,.35);
          backdrop-filter: blur(16px);
        }
        .quick-row::after {
          content:''; position:absolute; top:0; left:8%; right:8%; height:1px;
          background: linear-gradient(90deg, transparent, rgba(232,160,32,.2), transparent);
        }
        .quick-item {
          flex:1; display:flex; flex-direction:column; align-items:center; justify-content:center;
          gap:5px; padding:13px 4px; cursor:pointer;
          border-right:1px solid rgba(255,255,255,.05);
        }
        .quick-item:last-child { border-right:none; }
        .quick-icon {
          width:30px; height:30px; border-radius:9px;
          display:flex; align-items:center; justify-content:center;
          border:1px solid rgba(255,255,255,.08);
          background: rgba(20,16,8,.8);
        }
        .quick-label { font-size:9px; font-weight:300; color:rgba(255,255,255,.35); letter-spacing:.03em; }
        .quick-value { font-size:12px; font-weight:400; color:rgba(255,255,255,.8); letter-spacing:-.02em; }

        .bottom-row {
          display:flex; align-items:center; gap:12px; padding:14px 16px;
          position:relative; z-index:2;
          background: linear-gradient(135deg, rgba(35,28,10,.88) 0%, rgba(16,12,4,.95) 100%);
          border-radius:18px; border:1px solid rgba(232,160,32,.12);
          box-shadow: 0 0 0 1px rgba(232,160,32,.05), 0 20px 50px rgba(0,0,0,.6);
          backdrop-filter:blur(16px); overflow:hidden;
        }
        .bottom-row::before {
          content:''; position:absolute; top:0; left:8%; right:8%; height:1px;
          background: linear-gradient(90deg, transparent, rgba(232,160,32,.25), transparent);
        }
        .bottom-title { font-size:13px; font-weight:500; color:rgba(255,255,255,.85); letter-spacing:-.02em; }
        .bottom-sub { font-size:11px; font-weight:300; color:rgba(255,255,255,.32); margin-top:2px; }
        .cta-btn {
          padding:11px 18px; border-radius:22px; border:1px solid rgba(255,220,100,.22);
          cursor:pointer;
          background: linear-gradient(180deg, #fac840 0%, #e09010 55%, #c87808 100%);
          color:#120800; font-family:'Nunito', sans-serif; font-size:12px; font-weight:600;
          white-space:nowrap; transition: transform .1s ease, box-shadow .1s ease; flex-shrink:0;
          box-shadow: 0 0 0 1px rgba(255,200,60,.12), 0 12px 36px rgba(200,120,0,.55),
                      0 0 50px rgba(232,160,32,.2),
                      inset 0 1px 0 rgba(255,248,180,.6), inset 0 -2px 6px rgba(140,70,0,.35);
        }
        .cta-btn:hover { transform: translateY(-2px); }

        .tabs { display:flex; gap:6px; overflow-x:auto; }
        .tabs::-webkit-scrollbar { display:none; }
        .tab {
          flex-shrink:0; padding:7px 13px; border-radius:20px; border:none; cursor:pointer;
          font-family:'Nunito', sans-serif; font-size:11px; font-weight:400;
          transition: all .12s;
        }
        .tab-active {
          background: linear-gradient(180deg, #fac840 0%, #e09010 55%, #c87808 100%);
          color:#120800; border:1px solid rgba(255,220,100,.2);
          box-shadow: 0 0 0 1px rgba(255,200,60,.1), 0 12px 32px rgba(200,120,0,.5),
                      0 0 40px rgba(232,160,32,.18), inset 0 1px 0 rgba(255,248,180,.55);
        }
        .tab-idle {
          background: linear-gradient(180deg, rgba(32,26,12,.9) 0%, rgba(16,13,5,.95) 100%);
          color: rgba(255,255,255,.38); border:1px solid rgba(232,160,32,.08);
        }

        /* Responsive - hide phone on mobile, show alternate hero */
        @media (max-width: 900px) {
          .phone-wrap { transform: none; animation: none; }
          .scene { perspective: none; }
          .phone { width: min(340px, 92vw); }
        }
      `}</style>

      {/* NAV */}
      <nav className="relative z-30 px-6 lg:px-12 py-6 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center nxt-gold-gradient" style={{boxShadow:"0 0 24px rgba(232,160,32,.35)"}}>
            <span style={{color:"#120800", fontWeight:800, fontSize:16}}>N</span>
          </div>
          <div>
            <div style={{fontWeight:700, letterSpacing:".18em", fontSize:13}}>NXT.COACH</div>
            <div style={{fontSize:10, color:"rgba(255,255,255,.45)", letterSpacing:".1em"}}>AI MENTOR PLATFORM</div>
          </div>
        </div>
        <div className="hidden md:flex items-center gap-8 text-sm text-white/70">
          <a href="#features" className="hover:text-white transition-colors">Возможности</a>
          <a href="#tutors" className="hover:text-white transition-colors">Менторы</a>
          <a href="/pricing" className="hover:text-white transition-colors">Тарифы</a>
        </div>
        <div className="flex items-center gap-3">
          {user ? (
            <button data-testid="nav-dashboard-btn" onClick={() => navigate("/subjects")} className="nxt-gold-btn px-5 py-2.5 rounded-full text-sm">
              Занятие →
            </button>
          ) : (
            <>
              <button data-testid="nav-login-btn" onClick={() => navigate("/auth")} className="hidden sm:block text-sm text-white/70 hover:text-white transition-colors">
                Войти
              </button>
              <button data-testid="nav-signup-btn" onClick={() => navigate("/auth?mode=register")} className="nxt-gold-btn px-5 py-2.5 rounded-full text-sm">
                Начать
              </button>
            </>
          )}
        </div>
      </nav>

      {/* HERO */}
      <div className="relative z-10 grid lg:grid-cols-2 gap-12 lg:gap-4 items-center px-6 lg:px-12 py-10 lg:py-20 max-w-7xl mx-auto">
        {/* Left text */}
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full mb-6" style={{background:"rgba(232,160,32,.08)", border:"1px solid rgba(232,160,32,.2)"}}>
            <div className="live-dot live-dot-anim" />
            <span style={{fontSize:11, letterSpacing:".12em", color:"#e8a020", fontWeight:600}}>ОНЛАЙН · 2 МЕНТОРА</span>
          </div>
          <h1 className="text-[42px] md:text-[56px] font-extrabold leading-[1.05] tracking-tight mb-6">
            Персональный<br/>
            <span className="nxt-gold-text">ИИ-репетитор</span><br/>
            в твоём кармане
          </h1>
          <p className="text-white/60 text-base md:text-lg max-w-xl mb-8 leading-relaxed">
            Выбери предмет, выбери голос — <span className="text-white/85">Проф. Генри</span> или <span className="text-white/85">Проф. Линда</span> — и занимайся в любое время.
            10 школьных и вузовских предметов. Живые объяснения, примеры, задачи, домашка.
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <button data-testid="hero-cta-btn" onClick={goStart} className="nxt-gold-btn px-7 py-4 rounded-full text-base">
              Начать бесплатно →
            </button>
            <div className="text-xs text-white/50">
              12 сообщений бесплатно · без карты
            </div>
          </div>

          {/* mini-stats */}
          <div className="mt-10 grid grid-cols-3 gap-4 max-w-md">
            {[
              {v:"10", l:"предметов"},
              {v:"2", l:"голоса"},
              {v:"24/7", l:"доступ"},
            ].map((s,i)=>(
              <div key={i} className="nxt-glass-card p-4 text-left">
                <div style={{fontSize:24, fontWeight:700}} className="nxt-gold-text">{s.v}</div>
                <div className="text-[11px] text-white/40 uppercase tracking-wider mt-1">{s.l}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Right: phone mockup */}
        <div className="scene flex justify-center lg:justify-end" data-testid="hero-phone-mockup">
          <div className="phone-wrap">
            <div className="phone">
              <div className="screen">
                <div className="island"/>
                <div className="hero">
                  <img
                    className="hero-photo"
                    src={activeVoice === "female" ? lindaPhoto : henryPhoto}
                    alt="mentor"
                  />
                  <div className="hero-grade"/>
                  <div className="hero-bar">
                    <div>
                      <div className="hero-label">NXT.COACH</div>
                      <div className="hero-title">
                        {activeVoice === "female" ? "Линда" : "Генри"}<br/>
                        <span style={{fontSize:14, fontWeight:300, opacity:.65}}>ИИ-ментор</span>
                      </div>
                    </div>
                    <div className="live-badge">
                      <div className="live-dot live-dot-anim"/>
                      <span className="live-text">ОНЛАЙН</span>
                    </div>
                  </div>
                </div>

                <div className="body-phone">
                  {/* voice toggle */}
                  <div style={{display:"flex", background:"#181818", borderRadius:24, border:"1px solid rgba(255,255,255,.07)", padding:3, gap:3, boxShadow:"0 4px 12px rgba(0,0,0,.4), inset 0 1px 0 rgba(255,255,255,.05)"}}>
                    {[{id:"male", name:"Проф. Генри"}, {id:"female", name:"Проф. Линда"}].map(v => (
                      <button
                        key={v.id}
                        onClick={() => setActiveVoice(v.id)}
                        data-testid={`voice-toggle-${v.id}`}
                        style={{
                          flex:1, padding:"8px 0", borderRadius:20, border:"none", cursor:"pointer",
                          fontFamily:"'Nunito',sans-serif",
                          fontSize:11, fontWeight: activeVoice===v.id ? 600 : 400,
                          transition:"all .18s",
                          background: activeVoice===v.id ? "linear-gradient(180deg,#f5bc3a,#d98a08)" : "transparent",
                          color: activeVoice===v.id ? "#1a0900" : "rgba(255,255,255,.45)",
                          boxShadow: activeVoice===v.id ? "0 3px 12px rgba(224,144,10,.45), inset 0 1px 0 rgba(255,240,160,.4)" : "none",
                        }}
                      >{v.name}</button>
                    ))}
                  </div>

                  <div className="stats-row">
                    <div className="stat">
                      <div className="stat-value">39</div>
                      <div className="stat-delta">
                        <svg width="8" height="8" viewBox="0 0 8 8" fill="#e8a020"><path d="M4 1L7 6H1L4 1Z"/></svg>
                        +4 этот месяц
                      </div>
                      <div className="stat-label">Занятий</div>
                    </div>
                    <div className="stat-divider"/>
                    <div className="stat">
                      <div className="stat-value">84<span style={{fontSize:22, fontWeight:400, color:"rgba(255,255,255,.4)"}}>%</span></div>
                      <div className="stat-delta">
                        <svg width="8" height="8" viewBox="0 0 8 8" fill="#e8a020"><path d="M4 1L7 6H1L4 1Z"/></svg>
                        +12% за неделю
                      </div>
                      <div className="stat-label">Прогресс ДЗ</div>
                    </div>
                  </div>

                  <div className="btn-row">
                    <button className="pill-btn pill-dark">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 5v14M5 12h14"/></svg>
                      Занятие
                    </button>
                    <button className="pill-btn pill-dark">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
                      Заметки
                    </button>
                    <button className="pill-btn pill-icon">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
                    </button>
                  </div>

                  <div className="quick-row">
                    {[
                      { icon:<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#e8a020" strokeWidth="2" strokeLinecap="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>, label:"Разделы", val:"12" },
                      { icon:<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#a78bfa" strokeWidth="2" strokeLinecap="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>, label:"Уровень", val:"✦✦✦" },
                      { icon:<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#34d399" strokeWidth="2" strokeLinecap="round"><polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>, label:"Выполнено", val:"84%" },
                      { icon:<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fb923c" strokeWidth="2" strokeLinecap="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>, label:"Следующее", val:"Сег." },
                    ].map((q,i) => (
                      <div key={i} className="quick-item">
                        <div className="quick-icon">{q.icon}</div>
                        <div className="quick-value">{q.val}</div>
                        <div className="quick-label">{q.label}</div>
                      </div>
                    ))}
                  </div>

                  <div className="tabs">
                    {tabs.map((t, i) => (
                      <button key={i} className={`tab ${i === activeTab ? "tab-active" : "tab-idle"}`} onClick={() => setActiveTab(i)}>
                        {t}
                      </button>
                    ))}
                  </div>

                  <div className="bottom-row">
                    <div style={{flex:1}}>
                      <div className="bottom-title">{activeVoice === "female" ? "Линда готова к занятию" : "Генри готов к занятию"}</div>
                      <div className="bottom-sub">{tabs[activeTab]} · следующая тема</div>
                    </div>
                    <button className="cta-btn" onClick={goStart}>Начать →</button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* FEATURES */}
      <section id="features" className="relative z-10 px-6 lg:px-12 py-20 max-w-7xl mx-auto">
        <div className="text-center mb-14">
          <div className="nxt-amber text-xs font-semibold tracking-[0.2em] mb-3">ПОЧЕМУ NXT.COACH</div>
          <h2 className="text-3xl md:text-5xl font-bold tracking-tight">Учись как с живым <span className="nxt-gold-text">репетитором</span></h2>
        </div>
        <div className="grid md:grid-cols-3 gap-6">
          {[
            {
              t:"10 предметов",
              d:"От программирования и математики до литературы и права. Каждый предмет с уникальной методикой.",
              i:<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#e8a020" strokeWidth="2" strokeLinecap="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>,
            },
            {
              t:"Голосовые занятия",
              d:"Говори с ментором голосом, получай озвученные ответы. Как на очном занятии, только 24/7.",
              i:<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#e8a020" strokeWidth="2" strokeLinecap="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/></svg>,
            },
            {
              t:"Память занятий",
              d:"Ментор помнит, что ты прошёл, где ошибался и что задал на дом. Непрерывное обучение.",
              i:<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#e8a020" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>,
            },
          ].map((f,i) => (
            <div key={i} className="nxt-glass-card p-7 relative nxt-glass-card-top">
              <div className="w-12 h-12 rounded-xl flex items-center justify-center mb-5" style={{background:"rgba(232,160,32,.08)", border:"1px solid rgba(232,160,32,.18)"}}>
                {f.i}
              </div>
              <div className="text-xl font-semibold mb-2">{f.t}</div>
              <div className="text-white/55 text-sm leading-relaxed">{f.d}</div>
            </div>
          ))}
        </div>
      </section>

      {/* TUTORS */}
      <section id="tutors" className="relative z-10 px-6 lg:px-12 py-20 max-w-7xl mx-auto">
        <div className="text-center mb-14">
          <div className="nxt-amber text-xs font-semibold tracking-[0.2em] mb-3">ТВОИ ПРЕПОДАВАТЕЛИ</div>
          <h2 className="text-3xl md:text-5xl font-bold tracking-tight">Выбери <span className="nxt-gold-text">голос</span></h2>
        </div>
        <div className="grid md:grid-cols-2 gap-6 max-w-4xl mx-auto">
          {[
            {id:"male", name:"Проф. Генри", role:"ИИ-ментор · мужской голос", photo: henryPhoto, desc:"Структурный, сфокусированный. Отлично объясняет STEM-дисциплины."},
            {id:"female", name:"Проф. Линда", role:"ИИ-ментор · женский голос", photo: lindaPhoto, desc:"Живой, поддерживающий. Сильна в гуманитарных и языках."},
          ].map((t) => (
            <div key={t.id} className="nxt-glass-card overflow-hidden relative group cursor-pointer" onClick={goStart}>
              <div className="relative h-72 overflow-hidden">
                <img src={t.photo} alt={t.name} className="w-full h-full object-cover" style={{objectPosition:"center 10%", filter:"brightness(.92) contrast(1.05)"}}/>
                <div className="absolute inset-0" style={{background:"linear-gradient(0deg, rgba(10,8,4,.95) 0%, transparent 60%)"}}/>
              </div>
              <div className="p-6 pt-2">
                <div className="flex items-center gap-2 mb-2">
                  <div className="live-dot live-dot-anim"/>
                  <span className="text-[10px] uppercase tracking-widest text-white/50 font-semibold">Онлайн</span>
                </div>
                <div className="text-2xl font-bold mb-1">{t.name}</div>
                <div className="text-sm nxt-amber mb-3">{t.role}</div>
                <div className="text-sm text-white/55 leading-relaxed">{t.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="relative z-10 px-6 lg:px-12 py-20 max-w-5xl mx-auto text-center">
        <div className="nxt-glass-card p-10 md:p-16 relative overflow-hidden nxt-glass-card-top">
          <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full" style={{background:"radial-gradient(circle, rgba(232,160,32,.18) 0%, transparent 60%)", pointerEvents:"none"}}/>
          <h2 className="text-3xl md:text-5xl font-bold mb-4 tracking-tight relative">
            Первые <span className="nxt-gold-text">12 сообщений</span> бесплатно
          </h2>
          <p className="text-white/55 text-base md:text-lg max-w-xl mx-auto mb-8 relative">
            Попробуй занятия с ИИ-ментором прямо сейчас. Без карты, без звонков.
          </p>
          <button data-testid="cta-footer-btn" onClick={goStart} className="nxt-gold-btn px-8 py-4 rounded-full text-base relative">
            Начать занятие →
          </button>
        </div>
      </section>

      <footer className="relative z-10 px-6 lg:px-12 py-10 max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-4 text-white/40 text-xs border-t" style={{borderColor:"rgba(232,160,32,.1)"}}>
        <div>© 2026 NXT.COACH · AI MENTOR PLATFORM</div>
        <div className="flex items-center gap-6">
          <a href="/pricing" className="hover:text-white/70">Тарифы</a>
          <a href="/auth" className="hover:text-white/70">Войти</a>
        </div>
      </footer>
    </>
  );
}
