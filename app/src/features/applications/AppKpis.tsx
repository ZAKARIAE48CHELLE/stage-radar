import { STATUSES } from '../../lib/constants';

interface AppKpisProps {
  counts: Record<string, number>;
  total: number;
  upcomingInterviewsCount: number;
}

export function AppKpis({ counts, total, upcomingInterviewsCount }: AppKpisProps) {
  return (
    <div className="flex gap-2 overflow-x-auto pb-2 scroll sm:grid sm:grid-cols-4 lg:grid-cols-8 sm:gap-3 mb-4 sm:mb-6">
      {/* Total Tile */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 sm:p-3 min-w-[100px] sm:min-w-0 shrink-0">
        <div className="text-[11px] sm:text-[11px] font-medium text-slate-500">Total</div>
        <div className="text-lg sm:text-xl font-semibold text-slate-900 mt-0.5">{total}</div>
        <div className="text-[11px] text-slate-400 truncate">
          {upcomingInterviewsCount > 0 ? `${upcomingInterviewsCount} entretien(s)` : 'suivies'}
        </div>
      </div>

      {/* 7 Status Tiles */}
      {Object.entries(STATUSES).map(([id, info]) => {
        const count = counts[id] || 0;
        return (
          <div
            key={id}
            className={`border rounded-xl p-3 sm:p-3 transition min-w-[105px] sm:min-w-0 shrink-0 ${info.cls} bg-opacity-30`}
          >
            <div className="text-[11px] sm:text-[11px] font-medium truncate">{info.label}</div>
            <div className="text-lg sm:text-xl font-semibold mt-0.5">{count}</div>
            <div className="text-[11px] opacity-75">
              {total > 0 ? `${Math.round((100 * count) / total)}%` : '0%'}
            </div>
          </div>
        );
      })}
    </div>
  );
}
