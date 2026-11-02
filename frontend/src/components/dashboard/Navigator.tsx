import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { visibleSections } from "../../lib/navigation";

/** Schnellzugriff auf alle Bereiche, die der Account öffnen darf. */
export function Navigator() {
  const { user } = useAuth();
  const items = visibleSections(user)
    .flatMap((section) => section.items)
    .filter((item) => item.to !== "/");

  return (
    <div className="navigator-grid">
      {items.map((item, index) => {
        const Icon = item.icon;
        return (
          <Link key={item.to} to={item.to} className={`navigator-card navigator-${index % 4}`} viewTransition>
            <span className="navigator-icon"><Icon size={20} /></span>
            <span className="navigator-text">
              <strong>{item.label}</strong>
              <small>{item.description}</small>
            </span>
            <ArrowUpRight size={16} className="navigator-arrow" />
          </Link>
        );
      })}
    </div>
  );
}
