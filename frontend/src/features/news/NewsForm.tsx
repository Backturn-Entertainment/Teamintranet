import { useState } from "react";
import type { FormEvent } from "react";
import { endpoints } from "../../lib/endpoints";
import { errorMessage } from "../../lib/api";
import type { NewsItem } from "../../lib/types";
import { Modal } from "../../components/ui/Modal";
import { FormField } from "../../components/ui/FormField";

interface NewsFormProps {
  open: boolean;
  item: NewsItem | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}

/** Formular für neue und bestehende Neuigkeiten. */
export function NewsForm({ open, item, onClose, onSaved }: NewsFormProps) {
  const [title, setTitle] = useState(item?.title ?? "");
  const [body, setBody] = useState(item?.body ?? "");
  const [pinned, setPinned] = useState(item?.pinned ?? false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      const payload = { title, body, pinned };
      if (item) await endpoints.news.update(item.id, payload);
      else await endpoints.news.create(payload);
      onSaved(item ? "Neuigkeit aktualisiert." : "Neuigkeit veröffentlicht.");
    } catch (saveError) {
      setError(errorMessage(saveError));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      title={item ? "Neuigkeit bearbeiten" : "Neuigkeit veröffentlichen"}
      description="Angepinnte Beiträge erscheinen zuerst auf dem Dashboard."
      onClose={onClose}
      size="lg"
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>
            Abbrechen
          </button>
          <button type="submit" form="news-form" className="btn btn-primary" disabled={saving}>
            {saving ? "Wird gespeichert…" : item ? "Änderungen speichern" : "Veröffentlichen"}
          </button>
        </>
      }
    >
      <form id="news-form" className="form-stack" onSubmit={submit}>
        <FormField label="Titel" htmlFor="news-title">
          <input
            id="news-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Worum geht es?"
            maxLength={140}
            required
            autoFocus
          />
        </FormField>
        <FormField label="Inhalt" htmlFor="news-body" hint="Zeilenumbrüche werden übernommen.">
          <textarea
            id="news-body"
            rows={10}
            value={body}
            onChange={(event) => setBody(event.target.value)}
            placeholder="Schreibe die Neuigkeit…"
            maxLength={20000}
            required
          />
        </FormField>
        <label className="checkbox-field">
          <input type="checkbox" checked={pinned} onChange={(event) => setPinned(event.target.checked)} />
          <span>
            <strong>Auf dem Dashboard anpinnen</strong>
            <small>Bleibt oben in der Neuigkeiten-Liste sichtbar.</small>
          </span>
        </label>
        {error && <p className="form-alert" role="alert">{error}</p>}
      </form>
    </Modal>
  );
}
