'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { api } from '../../lib/api';
import { BarChart3, Building2, Factory, FlaskConical, Gauge, TrendingUp } from 'lucide-react';

type SummaryResponse = {
  totals: {
    total_oil_processed_mt: number;
    total_liters_produced: number;
    total_jerrycans_equivalent: number;
    estimated_national_margin: number;
  };
  processing_growth_pct: number;
  top_producing_states: { state_name: string; oil_output_mt: number }[];
  labels: string[];
};

type TrendPoint = {
  reporting_year: number;
  reporting_month: number;
  oil_output_mt: number;
  oil_output_liters: number;
  estimated_profit: number;
};

type RankingsResponse = {
  top_processors_by_output: { company_name: string; slug: string; total_oil_output_mt: number }[];
  highest_estimated_margin: { company_name: string; slug: string; avg_estimated_profit_margin: number }[];
  most_efficient_processors: { company_name: string; slug: string; avg_processing_efficiency_pct: number }[];
};

type CompanyCard = {
  id: string;
  company_name: string;
  slug: string;
  state_name?: string | null;
  company_category: string;
  processing_capacity_mt: number;
  total_oil_output_mt: number;
  total_oil_output_liters: number;
  total_oil_output_jerrycans: number;
};

type DonutItem = { label: string; value: number; color: string };

const palette = ['#1f6d42', '#27a35f', '#f59e0b', '#0ea5e9', '#ef4444', '#8b5cf6', '#14b8a6'];
const fmt = (n: number) => Number(n || 0).toLocaleString();

function conicGradient(items: DonutItem[]) {
  const total = items.reduce((sum, item) => sum + item.value, 0) || 1;
  let cursor = 0;
  const slices: string[] = [];
  for (const item of items) {
    const start = ((cursor / total) * 360).toFixed(2);
    cursor += item.value;
    const end = ((cursor / total) * 360).toFixed(2);
    slices.push(`${item.color} ${start}deg ${end}deg`);
  }
  return `conic-gradient(${slices.join(', ')})`;
}

