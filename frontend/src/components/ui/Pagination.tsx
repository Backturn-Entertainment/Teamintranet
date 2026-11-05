import { ChevronLeft, ChevronRight } from "lucide-react";

interface PaginationProps {
  current: number;
  total: number;
  onChange: (page: number) => void;
}

/** Bildet eine Zahlenreihe mit Auslassungen, wie man sie von Google kennt. */
function buildPages(current: number, total: number): (number | "…")[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, index) => index + 1);
  }
  const pages: (number | "…")[] = [1];
  const left = Math.max(2, current - 1);
  const right = Math.min(total - 1, current + 1);
  if (left > 2) pages.push("…");
  for (let index = left; index <= right; index += 1) pages.push(index);
  if (right < total - 1) pages.push("…");
  pages.push(total);
  return pages;
}

/** Blättert seitenweise durch lange Listen. */
export function Pagination({ current, total, onChange }: PaginationProps) {
  if (total <= 1) return null;
  const pages = buildPages(current, total);

  return (
    <nav className="pagination" aria-label="Seitennavigation">
      <button
        type="button"
        className="pagination-btn"
        onClick={() => onChange(current - 1)}
        disabled={current <= 1}
        aria-label="Vorherige Seite"
      >
        <ChevronLeft size={16} />
      </button>

      {pages.map((page, index) =>
        page === "…" ? (
          <span key={`gap-${index}`} className="pagination-gap">
            …
          </span>
        ) : (
          <button
            key={page}
            type="button"
            className={`pagination-btn ${page === current ? "is-active" : ""}`}
            onClick={() => onChange(page)}
            aria-current={page === current ? "page" : undefined}
          >
            {page}
          </button>
        )
      )}

      <button
        type="button"
        className="pagination-btn"
        onClick={() => onChange(current + 1)}
        disabled={current >= total}
        aria-label="Nächste Seite"
      >
        <ChevronRight size={16} />
      </button>
    </nav>
  );
}
