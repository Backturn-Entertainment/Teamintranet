import { useState } from "react";
import type { FormEvent } from "react";
import { useAuth } from "../../context/AuthContext";
import { endpoints } from "../../lib/endpoints";
import { errorMessage } from "../../lib/api";
import type { User } from "../../lib/types";
import { Modal } from "../../components/ui/Modal";
import { FormField } from "../../components/ui/FormField";

interface BanFormProps {
  open: boolean;
  users: User[];
  onClose: () => void;
  onSaved: (message: string) => void;
}

const durations = [
  { value: 24, label: "1 Tag" },
  { value: 72, label: "3 Tage" },
  { value: 168, label: "7 Tage" },
  { value: 720, label: "30 Tage" },
  { value: 0, label: "Unbegrenzt" }
];

/** Sperre mit optionaler Dauer verhängen. */
export function BanForm({ open, users, onClose, onSaved }: BanFormProps) {
  const { user } = useAuth();
  const [userId, setUserId] = useState("");
  const [reason, setReason] = useState("");
  const [durationHours, setDurationHours] = useState(168);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const eligible = users.filter(
    (entry) => entry.isActive && user && entry.roleLevel < user.roleLevel && entry.id !== user.id
  );

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    if (!userId) {
      setError("Bitte wähle ein Teammitglied aus.");
      return;
    }
    setSaving(true);
    try {
      await endpoints.bans.create({ userId: Number(userId), reason, durationHours });
      onSaved("Ban verhängt.");
    } catch (saveError) {
      setError(errorMessage(saveError));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      title="Account sperren"
      description="Der Account wird sofort abgemeldet und kann sich während der Sperre nicht anmelden."
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>Abbrechen</button>
          <button type="submit" form="ban-form" className="btn btn-danger" disabled={saving || !userId}>
            {saving ? "Wird gesperrt…" : "Ban verhängen"}
          </button>
        </>
      }
    >
      <form id="ban-form" className="form-stack" onSubmit={submit}>
        <FormField label="Teammitglied" htmlFor="ban-user" hint="Nur Mitglieder mit niedrigerem Rang.">
          <select id="ban-user" value={userId} onChange={(event) => setUserId(event.target.value)} required>
            <option value="">Mitglied auswählen…</option>
            {eligible.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.displayName} (@{entry.username}) · {entry.roleName}
              </option>
            ))}
          </select>
        </FormField>
        <FormField label="Dauer" htmlFor="ban-duration">
          <select id="ban-duration" value={durationHours} onChange={(event) => setDurationHours(Number(event.target.value))}>
            {durations.map((duration) => (
              <option key={duration.value} value={duration.value}>{duration.label}</option>
            ))}
          </select>
        </FormField>
        <FormField label="Grund" htmlFor="ban-reason">
          <textarea
            id="ban-reason"
            rows={4}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Begründe die Sperre nachvollziehbar…"
            maxLength={500}
            required
          />
        </FormField>
        {error && <p className="form-alert" role="alert">{error}</p>}
      </form>
    </Modal>
  );
}
