import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  LayoutGrid,
  ShieldCheck,
  X,
  XCircle
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { errorMessage } from "../lib/api";
import { ThemeScene } from "../components/layout/ThemeScene";

/** Ruhige, zentrierte Anmeldung auf dem Graphit-Raster. */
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
      <ThemeScene theme="graphite" className="auth-scene" />
      <main className="auth-shell">
        <header className="auth-brand">
          <img src="./Logo/logo-wordmark-transparent.png" alt="BACKTURN Entertainment" />
          <span className="auth-brand-badge">
            <LayoutGrid size={12} /> Graphit · Team Intranet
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
                    className={`otp-input${error ? " has-error" : ""}`}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    value={code}
                    onChange={(event) => {
                      setCode(event.target.value.replace(/\D/g, ""));
                      if (error) setError("");
                    }}
                    placeholder="••••••"
                    autoFocus
                    required
                  />
                </label>
                {error && <AuthNotification message={error} onClose={() => setError("")} />}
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
                    className={error ? "has-error" : undefined}
                    aria-invalid={Boolean(error)}
                    value={username}
                    onChange={(event) => {
                      setUsername(event.target.value);
                      if (error) setError("");
                    }}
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
                      className={error ? "has-error" : undefined}
                      aria-invalid={Boolean(error)}
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(event) => {
                        setPassword(event.target.value);
                        if (error) setError("");
                      }}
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
                {error && <AuthNotification message={error} onClose={() => setError("")} />}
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
      <BackgroundMusic />
    </div>
  );
}

function AuthNotification({ message, onClose }: { message: string; onClose: () => void }) {
  return (
    <div className="auth-notification" role="alert">
      <span className="auth-notification-icon"><XCircle size={18} /></span>
      <div className="auth-notification-content">
        <strong>Anmeldung fehlgeschlagen</strong>
        <p>{message}</p>
      </div>
      <button
        type="button"
        className="auth-notification-close"
        onClick={onClose}
        aria-label="Meldung schließen"
      >
        <X size={14} />
      </button>
    </div>
  );
}

function BackgroundMusic() {
  const [isOn, setIsOn] = useState(false);

  return (
    <div className="BackgroundMusic">
      <button
          type="button"
          className="BackgroundMusic-Btn"
          aria-label="Background-Music"
          onClick={(event) => {
            setIsOn((current) => !current);
            event.currentTarget.classList.toggle("bg-music-Btn-onclick");
          }}
        >
          {isOn ? (
            <>
              <p>v Background-Music</p>
              <audio controls loop src="./public/Music/Theme1.mp3">Theme</audio>
            </>
          ) : (
            <p>► Background-Music</p>
          )}
      </button>
    </div>
  );
}
