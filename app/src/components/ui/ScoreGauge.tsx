interface ScoreGaugeProps {
  score: number;
  size?: number;
}

/**
 * Match score as signal strength: a quarter-circle sweep over faint range rings.
 * Strong matches (≥ 75) take the accent, the rest stay in graphite steps.
 */
export function ScoreGauge({ score, size = 44 }: ScoreGaugeProps) {
  const s = Math.max(0, Math.min(100, Math.round(score)));
  const r = 18;
  const c = 2 * Math.PI * r;
  const arc = c * 0.75; // 270° dial
  const filled = (arc * s) / 100;
  const tone = s >= 75 ? 'text-blue-600' : s >= 55 ? 'text-slate-700' : 'text-slate-400';

  return (
    <div
      className="relative shrink-0"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`Compatibilité ${s}%`}
    >
      <svg viewBox="0 0 44 44" width={size} height={size} className={tone}>
        <circle cx="22" cy="22" r="8" fill="none" stroke="currentColor" strokeOpacity={0.12} strokeWidth={1} />
        <circle
          cx="22" cy="22" r={r} fill="none" stroke="currentColor" strokeOpacity={0.14} strokeWidth={3}
          strokeDasharray={`${arc} ${c}`} strokeLinecap="round" transform="rotate(135 22 22)"
        />
        <circle
          cx="22" cy="22" r={r} fill="none" stroke="currentColor" strokeWidth={3}
          strokeDasharray={`${filled} ${c}`} strokeLinecap="round" transform="rotate(135 22 22)"
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center font-mono text-[13px] font-medium tabular-nums text-slate-900">
        {s}
      </span>
    </div>
  );
}

/** Signature mark for offers indexed in the last 48h: a contact blip with its range ring. */
export function FreshBlip({ label = 'Nouveau' }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-blue-700">
      <span className="relative inline-flex w-2.5 h-2.5 items-center justify-center">
        <span className="absolute inset-0 rounded-full border border-blue-600/40" />
        <span className="w-1 h-1 rounded-full bg-blue-600" />
      </span>
      {label}
    </span>
  );
}
