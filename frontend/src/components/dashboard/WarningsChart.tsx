import { formatMonthShort } from "../../lib/format";
import type { MonthlyCount } from "../../lib/types";

/** Kleines CSS-Balkendiagramm ohne zusätzliche Chart-Bibliothek. */
export function WarningsChart({ data }: { data: MonthlyCount[] }) {
  const maximum = Math.max(1, ...data.map((entry) => entry.count));
  const total = data.reduce((sum, entry) => sum + entry.count, 0);

  return (
    <div className="warnings-chart">
      <div className="chart-summary">
        <strong>{total}</strong>
        <span>Verwarnungen in 6 Monaten</span>
      </div>
      <div className="chart-bars" role="img" aria-label="Verwarnungen der letzten sechs Monate">
        {data.map((entry) => (
          <div key={entry.month} className="chart-column">
            <span className="chart-value">{entry.count}</span>
            <div className="chart-track">
              <div
                className="chart-bar"
                style={{ height: `${Math.max(4, (entry.count / maximum) * 100)}%` }}
              />
            </div>
            <span className="chart-label">{formatMonthShort(entry.month)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
