import { useState } from "react";
import type { ChangeEvent } from "react";
import { Check, ImageUp } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { endpoints } from "../../lib/endpoints";
import { errorMessage } from "../../lib/api";

const presets = [
  { id: "aurora", name: "Aurora", description: "Violett trifft Cyan" },
  { id: "midnight", name: "Midnight", description: "Ruhiges Nachtblau" },
  { id: "forest", name: "Forest", description: "Tiefes Grün" },
  { id: "ember", name: "Ember", description: "Warmes Rot-Orange" },
  { id: "nebula", name: "Nebula", description: "Magenta im All" },
  { id: "graphite", name: "Graphite", description: "Neutral und klar" }
];

/** Hintergrund auswählen oder eigenes Bild hochladen. */
export function AppearancePanel() {
  const { user, applySession } = useAuth();
  const { success, error: toastError } = useToast();
  const [saving, setSaving] = useState("");
  const [uploading, setUploading] = useState(false);

  if (!user) return null;
  const isCustom = user.background.startsWith("/uploads/");

  const choosePreset = async (preset: string) => {
    if (user.background === preset || saving) return;
    setSaving(preset);
    try {
      const response = await endpoints.profile.update({ background: preset });
      applySession(response);
      success("Hintergrund aktualisiert.");
    } catch (saveError) {
      toastError(errorMessage(saveError));
    } finally {
      setSaving("");
    }
  };

  const uploadBackground = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 12 * 1024 * 1024) {
      toastError("Das Hintergrundbild darf maximal 12 MB groß sein.");
      return;
    }
    const formData = new FormData();
    formData.append("file", file);
    setUploading(true);
    try {
      const response = await endpoints.profile.uploadBackground(formData);
      applySession(response);
      success("Hintergrundbild aktualisiert.");
    } catch (uploadError) {
      toastError(errorMessage(uploadError));
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  };

  return (
    <>
      <div className="panel-heading">
        <div>
          <h2>Darstellung</h2>
          <p>Wähle einen Farbverlauf oder lade dein eigenes Hintergrundbild.</p>
        </div>
      </div>

      <div className="preset-grid">
        {presets.map((preset) => (
          <button
            key={preset.id}
            type="button"
            className={`preset-card ${user.background === preset.id ? "is-active" : ""}`}
            onClick={() => choosePreset(preset.id)}
            disabled={Boolean(saving)}
          >
            <span className={`preset-swatch preset-${preset.id}`}>
              {user.background === preset.id && <span className="preset-check"><Check size={14} /></span>}
            </span>
            <span className="preset-text">
              <strong>{preset.name}</strong>
              <small>{preset.description}</small>
            </span>
            {saving === preset.id && <span className="preset-loading">…</span>}
          </button>
        ))}
      </div>

      <section className="custom-background">
        <div>
          <strong>Eigenes Hintergrundbild</strong>
          <p>JPG, PNG, WEBP oder GIF · maximal 12 MB. Das Bild wird weich abgedunkelt.</p>
        </div>
        {isCustom && (
          <span className="custom-preview" style={{ backgroundImage: `url("${user.background}")` }} />
        )}
        <label className="btn btn-secondary upload-label">
          <ImageUp size={15} />
          {uploading ? "Wird geladen…" : isCustom ? "Bild ersetzen" : "Bild hochladen"}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            onChange={uploadBackground}
            hidden
            disabled={uploading}
          />
        </label>
      </section>
    </>
  );
}
