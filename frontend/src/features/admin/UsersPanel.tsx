import { useEffect, useState } from "react";
import { KeyRound, Plus, Search, UserCheck, UserX } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { endpoints } from "../../lib/endpoints";
import { errorMessage } from "../../lib/api";
import { formatTimeAgo } from "../../lib/format";
import type { Role, User } from "../../lib/types";
import { Avatar } from "../../components/ui/Avatar";
import { Badge } from "../../components/ui/Badge";
import { LoadingView } from "../../components/ui/Spinner";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { UserCreateForm } from "./UserCreateForm";
import { PasswordResetForm } from "./PasswordResetForm";

/** Accountverwaltung inklusive Rollenwechsel, Sperren und Passwort-Reset. */
export function UsersPanel() {
  const { user: currentUser } = useAuth();
  const { success, error: toastError } = useToast();
  const [users, setUsers] = useState<User[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [resetTarget, setResetTarget] = useState<User | null>(null);
  const [statusTarget, setStatusTarget] = useState<{ user: User; active: boolean } | null>(null);
  const [statusLoading, setStatusLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const [userResponse, roleResponse] = await Promise.all([
        endpoints.users.list(),
        endpoints.roles.list()
      ]);
      setUsers(userResponse.items);
      setRoles(roleResponse.items);
    } catch (loadError) {
      setError(errorMessage(loadError));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const isAdministrator = currentUser?.permissions.includes("*") ?? false;
  const canManageTarget = (target: User) =>
    Boolean(currentUser) &&
    target.id !== currentUser!.id &&
    (isAdministrator || target.roleLevel < currentUser!.roleLevel);

  const assignableRoles = roles.filter(
    (role) => isAdministrator || (currentUser && role.level < currentUser.roleLevel)
  );

  const filtered = users.filter((entry) =>
    `${entry.displayName} ${entry.username} ${entry.email ?? ""} ${entry.roleName}`
      .toLowerCase()
      .includes(query.trim().toLowerCase())
  );

  const changeRole = async (target: User, roleId: number) => {
    if (roleId === target.roleId) return;
    try {
      await endpoints.users.update(target.id, { roleId });
      success(`Rolle von ${target.displayName} aktualisiert.`);
      load();
    } catch (changeError) {
      toastError(errorMessage(changeError));
    }
  };

  const changeStatus = async () => {
    if (!statusTarget) return;
    setStatusLoading(true);
    try {
      await endpoints.users.update(statusTarget.user.id, { isActive: statusTarget.active });
      success(statusTarget.active ? "Account aktiviert." : "Account deaktiviert.");
      setStatusTarget(null);
      load();
    } catch (changeError) {
      toastError(errorMessage(changeError));
    } finally {
      setStatusLoading(false);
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

  return (
    <>
      <div className="panel-heading panel-heading-actions">
        <div>
          <h2>Accounts</h2>
          <p>{users.filter((entry) => entry.isActive).length} aktiv von {users.length}</p>
        </div>
        <div className="heading-actions">
          <label className="search-input compact">
            <Search size={15} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Suchen…"
              aria-label="Accounts durchsuchen"
            />
          </label>
          <button type="button" className="btn btn-primary" onClick={() => setCreateOpen(true)}>
            <Plus size={15} /> Account
          </button>
        </div>
      </div>

      <div className="table-wrap">
        <table className="data-table user-table">
          <thead>
            <tr>
              <th>Mitglied</th>
              <th>E-Mail</th>
              <th>Rolle</th>
              <th>2FA</th>
              <th>Status</th>
              <th>Zuletzt aktiv</th>
              <th aria-label="Aktionen" />
            </tr>
          </thead>
          <tbody>
            {filtered.map((entry) => (
              <tr key={entry.id}>
                <td data-label="Mitglied">
                  <span className="table-user">
                    <Avatar name={entry.displayName} src={entry.avatar} size="sm" ringColor={entry.roleColor} />
                    <span>
                      <strong>{entry.displayName}</strong>
                      <small>@{entry.username}</small>
                    </span>
                  </span>
                </td>
                <td data-label="E-Mail">{entry.email || "–"}</td>
                <td data-label="Rolle">
                  <select
                    className="table-select"
                    value={entry.roleId}
                    disabled={!canManageTarget(entry)}
                    onChange={(event) => changeRole(entry, Number(event.target.value))}
                    aria-label={`Rolle von ${entry.displayName}`}
                  >
                    {!assignableRoles.some((role) => role.id === entry.roleId) && (
                      <option value={entry.roleId}>{entry.roleName}</option>
                    )}
                    {assignableRoles.map((role) => (
                      <option key={role.id} value={role.id}>{role.name}</option>
                    ))}
                  </select>
                </td>
                <td data-label="2FA">{entry.totpEnabled ? <Badge tone="success">Aktiv</Badge> : <Badge tone="neutral">Aus</Badge>}</td>
                <td data-label="Status">
                  {entry.isBanned ? (
                    <Badge tone="danger" dot>Gesperrt</Badge>
                  ) : entry.isActive ? (
                    <Badge tone="success" dot>Aktiv</Badge>
                  ) : (
                    <Badge tone="neutral">Deaktiviert</Badge>
                  )}
                </td>
                <td data-label="Zuletzt aktiv">{entry.lastSeenAt ? formatTimeAgo(entry.lastSeenAt) : "Noch nie"}</td>
                <td className="cell-actions">
                  {canManageTarget(entry) && (
                    <>
                      <button type="button" className="icon-button" onClick={() => setResetTarget(entry)} title="Passwort zurücksetzen">
                        <KeyRound size={15} />
                      </button>
                      <button
                        type="button"
                        className={`icon-button ${entry.isActive ? "danger" : ""}`}
                        onClick={() => setStatusTarget({ user: entry, active: !entry.isActive })}
                        title={entry.isActive ? "Account deaktivieren" : "Account aktivieren"}
                      >
                        {entry.isActive ? <UserX size={15} /> : <UserCheck size={15} />}
                      </button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 && <p className="table-empty">Keine Accounts gefunden.</p>}
      </div>

      {createOpen && (
        <UserCreateForm
          open
          roles={roles}
          onClose={() => setCreateOpen(false)}
          onSaved={(message) => {
            setCreateOpen(false);
            success(message);
            load();
          }}
        />
      )}
      {resetTarget && (
        <PasswordResetForm
          open
          target={resetTarget}
          onClose={() => setResetTarget(null)}
          onSaved={(message) => {
            setResetTarget(null);
            success(message);
            load();
          }}
        />
      )}

      <ConfirmDialog
        open={Boolean(statusTarget)}
        title={statusTarget?.active ? "Account aktivieren?" : "Account deaktivieren?"}
        description={
          statusTarget?.active
            ? `${statusTarget?.user.displayName ?? "Der Account"} kann sich danach wieder anmelden.`
            : `${statusTarget?.user.displayName ?? "Der Account"} wird sofort abgemeldet und kann sich nicht mehr anmelden.`
        }
        confirmLabel={statusTarget?.active ? "Aktivieren" : "Deaktivieren"}
        danger={!statusTarget?.active}
        loading={statusLoading}
        onConfirm={changeStatus}
        onCancel={() => setStatusTarget(null)}
      />
    </>
  );
}
