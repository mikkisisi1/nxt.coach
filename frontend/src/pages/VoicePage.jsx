import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import henryPhoto from "@/assets/henry.jpg";
import lindaPhoto from "@/assets/linda.jpg";
import { ArrowRight, ArrowLeft, Check } from "lucide-react";

export default function VoicePage() {
  const [voice, setVoice] = useState("male");
  const { user, updatePrefs } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (user?.selected_voice) setVoice(user.selected_voice);
  }, [user]);

  const start = async () => {
    await updatePrefs({ selected_voice: voice });
    navigate("/chat");
  };

  const options = [
    { id: "male", name: "Проф. Генри", role: "мужской голос · структурный, сфокусированный", photo: henryPhoto, desc: "Силён в STEM: математика, физика, программирование." },
    { id: "female", name: "Проф. Линда", role: "женский голос · живой, поддерживающий", photo: lindaPhoto, desc: "Силён в гуманитарных: литература, языки, история." },
  ];

  return (
    <div className="min-h-screen">
      <nav className="px-6 lg:px-12 py-6 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center nxt-gold-gradient" style={{boxShadow:"0 0 24px rgba(232,160,32,.35)"}}>
            <span style={{color:"#120800", fontWeight:800, fontSize:16}}>N</span>
          </div>
          <div style={{fontWeight:700, letterSpacing:".18em", fontSize:13}}>NXT.COACH</div>
        </Link>
        <button onClick={() => navigate("/subjects")} className="nxt-dark-btn rounded-full px-4 py-2 flex items-center gap-1.5 text-sm" data-testid="voice-back-btn">
          <ArrowLeft size={14}/> Назад
        </button>
      </nav>

      <div className="max-w-4xl mx-auto px-6 py-8 md:py-12">
        <div className="text-center mb-10">
          <div className="text-[11px] uppercase tracking-[0.2em] nxt-amber font-semibold mb-3">ШАГ 2 ИЗ 2</div>
          <h1 className="text-3xl md:text-5xl font-bold tracking-tight mb-3">Выбери <span className="nxt-gold-text">голос</span></h1>
          <p className="text-white/55 text-sm md:text-base">Кто будет вести твои занятия?</p>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {options.map((o) => {
            const active = voice === o.id;
            return (
              <button
                key={o.id}
                onClick={() => setVoice(o.id)}
                data-testid={`voice-select-${o.id}`}
                className="nxt-glass-card overflow-hidden text-left transition-all duration-200 hover:-translate-y-1 relative"
                style={{
                  borderColor: active ? "rgba(250,200,64,.6)" : undefined,
                  boxShadow: active ? "0 0 0 1px rgba(250,200,64,.4), 0 14px 40px rgba(200,120,0,.4), 0 0 50px rgba(232,160,32,.3)" : undefined,
                }}
              >
                {active && (
                  <div className="absolute top-4 right-4 z-10 w-8 h-8 rounded-full nxt-gold-gradient flex items-center justify-center" style={{boxShadow:"0 4px 12px rgba(224,144,16,.5)"}}>
                    <Check size={16} color="#120800" strokeWidth={3}/>
                  </div>
                )}
                <div className="h-64 relative overflow-hidden">
                  <img src={o.photo} alt={o.name} className="w-full h-full object-cover" style={{objectPosition:"center 10%", filter: active ? "brightness(1) contrast(1.05)" : "brightness(.85) contrast(1.05)"}}/>
                  <div className="absolute inset-0" style={{background:"linear-gradient(0deg, rgba(10,8,4,.95) 0%, transparent 55%)"}}/>
                </div>
                <div className="p-6 pt-3">
                  <div className="text-2xl font-bold mb-1">{o.name}</div>
                  <div className="text-sm nxt-amber mb-3">{o.role}</div>
                  <div className="text-sm text-white/55">{o.desc}</div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="flex justify-center mt-10">
          <button onClick={start} className="nxt-gold-btn rounded-full px-8 py-4 flex items-center gap-2" data-testid="voice-start-btn">
            Начать занятие <ArrowRight size={16}/>
          </button>
        </div>
      </div>
    </div>
  );
}
