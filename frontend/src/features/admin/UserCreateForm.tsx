import { useState } from "react";
import type { FormEvent } from "react";
import { useAuth } from "../../context/AuthContext";
import { endpoints } from "../../lib/endpoints";
import { errorMessage } from "../../lib/api";
import type { Role } from "../../lib/types";
import { Modal } from "../../components/ui/Modal";
import { FormField } from "../../components/ui/FormField";

interface UserCreateFormProps {
  open: boolean;
  roles: Role[];
  onClose: () => void;
  onSaved: (message: string) => void;
}

/** Neuen Account mit Startrolle anlegen. */
export function UserCreateForm({ open, roles, onClose, onSaved }: UserCreateFormProps) {
  const { user } = useAuth();
  const assignable = roles.filter(
    (role) => user && (user.permissions.includes("*") || role.level < user.roleLevel)
  );
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [roleId, setRoleId] = useState(() => assignable[assignable.length - 1]?.id ?? 0);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      await endpoints.users.create({ username, displayName, email, password, roleId });
      onSaved("Account erstellt.");
    } catch (saveError) {
      setError(errorMessage(saveError));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      title="Neuen Account anlegen"
      description="Das Startpasswort sollte beim ersten Login geändert werden."
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>Abbrechen</button>
          <button type="submit" form="user-create-form" className="btn btn-primary" disabled={saving}>
            {saving ? "Wird erstellt…" : "Account erstellen"}
          </button>
        </>
      }
    >
      <form id="user-create-form" className="form-stack" onSubmit={submit}>
        <div className="form-row">
          <FormField label="Benutzername" htmlFor="user-username">
            <input
              id="user-username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              placeholder="max.mustermann"
              autoComplete="off"
              required
              autoFocus
            />
          </FormField>
          <FormField label="Anzeigename" htmlFor="user-display">
            <input
              id="user-display"
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              placeholder="Max Mustermann"
              required
            />
          </FormField>
        </div>
        <FormField label="E-Mail" htmlFor="user-email">
          <input
            id="user-email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="max@backturn.local"
            autoComplete="off"
            required
          />
        </FormField>
        <div className="form-row">
          <FormField label="Startpasswort" htmlFor="user-password" hint="Mindestens 8 Zeichen.">
            <input
              id="user-password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="new-password"
              minLength={8}
              required
            />
          </FormField>
          <FormField label="Rolle" htmlFor="user-role">
            <select id="user-role" value={roleId} onChange={(event) => setRoleId(Number(event.target.value))} required>
              {assignable.map((role) => (
                <option key={role.id} value={role.id}>{role.name} (Rang {role.level})</option>
              ))}
            </select>
          </FormField>
        </div>
        {error && <p className="form-alert" role="alert">{error}</p>}
      </form>
    </Modal>
  );
}
