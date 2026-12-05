import { useMemo, useState, type ReactNode } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ResponsiveContainer,
  Legend,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
} from 'recharts';
import type { ApplicationItem } from '../../types/api';
import { STATUSES, ALL_KANBAN_COLS } from '../../lib/constants';
import {
  TrendingUp,
  MapPin,
  Building2,
  PieChart as PieChartIcon,
  Video,
  Layers,
  Filter,
  type LucideIcon,
} from 'lucide-react';
import { srcLabel } from '../../lib/format';

interface ApplicationsChartsProps {
  apps: ApplicationItem[];
  onSwitchView?: (view: 'kanban' | 'table' | 'calendar' | 'charts') => void;
  onAddExternal?: () => void;
}

// Status colors: deep tones so every series reads clearly on white
const ACCENT = '#1d4ed8'; // blue-700
const STATUS_COLORS: Record<string, string> = {
  a_postuler: '#64748b', // slate-500
  envoyee: '#1d4ed8',    // blue-700
  relance: '#4338ca',    // indigo-700
  entretien: '#b45309',  // amber-700
  offre: '#047857',      // emerald-700
  refus: '#be123c',      // rose-700
  abandon: '#94a3b8',    // slate-400
};

const AXIS_TICK = { fontSize: 11, fill: '#64748b', fontFamily: '"JetBrains Mono", ui-monospace, monospace' };
const TOOLTIP_STYLE = { borderRadius: 10, border: '1px solid #e2e8f0', fontSize: 12, boxShadow: 'none' };

