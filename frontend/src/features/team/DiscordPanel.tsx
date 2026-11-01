import { useEffect, useState } from "react";
import { Bot, CheckCircle2, Link2, MessageSquare, Send, ShieldAlert } from "lucide-react";
import { endpoints } from "../../lib/endpoints";
import { errorMessage } from "../../lib/api";
import { useToast } from "../../context/ToastContext";
import type { DiscordStatus } from "../../lib/types";
import { Badge } from "../../components/ui/Badge";
import { LoadingView } from "../../components/ui/Spinner";
import { FormField } from "../../components/ui/FormField";

/** Discord-Webhook verwalten und testen. */
export function DiscordPanel() {
  const { success, error: toastError } = useToast();
  const [status, setStatus] = useState<DiscordStatus | null>(null);
  const [webhookUrl, setWebhookUrl] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      setStatus(await endpoints.discord.get());
    } catch (loadError) {
      setError(errorMessage(loadError));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const save = async () => {
    setSaving(true);
    try {
      const updated = await endpoints.discord.update(webhookUrl.trim());
      setStatus(updated);
      setWebhookUrl("");
      success(updated.configured ? "Discord-Webhook gespeichert." : "Discord-Webhook entfernt.");
    } catch (saveError) {
      toastError(errorMessage(saveError));
    } finally {
      setSaving(false);
    }
  };

  const test = async () => {
    setTesting(true);
    try {
      await endpoints.discord.test();
      success("Testnachricht wurde an Discord gesendet.");
    } catch (testError) {
      toastError(errorMessage(testError));
    } finally {
      setTesting(false);
    }
  };

  if (loading) return <LoadingView />;
  if (error || !status) {
    return (
      <section className="panel error-panel">
        <p>{error || "Discord-Status konnte nicht geladen werden."}</p>
        <button type="button" className="btn btn-secondary" onClick={load}>Erneut laden</button>
      </section>
    );
  }

  return (
    <>
      <div className="panel-heading">
        <div>
          <h2>Discord-Integration</h2>
          <p>Wichtige Ereignisse automatisch in den Team-Channel posten.</p>
        </div>
        <Badge tone={status.configured ? "success" : "neutral"} dot>
          {status.configured ? "Verbunden" : "Nicht verbunden"}
        </Badge>
      </div>

      <div className="discord-grid">
        <section className="discord-status">
          <span className="discord-icon"><Bot size={22} /></span>
          <div>
            <strong>{status.configured ? "Webhook eingerichtet" : "Kein Webhook hinterlegt"}</strong>
            <span className="discord-masked">{status.configured ? status.masked : "–"}</span>
            <small>
              {status.source === "settings"
                ? "Quelle: Intranet-Einstellungen"
                : status.source === "environment"
                  ? "Quelle: Server-Umgebung"
                  : "Trage eine Webhook-URL ein, um zu starten."}
            </small>
          </div>
          <button type="button" className="btn btn-secondary" onClick={test} disabled={!status.configured || testing}>
            <Send size={15} /> {testing ? "Sendet…" : "Test senden"}
          </button>
        </section>

        <section className="discord-events">
          <header>
            <MessageSquare size={16} />
            <strong>Automatische Ereignisse</strong>
          </header>
          <ul>
            {status.events.map((event) => (
              <li key={event}><CheckCircle2 size={14} /> {event}</li>
            ))}
          </ul>
        </section>
      </div>

      <section className="discord-form">
        <FormField
          label="Webhook-URL"
          htmlFor="discord-webhook"
          hint="Discord → Servereinstellungen → Integrationen → Webhooks. Leer lassen, um die Verbindung zu entfernen."
        >
          <span className="input-with-button">
            <span className="input-with-icon">
              <Link2 size={16} />
              <input
                id="discord-webhook"
                type="text"
                value={webhookUrl}
                onChange={(event) => setWebhookUrl(event.target.value)}
                placeholder="https://discord.com/api/webhooks/…"
                autoComplete="off"
                spellCheck={false}
              />
            </span>
            <button type="button" className="btn btn-primary" onClick={save} disabled={saving}>
              {saving ? "Speichert…" : "Speichern"}
            </button>
          </span>
        </FormField>
        <p className="security-hint">
          <ShieldAlert size={15} /> Behandle die Webhook-URL wie ein Passwort. Sie erlaubt das Posten in den
          verknüpften Channel.
        </p>
      </section>
    </>
  );
}
