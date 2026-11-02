import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CornerDownLeft, Search, X } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { visibleSections } from "../../lib/navigation";
import type { LucideIcon } from "lucide-react";

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

interface Command {
  label: string;
  hint: string;
  to: string;
  icon: LucideIcon;
}

/** Schnellnavigation per Tastatur (Strg/Cmd + K). */
export function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");

  const commands = useMemo<Command[]>(
    () =>
      visibleSections(user)
        .flatMap((section) => section.items)
        .map((item) => ({
          label: item.label,
          hint: item.description,
          to: item.to,
          icon: item.icon
        })),
    [user]
  );

  const filtered = commands.filter((command) =>
    `${command.label} ${command.hint}`.toLowerCase().includes(query.toLowerCase())
  );

  useEffect(() => {
    if (!open) setQuery("");
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const go = (to: string) => {
    navigate(to, { viewTransition: true });
    onClose();
  };

  return (
    <div className="palette-overlay" onMouseDown={onClose}>
      <div className="palette" role="dialog" aria-modal="true" aria-label="Navigator" onMouseDown={(event) => event.stopPropagation()}>
        <div className="palette-search">
          <Search size={18} />
          <input
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Wohin möchtest du? Seite suchen…"
            aria-label="Seite suchen"
          />
          <button type="button" className="icon-button" onClick={onClose} aria-label="Suche schließen">
            <X size={16} />
          </button>
        </div>
        <div className="palette-list">
          {filtered.map((command) => {
            const Icon = command.icon;
            return (
              <button key={command.to} type="button" className="palette-item" onClick={() => go(command.to)}>
                <span className="palette-icon"><Icon size={18} /></span>
                <span className="palette-text">
                  <strong>{command.label}</strong>
                  <small>{command.hint}</small>
                </span>
                <CornerDownLeft size={14} className="palette-hint" />
              </button>
            );
          })}
          {filtered.length === 0 && <p className="palette-empty">Keine passende Seite gefunden.</p>}
        </div>
        <div className="palette-footer">
          <span><kbd>Esc</kbd> schließen</span>
          <span><kbd>Strg</kbd> + <kbd>K</kbd> öffnen</span>
        </div>
      </div>
    </div>
  );
}
