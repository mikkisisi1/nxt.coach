import { useState } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { useAuth } from "@/lib/auth";

export default function AuthPage() {
  const [searchParams] = useSearchParams();
  const [mode, setMode] = useState(searchParams.get("mode") === "register" ? "register" : "login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const { login, register } = useAuth();
  const navigate = useNavigate();

  const submit = async (e) => {
    e.preventDefault();
    setErr("");
    setBusy(true);
    try {
      if (mode === "login") {
        await login(email, password);
      } else {
        await register(email, password, name || email.split("@")[0]);
      }
      navigate("/subjects");
    } catch (e) {
      setErr(e?.response?.data?.detail || "Ошибка. Проверь данные.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <nav className="px-6 lg:px-12 py-6 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center nxt-gold-gradient" style={{boxShadow:"0 0 24px rgba(232,160,32,.35)"}}>
            <span style={{color:"#120800", fontWeight:800, fontSize:16}}>N</span>
          </div>
          <div>
            <div style={{fontWeight:700, letterSpacing:".18em", fontSize:13}}>NXT.COACH</div>
          </div>
        </Link>
      </nav>

      <div className="flex-1 flex items-center justify-center px-6 py-10">
        <div className="w-full max-w-md nxt-glass-card p-8 md:p-10 relative nxt-glass-card-top" data-testid="auth-card">
          <div className="text-center mb-8">
            <div className="text-[11px] uppercase tracking-[0.2em] nxt-amber font-semibold mb-2">
              {mode === "login" ? "ВХОД" : "РЕГИСТРАЦИЯ"}
            </div>
            <h1 className="text-3xl font-bold tracking-tight">
              {mode === "login" ? "С возвращением" : (<><span>Начни </span><span className="nxt-gold-text">бесплатно</span></>)}
            </h1>
            <p className="text-white/50 text-sm mt-2">
              {mode === "login" ? "Войди, чтобы продолжить занятие" : "12 сообщений бесплатно · без карты"}
            </p>
          </div>

          <form onSubmit={submit} className="space-y-4">
            {mode === "register" && (
              <div>
                <label className="text-xs text-white/50 uppercase tracking-wider mb-1.5 block">Имя</label>
                <input
                  type="text"
                  placeholder="Как к тебе обращаться"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="nxt-input"
                  data-testid="auth-name-input"
                />
              </div>
            )}
            <div>
              <label className="text-xs text-white/50 uppercase tracking-wider mb-1.5 block">Email</label>
              <input
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="nxt-input"
                data-testid="auth-email-input"
              />
            </div>
            <div>
              <label className="text-xs text-white/50 uppercase tracking-wider mb-1.5 block">Пароль</label>
              <input
                type="password"
                placeholder={mode === "register" ? "Минимум 6 символов" : "Пароль"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                className="nxt-input"
                data-testid="auth-password-input"
              />
            </div>

            {err && (
              <div className="text-xs text-red-300 bg-red-950/40 border border-red-900/50 rounded-lg p-3" data-testid="auth-error">
                {err}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="nxt-gold-btn w-full rounded-full py-3.5 text-base mt-2"
              data-testid="auth-submit-btn"
            >
              {busy ? "Секунду…" : mode === "login" ? "Войти" : "Создать аккаунт"}
            </button>
          </form>

          <div className="text-center mt-6 text-sm text-white/50">
            {mode === "login" ? (
              <>Нет аккаунта?{" "}
                <button onClick={() => setMode("register")} className="nxt-amber hover:underline font-semibold" data-testid="auth-switch-register">
                  Зарегистрироваться
                </button>
              </>
            ) : (
              <>Уже есть аккаунт?{" "}
                <button onClick={() => setMode("login")} className="nxt-amber hover:underline font-semibold" data-testid="auth-switch-login">
                  Войти
                </button>
              </>
            )}
          </div>

          <div className="mt-8 pt-6 border-t border-white/5 text-center text-[11px] text-white/30">
            <div className="mb-1">💡 STUB: Регистрация локальная (email + пароль).</div>
            <div>Полная интеграция с Google OAuth — в следующей итерации.</div>
          </div>
        </div>
      </div>
    </div>
  );
}
