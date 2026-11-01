export function Skeleton({ className = "" }: { className?: string }) {
  return <span className={`skeleton ${className}`.trim()} aria-hidden="true" />;
}

/** Strukturgleicher Platzhalter, damit das Dashboard nicht springt. */
export function DashboardSkeleton() {
  return (
    <div aria-hidden="true">
      <div className="skeleton-stats">
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} className="skeleton-stat" />
        ))}
      </div>
      <div className="skeleton-dashboard">
        <div className="skeleton-panel">
          <div className="skeleton-stack">
            <Skeleton className="skeleton-title" />
            <Skeleton className="skeleton-line skeleton-line-sm" />
            <div style={{ height: 16 }} />
            {Array.from({ length: 4 }, (_, index) => (
              <div key={index} className="skeleton-stack" style={{ gap: 7 }}>
                <Skeleton className="skeleton-line skeleton-line-md" />
                <Skeleton className="skeleton-line" />
                <Skeleton className="skeleton-line skeleton-line-sm" />
              </div>
            ))}
          </div>
        </div>
        <div className="skeleton-panel">
          <Skeleton className="skeleton-title" />
          <div style={{ height: 18 }} />
          <Skeleton className="skeleton-line skeleton-line-md" />
          <div style={{ height: 10 }} />
          <Skeleton className="skeleton-line" />
          <Skeleton className="skeleton-line skeleton-line-sm" />
        </div>
        <div className="skeleton-panel">
          <Skeleton className="skeleton-title" />
          <div style={{ height: 18 }} />
          <Skeleton className="skeleton-line skeleton-line-md" />
          <div style={{ height: 10 }} />
          <Skeleton className="skeleton-line" />
        </div>
        <div className="skeleton-panel">
          <Skeleton className="skeleton-title" />
          <div style={{ height: 18 }} />
          <Skeleton className="skeleton-line skeleton-line-md" />
          <div style={{ height: 10 }} />
          <Skeleton className="skeleton-line" />
        </div>
      </div>
    </div>
  );
}
