import { useState } from "react";
import { Palette, ShieldCheck, UserRound } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { formatDate } from "../lib/format";
import { Avatar } from "../components/ui/Avatar";
import { PageHeader } from "../components/ui/PageHeader";
import { ProfilePanel } from "../features/settings/ProfilePanel";
import { SecurityPanel } from "../features/settings/SecurityPanel";
import { AppearancePanel } from "../features/settings/AppearancePanel";

const sections = [
  { key: "profile", label: "Profil", description: "Name, E-Mail und Bild", icon: UserRound },
  { key: "security", label: "Sicherheit", description: "Passwort und 2FA", icon: ShieldCheck },
  { key: "appearance", label: "Darstellung", description: "Hintergrund wählen", icon: Palette }
];

/** Persönliche Einstellungen mit Profil, Sicherheit und Darstellung. */
export function SettingsPage() {
  const { user } = useAuth();
  const [section, setSection] = useState("profile");

  if (!user) return null;

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Dein Account"
        title="Einstellungen"
        description="Passe dein Profil, deine Sicherheit und das Erscheinungsbild an."
      />

      <div className="settings-layout">
        <aside className="settings-sidebar">
          <div className="settings-user">
            <Avatar name={user.displayName} src={user.avatar} size="lg" ringColor={user.roleColor} />
            <strong>{user.displayName}</strong>
            <span style={{ color: user.roleColor }}>{user.roleName}</span>
            <small>Dabei seit {formatDate(user.createdAt)}</small>
          </div>
          <nav className="settings-nav">
            {sections.map((entry) => {
              const Icon = entry.icon;
              return (
                <button
                  key={entry.key}
                  type="button"
                  className={section === entry.key ? "is-active" : ""}
                  onClick={() => setSection(entry.key)}
                >
                  <span><Icon size={17} /></span>
                  <span className="settings-nav-text">
                    <strong>{entry.label}</strong>
                    <small>{entry.description}</small>
                  </span>
                </button>
              );
            })}
          </nav>
        </aside>

        <section className="panel settings-panel">
          {section === "profile" && <ProfilePanel />}
          {section === "security" && <SecurityPanel />}
          {section === "appearance" && <AppearancePanel />}
        </section>
      </div>
    </div>
  );
}
