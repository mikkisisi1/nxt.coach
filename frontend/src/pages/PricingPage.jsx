import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Check, Sparkles, ArrowLeft } from "lucide-react";

export default function PricingPage() {
  const [tariffs, setTariffs] = useState([]);
  const [busy, setBusy] = useState(null);
  const [msg, setMsg] = useState("");
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    api.get("/payments/tariffs").then(({ data }) => setTariffs(data.tariffs || []));
  }, []);

  const activate = async (tariffId) => {
    if (!user) {
      navigate("/auth?mode=register");
      return;
    }
    setBusy(tariffId);
    setMsg("");
    try {
      const { data } = await api.post("/payments/activate", { tariff_id: tariffId });
      setMsg(`✓ ${data.message || "Тариф активирован."}`);
      setTimeout(() => navigate("/chat"), 1200);
    } catch (e) {
      setMsg(e?.response?.data?.detail || "Ошибка активации.");
    } finally {
      setBusy(null);
    }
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
        <button onClick={() => navigate(-1)} className="nxt-dark-btn rounded-full px-4 py-2 flex items-center gap-1.5 text-sm">
          <ArrowLeft size={14}/> Назад
        </button>
      </nav>

      <div className="max-w-6xl mx-auto px-6 py-10 md:py-16">
        <div className="text-center mb-12">
          <div className="text-[11px] uppercase tracking-[0.2em] nxt-amber font-semibold mb-3">ТАРИФЫ</div>
          <h1 className="text-4xl md:text-6xl font-bold tracking-tight mb-4">Простое <span className="nxt-gold-text">ценообразование</span></h1>
          <p className="text-white/55 text-base md:text-lg">Попробуй бесплатно. Продли когда понадобится больше.</p>
        </div>

        {msg && (
          <div className="max-w-md mx-auto mb-8 text-center text-sm p-3 rounded-xl" style={{background:"rgba(232,160,32,.1)", border:"1px solid rgba(232,160,32,.25)"}} data-testid="pricing-msg">
            {msg}
          </div>
        )}

        <div className="grid md:grid-cols-3 gap-6">
          {tariffs.map((t) => {
            const isRec = t.recommended;
            return (
              <div
                key={t.id}
                data-testid={`tariff-card-${t.id}`}
                className="nxt-glass-card p-7 md:p-8 relative nxt-glass-card-top flex flex-col"
                style={
                  isRec
                    ? {
                        borderColor: "rgba(250,200,64,.5)",
                        boxShadow:
                          "0 0 0 1px rgba(250,200,64,.4), 0 20px 50px rgba(200,120,0,.35), 0 0 60px rgba(232,160,32,.22), inset 0 1px 0 rgba(255,255,255,.08)",
                      }
                    : {}
                }
              >
                {isRec && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full text-[10px] font-bold tracking-widest flex items-center gap-1 nxt-gold-gradient" style={{color:"#120800", boxShadow:"0 6px 20px rgba(224,144,16,.5)"}}>
                    <Sparkles size={10}/> РЕКОМЕНДУЕМ
                  </div>
                )}

                <div className="text-lg font-semibold text-white/90">{t.name}</div>
                <div className="flex items-baseline gap-1 mt-4">
                  <span className="text-5xl font-extrabold">{t.price_rub === 0 ? "0" : t.price_rub.toLocaleString("ru-RU")}</span>
                  <span className="text-white/40 text-sm">₽{t.price_rub !== 0 && (t.id === "month" ? "/мес" : "/год")}</span>
                </div>
                <div className="text-xs text-white/45 mt-1">
                  {t.messages > 0 ? `${t.messages} сообщений` : `${t.minutes} минут занятий`}
                </div>

                <ul className="mt-6 space-y-3 flex-1">
                  {t.features.map((f, i) => (
                    <li key={i} className="flex items-start gap-2.5 text-sm text-white/75">
                      <span className="mt-0.5 w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0" style={{background:"rgba(232,160,32,.15)"}}>
                        <Check size={10} color="#e8a020" strokeWidth={3}/>
                      </span>
                      {f}
                    </li>
                  ))}
                </ul>

                <button
                  onClick={() => activate(t.id)}
                  disabled={busy === t.id || t.id === "free"}
                  className={`mt-7 rounded-full py-3 text-sm font-semibold ${isRec ? "nxt-gold-btn" : "nxt-dark-btn"}`}
                  data-testid={`tariff-activate-${t.id}`}
                >
                  {busy === t.id ? "Секунду…" : t.id === "free" ? "По умолчанию" : "Активировать"}
                </button>
              </div>
            );
          })}
        </div>

        <div className="mt-14 text-center text-xs text-white/40 max-w-2xl mx-auto p-4 rounded-xl" style={{background:"rgba(232,160,32,.04)", border:"1px dashed rgba(232,160,32,.18)"}}>
          💡 <strong>STUB:</strong> Оплата сейчас — заглушка (тариф активируется без реальной транзакции). Полная интеграция Stripe/ЮKassa — в следующей итерации.
        </div>
      </div>
    </div>
  );
}
