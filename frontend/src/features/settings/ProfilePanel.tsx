import { useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { Camera, Mail, UserRound } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { endpoints } from "../../lib/endpoints";
import { errorMessage } from "../../lib/api";
import { formatDate } from "../../lib/format";
import { Avatar } from "../../components/ui/Avatar";
import { Badge } from "../../components/ui/Badge";
import { FormField } from "../../components/ui/FormField";

/** Profil bearbeiten, Profilbild tauschen und Accountdaten sehen. */
export function ProfilePanel() {
  const { user, applySession } = useAuth();
  const { success, error: toastError } = useToast();
  const [displayName, setDisplayName] = useState(user?.displayName ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  if (!user) return null;

  const uploadAvatar = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toastError("Das Profilbild darf maximal 5 MB groß sein.");
      return;
    }
    const formData = new FormData();
    formData.append("file", file);
    setUploading(true);
    try {
      const response = await endpoints.profile.uploadAvatar(formData);
      applySession(response);
      success("Profilbild aktualisiert.");
    } catch (uploadError) {
      toastError(errorMessage(uploadError));
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      const response = await endpoints.profile.update({ displayName, email });
      applySession(response);
      success("Profil gespeichert.");
    } catch (saveError) {
      setError(errorMessage(saveError));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="panel-heading">
        <div>
          <h2>Profil</h2>
          <p>So sehen dich andere im Intranet.</p>
        </div>
      </div>

      <div className="profile-settings">
        <div className="profile-avatar-column">
          <div className="profile-avatar-wrap">
            <Avatar name={user.displayName} src={user.avatar} size="xl" ringColor={user.roleColor} />
            <label className="avatar-edit" title="Profilbild ändern">
              <Camera size={16} />
              <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={uploadAvatar} hidden />
            </label>
          </div>
          <strong>{user.displayName}</strong>
          <span>@{user.username}</span>
          <Badge tone="violet">{user.roleName}</Badge>
          <small>{uploading ? "Bild wird hochgeladen…" : "JPG, PNG, WEBP oder GIF · max. 5 MB"}</small>
        </div>

        <form className="profile-form" onSubmit={save}>
          <FormField label="Anzeigename" htmlFor="profile-display">
            <span className="input-with-icon">
              <UserRound size={16} />
              <input
                id="profile-display"
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                maxLength={60}
                required
              />
            </span>
          </FormField>
          <FormField label="E-Mail-Adresse" htmlFor="profile-email">
            <span className="input-with-icon">
              <Mail size={16} />
              <input
                id="profile-email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </span>
          </FormField>
          <div className="account-facts">
            <div><span>Benutzername</span><strong>@{user.username}</strong></div>
            <div><span>Rolle</span><strong style={{ color: user.roleColor }}>{user.roleName}</strong></div>
            <div><span>Mitglied seit</span><strong>{formatDate(user.createdAt)}</strong></div>
          </div>
          {error && <p className="form-alert" role="alert">{error}</p>}
          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Wird gespeichert…" : "Profil speichern"}
            </button>
          </div>
        </form>
      </div>
    </>
  );
}
