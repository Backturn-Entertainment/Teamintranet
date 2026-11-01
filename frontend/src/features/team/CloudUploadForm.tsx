import { useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { UploadCloud } from "lucide-react";
import { endpoints } from "../../lib/endpoints";
import { errorMessage } from "../../lib/api";
import { formatFileSize } from "../../lib/format";
import { Modal } from "../../components/ui/Modal";
import { FormField } from "../../components/ui/FormField";

interface CloudUploadFormProps {
  open: boolean;
  onClose: () => void;
  onUploaded: (message: string) => void;
}

/** Datei-Upload mit Sichtbarkeit und optionalem Ordner. */
export function CloudUploadForm({ open, onClose, onUploaded }: CloudUploadFormProps) {
  const [file, setFile] = useState<File | null>(null);
  const [folder, setFolder] = useState("");
  const [visibility, setVisibility] = useState("team");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const selectFile = (event: ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files?.[0] ?? null;
    if (selected && selected.size > 50 * 1024 * 1024) {
      setError("Die Datei ist größer als 50 MB.");
      setFile(null);
      return;
    }
    setError("");
    setFile(selected);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!file) {
      setError("Bitte wähle eine Datei aus.");
      return;
    }
    setError("");
    setSaving(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", folder);
      formData.append("visibility", visibility);
      await endpoints.cloud.upload(formData);
      onUploaded("Datei hochgeladen.");
    } catch (uploadError) {
      setError(errorMessage(uploadError));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      title="Datei hochladen"
      description="Maximal 50 MB pro Datei. Team-Dateien sehen alle, private nur du."
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>Abbrechen</button>
          <button type="submit" form="cloud-upload-form" className="btn btn-primary" disabled={saving || !file}>
            {saving ? "Wird hochgeladen…" : "Hochladen"}
          </button>
        </>
      }
    >
      <form id="cloud-upload-form" className="form-stack" onSubmit={submit}>
        <label className="upload-drop">
          <input type="file" onChange={selectFile} hidden />
          <span className="upload-icon"><UploadCloud size={26} /></span>
          {file ? (
            <>
              <strong>{file.name}</strong>
              <small>{formatFileSize(file.size)} · Klicken zum Ändern</small>
            </>
          ) : (
            <>
              <strong>Datei auswählen</strong>
              <small>Klicke hier oder ziehe eine Datei hinein · max. 50 MB</small>
            </>
          )}
        </label>
        <div className="form-row">
          <FormField label="Ordner" htmlFor="cloud-folder" hint="Optional, z. B. „Design“.">
            <input
              id="cloud-folder"
              value={folder}
              onChange={(event) => setFolder(event.target.value)}
              maxLength={48}
              placeholder="Allgemein"
            />
          </FormField>
          <FormField label="Sichtbarkeit" htmlFor="cloud-visibility">
            <select id="cloud-visibility" value={visibility} onChange={(event) => setVisibility(event.target.value)}>
              <option value="team">Gesamtes Team</option>
              <option value="private">Nur ich</option>
            </select>
          </FormField>
        </div>
        {error && <p className="form-alert" role="alert">{error}</p>}
      </form>
    </Modal>
  );
}
