import { useMemo, useState } from 'react';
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
  Award,
  Calendar,
  Send,
  MapPin,
  Building2,
  PieChart as PieChartIcon,
  Video,
  Layers,
  Filter,
} from 'lucide-react';
import { srcLabel } from '../../lib/format';

interface ApplicationsChartsProps {
  apps: ApplicationItem[];
  onSwitchView?: (view: 'kanban' | 'table' | 'calendar' | 'charts') => void;
  onAddExternal?: () => void;
}

// Status colors: accent for the live pipeline, muted hues only where a status carries meaning
const STATUS_COLORS: Record<string, string> = {
  a_postuler: '#9b9b96', // graphite-400
  envoyee: '#0f766e',    // accent
  relance: '#47b3a5',    // accent, lighter step
  entretien: '#b7791f',  // amber, toned down
  offre: '#4d7c0f',      // olive green
  refus: '#b45353',      // muted red
  abandon: '#cbcbc7',    // graphite-300
};

const AXIS_TICK = { fontSize: 11, fill: '#72726d', fontFamily: '"JetBrains Mono", ui-monospace, monospace' };
const TOOLTIP_STYLE = { borderRadius: 10, border: '1px solid #e2e2df', fontSize: 12, boxShadow: 'none' };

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
      color: STATUS_COLORS[col.id] || '#9b9b96',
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
      { name: 'Visioconférence', count: counts.visio.count, fill: '#0f766e' },
      { name: 'Présentiel', count: counts.presentiel.count, fill: '#4d7c0f' },
      { name: 'Téléphone', count: counts.telephone.count, fill: '#9b9b96' },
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

  return (
    <div className="space-y-6">
      {/* Filter and Period Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-slate-700 font-medium text-xs">
          <Filter className="w-4 h-4 text-blue-600" />
          <span>Filtres analytiques :</span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {/* Period selector */}
          <div className="flex items-center bg-slate-100 p-1 rounded-xl">
            <button
              onClick={() => setPeriod('all')}
              className={`px-3 py-1 rounded-lg font-medium transition ${
                period === 'all' ? 'bg-white text-slate-900' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Tout
            </button>
            <button
              onClick={() => setPeriod('month')}
              className={`px-3 py-1 rounded-lg font-medium transition ${
                period === 'month' ? 'bg-white text-slate-900' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Ce mois
            </button>
            <button
              onClick={() => setPeriod('30d')}
              className={`px-3 py-1 rounded-lg font-medium transition ${
                period === '30d' ? 'bg-white text-slate-900' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              30j
            </button>
            <button
              onClick={() => setPeriod('90d')}
              className={`px-3 py-1 rounded-lg font-medium transition ${
                period === '90d' ? 'bg-white text-slate-900' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              90j
            </button>
          </div>

          {/* Source selector */}
          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value as 'all' | 'internal' | 'external')}
            className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          >
            <option value="all">Toutes sources</option>
            <option value="internal">Internes (Stage Radar)</option>
            <option value="external">Externes (LinkedIn, etc.)</option>
          </select>
        </div>
      </div>

      {/* KPI Highlights Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
        {/* Total & Active */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Candidatures</span>
            <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Send className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-semibold text-slate-900 mt-2">{stats.total}</div>
          <div className="text-[11px] text-slate-500 mt-1 flex items-center gap-1.5 font-medium">
            <span className="w-2 h-2 rounded-full bg-blue-500 inline-block" />
            <span>{stats.enCours} en cours d'examen</span>
          </div>
        </div>

        {/* Interview Conversion */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Taux d'entretien</span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Calendar className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-semibold text-amber-600 mt-2">{stats.interviewRate}%</div>
          <div className="text-[11px] text-slate-500 mt-1 font-medium">
            {stats.entretiens} entretien(s) sur {stats.envoyees} envoyée(s)
          </div>
        </div>

        {/* Global Response Rate */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Taux de réponse</span>
            <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-semibold text-indigo-600 mt-2">{stats.responseRate}%</div>
          <div className="text-[11px] text-slate-500 mt-1 font-medium">
            {stats.entretiens + stats.refus} retour(s) reçu(s)
          </div>
        </div>

        {/* Success / Offers Rate */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Offres obtenues</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Award className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-semibold text-emerald-600 mt-2">{stats.offres}</div>
          <div className="text-[11px] text-slate-500 mt-1 font-medium">
            {stats.offerRate}% de concrétisation
          </div>
        </div>
      </div>

      {/* Main Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        {/* Chart 1: Conversion Pipeline Funnel */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-medium text-slate-900 flex items-center gap-2">
                <Layers className="w-4 h-4 text-blue-600" />
                <span>Entonnoir de conversion</span>
              </h2>
              <p className="text-xs text-slate-500">Progression des candidatures à travers chaque étape clé.</p>
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={funnelData} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                <CartesianGrid vertical={false} stroke="#efefed" />
                <XAxis dataKey="stage" tick={AXIS_TICK} axisLine={false} tickLine={false} />
                <YAxis tick={AXIS_TICK} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip
                  formatter={(val: number) => [`${val} postulation(s)`, 'Nombre']}
                  contentStyle={TOOLTIP_STYLE}
                />
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  {funnelData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Funnel conversion percentages badges */}
          <div className="grid grid-cols-5 gap-1 pt-3 border-t border-slate-100 text-center">
            {funnelData.map((f) => (
              <div key={f.stage} className="p-1.5 rounded-xl bg-slate-50 border border-slate-100">
                <div className="text-[11px] font-medium text-slate-400 truncate">{f.stage}</div>
                <div className="text-xs font-semibold text-slate-800 mt-0.5">{f.count}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Chart 2: Status Distribution (Donut) */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-medium text-slate-900 flex items-center gap-2">
                <PieChartIcon className="w-4 h-4 text-indigo-600" />
                <span>Répartition par statut</span>
              </h2>
              <p className="text-xs text-slate-500">Vue d'ensemble de l'état actuel de vos démarches.</p>
            </div>
          </div>

          <div className="h-64 w-full">
            {statusPieData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusPieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={85}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    {statusPieData.map((entry, index) => (
                      <Cell key={`pie-cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val: number, name: string) => [
                      `${val} (${Math.round((val / (stats.total || 1)) * 100)}%)`,
                      name,
                    ]}
                    contentStyle={TOOLTIP_STYLE}
                  />
                  <Legend
                    layout="horizontal"
                    verticalAlign="bottom"
                    align="center"
                    wrapperStyle={{ fontSize: 11, paddingTop: 10 }}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                Aucune donnée à afficher pour cette sélection.
              </div>
            )}
          </div>
        </div>

        {/* Chart 3: Temporal Distribution / Applications Over Time */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-sm lg:col-span-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-medium text-slate-900 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-emerald-600" />
                <span>Distribution des postulations dans le temps</span>
              </h2>
              <p className="text-xs text-slate-500">
                Suivez la répartition chronologique de vos candidatures par statut, rythme ou cumul.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              {/* Granularity Selector */}
              <div className="flex items-center bg-slate-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setGranularity('day')}
                  className={`px-3 py-1 rounded-lg font-medium transition ${
                    granularity === 'day' ? 'bg-white text-slate-900' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Jour
                </button>
                <button
                  type="button"
                  onClick={() => setGranularity('week')}
                  className={`px-3 py-1 rounded-lg font-medium transition ${
                    granularity === 'week' ? 'bg-white text-slate-900' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Semaine
                </button>
                <button
                  type="button"
                  onClick={() => setGranularity('month')}
                  className={`px-3 py-1 rounded-lg font-medium transition ${
                    granularity === 'month' ? 'bg-white text-slate-900' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Mois
                </button>
              </div>

              {/* Timeline Chart Style */}
              <div className="flex items-center bg-slate-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setTimelineStyle('stacked')}
                  className={`px-3 py-1 rounded-lg font-medium transition ${
                    timelineStyle === 'stacked' ? 'bg-white text-slate-900' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Par statut
                </button>
                <button
                  type="button"
                  onClick={() => setTimelineStyle('trend')}
                  className={`px-3 py-1 rounded-lg font-medium transition ${
                    timelineStyle === 'trend' ? 'bg-white text-slate-900' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Courbe
                </button>
                <button
                  type="button"
                  onClick={() => setTimelineStyle('cumulative')}
                  className={`px-3 py-1 rounded-lg font-medium transition ${
                    timelineStyle === 'cumulative' ? 'bg-white text-slate-900' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Cumul
                </button>
              </div>
            </div>
          </div>

          <div className="h-72 w-full">
            {timelineData.length > 0 ? (
              timelineStyle === 'stacked' ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={timelineData} margin={{ top: 10, right: 15, left: -20, bottom: 10 }}>
                    <CartesianGrid vertical={false} stroke="#efefed" />
                    <XAxis dataKey="label" tick={AXIS_TICK} axisLine={false} tickLine={false} />
                    <YAxis tick={AXIS_TICK} axisLine={false} tickLine={false} allowDecimals={false} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="envoyee" name="Envoyée" stackId="a" fill={STATUS_COLORS.envoyee} />
                    <Bar dataKey="relance" name="Relancée" stackId="a" fill={STATUS_COLORS.relance} />
                    <Bar dataKey="entretien" name="Entretien" stackId="a" fill={STATUS_COLORS.entretien} />
                    <Bar dataKey="offre" name="Offre reçue" stackId="a" fill={STATUS_COLORS.offre} />
                    <Bar dataKey="refus" name="Refus" stackId="a" fill={STATUS_COLORS.refus} />
                    <Bar dataKey="a_postuler" name="À postuler" stackId="a" fill={STATUS_COLORS.a_postuler} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : timelineStyle === 'trend' ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={timelineData} margin={{ top: 15, right: 15, left: -20, bottom: 10 }}>
                    <CartesianGrid vertical={false} stroke="#efefed" />
                    <XAxis dataKey="label" tick={AXIS_TICK} axisLine={false} tickLine={false} />
                    <YAxis tick={AXIS_TICK} axisLine={false} tickLine={false} allowDecimals={false} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Area
                      type="monotone"
                      dataKey="count"
                      name="Candidatures"
                      stroke="#0f766e"
                      strokeWidth={1.75}
                      fill="#0f766e" fillOpacity={0.06}
                    />
                    <Area
                      type="monotone"
                      dataKey="entretiens"
                      name="Entretiens & Offres"
                      stroke="#b7791f"
                      strokeWidth={1.75}
                      fill="#b7791f" fillOpacity={0.06}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={timelineData} margin={{ top: 15, right: 15, left: -20, bottom: 10 }}>
                    <CartesianGrid vertical={false} stroke="#efefed" />
                    <XAxis dataKey="label" tick={AXIS_TICK} axisLine={false} tickLine={false} />
                    <YAxis tick={AXIS_TICK} axisLine={false} tickLine={false} allowDecimals={false} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Area
                      type="monotone"
                      dataKey="cumulative"
                      name="Total cumulé (postulations)"
                      stroke="#0f766e"
                      strokeWidth={1.75}
                      fill="#0f766e" fillOpacity={0.06}
                    />
                    <Area
                      type="monotone"
                      dataKey="cumulativeEntretiens"
                      name="Entretiens & Offres cumulés"
                      stroke="#4d7c0f"
                      strokeWidth={1.75}
                      fill="#4d7c0f" fillOpacity={0.06}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                Pas assez de données temporelles pour tracer la distribution.
              </div>
            )}
          </div>
        </div>

        {/* Chart 4: Geographic Distribution */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-medium text-slate-900 flex items-center gap-2">
                <MapPin className="w-4 h-4 text-rose-600" />
                <span>Répartition géographique</span>
              </h2>
              <p className="text-xs text-slate-500">Villes les plus ciblées par vos démarches.</p>
            </div>
          </div>

          <div className="h-64 w-full">
            {cityData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={cityData}
                  layout="vertical"
                  margin={{ top: 5, right: 20, left: 30, bottom: 5 }}
                >
                  <XAxis type="number" tick={AXIS_TICK} axisLine={false} tickLine={false} allowDecimals={false} />
                  <YAxis dataKey="name" type="category" tick={AXIS_TICK} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(val: number) => [`${val} candidature(s)`, 'Total']}
                    contentStyle={TOOLTIP_STYLE}
                  />
                  <Bar dataKey="count" fill="#0f766e" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                Aucune ville renseignée.
              </div>
            )}
          </div>
        </div>

        {/* Chart 5: Channels & Interview Types */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-sm space-y-4">
          <div>
            <h2 className="text-base font-medium text-slate-900 flex items-center gap-2">
              <Video className="w-4 h-4 text-emerald-600" />
              <span>Formats d'entretiens & Canaux</span>
            </h2>
            <p className="text-xs text-slate-500">Moyens de contact et plateformes sources.</p>
          </div>

          {/* Interview formats bar */}
          <div className="space-y-2">
            <span className="text-xs font-medium text-slate-700">Modalités d'entretien</span>
            <div className="grid grid-cols-3 gap-2">
              {interviewData.length > 0 ? (
                interviewData.map((item) => (
                  <div key={item.name} className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-center">
                    <div className="text-[11px] font-semibold text-slate-500 truncate">{item.name}</div>
                    <div className="text-lg font-semibold text-slate-900 mt-1">{item.count}</div>
                  </div>
                ))
              ) : (
                <div className="col-span-3 p-3 bg-slate-50 rounded-2xl text-center text-xs text-slate-400">
                  Aucun entretien planifié pour le moment.
                </div>
              )}
            </div>
          </div>

          {/* Top Sources */}
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <span className="text-xs font-medium text-slate-700">Top canaux de recrutement</span>
            <div className="space-y-2">
              {sourceData.slice(0, 4).map((s) => (
                <div
                  key={s.name}
                  className="flex items-center justify-between p-2 rounded-xl bg-slate-50 border border-slate-100 text-xs"
                >
                  <span className="font-semibold text-slate-700 truncate">{s.name}</span>
                  <span className="px-2 py-0.5 rounded-lg bg-blue-100 text-blue-700 font-medium text-[11px]">
                    {s.count}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Top Companies targeted */}
        {topCompanies.length > 0 && (
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-sm lg:col-span-2">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-medium text-slate-900 flex items-center gap-2">
                <Building2 className="w-4 h-4 text-slate-700" />
                <span>Entreprises les plus sollicitées</span>
              </h2>
              {onSwitchView && (
                <button
                  onClick={() => onSwitchView('table')}
                  className="text-xs font-medium text-blue-600 hover:underline"
                >
                  Voir dans le tableau →
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
              {topCompanies.map((c) => (
                <div key={c.company} className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
                  <div className="font-medium text-slate-900 text-xs truncate" title={c.company}>
                    {c.company}
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>{c.count} offre(s)</span>
                    <span
                      className={`px-1.5 py-0.2 rounded font-medium text-[11px] ${
                        STATUSES[c.lastStatus as keyof typeof STATUSES]?.cls || 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {STATUSES[c.lastStatus as keyof typeof STATUSES]?.label || c.lastStatus}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Helpful Action Footer */}
      {filteredApps.length === 0 && (
        <div className="bg-blue-50/60 rounded-2xl border border-blue-200/80 p-8 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center mx-auto shadow-sm">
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
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-medium transition shadow-sm"
              >
                + Ajouter une candidature externe
              </button>
            )}
            {onSwitchView && (
              <button
                onClick={() => onSwitchView('kanban')}
                className="px-4 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-xl text-xs font-medium transition"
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
