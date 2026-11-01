import { useEffect, useState } from "react";
import { CalendarDays, Check, Plane, Trash2, X } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { endpoints } from "../../lib/endpoints";
import { errorMessage } from "../../lib/api";
import { formatDateRange, formatDateTime } from "../../lib/format";
import { vacationStatusLabels, vacationStatusTones } from "../../lib/labels";
import type { Vacation } from "../../lib/types";
import { Avatar } from "../../components/ui/Avatar";
import { Badge } from "../../components/ui/Badge";
import { LoadingView } from "../../components/ui/Spinner";
import { EmptyState } from "../../components/ui/EmptyState";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { VacationRequestForm } from "./VacationRequestForm";

type PendingAction = "approve" | "reject" | "withdraw";

/** Teamweiter Urlaubskalender mit Genehmigungs-Workflow. */
export function VacationsPanel() {
  const { user, can } = useAuth();
  const { success, error: toastError } = useToast();
  const [vacations, setVacations] = useState<Vacation[]>([]);
  const [canManage, setCanManage] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [pending, setPending] = useState<{ action: PendingAction; vacation: Vacation } | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await endpoints.vacations.list();
      const sorted = [...response.items].sort((a, b) => {
        if (a.status === "pending" && b.status !== "pending") return -1;
        if (b.status === "pending" && a.status !== "pending") return 1;
        return b.createdAt.localeCompare(a.createdAt);
      });
      setVacations(sorted);
      setCanManage(response.canManage);
    } catch (loadError) {
      setError(errorMessage(loadError));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const confirmAction = async () => {
    if (!pending) return;
    setActionLoading(true);
    try {
      if (pending.action === "withdraw") {
        await endpoints.vacations.remove(pending.vacation.id);
        success("Urlaubsantrag zurückgezogen.");
      } else {
        await endpoints.vacations.decide(pending.vacation.id, pending.action === "approve" ? "approved" : "rejected");
        success(pending.action === "approve" ? "Urlaub genehmigt." : "Urlaub abgelehnt.");
      }
      setPending(null);
      load();
    } catch (actionError) {
      toastError(errorMessage(actionError));
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) return <LoadingView />;
  if (error) {
    return (
      <section className="panel error-panel">
        <p>{error}</p>
        <button type="button" className="btn btn-secondary" onClick={load}>Erneut laden</button>
      </section>
    );
  }

  const filtered = vacations.filter((vacation) => filter === "all" || vacation.status === filter);
  const pendingCount = vacations.filter((vacation) => vacation.status === "pending").length;

  const pendingDialog = (() => {
    if (!pending) return { title: "", description: "", label: "" };
    if (pending.action === "approve") {
      return {
        title: "Urlaub genehmigen?",
        description: `${pending.vacation.userName}: ${formatDateRange(pending.vacation.startDate, pending.vacation.endDate)}`,
        label: "Genehmigen"
      };
    }
    if (pending.action === "reject") {
      return {
        title: "Urlaub ablehnen?",
        description: `Der Antrag von ${pending.vacation.userName} wird abgelehnt.`,
        label: "Ablehnen"
      };
    }
    return {
      title: "Antrag zurückziehen?",
      description: "Der offene Urlaubsantrag wird entfernt.",
      label: "Zurückziehen"
    };
  })();

  return (
    <div className={`vacations-layout ${can("team.vacations") ? "" : "is-single"}`}>
      <section className="vacation-list">
        <div className="panel-heading panel-heading-actions">
          <div>
            <h2>Urlaubsanträge</h2>
            <p>{pendingCount} offen · {vacations.length} gesamt</p>
          </div>
          <div className="filter-row">
            {[
              { key: "all", label: "Alle" },
              { key: "pending", label: "Offen" },
              { key: "approved", label: "Genehmigt" },
              { key: "rejected", label: "Abgelehnt" }
            ].map((entry) => (
              <button
                key={entry.key}
                type="button"
                className={`filter-chip ${filter === entry.key ? "is-active" : ""}`}
                onClick={() => setFilter(entry.key)}
              >
                {entry.label}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            icon={<Plane size={24} />}
            title="Keine Anträge gefunden"
            description="Für diesen Filter liegen keine Urlaubsanträge vor."
          />
        ) : (
          <ul className="vacation-cards">
            {filtered.map((vacation) => {
              const own = vacation.userId === user?.id;
              return (
                <li key={vacation.id} className="vacation-card">
                  <Avatar name={vacation.userName} src={vacation.userAvatar} size="sm" />
                  <div className="vacation-content">
                    <div className="vacation-head">
                      <strong>{vacation.userName}</strong>
                      <Badge tone={vacationStatusTones[vacation.status]}>
                        {vacationStatusLabels[vacation.status]}
                      </Badge>
                    </div>
                    <p className="vacation-dates">
                      <CalendarDays size={13} /> {formatDateRange(vacation.startDate, vacation.endDate)}
                    </p>
                    {vacation.reason && <p className="vacation-reason">{vacation.reason}</p>}
                    <small>
                      Beantragt am {formatDateTime(vacation.createdAt)}
                      {vacation.decidedByName ? ` · Entschieden von ${vacation.decidedByName}` : ""}
                    </small>
                  </div>
                  <div className="vacation-actions">
                    {vacation.status === "pending" && canManage && (
                      <>
                        <button
                          type="button"
                          className="icon-button success"
                          title="Genehmigen"
                          onClick={() => setPending({ action: "approve", vacation })}
                        >
                          <Check size={15} />
                        </button>
                        <button
                          type="button"
                          className="icon-button danger"
                          title="Ablehnen"
                          onClick={() => setPending({ action: "reject", vacation })}
                        >
                          <X size={15} />
                        </button>
                      </>
                    )}
                    {vacation.status === "pending" && own && !canManage && (
                      <button
                        type="button"
                        className="icon-button danger"
                        title="Antrag zurückziehen"
                        onClick={() => setPending({ action: "withdraw", vacation })}
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {can("team.vacations") && (
        <aside className="vacation-side">
          <VacationRequestForm
            onSaved={(message) => {
              success(message);
              load();
            }}
          />
          <div className="vacation-hint">
            <CalendarDays size={18} />
            <p>Genehmigte Abwesenheiten erscheinen auch auf dem Dashboard.</p>
          </div>
        </aside>
      )}

      <ConfirmDialog
        open={Boolean(pending)}
        title={pendingDialog.title}
        description={pendingDialog.description}
        confirmLabel={pendingDialog.label}
        danger={pending?.action === "reject" || pending?.action === "withdraw"}
        loading={actionLoading}
        onConfirm={confirmAction}
        onCancel={() => setPending(null)}
      />
    </div>
  );
}
