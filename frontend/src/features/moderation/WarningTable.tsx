import { RotateCcw } from "lucide-react";
import { formatDateTime } from "../../lib/format";
import { severityLabels, severityTones } from "../../lib/labels";
import type { Warning } from "../../lib/types";
import { Avatar } from "../../components/ui/Avatar";
import { Badge } from "../../components/ui/Badge";

interface WarningTableProps {
  items: Warning[];
  canManage: boolean;
  onRevoke: (warning: Warning) => void;
}

export function WarningTable({ items, canManage, onRevoke }: WarningTableProps) {
  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            <th>Mitglied</th>
            <th>Grund</th>
            <th>Schwere</th>
            <th>Punkte</th>
            <th>Ausgesprochen von</th>
            <th>Datum</th>
            <th>Status</th>
            {canManage && <th aria-label="Aktionen" />}
          </tr>
        </thead>
        <tbody>
          {items.map((warning) => (
            <tr key={warning.id}>
              <td data-label="Mitglied">
                <span className="table-user">
                  <Avatar name={warning.userName} src={warning.userAvatar} size="xs" />
                  <strong>{warning.userName}</strong>
                </span>
              </td>
              <td className="cell-reason" data-label="Grund">{warning.reason}</td>
              <td data-label="Schwere"><Badge tone={severityTones[warning.severity]}>{severityLabels[warning.severity]}</Badge></td>
              <td data-label="Punkte"><strong>{warning.points}</strong></td>
              <td data-label="Von">{warning.moderatorName}</td>
              <td data-label="Datum">{formatDateTime(warning.createdAt)}</td>
              <td data-label="Status">
                {warning.active ? (
                  <Badge tone="warning" dot>Aktiv</Badge>
                ) : (
                  <Badge tone="neutral">Widerrufen</Badge>
                )}
              </td>
              {canManage && (
                <td className="cell-actions">
                  {warning.active && (
                    <button type="button" className="icon-button" onClick={() => onRevoke(warning)} title="Verwarnung widerrufen">
                      <RotateCcw size={15} />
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
