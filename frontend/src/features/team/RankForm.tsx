import { useState } from "react";
import type { FormEvent } from "react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { endpoints } from "../../lib/endpoints";
import { errorMessage } from "../../lib/api";
import type { User } from "../../lib/types";
import { FormField } from "../../components/ui/FormField";

interface RankFormProps {
  users: User[];
  onSaved: (message: string) => void;
}

/** Beförderung oder Degradierung mit nachvollziehbarer Begründung. */
export function RankForm({ users, onSaved }: RankFormProps) {
  const { user } = useAuth();
  const [userId, setUserId] = useState("");
  const [direction, setDirection] = useState("promote");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const resetForm = () => {
    setUserId("");
    setReason("");
    setDirection("promote");
  };

  const eligible = users.filter(
    (entry) => user && entry.isActive && entry.id !== user.id && entry.roleLevel < user.roleLevel
  );

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    if (!userId) {
      setError("Bitte wähle ein Mitglied aus.");
      return;
    }
    setSaving(true);
    try {
      await endpoints.ranks.create({ userId: Number(userId), direction, reason });
      resetForm();
      onSaved(direction === "promote" ? "Mitglied befördert." : "Mitglied degradiert.");
    } catch (saveError) {
      setError(errorMessage(saveError));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="rank-form" onSubmit={submit}>
      <header>
        <h3>Rang ändern</h3>
        <p>Nur Ränge unterhalb deines eigenen Levels.</p>
      </header>
      <FormField label="Mitglied" htmlFor="rank-user">
        <select id="rank-user" value={userId} onChange={(event) => setUserId(event.target.value)} required>
          <option value="">Mitglied auswählen…</option>
          {eligible.map((entry) => (
            <option key={entry.id} value={entry.id}>
              {entry.displayName} · {entry.roleName}
            </option>
          ))}
        </select>
      </FormField>
      <div className="direction-toggle" role="group" aria-label="Richtung">
        <button
          type="button"
          className={direction === "promote" ? "is-active" : ""}
          onClick={() => setDirection("promote")}
        >
          <ArrowUpRight size={15} /> Befördern
        </button>
        <button
          type="button"
          className={direction === "demote" ? "is-active" : ""}
          onClick={() => setDirection("demote")}
        >
          <ArrowDownRight size={15} /> Degradieren
        </button>
      </div>
      <FormField label="Begründung" htmlFor="rank-reason">
        <textarea
          id="rank-reason"
          rows={3}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          maxLength={500}
          placeholder="Warum erfolgt der Rangwechsel?"
          required
        />
      </FormField>
      {eligible.length === 0 && <p className="form-hint">Keine passenden Mitglieder verfügbar.</p>}
      {error && <p className="form-alert" role="alert">{error}</p>}
      <button type="submit" className="btn btn-primary" disabled={saving || !userId}>
        {saving ? "Wird gespeichert…" : "Rangwechsel speichern"}
      </button>
    </form>
  );
}
