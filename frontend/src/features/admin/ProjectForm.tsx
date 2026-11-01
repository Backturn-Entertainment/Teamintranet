import { useState } from "react";
import type { FormEvent } from "react";
import { endpoints } from "../../lib/endpoints";
import { errorMessage } from "../../lib/api";
import type { Project } from "../../lib/types";
import { Modal } from "../../components/ui/Modal";
import { FormField } from "../../components/ui/FormField";

interface ProjectFormProps {
  open: boolean;
  project: Project | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}

/** Projekteditor für Status, Fortschritt und Link. */
export function ProjectForm({ open, project, onClose, onSaved }: ProjectFormProps) {
  const [name, setName] = useState(project?.name ?? "");
  const [description, setDescription] = useState(project?.description ?? "");
  const [status, setStatus] = useState<string>(project?.status ?? "active");
  const [progress, setProgress] = useState(project?.progress ?? 0);
  const [link, setLink] = useState(project?.link ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      const payload = { name, description, status, progress, link };
      if (project) await endpoints.projects.update(project.id, payload);
      else await endpoints.projects.create(payload);
      onSaved(project ? "Projekt aktualisiert." : "Projekt erstellt.");
    } catch (saveError) {
      setError(errorMessage(saveError));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      title={project ? "Projekt bearbeiten" : "Neues Projekt"}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>Abbrechen</button>
          <button type="submit" form="project-form" className="btn btn-primary" disabled={saving}>
            {saving ? "Wird gespeichert…" : project ? "Änderungen speichern" : "Projekt erstellen"}
          </button>
        </>
      }
    >
      <form id="project-form" className="form-stack" onSubmit={submit}>
        <FormField label="Projektname" htmlFor="project-name">
          <input id="project-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={80} required autoFocus />
        </FormField>
        <FormField label="Beschreibung" htmlFor="project-description">
          <textarea
            id="project-description"
            rows={4}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={1000}
            placeholder="Worum geht es in diesem Projekt?"
          />
        </FormField>
        <div className="form-row">
          <FormField label="Status" htmlFor="project-status">
            <select id="project-status" value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="active">Aktiv</option>
              <option value="paused">Pausiert</option>
              <option value="completed">Abgeschlossen</option>
              <option value="archived">Archiviert</option>
            </select>
          </FormField>
          <FormField label={`Fortschritt: ${progress}%`} htmlFor="project-progress">
            <input
              id="project-progress"
              type="range"
              min={0}
              max={100}
              step={5}
              value={progress}
              onChange={(event) => setProgress(Number(event.target.value))}
            />
          </FormField>
        </div>
        <FormField label="Link" htmlFor="project-link" hint="Optional, z. B. zum Repository oder Board.">
          <input
            id="project-link"
            type="url"
            value={link}
            onChange={(event) => setLink(event.target.value)}
            placeholder="https://…"
            maxLength={300}
          />
        </FormField>
        {error && <p className="form-alert" role="alert">{error}</p>}
      </form>
    </Modal>
  );
}
