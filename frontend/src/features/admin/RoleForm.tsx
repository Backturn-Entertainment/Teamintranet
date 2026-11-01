import { useMemo, useState } from "react";
import type { FormEvent } from "react";
import { endpoints } from "../../lib/endpoints";
import { errorMessage } from "../../lib/api";
import type { PermissionInfo, Role } from "../../lib/types";
import { Modal } from "../../components/ui/Modal";
import { FormField } from "../../components/ui/FormField";

interface RoleFormProps {
  open: boolean;
  role: Role | null;
  permissions: PermissionInfo[];
  onClose: () => void;
  onSaved: (message: string) => void;
}

/** Rolleneditor mit Berechtigungsmatrix. */
export function RoleForm({ open, role, permissions, onClose, onSaved }: RoleFormProps) {
  const [name, setName] = useState(role?.name ?? "");
  const [color, setColor] = useState(role?.color ?? "#8b5cf6");
  const [level, setLevel] = useState(role?.level ?? 10);
  const [selected, setSelected] = useState<string[]>(
    role ? role.permissions.filter((permission) => permission !== "*") : []
  );
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const groups = useMemo(() => {
    const result = new Map<string, PermissionInfo[]>();
    for (const permission of permissions) {
      const group = result.get(permission.group) ?? [];
      group.push(permission);
      result.set(permission.group, group);
    }
    return Array.from(result.entries());
  }, [permissions]);

  const toggle = (permission: string) => {
    setSelected((current) =>
      current.includes(permission)
        ? current.filter((entry) => entry !== permission)
        : [...current, permission]
    );
  };

  const toggleGroup = (groupPermissions: PermissionInfo[]) => {
    const keys = groupPermissions.map((permission) => permission.key);
    const allSelected = keys.every((key) => selected.includes(key));
    setSelected((current) =>
      allSelected
        ? current.filter((entry) => !keys.includes(entry))
        : Array.from(new Set([...current, ...keys]))
    );
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      const payload = { name, color, level, permissions: selected };
      if (role) await endpoints.roles.update(role.id, payload);
      else await endpoints.roles.create(payload);
      onSaved(role ? "Rolle aktualisiert." : "Rolle erstellt.");
    } catch (saveError) {
      setError(errorMessage(saveError));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      title={role ? "Rolle bearbeiten" : "Neue Rolle"}
      description="Rang und Berechtigungen bestimmen, was Mitglieder sehen und dürfen."
      onClose={onClose}
      size="lg"
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>Abbrechen</button>
          <button type="submit" form="role-form" className="btn btn-primary" disabled={saving}>
            {saving ? "Wird gespeichert…" : role ? "Änderungen speichern" : "Rolle erstellen"}
          </button>
        </>
      }
    >
      <form id="role-form" className="form-stack" onSubmit={submit}>
        <div className="form-row form-row-3">
          <FormField label="Name" htmlFor="role-name">
            <input id="role-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={40} required autoFocus />
          </FormField>
          <FormField label="Rang" htmlFor="role-level" hint="1–99, höher = mehr Rechte.">
            <input
              id="role-level"
              type="number"
              min={1}
              max={99}
              value={level}
              onChange={(event) => setLevel(Number(event.target.value))}
              required
            />
          </FormField>
          <FormField label="Farbe" htmlFor="role-color">
            <span className="color-input">
              <input id="role-color" type="color" value={color} onChange={(event) => setColor(event.target.value)} />
              <span>{color.toUpperCase()}</span>
            </span>
          </FormField>
        </div>

        <div className="permission-groups">
          {groups.map(([group, groupPermissions]) => {
            const allSelected = groupPermissions.every((permission) => selected.includes(permission.key));
            return (
              <section key={group} className="permission-group">
                <header>
                  <strong>{group}</strong>
                  <button type="button" className="text-button" onClick={() => toggleGroup(groupPermissions)}>
                    {allSelected ? "Keine" : "Alle"}
                  </button>
                </header>
                <div className="permission-list">
                  {groupPermissions.map((permission) => (
                    <label key={permission.key} className="checkbox-field compact">
                      <input
                        type="checkbox"
                        checked={selected.includes(permission.key)}
                        onChange={() => toggle(permission.key)}
                      />
                      <span><strong>{permission.label}</strong><small>{permission.key}</small></span>
                    </label>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
        {error && <p className="form-alert" role="alert">{error}</p>}
      </form>
    </Modal>
  );
}
