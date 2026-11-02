import { Unlock } from "lucide-react";
import { formatDateTime } from "../../lib/format";
import type { Ban } from "../../lib/types";
import { Avatar } from "../../components/ui/Avatar";
import { Badge } from "../../components/ui/Badge";

interface BanTableProps {
  items: Ban[];
  canManage: boolean;
  onLift: (ban: Ban) => void;
}

export function BanTable({ items, canManage, onLift }: BanTableProps) {
  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            <th>Mitglied</th>
            <th>Grund</th>
            <th>Verhängt von</th>
            <th>Seit</th>
            <th>Läuft ab</th>
            <th>Status</th>
            {canManage && <th aria-label="Aktionen" />}
          </tr>
        </thead>
        <tbody>
          {items.map((ban) => (
            <tr key={ban.id}>
              <td data-label="Mitglied">
                <span className="table-user">
                  <Avatar name={ban.userName} src={ban.userAvatar} size="xs" />
                  <strong>{ban.userName}</strong>
                </span>
              </td>
              <td className="cell-reason" data-label="Grund">{ban.reason}</td>
              <td data-label="Von">{ban.moderatorName}</td>
              <td data-label="Seit">{formatDateTime(ban.createdAt)}</td>
              <td data-label="Läuft ab">{ban.expiresAt ? formatDateTime(ban.expiresAt) : "Unbegrenzt"}</td>
              <td data-label="Status">{ban.active ? <Badge tone="danger" dot>Aktiv</Badge> : <Badge tone="neutral">Aufgehoben</Badge>}</td>
              {canManage && (
                <td className="cell-actions">
                  {ban.active && (
                    <button type="button" className="icon-button" onClick={() => onLift(ban)} title="Sperre aufheben">
                      <Unlock size={15} />
                    </button>
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
