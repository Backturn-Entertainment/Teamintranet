import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  ShieldCheck,
  Sparkles,
  UserRound
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { errorMessage } from "../lib/api";

const features = [
  "Alle Neuigkeiten und Projekte an einem Ort",
  "Moderation, Rollen und Teamorganisation",
  "Team-Cloud, Urlaub und Discord verbunden"
];

/** Anmeldung mit optionalem zweiten Faktor. */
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
    <div className="login-page">
      <div className="login-orb orb-one" />
      <div className="login-orb orb-two" />
      <div className="login-grid" />

      <section className="login-brand">
        <img src="/logo-wordmark-transparent.png" alt="BACKTURN Entertainment" className="login-logo" />
        <span className="login-badge">
          <Sparkles size={13} /> Team Intranet
        </span>
        <h1>Wo das Team<br />zusammenläuft.</h1>
        <p className="login-lead">
          Neuigkeiten, Moderation, Projekte und alle internen Werkzeuge – gebündelt in
          einem modernen Dashboard.
        </p>
        <ul className="login-features">
          {features.map((feature) => (
            <li key={feature}>
              <span><Check size={14} /></span>
              {feature}
            </li>
          ))}
        </ul>
        <p className="login-footnote">
          Interner Zugang · Nur für Teammitglieder von BACKTURN Entertainment
        </p>
      </section>

      <section className="login-card-wrap">
        <div className="login-card">
          {challenge ? (
            <>
              <span className="login-card-icon"><ShieldCheck size={24} /></span>
              <h2>Zwei-Faktor-Code</h2>
              <p className="login-card-text">
                Öffne deine Authenticator-App und gib den aktuellen sechsstelligen Code ein.
              </p>
              <form onSubmit={submitCode} className="login-form">
                <label className="form-field" htmlFor="totp">
                  <span className="form-label">Bestätigungscode</span>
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
                {error && <p className="form-alert" role="alert">{error}</p>}
                <button type="submit" className="btn btn-primary btn-lg" disabled={submitting || code.length !== 6}>
                  {submitting ? "Wird geprüft…" : "Anmelden"} <ArrowRight size={17} />
                </button>
                <button
                  type="button"
                  className="text-button login-back"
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
              <span className="login-card-icon"><KeyRound size={24} /></span>
              <h2>Willkommen zurück</h2>
              <p className="login-card-text">Melde dich mit deinem Intranet-Account an.</p>
              <form onSubmit={submitPassword} className="login-form">
                <label className="form-field" htmlFor="username">
                  <span className="form-label">Benutzername</span>
                  <span className="input-with-icon">
                    <UserRound size={17} />
                    <input
                      id="username"
                      value={username}
                      onChange={(event) => setUsername(event.target.value)}
                      placeholder="dein.name"
                      autoComplete="username"
                      autoFocus
                      required
                    />
                  </span>
                </label>
                <label className="form-field" htmlFor="password">
                  <span className="form-label">Passwort</span>
                  <span className="input-with-icon">
                    <KeyRound size={17} />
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
                      className="input-action"
                      onClick={() => setShowPassword((current) => !current)}
                      aria-label={showPassword ? "Passwort verbergen" : "Passwort anzeigen"}
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </span>
                </label>
                {error && <p className="form-alert" role="alert">{error}</p>}
                <button type="submit" className="btn btn-primary btn-lg" disabled={submitting}>
                  {submitting ? "Anmeldung läuft…" : "Anmelden"} <ArrowRight size={17} />
                </button>
              </form>
              <p className="login-help">
                Passwort vergessen? Wende dich an die Administration.
              </p>
            </>
          )}
        </div>
        <p className="login-legal">© {new Date().getFullYear()} BACKTURN Entertainment · Interner Zugang</p>
      </section>
    </div>
  );
}
