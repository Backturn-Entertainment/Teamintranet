import { useEffect, useState } from "react";
import type { CSSProperties } from "react";
import { Crown, Pencil, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { endpoints } from "../../lib/endpoints";
import { errorMessage } from "../../lib/api";
import { useToast } from "../../context/ToastContext";
import type { PermissionInfo, Role } from "../../lib/types";
import { Badge } from "../../components/ui/Badge";
import { LoadingView } from "../../components/ui/Spinner";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { RoleForm } from "./RoleForm";

/** Rollenverwaltung inklusive Berechtigungseditor. */
export function RolesPanel() {
  const { success, error: toastError } = useToast();
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<PermissionInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editor, setEditor] = useState<{ role: Role | null } | null>(null);
  const [deleting, setDeleting] = useState<Role | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const [roleResponse, permissionResponse] = await Promise.all([
        endpoints.roles.list(),
        endpoints.roles.permissions()
      ]);
      setRoles(roleResponse.items);
      setPermissions(permissionResponse.items);
    } catch (loadError) {
      setError(errorMessage(loadError));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const remove = async () => {
    if (!deleting) return;
    setDeleteLoading(true);
    try {
      await endpoints.roles.remove(deleting.id);
      success("Rolle gelöscht.");
      setDeleting(null);
      load();
    } catch (deleteError) {
      toastError(errorMessage(deleteError));
    } finally {
      setDeleteLoading(false);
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
          <h2>Rollen & Rechte</h2>
          <p>{roles.length} Rollen im System</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setEditor({ role: null })}>
          <Plus size={15} /> Neue Rolle
        </button>
      </div>

      <div className="role-grid">
        {roles.map((role) => (
          <article key={role.id} className="role-card" style={{ "--role-color": role.color } as CSSProperties}>
            <header>
              <span className="role-icon">
                {role.isSystem ? <Crown size={18} /> : <ShieldCheck size={18} />}
              </span>
              <div>
                <strong>{role.name}</strong>
                <span>Rang {role.level}</span>
              </div>
              {role.isSystem && <Badge tone="neutral">System</Badge>}
            </header>
            <p>
              {role.permissions.includes("*")
                ? "Vollzugriff auf alle Bereiche"
                : `${role.permissions.length} Berechtigungen`}
            </p>
            <footer>
              <span>{role.userCount} {role.userCount === 1 ? "Mitglied" : "Mitglieder"}</span>
              {!role.isSystem && (
                <div className="role-actions">
                  <button type="button" className="icon-button" onClick={() => setEditor({ role })} title="Rolle bearbeiten">
                    <Pencil size={14} />
                  </button>
                  <button type="button" className="icon-button danger" onClick={() => setDeleting(role)} title="Rolle löschen">
                    <Trash2 size={14} />
                  </button>
                </div>
              )}
            </footer>
          </article>
        ))}
      </div>

      {editor && (
        <RoleForm
          open
          role={editor.role}
          permissions={permissions}
          onClose={() => setEditor(null)}
          onSaved={(message) => {
            setEditor(null);
            success(message);
            load();
          }}
        />
      )}

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Rolle löschen?"
        description={deleting?.userCount ? `Die Rolle ist noch ${deleting.userCount} Mitgliedern zugewiesen und kann nicht gelöscht werden.` : `„${deleting?.name ?? ""}“ wird dauerhaft entfernt.`}
        confirmLabel="Rolle löschen"
        danger
        loading={deleteLoading}
        onConfirm={remove}
        onCancel={() => setDeleting(null)}
      />
    </>
  );
}
