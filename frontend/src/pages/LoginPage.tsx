import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  ShieldCheck,
  Sparkles
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { errorMessage } from "../lib/api";

/** Ruhige, zentrierte Anmeldung im Stil der Novro/Umbrel-Referenz. */
export function LoginPage() {
  const { user, loading, login, verifyTwoFactor } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [challenge, setChallenge] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && user) navigate("/", { replace: true });
  }, [user, loading, navigate]);

  const submitPassword = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const nextChallenge = await login(username.trim(), password);
      if (nextChallenge) setChallenge(nextChallenge);
      else navigate("/", { replace: true });
    } catch (loginError) {
      setError(errorMessage(loginError));
    } finally {
      setSubmitting(false);
    }
  };

  const submitCode = async (event: FormEvent) => {
    event.preventDefault();
    if (!challenge) return;
    setError("");
    setSubmitting(true);
    try {
      await verifyTwoFactor(challenge, code.trim());
      navigate("/", { replace: true });
    } catch (codeError) {
      setError(errorMessage(codeError));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-orb auth-orb-one" />
      <div className="auth-orb auth-orb-two" />
      <main className="auth-shell">
        <header className="auth-brand">
          <img src="/logo-wordmark-transparent.png" alt="BACKTURN Entertainment" />
          <span className="auth-brand-badge">
            <Sparkles size={12} /> Team Intranet
          </span>
        </header>

        <section className="auth-card">
          {challenge ? (
            <>
              <div className="auth-heading">
                <span className="auth-icon"><ShieldCheck size={21} /></span>
                <h1>Zwei-Faktor-Code</h1>
                <p>Öffne deine Authenticator-App und bestätige den aktuellen Code.</p>
              </div>
              <form onSubmit={submitCode} className="auth-form">
                <label className="auth-field" htmlFor="totp">
                  <span>Bestätigungscode</span>
                  <input
                    id="totp"
                    className="otp-input"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    value={code}
                    onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
                    placeholder="••••••"
                    autoFocus
                    required
                  />
                </label>
                {error && <p className="auth-alert" role="alert">{error}</p>}
                <button type="submit" className="btn auth-submit" disabled={submitting || code.length !== 6}>
                  {submitting ? <span className="btn-wait"><span className="spinner spinner-sm" /> Wird geprüft</span> : <>Anmelden <ArrowRight size={17} /></>}
                </button>
                <button
                  type="button"
                  className="auth-back"
                  onClick={() => {
                    setChallenge(null);
                    setCode("");
                    setError("");
                  }}
                >
                  <ArrowLeft size={14} /> Zurück zur Anmeldung
                </button>
              </form>
            </>
          ) : (
            <>
              <div className="auth-heading">
                <span className="auth-icon"><KeyRound size={21} /></span>
                <h1>Willkommen zurück</h1>
                <p>Melde dich mit deinem Intranet-Account an.</p>
              </div>
              <form onSubmit={submitPassword} className="auth-form">
                <label className="auth-field" htmlFor="username">
                  <span>Benutzername</span>
                  <input
                    id="username"
                    value={username}
                    onChange={(event) => setUsername(event.target.value)}
                    placeholder="dein.name"
                    autoComplete="username"
                    autoFocus
                    required
                  />
                </label>
                <label className="auth-field" htmlFor="password">
                  <span>Passwort</span>
                  <span className="auth-password">
                    <input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      placeholder="••••••••"
                      autoComplete="current-password"
                      required
                    />
                    <button
                      type="button"
                      className="auth-eye"
                      onClick={() => setShowPassword((current) => !current)}
                      aria-label={showPassword ? "Passwort verbergen" : "Passwort anzeigen"}
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </span>
                </label>
                {error && <p className="auth-alert" role="alert">{error}</p>}
                <button type="submit" className="btn auth-submit" disabled={submitting}>
                  {submitting ? <span className="btn-wait"><span className="spinner spinner-sm" /> Anmeldung läuft</span> : <>Anmelden <ArrowRight size={17} /></>}
                </button>
              </form>
              <p className="auth-help">Passwort vergessen? Wende dich an die Administration.</p>
            </>
          )}
        </section>

        <footer className="auth-footer">
          <span><ShieldCheck size={13} /> Sicherer Teamzugang</span>
          <p>© {new Date().getFullYear()} BACKTURN Entertainment</p>
        </footer>
      </main>
    </div>
  );
}
