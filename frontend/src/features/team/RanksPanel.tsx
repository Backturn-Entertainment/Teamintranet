import { useEffect, useState } from "react";
import { ArrowRight, Award, History } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { endpoints } from "../../lib/endpoints";
import { errorMessage } from "../../lib/api";
import { formatDateTime } from "../../lib/format";
import type { RankChange, User } from "../../lib/types";
import { Avatar } from "../../components/ui/Avatar";
import { Badge } from "../../components/ui/Badge";
import { LoadingView } from "../../components/ui/Spinner";
import { EmptyState } from "../../components/ui/EmptyState";
import { RankForm } from "./RankForm";

const typeLabels: Record<string, string> = {
  promote: "Beförderung",
  demote: "Degradierung",
  change: "Rollenwechsel"
};

/** Ranghistorie und Werkzeug für Beförderungen. */
export function RanksPanel() {
  const { can } = useAuth();
  const { success } = useToast();
  const [changes, setChanges] = useState<RankChange[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const [changeResponse, userResponse] = await Promise.all([
        endpoints.ranks.list(),
        endpoints.users.list()
      ]);
      setChanges(changeResponse.items);
      setUsers(userResponse.items);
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

  return (
    <div className={`ranks-layout ${can("team.ranks") ? "" : "is-single"}`}>
      <section className="rank-history">
        <div className="panel-heading">
          <div>
            <h2>Rangwechsel</h2>
            <p>Die letzten {changes.length} Einträge</p>
          </div>
        </div>
        {changes.length === 0 ? (
          <EmptyState
            icon={<History size={24} />}
            title="Noch keine Rangwechsel"
            description="Beförderungen und Degradierungen erscheinen hier."
          />
        ) : (
          <ol className="timeline">
            {changes.map((change) => (
              <li key={change.id} className="timeline-item">
                <Avatar name={change.userName} src={change.userAvatar} size="sm" />
                <div className="timeline-content">
                  <div className="timeline-head">
                    <strong>{change.userName}</strong>
                    <Badge tone={change.type === "promote" ? "success" : change.type === "demote" ? "warning" : "info"}>
                      {typeLabels[change.type] ?? change.type}
                    </Badge>
                  </div>
                  <p className="rank-path">
                    {change.fromRoleName} <ArrowRight size={13} /> <strong>{change.toRoleName}</strong>
                  </p>
                  {change.reason && <p className="timeline-reason">{change.reason}</p>}
                  <small>{change.actorName} · {formatDateTime(change.createdAt)}</small>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>

      {can("team.ranks") && (
        <aside className="rank-side">
          <div className="rank-side-icon"><Award size={20} /></div>
          <RankForm
            users={users}
            onSaved={(message) => {
              success(message);
              load();
            }}
          />
        </aside>
      )}
    </div>
  );
}
