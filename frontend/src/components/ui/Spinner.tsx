export function Spinner({ label = "Wird geladen" }: { label?: string }) {
  return (
    <span className="spinner-wrap" role="status" aria-label={label}>
      <span className="spinner" />
    </span>
  );
}

export function LoadingView({ label = "Daten werden geladen…" }: { label?: string }) {
  return (
    <div className="loading-view" role="status" aria-busy="true" aria-label={label}>
      <div className="skeleton-page" aria-hidden="true">
        <span className="skeleton skeleton-title" />
        <span className="skeleton skeleton-line skeleton-line-md" />
        <span className="skeleton skeleton-line" />
        <div className="skeleton-stats skeleton-stats-compact">
          <span className="skeleton skeleton-stat" />
          <span className="skeleton skeleton-stat" />
          <span className="skeleton skeleton-stat" />
        </div>
        <span className="skeleton skeleton-line" />
        <span className="skeleton skeleton-line skeleton-line-sm" />
      </div>
      <p>{label}</p>
    </div>
  );
}
