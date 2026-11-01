import { useState } from "react";
import type { FormEvent } from "react";
import { LockKeyhole } from "lucide-react";
import { useToast } from "../../context/ToastContext";
import { endpoints } from "../../lib/endpoints";
import { errorMessage } from "../../lib/api";
import { FormField } from "../../components/ui/FormField";
import { TwoFactorCard } from "./TwoFactorCard";

/** Passwortwechsel und 2FA-Verwaltung. */
export function SecurityPanel() {
  const { success, error: toastError } = useToast();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const changePassword = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    if (newPassword !== confirmation) {
      setError("Die neuen Passwörter stimmen nicht überein.");
      return;
    }
    setSaving(true);
    try {
      await endpoints.profile.changePassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmation("");
      success("Passwort geändert. Andere Sessions wurden abgemeldet.");
    } catch (changeError) {
      const message = errorMessage(changeError);
      setError(message);
      toastError(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="panel-heading">
        <div>
          <h2>Sicherheit</h2>
          <p>Passwort und Zwei-Faktor-Authentifizierung verwalten.</p>
        </div>
      </div>

      <section className="security-section">
        <div className="security-section-head">
          <span className="security-icon"><LockKeyhole size={20} /></span>
          <div>
            <strong>Passwort ändern</strong>
            <p>Nach der Änderung werden alle anderen Sessions beendet.</p>
          </div>
        </div>
        <form className="password-form" onSubmit={changePassword}>
          <FormField label="Aktuelles Passwort" htmlFor="current-password">
            <input
              id="current-password"
              type="password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              autoComplete="current-password"
              required
            />
          </FormField>
          <div className="form-row">
            <FormField label="Neues Passwort" htmlFor="new-password" hint="Mindestens 8 Zeichen.">
              <input
                id="new-password"
                type="password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                minLength={8}
                autoComplete="new-password"
                required
              />
            </FormField>
            <FormField label="Wiederholen" htmlFor="confirm-password">
              <input
                id="confirm-password"
                type="password"
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
                minLength={8}
                autoComplete="new-password"
                required
              />
            </FormField>
          </div>
          {error && <p className="form-alert" role="alert">{error}</p>}
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Wird geändert…" : "Passwort aktualisieren"}
          </button>
        </form>
      </section>

      <TwoFactorCard />
    </>
  );
}
