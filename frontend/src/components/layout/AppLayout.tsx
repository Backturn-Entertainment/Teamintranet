import { useEffect, useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import {
  resolveTheme,
  resolveThemeSetting
} from "../../lib/themes";
import { BACKGROUND_EVENT, readLocalBackground } from "../../lib/themeStorage";
import { ThemeScene } from "./ThemeScene";
import { CommandPalette } from "./CommandPalette";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";

/** Rahmen der angemeldeten Anwendung inklusive Hintergrund und Tastatur-Navigation. */
export function AppLayout() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [localBackground, setLocalBackground] = useState(() => readLocalBackground(user?.id));
  const [, refreshSeason] = useState(0);

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const sync = () => setLocalBackground(readLocalBackground(user?.id));
    sync();
    window.addEventListener(BACKGROUND_EVENT, sync);
    return () => window.removeEventListener(BACKGROUND_EVENT, sync);
  }, [user?.id]);

  const storedBackground = localBackground ?? user?.background ?? "graphite";

  useEffect(() => {
    if (resolveThemeSetting(storedBackground) !== "auto") return;
    const update = () => refreshSeason((value) => value + 1);
    const timer = window.setInterval(update, 60 * 60 * 1000);
    window.addEventListener("focus", update);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", update);
    };
  }, [storedBackground]);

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

  const customBackground = storedBackground.startsWith("/uploads/");
  const theme = resolveTheme(storedBackground);

  return (
    <div className="app-shell" data-theme={theme}>
      <div className="app-background">
        {customBackground ? (
          <>
            <div
              className="custom-background-image"
              style={{ backgroundImage: `url("${storedBackground}")` }}
            />
            <div className="custom-background-shade" />
          </>
        ) : (
          <ThemeScene key={theme} theme={theme} />
        )}
      </div>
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