export function ApplicationsCharts({ apps, onSwitchView, onAddExternal }: ApplicationsChartsProps) {
  const [period, setPeriod] = useState<'all' | '30d' | '90d' | 'month'>('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'internal' | 'external'>('all');
  const [granularity, setGranularity] = useState<'day' | 'week' | 'month'>('day');
  const [timelineStyle, setTimelineStyle] = useState<'stacked' | 'trend' | 'cumulative'>('stacked');

  // Filtered dataset based on period & source
  const filteredApps = useMemo(() => {
    const now = Date.now();
    return apps.filter((a) => {
      // Source filter
      if (sourceFilter === 'internal' && a.external) return false;
      if (sourceFilter === 'external' && !a.external) return false;

      // Date resolution
      const rawDate = a.applied_at || a.ext_date || a.updated_at;
      if (!rawDate) return period === 'all';

      const itemTime = new Date(rawDate).getTime();
      if (isNaN(itemTime)) return period === 'all';

      if (period === '30d') {
        return now - itemTime <= 30 * 864e5;
      }
      if (period === '90d') {
        return now - itemTime <= 90 * 864e5;
      }
      if (period === 'month') {
        const d = new Date(itemTime);
        const cur = new Date();
        return d.getMonth() === cur.getMonth() && d.getFullYear() === cur.getFullYear();
      }
      return true;
    });
  }, [apps, period, sourceFilter]);

  // 1. High-level Conversion Funnel KPIs
  const stats = useMemo(() => {
    const total = filteredApps.length;
    const aPostuler = filteredApps.filter((a) => a.status === 'a_postuler').length;
    const envoyees = filteredApps.filter((a) =>
      ['envoyee', 'relance', 'entretien', 'offre', 'refus', 'abandon'].includes(a.status)
    ).length;
    const relances = filteredApps.filter((a) => a.status === 'relance').length;
    const entretiens = filteredApps.filter((a) => ['entretien', 'offre'].includes(a.status)).length;
    const offres = filteredApps.filter((a) => a.status === 'offre').length;
    const refus = filteredApps.filter((a) => a.status === 'refus').length;

    const enCours = filteredApps.filter((a) =>
      ['envoyee', 'relance', 'entretien'].includes(a.status)
    ).length;

    // Rates
    const interviewRate = envoyees > 0 ? Math.round((entretiens / envoyees) * 100) : 0;
    const offerRate = envoyees > 0 ? Math.round((offres / envoyees) * 100) : 0;
    const responseRate = envoyees > 0 ? Math.round(((entretiens + refus) / envoyees) * 100) : 0;

    return {
      total,
      aPostuler,
      envoyees,
      relances,
      entretiens,
      offres,
      refus,
      enCours,
      interviewRate,
      offerRate,
      responseRate,
    };
  }, [filteredApps]);

  // 2. Conversion Funnel Chart Data
  const funnelData = useMemo(() => {
    return [
      {
        stage: 'À postuler',
        count: stats.aPostuler,
        fill: STATUS_COLORS.a_postuler,
        description: 'Préparées',
      },
      {
        stage: 'Envoyées',
        count: stats.envoyees,
        fill: STATUS_COLORS.envoyee,
        description: 'Soumises',
      },
      {
        stage: 'Relancées',
        count: stats.relances,
        fill: STATUS_COLORS.relance,
        description: 'Suivies',
      },
      {
        stage: 'Entretiens',
        count: stats.entretiens,
        fill: STATUS_COLORS.entretien,
        description: 'Décrochés',
      },
      {
        stage: 'Offres',
        count: stats.offres,
        fill: STATUS_COLORS.offre,
        description: 'Succès',
      },
    ];
  }, [stats]);

  // 3. Status Distribution (Donut)
  const statusPieData = useMemo(() => {
    const counts: Record<string, number> = {};
    filteredApps.forEach((a) => {
      counts[a.status] = (counts[a.status] || 0) + 1;
    });

    return ALL_KANBAN_COLS.map((col) => ({
      name: col.title,
      key: col.id,
      value: counts[col.id] || 0,
      color: STATUS_COLORS[col.id] || '#94a3b8',
    })).filter((item) => item.value > 0);
  }, [filteredApps]);

  // 4. Temporal Distribution (Day / Week / Month, stacked statuses & cumulative)
  const timelineData = useMemo(() => {
    interface TimelineBucket {
      label: string;
      raw: string;
      count: number;
      entretiens: number;
      cumulative: number;
      cumulativeEntretiens: number;
      a_postuler: number;
      envoyee: number;
      relance: number;
      entretien: number;
      offre: number;
      refus: number;
      abandon: number;
    }

    const createEmpty = (raw: string, label: string): TimelineBucket => ({
      label,
      raw,
      count: 0,
      entretiens: 0,
      cumulative: 0,
      cumulativeEntretiens: 0,
      a_postuler: 0,
      envoyee: 0,
      relance: 0,
      entretien: 0,
      offre: 0,
      refus: 0,
      abandon: 0,
    });

    const buckets: Record<string, TimelineBucket> = {};
    let minTime = Infinity;
    let maxTime = -Infinity;

    filteredApps.forEach((a) => {
      const rawDate = a.applied_at || a.ext_date || a.updated_at;
      if (!rawDate) return;
      const d = new Date(rawDate);
      if (isNaN(d.getTime())) return;

      const t = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
      if (t < minTime) minTime = t;
      if (t > maxTime) maxTime = t;

      let key = '';
      let label = '';

      if (granularity === 'day') {
        key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        label = d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
      } else if (granularity === 'week') {
        const day = d.getDay();
        const diff = d.getDate() - day + (day === 0 ? -6 : 1);
        const monday = new Date(d.getFullYear(), d.getMonth(), diff);
        key = `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, '0')}-${String(monday.getDate()).padStart(2, '0')}`;
        label = `Sem. ${monday.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}`;
      } else {
        key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        label = d.toLocaleDateString('fr-FR', { month: 'short', year: 'numeric' });
      }

      if (!buckets[key]) {
        buckets[key] = createEmpty(key, label);
      }

      buckets[key].count += 1;
      if (['entretien', 'offre'].includes(a.status)) {
        buckets[key].entretiens += 1;
      }

      const st = a.status as keyof TimelineBucket;
      if (typeof buckets[key][st] === 'number') {
        (buckets[key][st] as number) += 1;
      }
    });

    // Fill continuous days for daily view when span <= 45 days so gaps are visible
    if (granularity === 'day' && minTime !== Infinity && maxTime - minTime <= 45 * 864e5) {
      for (let cur = minTime; cur <= maxTime; cur += 864e5) {
        const d = new Date(cur);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        if (!buckets[key]) {
          buckets[key] = createEmpty(key, d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }));
        }
      }
    }

    const sorted = Object.values(buckets).sort((a, b) => a.raw.localeCompare(b.raw));
    let runningTotal = 0;
    let runningEntretiens = 0;
    sorted.forEach((b) => {
      runningTotal += b.count;
      runningEntretiens += b.entretiens;
      b.cumulative = runningTotal;
      b.cumulativeEntretiens = runningEntretiens;
    });

    return sorted;
  }, [filteredApps, granularity]);

  // 5. Geographic breakdown (Top Cities)
  const cityData = useMemo(() => {
    const counts: Record<string, number> = {};
    filteredApps.forEach((a) => {
      const city = a.city?.trim() || 'Non spécifié';
      counts[city] = (counts[city] || 0) + 1;
    });

    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 7)
      .map(([name, count]) => ({ name, count }));
  }, [filteredApps]);

  // 6. Source & Channel breakdown
  const sourceData = useMemo(() => {
    const counts: Record<string, number> = {};
    filteredApps.forEach((a) => {
      const s = a.external ? (a.source === 'externe' ? 'Candidature externe' : a.source) : srcLabel(a.source);
      counts[s] = (counts[s] || 0) + 1;
    });

    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .map(([name, count]) => ({ name, count }));
  }, [filteredApps]);

  // 7. Interview Formats
  const interviewData = useMemo(() => {
    const appsWithInterview = filteredApps.filter((a) => a.interview_at || a.status === 'entretien');
    const counts: Record<string, { count: number }> = {
      visio: { count: 0 },
      presentiel: { count: 0 },
      telephone: { count: 0 },
    };

    appsWithInterview.forEach((a) => {
      const t = a.interview_type || 'visio';
      if (counts[t]) {
        counts[t].count += 1;
      } else {
        counts.visio.count += 1;
      }
    });

    return [
      { name: 'Visioconférence', count: counts.visio.count, fill: '#1d4ed8' },
      { name: 'Présentiel', count: counts.presentiel.count, fill: '#047857' },
      { name: 'Téléphone', count: counts.telephone.count, fill: '#6d28d9' },
    ].filter((item) => item.count > 0);
  }, [filteredApps]);

  // 8. Top Companies
  const topCompanies = useMemo(() => {
    const counts: Record<string, { count: number; lastStatus: string }> = {};
    filteredApps.forEach((a) => {
      const c = a.company?.trim() || 'Inconnue';
      if (!counts[c]) {
        counts[c] = { count: 0, lastStatus: a.status };
      }
      counts[c].count += 1;
    });

    return Object.entries(counts)
      .sort((a, b) => b[1].count - a[1].count)
      .slice(0, 5)
      .map(([company, data]) => ({ company, ...data }));
  }, [filteredApps]);

  const funnelMax = Math.max(1, ...funnelData.map((f) => f.count));
  const cityMax = Math.max(1, ...cityData.map((c) => c.count));
  const sourceMax = Math.max(1, ...sourceData.map((s) => s.count));
  const interviewTotal = interviewData.reduce((sum, i) => sum + i.count, 0);

  return (
    <div className="space-y-6">
      {/* Filter toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
          <Filter className="w-4 h-4" />
          <span>Période et source</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Segmented
            value={period}
            onChange={setPeriod}
            options={[
              { value: 'all', label: 'Tout' },
              { value: 'month', label: 'Ce mois' },
              { value: '30d', label: '30j' },
              { value: '90d', label: '90j' },
            ]}
          />
          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value as 'all' | 'internal' | 'external')}
            className="h-8 px-3 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          >
            <option value="all">Toutes sources</option>
            <option value="internal">Internes (Stage Radar)</option>
            <option value="external">Externes (LinkedIn, etc.)</option>
          </select>
        </div>
      </div>

      {/* KPI row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Kpi label="Candidatures" value={stats.total} sub={`${stats.enCours} en cours d'examen`} />
        <Kpi
          label="Taux d'entretien"
          value={`${stats.interviewRate}%`}
          sub={`${stats.entretiens} entretien(s) sur ${stats.envoyees} envoyée(s)`}
          accent
        />
        <Kpi label="Taux de réponse" value={`${stats.responseRate}%`} sub={`${stats.entretiens + stats.refus} retour(s) reçu(s)`} />
        <Kpi label="Offres obtenues" value={stats.offres} sub={`${stats.offerRate}% de concrétisation`} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
        {/* Funnel: the main chart */}
        <Card className="lg:col-span-3">
          <CardHeader icon={Layers} title="Entonnoir de conversion" subtitle="Progression de vos candidatures, étape par étape" />
          <div className="space-y-3">
            {funnelData.map((f, i) => {
              const prev = i > 0 ? funnelData[i - 1].count : 0;
              const step = i > 0 && prev > 0 ? Math.round((f.count / prev) * 100) : null;
              const width = f.count > 0 ? Math.max(2, (f.count / funnelMax) * 100) : 0;
              return (
                <div key={f.stage} className="grid grid-cols-[96px_1fr_88px] sm:grid-cols-[120px_1fr_120px] items-center gap-3">
                  <span className="text-xs font-medium text-slate-600 truncate">{f.stage}</span>
                  <div className="h-8 rounded-lg bg-slate-50 overflow-hidden">
                    <div
                      className="h-full rounded-lg transition-[width] duration-500"
                      style={{ width: `${width}%`, backgroundColor: f.fill }}
                    />
                  </div>
                  <div className="flex items-baseline justify-end gap-2 font-mono tabular-nums">
                    <span className="text-sm font-medium text-slate-900">{f.count}</span>
                    <span className="text-[11px] text-slate-400 w-10 text-right">{step !== null ? `${step}%` : ''}</span>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="mt-4 text-[11px] text-slate-400">Le pourcentage indique la conversion depuis l'étape précédente</p>
        </Card>

        {/* Status donut */}
        <Card>
          <CardHeader icon={PieChartIcon} title="Répartition par statut" subtitle="État actuel de vos démarches" />
          {statusPieData.length > 0 ? (
            <div className="space-y-4">
              <div className="relative h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusPieData}
                      cx="50%"
                      cy="50%"
                      innerRadius={58}
                      outerRadius={78}
                      paddingAngle={2}
                      stroke="none"
                      dataKey="value"
                    >
                      {statusPieData.map((entry) => (
                        <Cell key={entry.key} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val: number, name: string) => [
                        `${val} (${Math.round((val / (stats.total || 1)) * 100)}%)`,
                        name,
                      ]}
                      contentStyle={TOOLTIP_STYLE}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="font-mono text-2xl font-medium tabular-nums text-slate-900">{stats.total}</span>
                  <span className="text-[11px] text-slate-500">au total</span>
                </div>
              </div>
              <ul className="space-y-2">
                {statusPieData.map((s) => (
                  <li key={s.key} className="flex items-center gap-2 text-xs">
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
                    <span className="text-slate-700 truncate">{s.name}</span>
                    <span className="ml-auto font-mono tabular-nums text-slate-900">{s.value}</span>
                    <span className="w-10 text-right font-mono tabular-nums text-slate-400">
                      {Math.round((s.value / (stats.total || 1)) * 100)}%
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <EmptyNote>Aucune donnée pour cette sélection</EmptyNote>
          )}
        </Card>

        {/* Timeline */}
        <Card className="lg:col-span-2">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-5">
            <CardHeader
              icon={TrendingUp}
              title="Distribution des postulations dans le temps"
              subtitle="Par statut, en rythme ou en cumul"
              flush
            />
            <div className="flex flex-wrap items-center gap-2">
              <Segmented
                value={granularity}
                onChange={setGranularity}
                options={[
                  { value: 'day', label: 'Jour' },
                  { value: 'week', label: 'Semaine' },
                  { value: 'month', label: 'Mois' },
                ]}
              />
              <Segmented
                value={timelineStyle}
                onChange={setTimelineStyle}
                options={[
                  { value: 'stacked', label: 'Par statut' },
                  { value: 'trend', label: 'Courbe' },
                  { value: 'cumulative', label: 'Cumul' },
                ]}
              />
            </div>
          </div>

          <div className="h-72 w-full">
            {timelineData.length > 0 ? (
              timelineStyle === 'stacked' ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={timelineData} margin={{ top: 10, right: 8, left: -20, bottom: 0 }} barCategoryGap="28%">
                    <CartesianGrid vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="label" tick={AXIS_TICK} axisLine={false} tickLine={false} />
                    <YAxis tick={AXIS_TICK} axisLine={false} tickLine={false} allowDecimals={false} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: '#f8fafc' }} />
                    <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11, paddingTop: 8 }} />
                    <Bar dataKey="envoyee" name="Envoyée" stackId="a" fill={STATUS_COLORS.envoyee} />
                    <Bar dataKey="relance" name="Relancée" stackId="a" fill={STATUS_COLORS.relance} />
                    <Bar dataKey="entretien" name="Entretien" stackId="a" fill={STATUS_COLORS.entretien} />
                    <Bar dataKey="offre" name="Offre reçue" stackId="a" fill={STATUS_COLORS.offre} />
                    <Bar dataKey="refus" name="Refus" stackId="a" fill={STATUS_COLORS.refus} />
                    <Bar dataKey="a_postuler" name="À postuler" stackId="a" fill={STATUS_COLORS.a_postuler} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={timelineData} margin={{ top: 10, right: 8, left: -20, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="label" tick={AXIS_TICK} axisLine={false} tickLine={false} />
                    <YAxis tick={AXIS_TICK} axisLine={false} tickLine={false} allowDecimals={false} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11, paddingTop: 8 }} />
                    <Area
                      type="monotone"
                      dataKey={timelineStyle === 'trend' ? 'count' : 'cumulative'}
                      name={timelineStyle === 'trend' ? 'Postulations' : 'Total cumulé (postulations)'}
                      stroke={ACCENT}
                      strokeWidth={2}
                      fill={ACCENT}
                      fillOpacity={0.14}
                    />
                    <Area
                      type="monotone"
                      dataKey={timelineStyle === 'trend' ? 'entretiens' : 'cumulativeEntretiens'}
                      name={timelineStyle === 'trend' ? 'Entretiens & Offres' : 'Entretiens & Offres cumulés'}
                      stroke={STATUS_COLORS.entretien}
                      strokeWidth={2}
                      fill={STATUS_COLORS.entretien}
                      fillOpacity={0.12}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )
            ) : (
              <EmptyNote>Pas assez de données pour tracer la distribution</EmptyNote>
            )}
          </div>
        </Card>

        {/* Geography */}
        <Card className="lg:col-span-2">
          <CardHeader icon={MapPin} title="Répartition géographique" subtitle="Villes les plus ciblées" />
          {cityData.length > 0 ? (
            <RankList items={cityData} max={cityMax} unit="candidature(s)" />
          ) : (
            <EmptyNote>Aucune ville renseignée</EmptyNote>
          )}
        </Card>

        {/* Interview formats & channels */}
        <Card>
          <CardHeader icon={Video} title="Formats d'entretiens & Canaux" subtitle="Modalités et plateformes sources" />
          <div className="space-y-5">
            <div>
              <div className="text-xs font-medium text-slate-500 mb-2">Modalités d'entretien</div>
              {interviewData.length > 0 ? (
                <>
                  <div className="flex h-2 rounded-full overflow-hidden bg-slate-100">
                    {interviewData.map((i) => (
                      <div key={i.name} style={{ width: `${(i.count / interviewTotal) * 100}%`, backgroundColor: i.fill }} />
                    ))}
                  </div>
                  <ul className="mt-3 space-y-2">
                    {interviewData.map((i) => (
                      <li key={i.name} className="flex items-center gap-2 text-xs">
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: i.fill }} />
                        <span className="text-slate-700">{i.name}</span>
                        <span className="ml-auto font-mono tabular-nums text-slate-900">{i.count}</span>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p className="text-xs text-slate-400">Aucun entretien planifié pour le moment</p>
              )}
            </div>
            <div className="pt-4 border-t border-slate-100">
              <div className="text-xs font-medium text-slate-500 mb-3">Top canaux de recrutement</div>
              <RankList items={sourceData.slice(0, 4)} max={sourceMax} compact />
            </div>
          </div>
        </Card>

        {/* Top companies */}
        {topCompanies.length > 0 && (
          <Card className="lg:col-span-3">
            <div className="flex items-start justify-between gap-3">
              <CardHeader icon={Building2} title="Entreprises les plus sollicitées" flush />
              {onSwitchView && (
                <button
                  onClick={() => onSwitchView('table')}
                  className="text-xs font-medium text-blue-700 hover:text-blue-800 transition-colors"
                >
                  Voir dans le tableau →
                </button>
              )}
            </div>
            <ul className="mt-4 divide-y divide-slate-100">
              {topCompanies.map((c, i) => {
                const st = STATUSES[c.lastStatus as keyof typeof STATUSES];
                return (
                  <li key={c.company} className="flex items-center gap-3 py-3 text-sm">
                    <span className="w-5 font-mono text-xs tabular-nums text-slate-400">{i + 1}</span>
                    <span className="font-medium text-slate-900 truncate" title={c.company}>
                      {c.company}
                    </span>
                    <span className="ml-auto font-mono text-xs tabular-nums text-slate-500">{c.count} offre(s)</span>
                    <span
                      className={`px-2 py-0.5 rounded-md border text-[11px] font-medium ${
                        st?.cls || 'bg-slate-100 text-slate-700 border-slate-200'
                      }`}
                    >
                      {st?.label || c.lastStatus}
                    </span>
                  </li>
                );
              })}
            </ul>
          </Card>
        )}
      </div>

      {/* Empty state */}
      {filteredApps.length === 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-3">
          <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center mx-auto">
            <TrendingUp className="w-6 h-6" />
          </div>
          <h3 className="text-base font-medium text-slate-900">Aucune candidature enregistrée pour cette période</h3>
          <p className="text-xs text-slate-600 max-w-md mx-auto">
            Commencez à suivre vos démarches depuis la liste des offres ou ajoutez vos candidatures externes pour alimenter vos statistiques.
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            {onAddExternal && (
              <button
                onClick={onAddExternal}
                className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white rounded-lg text-xs font-medium transition-colors"
              >
                + Ajouter une candidature externe
              </button>
            )}
            {onSwitchView && (
              <button
                onClick={() => onSwitchView('kanban')}
                className="px-4 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-lg text-xs font-medium transition-colors"
              >
                Aller au Kanban
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------- Presentational helpers ---------- */

function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 ${className}`}>{children}</section>;
}

function CardHeader({
  icon: Icon,
  title,
  subtitle,
  flush = false,
}: {
  icon: LucideIcon;
  title: string;
  subtitle?: string;
  flush?: boolean;
}) {
  return (
    <div className={flush ? '' : 'mb-5'}>
      <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
        <Icon className="w-4 h-4 text-slate-400" strokeWidth={1.75} />
        <span>{title}</span>
      </h2>
      {subtitle && <p className="mt-1 text-xs text-slate-500">{subtitle}</p>}
    </div>
  );
}

function Kpi({ label, value, sub, accent = false }: { label: string; value: ReactNode; sub: string; accent?: boolean }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
      <div className="text-xs font-medium text-slate-500">{label}</div>
      <div
        className={`mt-2 font-mono text-2xl sm:text-[28px] leading-none font-medium tabular-nums ${
          accent ? 'text-blue-700' : 'text-slate-900'
        }`}
      >
        {value}
      </div>
      <div className="mt-2 text-xs text-slate-500 truncate">{sub}</div>
    </div>
  );
}

function Segmented<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
}) {
  return (
    <div className="inline-flex items-center bg-slate-100 p-0.5 rounded-lg text-xs">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={`h-7 px-3 rounded-md font-medium transition-colors ${
            value === o.value ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function RankList({
  items,
  max,
  unit,
  compact = false,
}: {
  items: { name: string; count: number }[];
  max: number;
  unit?: string;
  compact?: boolean;
}) {
  return (
    <ul className={compact ? 'space-y-3' : 'space-y-4'}>
      {items.map((it, i) => (
        <li key={it.name} title={unit ? `${it.count} ${unit}` : undefined}>
          <div className="flex items-center justify-between gap-3 text-xs">
            <span className="text-slate-700 truncate">{it.name}</span>
            <span className="font-mono tabular-nums text-slate-900">{it.count}</span>
          </div>
          <div className="mt-1.5 h-1.5 rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full rounded-full"
              style={{ width: `${(it.count / max) * 100}%`, backgroundColor: i === 0 ? ACCENT : '#64748b' }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

function EmptyNote({ children }: { children: ReactNode }) {
  return <div className="h-full min-h-32 flex items-center justify-center text-xs text-slate-400">{children}</div>;
}
