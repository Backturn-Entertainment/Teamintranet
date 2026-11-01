import { useEffect, useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { CommandPalette } from "./CommandPalette";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";

const presets = new Set(["aurora", "midnight", "ember", "forest", "nebula", "graphite"]);

/** Rahmen der angemeldeten Anwendung inklusive Hintergrund und Tastatur-Navigation. */
export function AppLayout() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((current) => !current);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const customBackground = user?.background.startsWith("/uploads/") ?? false;
  const preset = !customBackground && user && presets.has(user.background) ? user.background : "aurora";
  const backgroundStyle = customBackground
    ? { backgroundImage: `url("${user?.background}")` }
    : undefined;

  return (
    <div className="app-shell">
      <div className={`app-background bg-${preset}`} style={backgroundStyle} />
      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onLogout={() => navigate("/login", { replace: true })}
      />
      <div className="app-main">
        <Topbar onMenu={() => setSidebarOpen(true)} onSearch={() => setPaletteOpen(true)} />
        <main className="page-content">
          <Outlet />
        </main>
      </div>
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}
