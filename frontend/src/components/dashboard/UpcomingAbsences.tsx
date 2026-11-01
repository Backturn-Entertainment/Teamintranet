import { CalendarDays } from "lucide-react";
import { formatDateRange } from "../../lib/format";
import type { Vacation } from "../../lib/types";
import { Avatar } from "../ui/Avatar";

export function UpcomingAbsences({ vacations }: { vacations: Vacation[] }) {
  if (vacations.length === 0) {
    return <p className="muted-text">Keine genehmigten Abwesenheiten in nächster Zeit.</p>;
  }
  return (
    <ul className="absence-list">
      {vacations.map((vacation) => (
        <li key={vacation.id}>
          <Avatar name={vacation.userName} src={vacation.userAvatar} size="sm" />
          <div>
            <strong>{vacation.userName}</strong>
            <span>{formatDateRange(vacation.startDate, vacation.endDate)}</span>
          </div>
          <CalendarDays size={15} className="absence-icon" />
        </li>
      ))}
    </ul>
  );
}
