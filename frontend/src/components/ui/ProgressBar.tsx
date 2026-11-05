export function ProgressBar({ value, tone = "neutral" }: { value: number; tone?: string }) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div className="progress-track" aria-label={`Fortschritt ${clamped}%`}>
      <div className={`progress-value progress-${tone}`} style={{ width: `${clamped}%` }} />
    </div>
  );
}
