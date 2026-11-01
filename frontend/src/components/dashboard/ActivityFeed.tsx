import { Clock3 } from "lucide-react";
import { formatTimeAgo } from "../../lib/format";
import type { AuditEntry } from "../../lib/types";

export function ActivityFeed({ entries }: { entries: AuditEntry[] }) {
  if (entries.length === 0) {
    return <p className="muted-text">Noch keine Aktivität vorhanden.</p>;
  }
  return (
    <ul className="activity-feed">
      {entries.map((entry) => (
        <li key={entry.id}>
          <span className="activity-dot"><Clock3 size={12} /></span>
          <div>
            <strong>{entry.details || entry.action}</strong>
            <span>{entry.actorName} · {formatTimeAgo(entry.createdAt)}</span>
          </div>
        </li>
      ))}
    </ul>
  );
}
