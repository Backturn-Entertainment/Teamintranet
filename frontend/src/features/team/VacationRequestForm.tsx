import { useState } from "react";
import type { FormEvent } from "react";
import { CalendarPlus } from "lucide-react";
import { endpoints } from "../../lib/endpoints";
import { errorMessage } from "../../lib/api";
import { todayISO } from "../../lib/format";
import { FormField } from "../../components/ui/FormField";

/** Eigener Urlaubsantrag mit Datumsprüfung im Browser. */
export function VacationRequestForm({ onSaved }: { onSaved: (message: string) => void }) {
  const [startDate, setStartDate] = useState(todayISO());
  const [endDate, setEndDate] = useState(todayISO());
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      await endpoints.vacations.create({ startDate, endDate, reason });
      setReason("");
      onSaved("Urlaubsantrag eingereicht.");
    } catch (saveError) {
      setError(errorMessage(saveError));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="vacation-form" onSubmit={submit}>
      <header>
        <span className="vacation-form-icon"><CalendarPlus size={19} /></span>
        <div>
          <h3>Urlaub beantragen</h3>
          <p>Die Leitung wird automatisch benachrichtigt.</p>
        </div>
      </header>
      <div className="form-row">
        <FormField label="Von" htmlFor="vacation-start">
          <input
            id="vacation-start"
            type="date"
            value={startDate}
            min={todayISO()}
            onChange={(event) => {
              setStartDate(event.target.value);
              if (endDate < event.target.value) setEndDate(event.target.value);
            }}
            required
          />
        </FormField>
        <FormField label="Bis" htmlFor="vacation-end">
          <input
            id="vacation-end"
            type="date"
            value={endDate}
            min={startDate}
            onChange={(event) => setEndDate(event.target.value)}
            required
          />
        </FormField>
      </div>
      <FormField label="Anmerkung" htmlFor="vacation-reason" hint="Optional, z. B. Reiseziel oder Vertretung.">
        <textarea
          id="vacation-reason"
          rows={3}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          maxLength={500}
          placeholder="Kurze Information zum Antrag…"
        />
      </FormField>
      {error && <p className="form-alert" role="alert">{error}</p>}
      <button type="submit" className="btn btn-primary" disabled={saving}>
        {saving ? "Wird eingereicht…" : "Antrag einreichen"}
      </button>
    </form>
  );
}
