import { useState } from "react";
import type { FormEvent } from "react";
import { useAuth } from "../../context/AuthContext";
import { endpoints } from "../../lib/endpoints";
import { errorMessage } from "../../lib/api";
import type { User } from "../../lib/types";
import { Modal } from "../../components/ui/Modal";
import { FormField } from "../../components/ui/FormField";

interface WarningFormProps {
  open: boolean;
  users: User[];
  onClose: () => void;
  onSaved: (message: string) => void;
}

const defaultPoints: Record<string, number> = { low: 1, medium: 3, high: 5 };

/** Verwarnung mit Schweregrad und Punkten erfassen. */
export function WarningForm({ open, users, onClose, onSaved }: WarningFormProps) {
  const { user } = useAuth();
  const [userId, setUserId] = useState("");
  const [reason, setReason] = useState("");
  const [severity, setSeverity] = useState("medium");
  const [points, setPoints] = useState(3);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const eligible = users.filter(
    (entry) => entry.isActive && user && entry.roleLevel < user.roleLevel && entry.id !== user.id
  );

  const changeSeverity = (value: string) => {
    setSeverity(value);
    setPoints(defaultPoints[value] ?? 3);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    if (!userId) {
      setError("Bitte wähle ein Teammitglied aus.");
      return;
    }
    setSaving(true);
    try {
      await endpoints.warnings.create({ userId: Number(userId), reason, severity, points });
      onSaved("Verwarnung erstellt.");
    } catch (saveError) {
      setError(errorMessage(saveError));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      title="Verwarnung erstellen"
      description="Die Verwarnung wird dem Mitglied und im Team-Protokoll angezeigt."
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>Abbrechen</button>
          <button type="submit" form="warning-form" className="btn btn-primary" disabled={saving || !userId}>
            {saving ? "Wird erstellt…" : "Verwarnung aussprechen"}
          </button>
        </>
      }
    >
      <form id="warning-form" className="form-stack" onSubmit={submit}>
        <FormField label="Teammitglied" htmlFor="warning-user" hint="Nur Mitglieder mit niedrigerem Rang.">
          <select id="warning-user" value={userId} onChange={(event) => setUserId(event.target.value)} required>
            <option value="">Mitglied auswählen…</option>
            {eligible.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.displayName} (@{entry.username}) · {entry.roleName}
              </option>
            ))}
          </select>
        </FormField>
        <div className="form-row">
          <FormField label="Schweregrad" htmlFor="warning-severity">
            <select id="warning-severity" value={severity} onChange={(event) => changeSeverity(event.target.value)}>
              <option value="low">Leicht</option>
              <option value="medium">Mittel</option>
              <option value="high">Schwer</option>
            </select>
          </FormField>
          <FormField label="Punkte" htmlFor="warning-points">
            <input
              id="warning-points"
              type="number"
              min={1}
              max={100}
              value={points}
              onChange={(event) => setPoints(Number(event.target.value))}
              required
            />
          </FormField>
        </div>
        <FormField label="Grund" htmlFor="warning-reason">
          <textarea
            id="warning-reason"
            rows={4}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Was ist vorgefallen?"
            maxLength={500}
            required
          />
        </FormField>
        {eligible.length === 0 && <p className="form-hint">Keine passenden Mitglieder für deinen Rang verfügbar.</p>}
        {error && <p className="form-alert" role="alert">{error}</p>}
      </form>
    </Modal>
  );
}
