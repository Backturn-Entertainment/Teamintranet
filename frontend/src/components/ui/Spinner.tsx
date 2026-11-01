export function Spinner({ label = "Wird geladen" }: { label?: string }) {
  return (
    <span className="spinner-wrap" role="status" aria-label={label}>
      <span className="spinner" />
    </span>
  );
}

export function LoadingView({ label = "Daten werden geladen…" }: { label?: string }) {
  return (
    <div className="loading-view">
      <Spinner />
      <p>{label}</p>
    </div>
  );
}
