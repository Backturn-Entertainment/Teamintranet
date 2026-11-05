import { useEffect, useState } from "react";
import type { ChangeEvent } from "react";
import {
  CalendarDays,
  Check,
  CloudRain,
  Flower2,
  Gift,
  ImageUp,
  LayoutGrid,
  MoonStar,
  Snowflake,
  Sun,
  TreeDeciduous
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { endpoints } from "../../lib/endpoints";
import { errorMessage } from "../../lib/api";
import {
  resolveTheme,
  resolveThemeSetting,
  seasonalTheme,
  THEMES,
  themeById,
  type ThemeId,
  type ThemeSetting
} from "../../lib/themes";
import {
  BACKGROUND_EVENT,
  readLocalBackground,
  writeLocalBackground
} from "../../lib/themeStorage";
import { ThemeScene } from "../../components/layout/ThemeScene";

const icons: Record<ThemeId, LucideIcon> = {
  autumn: TreeDeciduous,
  winter: Snowflake,
  christmas: Gift,
  spring: Flower2,
  summer: Sun,
  midnight: MoonStar,
  rain: CloudRain,
  graphite: LayoutGrid
};

const groups = [
  { key: "season", label: "Jahreszeiten", themes: THEMES.filter((theme) => theme.group === "season") },
  { key: "mood", label: "Stimmungen", themes: THEMES.filter((theme) => theme.group === "mood") }
];

/** Hintergrund auswählen oder eigenes Bild hochladen. */
export function AppearancePanel() {
  const { user, applySession } = useAuth();
  const { success, error: toastError } = useToast();
  const [saving, setSaving] = useState("");
  const [uploading, setUploading] = useState(false);
  const [localBackground, setLocalBackground] = useState(() => readLocalBackground(user?.id));

  useEffect(() => {
    const sync = () => setLocalBackground(readLocalBackground(user?.id));
    sync();
    window.addEventListener(BACKGROUND_EVENT, sync);
    return () => window.removeEventListener(BACKGROUND_EVENT, sync);
  }, [user?.id]);

  if (!user) return null;

  const background = localBackground ?? user.background;
  const isCustom = background.startsWith("/uploads/");
  const activeSetting = resolveThemeSetting(background);
  const activeTheme = themeById(resolveTheme(background));
  const seasonTheme = seasonalTheme();
  const season = themeById(seasonTheme);

  const choosePreset = async (preset: ThemeSetting) => {
    if (activeSetting === preset || saving) return;
    setSaving(preset);
    try {
      const response = await endpoints.profile.update({ background: preset });
      writeLocalBackground(user.id, null);
      applySession(response);
      success("Hintergrund aktualisiert.");
    } catch (saveError) {
      const message = errorMessage(saveError);
      // Ältere Server-Builds kennen die neuen Szenen noch nicht. Die Auswahl
      // wird dann lokal angewendet, bis der Server aktualisiert wurde.
      if (message.toLowerCase().includes("unbekannter hintergrund")) {
        writeLocalBackground(user.id, preset);
        success("Darstellung aktualisiert.");
      } else {
        toastError(message);
      }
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
      writeLocalBackground(user.id, null);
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
      <div className="panel-heading appearance-heading">
        <div>
          <h2>Darstellung</h2>
          <p>Wähle eine Jahreszeit oder eine ruhige Stimmung für dein Intranet.</p>
        </div>
        <span className="appearance-current">
          <span className="appearance-current-dot" />
          {isCustom ? "Eigenes Bild" : activeSetting === "auto" ? `Automatisch · ${activeTheme.name}` : activeTheme.name}
        </span>
      </div>

      <section className="preset-group">
        <h3 className="preset-group-title">Automatisch</h3>
        <div className="preset-grid preset-grid-auto">
          <button
            type="button"
            className={`preset-card preset-card-auto ${activeSetting === "auto" ? "is-active" : ""}`}
            onClick={() => choosePreset("auto")}
            disabled={Boolean(saving)}
            aria-pressed={activeSetting === "auto"}
          >
            <span className="preset-swatch">
              <ThemeScene theme={seasonTheme} />
              <span className="preset-icon"><CalendarDays size={14} /></span>
              {activeSetting === "auto" && <span className="preset-check"><Check size={14} /></span>}
              {saving === "auto" && <span className="preset-loading">…</span>}
            </span>
            <span className="preset-text">
              <strong>Mit den Jahreszeiten</strong>
              <small>Aktuell {season.name} · wechselt automatisch mit dem Kalender</small>
            </span>
          </button>
        </div>
      </section>

      {groups.map((group) => (
        <section className="preset-group" key={group.key}>
          <h3 className="preset-group-title">{group.label}</h3>
          <div className="preset-grid">
            {group.themes.map((preset) => {
              const Icon = icons[preset.id];
              const isActive = !isCustom && activeSetting === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  className={`preset-card ${isActive ? "is-active" : ""}`}
                  onClick={() => choosePreset(preset.id)}
                  disabled={Boolean(saving)}
                  aria-pressed={isActive}
                >
                  <span className="preset-swatch">
                    <ThemeScene theme={preset.id} />
                    <span className="preset-icon"><Icon size={14} /></span>
                    {isActive && <span className="preset-check"><Check size={14} /></span>}
                    {saving === preset.id && <span className="preset-loading">…</span>}
                  </span>
                  <span className="preset-text">
                    <strong>{preset.name}</strong>
                    <small>{preset.description}</small>
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      ))}

      <p className="preset-hint">
        Die Szenen bewegen sich dezent. Wenn dein System reduzierte Bewegung nutzt, bleiben sie ruhig.
      </p>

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
