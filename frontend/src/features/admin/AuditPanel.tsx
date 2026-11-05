import { useEffect, useState } from "react";
import { Search, ScrollText } from "lucide-react";
import { endpoints } from "../../lib/endpoints";
import { errorMessage } from "../../lib/api";
import { formatDateTime } from "../../lib/format";
import type { AuditEntry } from "../../lib/types";
import { LoadingView } from "../../components/ui/Spinner";
import { EmptyState } from "../../components/ui/EmptyState";
import { Pagination } from "../../components/ui/Pagination";

/** Einträge pro Seite, wie eine Suchmaschine. */
const PAGE_SIZE = 20;

const actionLabels: Record<string, string> = {
  "auth.login": "Anmeldung",
  "profile.update": "Profil geändert",
  "profile.password": "Passwort geändert",
  "profile.avatar": "Profilbild geändert",
  "profile.background": "Hintergrund geändert",
  "2fa.enable": "2FA aktiviert",
  "2fa.disable": "2FA deaktiviert",
  "user.create": "Account erstellt",
  "user.update": "Account geändert",
  "user.password_reset": "Passwort zurückgesetzt",
  "role.create": "Rolle erstellt",
  "role.update": "Rolle geändert",
  "role.delete": "Rolle gelöscht",
  "project.create": "Projekt erstellt",
  "project.update": "Projekt geändert",
  "project.delete": "Projekt gelöscht",
  "news.create": "Neuigkeit erstellt",
  "news.update": "Neuigkeit geändert",
  "news.delete": "Neuigkeit gelöscht",
  "warning.create": "Verwarnung erstellt",
  "warning.revoke": "Verwarnung widerrufen",
  "ban.create": "Ban verhängt",
  "ban.lift": "Ban aufgehoben",
  "rank.promote": "Beförderung",
  "rank.demote": "Degradierung",
  "vacation.create": "Urlaub beantragt",
  "vacation.decide": "Urlaub entschieden",
  "vacation.delete": "Urlaubsantrag gelöscht",
  "cloud.upload": "Datei hochgeladen",
  "cloud.delete": "Datei gelöscht",
  "discord.update": "Discord aktualisiert",
  "discord.test": "Discord getestet"
};

/** Revisionssichere Übersicht aller administrativen Aktionen. */
export function AuditPanel() {
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await endpoints.audit.list();
      setEntries(response.items);
    } catch (loadError) {
      setError(errorMessage(loadError));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (loading) return <LoadingView />;
  if (error) {
    return (
      <section className="panel error-panel">
        <p>{error}</p>
        <button type="button" className="btn btn-secondary" onClick={load}>Erneut laden</button>
      </section>
    );
  }

  const normalized = query.trim().toLowerCase();
  const filtered = entries.filter((entry) =>
    `${entry.actorName} ${entry.action} ${entry.details} ${entry.targetType}`
      .toLowerCase()
      .includes(normalized)
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * PAGE_SIZE;
  const pageEntries = filtered.slice(start, start + PAGE_SIZE);

  return (
    <>
      <div className="panel-heading panel-heading-actions">
        <div>
          <h2>Aktivitätsprotokoll</h2>
          <p>{filtered.length === entries.length
            ? `Die letzten ${entries.length} Einträge`
            : `${filtered.length} von ${entries.length} Einträgen`}</p>
        </div>
        <label className="search-input compact">
          <Search size={15} />
          <input
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
            placeholder="Protokoll durchsuchen…"
            aria-label="Protokoll durchsuchen"
          />
        </label>
      </div>

      {filtered.length === 0 ? (
        <section className="panel">
          <EmptyState
            icon={<ScrollText size={24} />}
            title="Keine Einträge gefunden"
            description="Sobald Aktionen ausgeführt werden, erscheinen sie hier."
          />
        </section>
      ) : (
        <>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Zeitpunkt</th>
                  <th>Akteur</th>
                  <th>Aktion</th>
                  <th>Details</th>
                  <th>Ziel</th>
                </tr>
              </thead>
              <tbody>
                {pageEntries.map((entry) => (
                  <tr key={entry.id}>
                    <td className="cell-nowrap" data-label="Zeitpunkt">{formatDateTime(entry.createdAt)}</td>
                    <td data-label="Akteur"><strong>{entry.actorName}</strong></td>
                    <td data-label="Aktion"><span className="code-chip">{actionLabels[entry.action] ?? entry.action}</span></td>
                    <td className="cell-reason" data-label="Details">{entry.details || "–"}</td>
                    <td data-label="Ziel">{entry.targetType ? `${entry.targetType} #${entry.targetId}` : "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="pagination-bar">
            <span className="pagination-summary">
              {filtered.length === 0
                ? ""
                : `Einträge ${start + 1}–${Math.min(start + PAGE_SIZE, filtered.length)} von ${filtered.length}`}
            </span>
            <Pagination current={safePage} total={totalPages} onChange={setPage} />
          </div>
        </>
      )}
    </>
  );
}
