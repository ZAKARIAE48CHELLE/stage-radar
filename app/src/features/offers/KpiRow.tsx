interface KpiRowProps {
  total: number;
  paidCount: number;
  freshCount: number;
  topCount: number;
}

export function KpiRow({ total, paidCount, freshCount, topCount }: KpiRowProps) {
  const kpis = [
    { label: 'Offres ciblées', value: total, sub: 'selon votre profil', accent: false },
    { label: 'Match ≥ 75%', value: topCount, sub: 'très forte affinité', accent: true },
    { label: 'Nouvelles 48h', value: freshCount, sub: 'indexées récemment', accent: false },
    { label: 'Rémunérées', value: paidCount, sub: 'gratification détectée', accent: false },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      {kpis.map((k) => (
        <div key={k.label} className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">{k.label}</div>
          <div
            className={`mt-2 font-mono text-2xl sm:text-[28px] leading-none font-medium tabular-nums ${
              k.accent ? 'text-blue-700' : 'text-slate-900'
            }`}
          >
            {k.value}
          </div>
          <div className="mt-2 text-xs text-slate-400 truncate hidden sm:block">{k.sub}</div>
        </div>
      ))}
    </div>
  );
}
