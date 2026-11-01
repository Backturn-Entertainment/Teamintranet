import { useState } from "react";
import type { FormEvent } from "react";
import { endpoints } from "../../lib/endpoints";
import { errorMessage } from "../../lib/api";
import type { User } from "../../lib/types";
import { Modal } from "../../components/ui/Modal";
import { FormField } from "../../components/ui/FormField";

interface PasswordResetFormProps {
  open: boolean;
  target: User;
  onClose: () => void;
  onSaved: (message: string) => void;
}

/** Administrator setzt ein neues Passwort und meldet alte Sessions ab. */
export function PasswordResetForm({ open, target, onClose, onSaved }: PasswordResetFormProps) {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    if (password !== confirmation) {
      setError("Die Passwörter stimmen nicht überein.");
      return;
    }
    setSaving(true);
    try {
      await endpoints.users.setPassword(target.id, password);
      onSaved(`Passwort für ${target.displayName} zurückgesetzt.`);
    } catch (saveError) {
      setError(errorMessage(saveError));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      title="Passwort zurücksetzen"
      description={`Alle bestehenden Sessions von ${target.displayName} werden beendet.`}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>Abbrechen</button>
          <button type="submit" form="password-reset-form" className="btn btn-primary" disabled={saving}>
            {saving ? "Wird gespeichert…" : "Passwort setzen"}
          </button>
        </>
      }
    >
      <form id="password-reset-form" className="form-stack" onSubmit={submit}>
        <FormField label="Neues Passwort" htmlFor="reset-password" hint="Mindestens 8 Zeichen.">
          <input
            id="reset-password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="new-password"
            minLength={8}
            required
            autoFocus
          />
        </FormField>
        <FormField label="Passwort wiederholen" htmlFor="reset-confirmation">
          <input
            id="reset-confirmation"
            type="password"
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            autoComplete="new-password"
            minLength={8}
            required
          />
        </FormField>
        {error && <p className="form-alert" role="alert">{error}</p>}
      </form>
    </Modal>
  );
}
