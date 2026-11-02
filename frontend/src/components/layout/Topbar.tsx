import { useEffect, useRef } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { ChevronDown, LogOut, Menu, Search, Settings } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { pageTitle } from "../../lib/navigation";
import { Avatar } from "../ui/Avatar";
import { NotificationMenu } from "./NotificationMenu";

interface TopbarProps {
  onMenu: () => void;
  onSearch: () => void;
}

/** Kopfzeile mit Navigator, Benachrichtigungen und Profilmenü. */
export function Topbar({ onMenu, onSearch }: TopbarProps) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const profileRef = useRef<HTMLDetailsElement>(null);

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  const closeProfile = () => profileRef.current?.removeAttribute("open");

  useEffect(() => {
    const onOutsideClick = (event: PointerEvent) => {
      const element = profileRef.current;
      if (element?.open && !element.contains(event.target as Node)) {
        element.removeAttribute("open");
      }
    };
    document.addEventListener("pointerdown", onOutsideClick);
    return () => document.removeEventListener("pointerdown", onOutsideClick);
  }, []);

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button type="button" className="icon-button menu-button" onClick={onMenu} aria-label="Navigation öffnen">
          <Menu size={20} />
        </button>
        <div className="topbar-title">
          <span>BACKTURN Intranet</span>
          <strong>{pageTitle(location.pathname)}</strong>
        </div>
      </div>

      <div className="topbar-actions">
        <button type="button" className="search-trigger" onClick={onSearch}>
          <Search size={16} />
          <span>Navigator</span>
          <kbd>Strg K</kbd>
        </button>

        <NotificationMenu />

        <details className="dropdown" ref={profileRef}>
          <summary className="profile-trigger">
            {user && <Avatar name={user.displayName} src={user.avatar} size="sm" ringColor={user.roleColor} />}
            <span className="profile-trigger-text">
              <strong>{user?.displayName}</strong>
              <small>{user?.roleName}</small>
            </span>
            <ChevronDown size={15} />
          </summary>
          <div className="dropdown-panel profile-panel">
            <div className="profile-panel-head">
              {user && <Avatar name={user.displayName} src={user.avatar} size="md" ringColor={user.roleColor} />}
              <div>
                <strong>{user?.displayName}</strong>
                <span>@{user?.username}</span>
              </div>
            </div>
            <NavLink to="/settings" className="dropdown-link" onClick={closeProfile} viewTransition>
              <Settings size={16} /> Einstellungen
            </NavLink>
            <button type="button" className="dropdown-link danger" onClick={handleLogout}>
              <LogOut size={16} /> Abmelden
            </button>
          </div>
        </details>
      </div>
    </header>
  );
}
