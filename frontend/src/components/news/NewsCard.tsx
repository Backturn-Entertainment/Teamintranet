import { Pencil, Pin, Trash2 } from "lucide-react";
import { formatTimeAgo } from "../../lib/format";
import type { NewsItem } from "../../lib/types";
import { Avatar } from "../ui/Avatar";
import { Badge } from "../ui/Badge";
import { NewsBody } from "./NewsBody";

interface NewsCardProps {
  item: NewsItem;
  compact?: boolean;
  canManage?: boolean;
  onEdit?: (item: NewsItem) => void;
  onDelete?: (item: NewsItem) => void;
}

/** Wiederverwendbare Neuigkeiten-Karte für Dashboard und News-Seite. */
export function NewsCard({ item, compact = false, canManage, onEdit, onDelete }: NewsCardProps) {
  return (
    <article className={`news-card ${compact ? "is-compact" : ""}`}>
      <header className="news-card-head">
        <Avatar
          name={item.authorName}
          src={item.authorAvatar}
          size="sm"
          ringColor={item.authorRoleColor}
        />
        <div className="news-meta">
          <strong>{item.authorName}</strong>
          <span>{formatTimeAgo(item.createdAt)}</span>
        </div>
        <div className="news-badges">
          {item.pinned && <Badge tone="accent"><Pin size={11} /> Angepinnt</Badge>}
          {canManage && (
            <div className="news-actions">
              <button type="button" className="icon-button" onClick={() => onEdit?.(item)} aria-label="Neuigkeit bearbeiten">
                <Pencil size={15} />
              </button>
              <button type="button" className="icon-button danger" onClick={() => onDelete?.(item)} aria-label="Neuigkeit löschen">
                <Trash2 size={15} />
              </button>
            </div>
          )}
        </div>
      </header>
      <h2 className="news-title">{item.title}</h2>
      <NewsBody body={item.body} compact={compact} />
    </article>
  );
}
