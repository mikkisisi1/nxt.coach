import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Code2, Sigma, Atom, FlaskConical, Dna, Languages, Landmark, BookOpen, TrendingUp, Scale, LogOut, ArrowRight } from "lucide-react";

const ICONS = {
  Code2, Sigma, Atom, FlaskConical, Dna, Languages, Landmark, BookOpen, TrendingUp, Scale,
};

export default function SubjectsPage() {
  const [subjects, setSubjects] = useState([]);
  const [selected, setSelected] = useState(null);
  const { user, updatePrefs, logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    api.get("/subjects").then(({ data }) => setSubjects(data.subjects || []));
  }, []);

  useEffect(() => {
    if (user?.selected_subject) setSelected(user.selected_subject);
  }, [user]);

  const continueFlow = async () => {
    if (!selected) return;
    await updatePrefs({ selected_subject: selected });
    navigate("/voice");
  };

  return (
    <div className="min-h-screen">
      <nav className="px-6 lg:px-12 py-6 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center nxt-gold-gradient" style={{boxShadow:"0 0 24px rgba(232,160,32,.35)"}}>
            <span style={{color:"#120800", fontWeight:800, fontSize:16}}>N</span>
          </div>
          <div style={{fontWeight:700, letterSpacing:".18em", fontSize:13}}>NXT.COACH</div>
        </Link>
        <div className="flex items-center gap-3 text-sm">
          <span className="hidden sm:block text-white/50">{user?.name}</span>
          <button onClick={logout} className="nxt-dark-btn rounded-full px-4 py-2 flex items-center gap-1.5" data-testid="logout-btn">
            <LogOut size={14}/> Выйти
          </button>
        </div>
      </nav>

      <div className="max-w-4xl mx-auto px-6 py-8 md:py-12">
        <div className="text-center mb-10">
          <div className="text-[11px] uppercase tracking-[0.2em] nxt-amber font-semibold mb-3">ШАГ 1 ИЗ 2</div>
          <h1 className="text-3xl md:text-5xl font-bold tracking-tight mb-3">Выбери <span className="nxt-gold-text">предмет</span></h1>
          <p className="text-white/55 text-sm md:text-base">10 предметов. По каждому — свой преподавательский стиль и методика.</p>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 md:gap-4">
          {subjects.map((s) => {
            const Icon = ICONS[s.icon] || BookOpen;
            const active = selected === s.id;
            return (
              <button
                key={s.id}
                onClick={() => setSelected(s.id)}
                data-testid={`subject-card-${s.id}`}
                className="nxt-glass-card p-5 flex flex-col items-center text-center gap-3 transition-all duration-200 hover:-translate-y-1"
                style={{
                  borderColor: active ? "rgba(250,200,64,.6)" : undefined,
                  boxShadow: active ? "0 0 0 1px rgba(250,200,64,.4), 0 12px 36px rgba(200,120,0,.35), 0 0 40px rgba(232,160,32,.25)" : undefined,
                }}
              >
                <div
                  className="w-12 h-12 rounded-xl flex items-center justify-center"
                  style={{
                    background: active ? "linear-gradient(180deg, #fac840, #e09010)" : "rgba(232,160,32,.08)",
                    border: active ? "1px solid rgba(250,200,64,.5)" : "1px solid rgba(232,160,32,.18)",
                  }}
                >
                  <Icon size={22} color={active ? "#120800" : "#e8a020"} strokeWidth={2}/>
                </div>
                <div className={`text-sm font-semibold ${active ? "text-white" : "text-white/80"}`}>{s.name}</div>
              </button>
            );
          })}
        </div>

        <div className="flex justify-center mt-10">
          <button
            disabled={!selected}
            onClick={continueFlow}
            className="nxt-gold-btn rounded-full px-8 py-4 flex items-center gap-2"
            data-testid="subjects-continue-btn"
          >
            Далее: выбрать голос <ArrowRight size={16}/>
          </button>
        </div>
      </div>
    </div>
  );
}