function buildLinePath(values: number[], width: number, height: number, padding = 14) {
  const maxValue = Math.max(1, ...values);
  const minValue = Math.min(0, ...values);
  const chartW = width - padding * 2;
  const chartH = height - padding * 2;
  const denom = Math.max(1e-6, maxValue - minValue);

  const points = values.map((value, idx) => {
    const x = padding + (idx / Math.max(1, values.length - 1)) * chartW;
    const y = padding + (1 - (value - minValue) / denom) * chartH;
    return { x, y };
  });

  const line = points.map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(2)} ${pt.y.toFixed(2)}`).join(' ');
  const area = `${line} L ${(padding + chartW).toFixed(2)} ${(padding + chartH).toFixed(2)} L ${padding.toFixed(2)} ${(padding + chartH).toFixed(2)} Z`;

  return { line, area, points };
}

function ChartCard({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm">
      <h3 className="text-base font-extrabold text-slate-900">{title}</h3>
      <p className="text-[11px] text-gray-500 mt-1">{subtitle}</p>
      <div className="mt-4">{children}</div>
    </div>
  );
}

export default function IndustrialIntelligencePage() {
  const [summary, setSummary] = useState<SummaryResponse | null>(null);
  const [trends, setTrends] = useState<TrendPoint[]>([]);
  const [rankings, setRankings] = useState<RankingsResponse | null>(null);
  const [companies, setCompanies] = useState<CompanyCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        setError(null);
        const [summaryRes, trendsRes, rankingsRes, companiesRes] = await Promise.all([
          api.get('/api/analytics/industry/public/summary'),
          api.get('/api/analytics/industry/public/trends'),
          api.get('/api/analytics/industry/public/rankings'),
          api.get('/api/industrial/companies'),
        ]);
        setSummary(summaryRes.data);
        setTrends(trendsRes.data?.trend_points || []);
        setRankings(rankingsRes.data);
        setCompanies(companiesRes.data || []);
      } catch (err: unknown) {
        const maybeMessage = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
        setError(maybeMessage || 'Failed to load industrial intelligence metrics.');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const monthlyLabels = useMemo(
    () => trends.map((t) => `${t.reporting_month}/${String(t.reporting_year).slice(2)}`),
    [trends]
  );
  const mtSeries = useMemo(() => trends.map((t) => Number(t.oil_output_mt || 0)), [trends]);
  const profitSeries = useMemo(() => trends.map((t) => Number(t.estimated_profit || 0)), [trends]);
  const mtPath = useMemo(() => buildLinePath(mtSeries, 760, 260), [mtSeries]);
  const profitPath = useMemo(() => buildLinePath(profitSeries, 760, 220), [profitSeries]);

  const topCompaniesByMt = useMemo(
    () => [...companies].sort((a, b) => Number(b.total_oil_output_mt) - Number(a.total_oil_output_mt)).slice(0, 6),
    [companies]
  );
  const donutData = useMemo<DonutItem[]>(() => {
    const top = topCompaniesByMt.map((c, idx) => ({
      label: c.company_name,
      value: Number(c.total_oil_output_mt || 0),
      color: palette[idx % palette.length],
    }));
    const topTotal = top.reduce((sum, item) => sum + item.value, 0);
    const overall = companies.reduce((sum, c) => sum + Number(c.total_oil_output_mt || 0), 0);
    const others = Math.max(0, overall - topTotal);
    if (others > 0) top.push({ label: 'Others', value: others, color: '#94a3b8' });
    return top;
  }, [companies, topCompaniesByMt]);

  const maxCompanyLiter = useMemo(
    () => Math.max(1, ...topCompaniesByMt.map((c) => Number(c.total_oil_output_liters || 0))),
    [topCompaniesByMt]
  );
  const maxStateMt = useMemo(
    () => Math.max(1, ...(summary?.top_producing_states || []).map((s) => Number(s.oil_output_mt || 0))),
    [summary]
  );

  if (loading) {
    return <div className="min-h-screen bg-accent-sand p-8 text-sm text-gray-600">Loading industrial intelligence dashboard...</div>;
  }

  if (error) {
    return <div className="min-h-screen bg-accent-sand p-8 text-sm text-red-700">{error}</div>;
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-emerald-50 via-slate-50 to-amber-50">
      <div className="max-w-7xl mx-auto px-4 py-10 space-y-8">
        <div className="relative overflow-hidden bg-slate-900 text-white rounded-3xl border border-slate-800 p-8 shadow-xl">
          <div className="absolute -top-20 -right-20 w-72 h-72 rounded-full bg-emerald-500/20 blur-3xl" />
          <div className="absolute -bottom-20 -left-20 w-72 h-72 rounded-full bg-amber-400/20 blur-3xl" />
          <div className="relative">
            <div className="flex items-center gap-2 text-xs font-black text-emerald-300 mb-2 uppercase tracking-wider">
              <Factory className="h-4 w-4" />
              Industrial Processing Intelligence
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold leading-tight">Nigerian Groundnut Oil Intelligence Atlas</h1>
            <p className="mt-2 text-sm text-slate-200 max-w-3xl">
              Modern stakeholder analytics with production trends, company output comparisons, profitability benchmarks, and market-ready conversion intelligence.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {summary?.labels?.map((label) => (
                <span key={label} className="text-[10px] font-bold px-2 py-1 rounded-full bg-amber-200 text-amber-900 border border-amber-300">
                  {label}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm">
            <p className="text-[10px] text-gray-400 font-bold uppercase">Total Oil Processed</p>
            <p className="text-xl font-black text-slate-900 mt-1">{fmt(summary?.totals.total_oil_processed_mt || 0)} MT</p>
          </div>
          <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm">
            <p className="text-[10px] text-gray-400 font-bold uppercase">Total Liters</p>
            <p className="text-xl font-black text-slate-900 mt-1">{fmt(summary?.totals.total_liters_produced || 0)} L</p>
          </div>
          <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm">
            <p className="text-[10px] text-gray-400 font-bold uppercase">25L Jerry Cans</p>
            <p className="text-xl font-black text-slate-900 mt-1">{fmt(summary?.totals.total_jerrycans_equivalent || 0)}</p>
          </div>
          <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm">
            <p className="text-[10px] text-gray-400 font-bold uppercase">Estimated Margin</p>
            <p className="text-xl font-black text-slate-900 mt-1">{Number(summary?.totals.estimated_national_margin || 0).toFixed(2)}%</p>
          </div>
          <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm">
            <p className="text-[10px] text-gray-400 font-bold uppercase">Growth Trend</p>
            <p className={`text-xl font-black mt-1 ${(summary?.processing_growth_pct || 0) >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
              {Number(summary?.processing_growth_pct || 0).toFixed(2)}%
            </p>
          </div>
        </div>

        <ChartCard
          title="National Production Line Graph"
          subtitle="Monthly oil output in metric tons with area trend visualization."
        >
          <div className="w-full overflow-x-auto">
            <svg viewBox="0 0 760 260" className="w-full min-w-[720px]">
              <defs>
                <linearGradient id="mtFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#1f6d42" stopOpacity="0.45" />
                  <stop offset="100%" stopColor="#1f6d42" stopOpacity="0.02" />
                </linearGradient>
              </defs>
              <rect x="0" y="0" width="760" height="260" rx="18" fill="#f8fafc" />
              <path d={mtPath.area} fill="url(#mtFill)" />
              <path d={mtPath.line} fill="none" stroke="#1f6d42" strokeWidth="3" />
              {mtPath.points.map((pt, idx) => (
                <g key={`mt-${idx}`}>
                  <circle cx={pt.x} cy={pt.y} r="4" fill="#1f6d42" />
                  <text x={pt.x} y={244} textAnchor="middle" className="text-[9px] fill-slate-500 font-bold">
                    {monthlyLabels[idx] || ''}
                  </text>
                </g>
              ))}
            </svg>
          </div>
        </ChartCard>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <ChartCard
            title="Company Production Share (Pie/Donut)"
            subtitle="Top processors contribution to national benchmark output."
          >
            <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-6 items-center">
              <div className="mx-auto">
                <div
                  className="w-48 h-48 rounded-full relative"
                  style={{ background: conicGradient(donutData) }}
                >
                  <div className="absolute inset-7 bg-white rounded-full flex flex-col items-center justify-center">
                    <p className="text-[10px] uppercase tracking-wider text-gray-500 font-bold">Total MT</p>
                    <p className="text-lg font-black text-slate-900">{fmt(summary?.totals.total_oil_processed_mt || 0)}</p>
                  </div>
                </div>
              </div>
              <div className="space-y-2">
                {donutData.map((item) => (
                  <div key={item.label} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className="w-3 h-3 rounded-sm" style={{ backgroundColor: item.color }} />
                      <span className="font-semibold text-slate-700">{item.label}</span>
                    </div>
                    <span className="font-black text-slate-900">{fmt(item.value)} MT</span>
                  </div>
                ))}
              </div>
            </div>
          </ChartCard>

          <ChartCard
            title="Estimated Profit Trend"
            subtitle="Projected profitability movement across monthly industrial benchmarks."
          >
            <div className="w-full overflow-x-auto">
              <svg viewBox="0 0 760 220" className="w-full min-w-[720px]">
                <defs>
                  <linearGradient id="profitFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.45" />
                    <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.04" />
                  </linearGradient>
                </defs>
                <rect x="0" y="0" width="760" height="220" rx="18" fill="#fffbeb" />
                <path d={profitPath.area} fill="url(#profitFill)" />
                <path d={profitPath.line} fill="none" stroke="#f59e0b" strokeWidth="3" />
                {profitPath.points.map((pt, idx) => (
                  <g key={`profit-${idx}`}>
                    <circle cx={pt.x} cy={pt.y} r="3.8" fill="#f59e0b" />
                    <text x={pt.x} y={205} textAnchor="middle" className="text-[9px] fill-slate-500 font-bold">
                      {monthlyLabels[idx] || ''}
                    </text>
                  </g>
                ))}
              </svg>
            </div>
          </ChartCard>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <ChartCard
            title="Company Output Comparison (Horizontal Bars)"
            subtitle="Benchmark liters produced by top industrial processors."
          >
            <div className="space-y-3">
              {topCompaniesByMt.map((company, idx) => {
                const liters = Number(company.total_oil_output_liters || 0);
                const width = Math.max(5, Math.round((liters / maxCompanyLiter) * 100));
                return (
                  <Link key={company.id} href={`/industry/${company.slug}`} className="block">
                    <div className="grid grid-cols-[1fr_92px] gap-3 items-center">
                      <div>
                        <p className="text-xs font-bold text-slate-700">{idx + 1}. {company.company_name}</p>
                        <div className="mt-1 h-2.5 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-2.5 rounded-full"
                            style={{
                              width: `${width}%`,
                              background: `linear-gradient(90deg, ${palette[idx % palette.length]}, #16a34a)`,
                            }}
                          />
                        </div>
                      </div>
                      <p className="text-[10px] text-right font-black text-slate-800">{fmt(liters)} L</p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </ChartCard>

          <ChartCard
            title="Top Producing States (Column Chart)"
            subtitle="State-level benchmark output distribution in metric tons."
          >
            <div className="h-64 flex items-end gap-3">
              {(summary?.top_producing_states || []).slice(0, 6).map((state, idx) => {
                const mt = Number(state.oil_output_mt || 0);
                const h = Math.max(16, Math.round((mt / maxStateMt) * 100));
                return (
                  <div key={state.state_name} className="flex-1 min-w-[72px]">
                    <div className="bg-slate-100 rounded-xl h-48 flex items-end px-2 pb-2">
                      <div
                        className="w-full rounded-lg"
                        style={{
                          height: `${h}%`,
                          background: `linear-gradient(180deg, ${palette[idx % palette.length]}, #065f46)`,
                        }}
                      />
                    </div>
                    <p className="mt-2 text-[10px] text-center font-bold text-slate-700 truncate">{state.state_name}</p>
                    <p className="text-[10px] text-center font-black text-primary-green">{fmt(mt)} MT</p>
                  </div>
                );
              })}
            </div>
          </ChartCard>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <ChartCard title="Top Processors" subtitle="Highest production output ranking.">
            <div className="space-y-2">
              {(rankings?.top_processors_by_output || []).slice(0, 6).map((item) => (
                <Link key={item.slug} href={`/industry/${item.slug}`} className="block rounded-xl bg-slate-50 px-3 py-2">
                  <p className="text-xs font-bold text-slate-700">{item.company_name}</p>
                  <p className="text-[10px] font-black text-primary-green">{fmt(Number(item.total_oil_output_mt || 0))} MT</p>
                </Link>
              ))}
            </div>
          </ChartCard>

          <ChartCard title="Highest Estimated Margin" subtitle="Projected margin ranking by company.">
            <div className="space-y-2">
              {(rankings?.highest_estimated_margin || []).slice(0, 6).map((item) => (
                <Link key={item.slug} href={`/industry/${item.slug}`} className="block rounded-xl bg-slate-50 px-3 py-2">
                  <p className="text-xs font-bold text-slate-700">{item.company_name}</p>
                  <p className="text-[10px] font-black text-amber-700">{Number(item.avg_estimated_profit_margin || 0).toFixed(2)}%</p>
                </Link>
              ))}
            </div>
          </ChartCard>

          <ChartCard title="Most Efficient Processors" subtitle="Processing efficiency comparison.">
            <div className="space-y-3">
              {(rankings?.most_efficient_processors || []).slice(0, 6).map((item, idx) => (
                <Link key={item.slug} href={`/industry/${item.slug}`} className="block">
                  <div className="flex items-center justify-between text-xs">
                    <p className="font-bold text-slate-700">{idx + 1}. {item.company_name}</p>
                    <p className="font-black text-emerald-700">{Number(item.avg_processing_efficiency_pct || 0).toFixed(2)}%</p>
                  </div>
                  <div className="mt-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-2 rounded-full bg-emerald-600"
                      style={{ width: `${Math.min(100, Number(item.avg_processing_efficiency_pct || 0))}%` }}
                    />
                  </div>
                </Link>
              ))}
            </div>
          </ChartCard>
        </div>

        <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm">
          <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
            <Building2 className="h-5 w-5 text-primary-green" />
            Industrial Company Registry
          </h2>
          <p className="text-xs text-gray-500 mt-1">Modern public benchmark cards with production intelligence snapshots.</p>
          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {companies.map((company, idx) => (
              <Link key={company.id} href={`/industry/${company.slug}`} className="group border border-gray-100 rounded-2xl p-4 hover:border-primary-green/40 hover:shadow-md transition-all bg-white">
                <p className="text-sm font-extrabold text-slate-900">{company.company_name}</p>
                <p className="text-[10px] text-gray-500 mt-1">{company.state_name || 'Unspecified State'} · {company.company_category.replace('_', ' ')}</p>
                <div className="mt-3 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-1.5 rounded-full"
                    style={{
                      width: `${Math.min(100, Math.round((Number(company.total_oil_output_mt || 0) / Math.max(1, Number(summary?.totals.total_oil_processed_mt || 1))) * 1000)) / 10}%`,
                      background: `linear-gradient(90deg, ${palette[idx % palette.length]}, #16a34a)`,
                    }}
                  />
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 text-[10px]">
                  <div className="bg-slate-50 rounded-lg p-2">
                    <p className="text-gray-500 font-semibold">Output (MT)</p>
                    <p className="text-slate-900 font-black">{fmt(Number(company.total_oil_output_mt || 0))}</p>
                  </div>
                  <div className="bg-slate-50 rounded-lg p-2">
                    <p className="text-gray-500 font-semibold">Output (L)</p>
                    <p className="text-slate-900 font-black">{fmt(Number(company.total_oil_output_liters || 0))}</p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>

        <div className="rounded-3xl bg-slate-900 border border-slate-800 p-6 text-slate-100">
          <div className="flex items-start gap-3">
            <FlaskConical className="h-5 w-5 text-amber-300 mt-0.5" />
            <div>
              <p className="text-sm font-black">Estimated Benchmark Notice</p>
              <p className="text-xs text-slate-300 mt-1">
                All production, profitability, and ranking metrics shown here are benchmark intelligence values for stakeholder analytics visualization and architecture demonstrations.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
