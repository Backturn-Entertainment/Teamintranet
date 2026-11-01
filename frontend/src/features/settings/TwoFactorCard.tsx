import { useState } from "react";
import type { FormEvent } from "react";
import { QRCodeSVG } from "qrcode.react";
import { KeyRound, ShieldCheck } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { endpoints } from "../../lib/endpoints";
import { errorMessage } from "../../lib/api";
import type { TwoFactorSetup } from "../../lib/types";
import { Badge } from "../../components/ui/Badge";
import { Modal } from "../../components/ui/Modal";
import { FormField } from "../../components/ui/FormField";

/** 2FA aktivieren oder deaktivieren – inklusive QR-Code. */
export function TwoFactorCard() {
  const { user, applySession } = useAuth();
  const { success, error: toastError } = useToast();
  const [setup, setSetup] = useState<TwoFactorSetup | null>(null);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [disableOpen, setDisableOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!user) return null;

  const startSetup = async () => {
    setBusy(true);
    setError("");
    try {
      const response = await endpoints.twoFactor.setup();
      setSetup(response);
      setCode("");
    } catch (setupError) {
      toastError(errorMessage(setupError));
    } finally {
      setBusy(false);
    }
  };

  const enable = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const response = await endpoints.twoFactor.enable(code);
      applySession(response);
      setSetup(null);
      success("Zwei-Faktor-Authentifizierung aktiviert.");
    } catch (enableError) {
      setError(errorMessage(enableError));
    } finally {
      setBusy(false);
    }
  };

  const disable = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const response = await endpoints.twoFactor.disable(password, code);
      applySession(response);
      setDisableOpen(false);
      setPassword("");
      setCode("");
      success("Zwei-Faktor-Authentifizierung deaktiviert.");
    } catch (disableError) {
      setError(errorMessage(disableError));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <section className="security-card">
        <div className="security-card-head">
          <span className={`security-icon ${user.totpEnabled ? "is-on" : ""}`}><ShieldCheck size={20} /></span>
          <div>
            <strong>Zwei-Faktor-Authentifizierung</strong>
            <p>Schütze deinen Account mit einem Code aus deiner Authenticator-App.</p>
          </div>
          <Badge tone={user.totpEnabled ? "success" : "neutral"} dot>
            {user.totpEnabled ? "Aktiv" : "Aus"}
          </Badge>
        </div>
        <div className="security-card-actions">
          {user.totpEnabled ? (
            <button type="button" className="btn btn-danger-soft" onClick={() => { setDisableOpen(true); setError(""); }}>
              <KeyRound size={15} /> 2FA deaktivieren
            </button>
          ) : (
            <button type="button" className="btn btn-primary" onClick={startSetup} disabled={busy}>
              <ShieldCheck size={15} /> {busy ? "Wird vorbereitet…" : "2FA einrichten"}
            </button>
          )}
        </div>
      </section>

      <Modal
        open={Boolean(setup)}
        title="2FA einrichten"
        description="Scanne den QR-Code mit deiner Authenticator-App und bestätige anschließend den Code."
        onClose={() => setSetup(null)}
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setSetup(null)} disabled={busy}>Abbrechen</button>
            <button type="submit" form="two-factor-enable" className="btn btn-primary" disabled={busy || code.length !== 6}>
              {busy ? "Wird geprüft…" : "2FA aktivieren"}
            </button>
          </>
        }
      >
        {setup && (
          <div className="two-factor-setup">
            <div className="qr-box">
              <QRCodeSVG value={setup.otpauthUrl} size={180} bgColor="#ffffff" fgColor="#080b11" level="M" />
            </div>
            <p>Kein QR-Scan möglich? Gib diesen Schlüssel manuell ein:</p>
            <code className="secret-box">{setup.secret}</code>
            <form id="two-factor-enable" onSubmit={enable} className="form-stack">
              <FormField label="Bestätigungscode" htmlFor="two-factor-code" hint="Sechsstelliger Code aus der App.">
                <input
                  id="two-factor-code"
                  className="otp-input"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={code}
                  onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
                  placeholder="••••••"
                  required
                />
              </FormField>
              {error && <p className="form-alert" role="alert">{error}</p>}
            </form>
          </div>
        )}
      </Modal>

      <Modal
        open={disableOpen}
        title="2FA deaktivieren"
        description="Bestätige mit Passwort und aktuellem Authenticator-Code."
        onClose={() => setDisableOpen(false)}
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setDisableOpen(false)} disabled={busy}>Abbrechen</button>
            <button type="submit" form="two-factor-disable" className="btn btn-danger" disabled={busy}>
              {busy ? "Wird deaktiviert…" : "2FA deaktivieren"}
            </button>
          </>
        }
      >
        <form id="two-factor-disable" className="form-stack" onSubmit={disable}>
          <FormField label="Passwort" htmlFor="two-factor-password">
            <input
              id="two-factor-password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              required
            />
          </FormField>
          <FormField label="Authenticator-Code" htmlFor="two-factor-disable-code">
            <input
              id="two-factor-disable-code"
              className="otp-input"
              inputMode="numeric"
              maxLength={6}
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
              placeholder="••••••"
              required
            />
          </FormField>
          {error && <p className="form-alert" role="alert">{error}</p>}
        </form>
      </Modal>
    </>
  );
}
