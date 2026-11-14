import { NavLink } from "react-router-dom";
import { LogOut, Sparkles, X } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { visibleSections } from "../../lib/navigation";
import { Avatar } from "../ui/Avatar";

interface SidebarProps {
  open: boolean;
  onClose: () => void;
  onLogout: () => void;
}

/** Persistente Navigation mit Markenbereich und Profilkarte. */
export function Sidebar({ open, onClose, onLogout }: SidebarProps) {
  const { user, logout } = useAuth();
  const sections = visibleSections(user);

  const handleLogout = async () => {
    await logout();
    onLogout();
  };

  return (
    <>
      <div className={`sidebar-overlay ${open ? "is-visible" : ""}`} onClick={onClose} />
      <aside className={`sidebar ${open ? "is-open" : ""}`}>
        <div className="sidebar-brand">
          <NavLink to="/" className="brand-link" onClick={onClose} viewTransition>
            <img src="./Logo/logo-wordmark-transparent.png" alt="BACKTURN Entertainment" />
            <span className="brand-badge">
              <Sparkles size={12} /> Intranet
            </span>
          </NavLink>
          <button type="button" className="icon-button sidebar-close" onClick={onClose} aria-label="Menü schließen">
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {sections.map((section) => (
            <div key={section.title} className="nav-section">
              <span className="nav-section-title">{section.title}</span>
              {section.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === "/"}
                    className={({ isActive }) => `nav-item ${isActive ? "is-active" : ""}`}
                    onClick={onClose}
                    viewTransition
                  >
                    <span className="nav-icon"><Icon size={18} /></span>
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          {user && (
            <NavLink to="/settings" className="sidebar-user" onClick={onClose}>
              <Avatar name={user.displayName} src={user.avatar} size="sm" ringColor={user.roleColor} />
              <span className="sidebar-user-text">
                <strong>{user.displayName}</strong>
                <span style={{ color: user.roleColor }}>{user.roleName}</span>
              </span>
              <span className="presence-dot" title="Angemeldet" />
            </NavLink>
          )}
          <button type="button" className="sidebar-logout" onClick={handleLogout}>
            <LogOut size={16} /> Abmelden
          </button>
        </div>
      </aside>
    </>
  );
}
