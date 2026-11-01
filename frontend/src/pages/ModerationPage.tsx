import { useEffect, useState } from "react";
import { Ban as BanIcon, Plus, Search, ShieldAlert, ShieldCheck } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { endpoints } from "../lib/endpoints";
import { errorMessage } from "../lib/api";
import type { Ban, User, Warning } from "../lib/types";
import { PageHeader } from "../components/ui/PageHeader";
import { Tabs } from "../components/ui/Tabs";
import { LoadingView } from "../components/ui/Spinner";
import { EmptyState } from "../components/ui/EmptyState";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { AccessDenied } from "../components/ui/AccessDenied";
import { WarningForm } from "../features/moderation/WarningForm";
import { BanForm } from "../features/moderation/BanForm";
import { WarningTable } from "../features/moderation/WarningTable";
import { BanTable } from "../features/moderation/BanTable";

/** Moderationszentrale für Verwarnungen und Sperren. */
export function ModerationPage() {
  const { can } = useAuth();
  const { success, error: toastError } = useToast();
  const [tab, setTab] = useState("warnings");
  const [warnings, setWarnings] = useState<Warning[]>([]);
  const [bans, setBans] = useState<Ban[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [warningOpen, setWarningOpen] = useState(false);
  const [banOpen, setBanOpen] = useState(false);
  const [revoking, setRevoking] = useState<Warning | null>(null);
  const [lifting, setLifting] = useState<Ban | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const [warningResponse, banResponse, userResponse] = await Promise.all([
        endpoints.warnings.list(),
        endpoints.bans.list(),
        endpoints.users.list()
      ]);
      setWarnings(warningResponse.items);
      setBans(banResponse.items);
      setUsers(userResponse.items);
    } catch (loadError) {
      setError(errorMessage(loadError));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (can("moderation.view")) load();
    else setLoading(false);
  }, []);

  if (!can("moderation.view")) return <AccessDenied />;

  const activeWarnings = warnings.filter((warning) => warning.active).length;
  const activeBans = bans.filter((ban) => ban.active).length;
  const normalizedQuery = query.trim().toLowerCase();
  const filteredWarnings = warnings.filter((warning) =>
    `${warning.userName} ${warning.reason} ${warning.moderatorName}`.toLowerCase().includes(normalizedQuery)
  );
  const filteredBans = bans.filter((ban) =>
    `${ban.userName} ${ban.reason} ${ban.moderatorName}`.toLowerCase().includes(normalizedQuery)
  );

  const revokeWarning = async () => {
    if (!revoking) return;
    setActionLoading(true);
    try {
      await endpoints.warnings.revoke(revoking.id);
      success("Verwarnung widerrufen.");
      setRevoking(null);
      load();
    } catch (actionError) {
      toastError(errorMessage(actionError));
    } finally {
      setActionLoading(false);
    }
  };

  const liftBan = async () => {
    if (!lifting) return;
    setActionLoading(true);
    try {
      await endpoints.bans.lift(lifting.id);
      success("Sperre aufgehoben.");
      setLifting(null);
      load();
    } catch (actionError) {
      toastError(errorMessage(actionError));
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Moderation"
        title="Für ein faires Miteinander"
        description="Verwarnungen dokumentieren, Sperren verwalten und Entscheidungen nachvollziehbar halten."
        actions={
          <>
            {can("moderation.warn") && (
              <button type="button" className="btn btn-secondary" onClick={() => setWarningOpen(true)}>
                <Plus size={16} /> Verwarnung
              </button>
            )}
            {can("moderation.ban") && (
              <button type="button" className="btn btn-danger" onClick={() => setBanOpen(true)}>
                <BanIcon size={16} /> Ban verhängen
              </button>
            )}
          </>
        }
      />

      <section className="moderation-summary">
        <article className="mini-stat">
          <span className="stat-icon stat-warning"><ShieldAlert size={18} /></span>
          <div><strong>{activeWarnings}</strong><span>aktive Verwarnungen</span></div>
        </article>
        <article className="mini-stat">
          <span className="stat-icon stat-danger"><BanIcon size={18} /></span>
          <div><strong>{activeBans}</strong><span>aktive Sperren</span></div>
        </article>
        <article className="mini-stat">
          <span className="stat-icon stat-success"><ShieldCheck size={18} /></span>
          <div><strong>{warnings.length}</strong><span>Fälle insgesamt</span></div>
        </article>
      </section>

      <div className="toolbar">
        <Tabs
          items={[
            { key: "warnings", label: "Verwarnungen", count: warnings.length },
            { key: "bans", label: "Bans", count: bans.length }
          ]}
          active={tab}
          onChange={setTab}
        />
        <label className="search-input">
          <Search size={16} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Mitglied oder Grund suchen…"
            aria-label="Moderationsfälle durchsuchen"
          />
        </label>
      </div>

      {loading && <LoadingView />}
      {!loading && error && (
        <section className="panel error-panel">
          <p>{error}</p>
          <button type="button" className="btn btn-secondary" onClick={load}>Erneut laden</button>
        </section>
      )}

      {!loading && !error && (
        <section className="panel panel-flush">
          {tab === "warnings" && (
            filteredWarnings.length === 0 ? (
              <EmptyState
                icon={<ShieldAlert size={24} />}
                title="Keine Verwarnungen gefunden"
                description={query ? "Passe deine Suche an." : "Aktuell gibt es keine Verwarnungen."}
              />
            ) : (
              <WarningTable
                items={filteredWarnings}
                canManage={can("moderation.manage")}
                onRevoke={setRevoking}
              />
            )
          )}
          {tab === "bans" && (
            filteredBans.length === 0 ? (
              <EmptyState
                icon={<BanIcon size={24} />}
                title="Keine Bans gefunden"
                description={query ? "Passe deine Suche an." : "Aktuell sind keine Accounts gesperrt."}
              />
            ) : (
              <BanTable
                items={filteredBans}
                canManage={can("moderation.ban")}
                onLift={setLifting}
              />
            )
          )}
        </section>
      )}

      {warningOpen && (
        <WarningForm
          open={warningOpen}
          users={users}
          onClose={() => setWarningOpen(false)}
          onSaved={(message) => {
            setWarningOpen(false);
            success(message);
            load();
          }}
        />
      )}
      {banOpen && (
        <BanForm
          open={banOpen}
          users={users}
          onClose={() => setBanOpen(false)}
          onSaved={(message) => {
            setBanOpen(false);
            success(message);
            load();
          }}
        />
      )}

      <ConfirmDialog
        open={Boolean(revoking)}
        title="Verwarnung widerrufen?"
        description={`Die Verwarnung für ${revoking?.userName ?? ""} wird als widerrufen markiert, bleibt aber im Protokoll.`}
        confirmLabel="Widerrufen"
        loading={actionLoading}
        onConfirm={revokeWarning}
        onCancel={() => setRevoking(null)}
      />
      <ConfirmDialog
        open={Boolean(lifting)}
        title="Sperre aufheben?"
        description={`${lifting?.userName ?? "Der Account"} kann sich danach wieder anmelden.`}
        confirmLabel="Sperre aufheben"
        loading={actionLoading}
        onConfirm={liftBan}
        onCancel={() => setLifting(null)}
      />
    </div>
  );
}
