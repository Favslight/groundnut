'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '../../../lib/api';
import { useAuthStore } from '../../../store/authStore';
import { BarChart3, Building2, Factory, FlaskConical, Gauge, TrendingUp } from 'lucide-react';

type TabKey = 'companies' | 'reports' | 'analytics' | 'trends' | 'profitability' | 'rankings';

type Company = {
  id: string;
  company_name: string;
  slug: string;
  state_name?: string | null;
  company_category: string;
  processing_capacity_mt: number;
  is_active: boolean;
};

type Report = {
  id: string;
  company_id: string;
  company_name: string;
  reporting_month: number;
  reporting_year: number;
  raw_groundnut_mt: number;
  oil_output_mt: number;
  oil_output_liters: number;
  oil_output_jerrycans: number;
  estimated_revenue: number;
  estimated_profit: number;
  estimated_profit_margin: number;
  data_source: string;
  is_estimated: boolean;
};

type IndustrySummary = {
  total_companies: number;
  active_companies: number;
  total_reports: number;
  total_raw_groundnut_mt: number;
  total_oil_output_mt: number;
  total_oil_output_liters: number;
  total_estimated_revenue: number;
  total_estimated_profit: number;
  labels: string[];
};

type TrendPoint = {
  reporting_year: number;
  reporting_month: number;
  oil_output_mt: number;
  oil_output_liters: number;
  estimated_profit: number;
};

type Rankings = {
  top_processors_by_output: { company_name: string; total_oil_output_mt: number }[];
  highest_estimated_margin: { company_name: string; avg_estimated_profit_margin: number }[];
  most_efficient_processors: { company_name: string; avg_processing_efficiency_pct: number }[];
};

type PendingPayment = {
  id: string;
};

const fmt = (n: number) => Number(n || 0).toLocaleString();

export default function AdminIndustrialPage() {
  const router = useRouter();
  const { user, fetchProfile } = useAuthStore();
  const [tab, setTab] = useState<TabKey>('companies');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [companies, setCompanies] = useState<Company[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [summary, setSummary] = useState<IndustrySummary | null>(null);
  const [trends, setTrends] = useState<TrendPoint[]>([]);
  const [rankings, setRankings] = useState<Rankings | null>(null);
  const [pendingFarmerApprovals, setPendingFarmerApprovals] = useState(0);

  const [companyForm, setCompanyForm] = useState({
    company_name: '',
    description: '',
    processing_capacity_mt: '',
    company_category: 'MID_SCALE',
  });

  const [reportForm, setReportForm] = useState({
    company_id: '',
    reporting_month: String(new Date().getMonth() + 1),
    reporting_year: String(new Date().getFullYear()),
    raw_groundnut_mt: '',
    oil_output_mt: '',
    byproduct_output_mt: '',
    avg_seed_cost_per_mt: '',
    operating_cost: '',
    selling_price_per_liter: '',
    data_source: 'DEMO',
    is_estimated: true,
    notes: 'DEMO DATA · ESTIMATED · INDUSTRY BENCHMARK',
  });

  useEffect(() => {
    const init = async () => {
      await fetchProfile();
    };
    init();
  }, [fetchProfile]);

  useEffect(() => {
    if (!user) return;
    if (user.role === 'FARMER') {
      router.push('/portal/dashboard');
      return;
    }
    const load = async () => {
      try {
        setLoading(true);
        setError(null);
        const [companiesRes, reportsRes, summaryRes, trendsRes, rankingsRes, pendingPaymentsRes] = await Promise.all([
          api.get('/api/industrial/companies/admin/all'),
          api.get('/api/reports/industrial/monthly/admin'),
          api.get('/api/analytics/industry/admin/summary'),
          api.get('/api/analytics/industry/public/trends'),
          api.get('/api/analytics/industry/public/rankings'),
          api.get('/api/payments/pending'),
        ]);
        setCompanies(companiesRes.data || []);
        setReports(reportsRes.data || []);
        setSummary(summaryRes.data || null);
        setTrends((trendsRes.data?.trend_points || []) as TrendPoint[]);
        setRankings(rankingsRes.data || null);
        const pendingRows = (pendingPaymentsRes.data || []) as PendingPayment[];
        setPendingFarmerApprovals(pendingRows.length);
      } catch (err: unknown) {
        const maybeMessage = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
        setError(maybeMessage || 'Failed to load industrial admin data.');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [user, router]);

  const maxTrendMt = useMemo(
    () => Math.max(1, ...trends.map((t) => Number(t.oil_output_mt || 0))),
    [trends]
  );

  const submitCompany = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/api/industrial/companies', {
        company_name: companyForm.company_name,
        description: companyForm.description,
        processing_capacity_mt: Number(companyForm.processing_capacity_mt || 0),
        company_category: companyForm.company_category,
      });
      const res = await api.get('/api/industrial/companies/admin/all');
      setCompanies(res.data || []);
      setCompanyForm({
        company_name: '',
        description: '',
        processing_capacity_mt: '',
        company_category: 'MID_SCALE',
      });
      setError(null);
    } catch (err: unknown) {
      const maybeMessage = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setError(maybeMessage || 'Failed to create company.');
    }
  };

  const submitReport = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/api/reports/industrial/monthly', {
        company_id: reportForm.company_id,
        reporting_month: Number(reportForm.reporting_month),
        reporting_year: Number(reportForm.reporting_year),
        raw_groundnut_mt: Number(reportForm.raw_groundnut_mt),
        oil_output_mt: Number(reportForm.oil_output_mt),
        byproduct_output_mt: Number(reportForm.byproduct_output_mt || 0),
        avg_seed_cost_per_mt: Number(reportForm.avg_seed_cost_per_mt),
        operating_cost: Number(reportForm.operating_cost || 0),
        selling_price_per_liter: Number(reportForm.selling_price_per_liter),
        data_source: reportForm.data_source,
        is_estimated: reportForm.is_estimated,
        notes: reportForm.notes,
      });
      const reportsRes = await api.get('/api/reports/industrial/monthly/admin');
      setReports(reportsRes.data || []);
      setError(null);
    } catch (err: unknown) {
      const maybeMessage = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setError(maybeMessage || 'Failed to create report.');
    }
  };

  const tabs: { key: TabKey; label: string }[] = [
    { key: 'companies', label: 'Companies' },
    { key: 'reports', label: 'Monthly Reports' },
    { key: 'analytics', label: 'Analytics' },
    { key: 'trends', label: 'Production Trends' },
    { key: 'profitability', label: 'Profitability' },
    { key: 'rankings', label: 'Rankings' },
  ];

  if (!user || loading) return <div className="min-h-screen bg-slate-50 p-8 text-sm text-gray-600">Loading industrial admin workspace...</div>;

  return (
    <div className="min-h-screen bg-slate-50 p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="bg-white rounded-3xl p-6 border border-gray-100">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-black text-primary-green uppercase tracking-wider">Industrial Intelligence Admin</p>
              <h1 className="text-2xl font-extrabold text-slate-900">Phase 2 Processing Intelligence Console</h1>
              <p className="text-xs text-gray-500 mt-1">Admin-managed benchmark pipeline for companies, reports, analytics, and stakeholder dashboards.</p>
            </div>
            <Link href="/admin/dashboard" className="text-xs font-bold text-primary-green hover:underline">
              Back to Core Admin Dashboard
            </Link>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {(summary?.labels || ['DEMO DATA', 'ESTIMATED', 'INDUSTRY BENCHMARK']).map((label) => (
              <span key={label} className="text-[10px] font-bold px-2 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                {label}
              </span>
            ))}
          </div>
          <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-800">
            Farmer registration/payment approvals are handled in the core admin dashboard.
            <Link href="/admin/dashboard" className="ml-1 font-bold underline">
              Open approvals ({pendingFarmerApprovals} pending)
            </Link>
          </div>
        </div>

        {error && <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-xs">{error}</div>}

        <div className="bg-white rounded-2xl border border-gray-100 p-2 flex flex-wrap gap-2">
          {tabs.map((item) => (
            <button
              key={item.key}
              onClick={() => setTab(item.key)}
              className={`px-3 py-2 rounded-xl text-xs font-bold ${tab === item.key ? 'bg-primary-green text-white' : 'text-gray-600 hover:bg-gray-100'}`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {tab === 'companies' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form onSubmit={submitCompany} className="bg-white rounded-3xl border border-gray-100 p-6 space-y-3">
              <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2"><Building2 className="h-5 w-5 text-primary-green" /> Company Registry</h2>
              <input className="w-full border rounded-xl px-3 py-2 text-sm" placeholder="Company Name" value={companyForm.company_name} onChange={(e) => setCompanyForm((p) => ({ ...p, company_name: e.target.value }))} required />
              <textarea className="w-full border rounded-xl px-3 py-2 text-sm" placeholder="Description" value={companyForm.description} onChange={(e) => setCompanyForm((p) => ({ ...p, description: e.target.value }))} required />
              <input className="w-full border rounded-xl px-3 py-2 text-sm" type="number" placeholder="Processing Capacity MT / year" value={companyForm.processing_capacity_mt} onChange={(e) => setCompanyForm((p) => ({ ...p, processing_capacity_mt: e.target.value }))} />
              <select className="w-full border rounded-xl px-3 py-2 text-sm" value={companyForm.company_category} onChange={(e) => setCompanyForm((p) => ({ ...p, company_category: e.target.value }))}>
                <option value="LARGE_SCALE">Large Scale</option>
                <option value="MID_SCALE">Mid Scale</option>
                <option value="SMALL_SCALE">Small Scale</option>
                <option value="COTTAGE_CLUSTER">Cottage Cluster</option>
              </select>
              <button type="submit" className="w-full py-2 rounded-xl bg-primary-green text-white text-xs font-bold">Create Company</button>
            </form>
            <div className="lg:col-span-2 bg-white rounded-3xl border border-gray-100 p-6">
              <h3 className="text-sm font-extrabold text-slate-900 mb-3">Registered Processing Companies ({companies.length})</h3>
              <div className="space-y-2 max-h-[520px] overflow-y-auto">
                {companies.map((company) => (
                  <div key={company.id} className="border border-gray-100 rounded-xl p-3">
                    <p className="text-sm font-bold text-slate-800">{company.company_name}</p>
                    <p className="text-[10px] text-gray-500">{company.state_name || 'Unspecified state'} · {company.company_category.replace('_', ' ')}</p>
                    <p className="text-[10px] text-primary-green font-black mt-1">Capacity: {fmt(Number(company.processing_capacity_mt || 0))} MT/year</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'reports' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form onSubmit={submitReport} className="bg-white rounded-3xl border border-gray-100 p-6 space-y-3">
              <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2"><Factory className="h-5 w-5 text-primary-green" /> Monthly Industrial Report</h2>
              <select className="w-full border rounded-xl px-3 py-2 text-sm" value={reportForm.company_id} onChange={(e) => setReportForm((p) => ({ ...p, company_id: e.target.value }))} required>
                <option value="">Select Company</option>
                {companies.map((company) => <option key={company.id} value={company.id}>{company.company_name}</option>)}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input className="border rounded-xl px-3 py-2 text-sm" type="number" min={1} max={12} placeholder="Month" value={reportForm.reporting_month} onChange={(e) => setReportForm((p) => ({ ...p, reporting_month: e.target.value }))} required />
                <input className="border rounded-xl px-3 py-2 text-sm" type="number" min={2000} max={2100} placeholder="Year" value={reportForm.reporting_year} onChange={(e) => setReportForm((p) => ({ ...p, reporting_year: e.target.value }))} required />
              </div>
              <input className="w-full border rounded-xl px-3 py-2 text-sm" type="number" placeholder="Raw Groundnut MT" value={reportForm.raw_groundnut_mt} onChange={(e) => setReportForm((p) => ({ ...p, raw_groundnut_mt: e.target.value }))} required />
              <input className="w-full border rounded-xl px-3 py-2 text-sm" type="number" placeholder="Oil Output MT" value={reportForm.oil_output_mt} onChange={(e) => setReportForm((p) => ({ ...p, oil_output_mt: e.target.value }))} required />
              <input className="w-full border rounded-xl px-3 py-2 text-sm" type="number" placeholder="Byproduct MT" value={reportForm.byproduct_output_mt} onChange={(e) => setReportForm((p) => ({ ...p, byproduct_output_mt: e.target.value }))} />
              <input className="w-full border rounded-xl px-3 py-2 text-sm" type="number" placeholder="Avg Seed Cost / MT" value={reportForm.avg_seed_cost_per_mt} onChange={(e) => setReportForm((p) => ({ ...p, avg_seed_cost_per_mt: e.target.value }))} required />
              <input className="w-full border rounded-xl px-3 py-2 text-sm" type="number" placeholder="Operating Cost" value={reportForm.operating_cost} onChange={(e) => setReportForm((p) => ({ ...p, operating_cost: e.target.value }))} />
              <input className="w-full border rounded-xl px-3 py-2 text-sm" type="number" placeholder="Selling Price / Liter" value={reportForm.selling_price_per_liter} onChange={(e) => setReportForm((p) => ({ ...p, selling_price_per_liter: e.target.value }))} required />
              <select className="w-full border rounded-xl px-3 py-2 text-sm" value={reportForm.data_source} onChange={(e) => setReportForm((p) => ({ ...p, data_source: e.target.value }))}>
                <option value="DEMO">DEMO</option>
                <option value="MANUAL_ADMIN">MANUAL_ADMIN</option>
                <option value="ENUMERATOR">ENUMERATOR</option>
              </select>
              <button type="submit" className="w-full py-2 rounded-xl bg-primary-green text-white text-xs font-bold">Save Monthly Report</button>
            </form>
            <div className="lg:col-span-2 bg-white rounded-3xl border border-gray-100 p-6">
              <h3 className="text-sm font-extrabold text-slate-900 mb-3">Industrial Monthly Reports ({reports.length})</h3>
              <div className="space-y-2 max-h-[560px] overflow-y-auto">
                {reports.map((report) => (
                  <div key={report.id} className="border border-gray-100 rounded-xl p-3">
                    <p className="text-sm font-bold text-slate-800">{report.company_name} · {report.reporting_month}/{report.reporting_year}</p>
                    <p className="text-[10px] text-gray-500 mt-1">
                      Raw: {fmt(Number(report.raw_groundnut_mt || 0))} MT · Oil: {fmt(Number(report.oil_output_mt || 0))} MT · Liters: {fmt(Number(report.oil_output_liters || 0))}
                    </p>
                    <p className="text-[10px] text-primary-green font-black mt-1">
                      Estimated Profit: ₦{fmt(Number(report.estimated_profit || 0))} ({Number(report.estimated_profit_margin || 0).toFixed(2)}%)
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'analytics' && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl p-4 border border-gray-100"><p className="text-[10px] uppercase text-gray-400 font-bold">Companies</p><p className="text-xl font-black">{summary?.total_companies || 0}</p></div>
            <div className="bg-white rounded-2xl p-4 border border-gray-100"><p className="text-[10px] uppercase text-gray-400 font-bold">Active Companies</p><p className="text-xl font-black">{summary?.active_companies || 0}</p></div>
            <div className="bg-white rounded-2xl p-4 border border-gray-100"><p className="text-[10px] uppercase text-gray-400 font-bold">Reports</p><p className="text-xl font-black">{summary?.total_reports || 0}</p></div>
            <div className="bg-white rounded-2xl p-4 border border-gray-100"><p className="text-[10px] uppercase text-gray-400 font-bold">Oil Output</p><p className="text-xl font-black">{fmt(Number(summary?.total_oil_output_mt || 0))} MT</p></div>
          </div>
        )}

        {tab === 'trends' && (
          <div className="bg-white rounded-3xl border border-gray-100 p-6">
            <h3 className="text-lg font-extrabold text-slate-900 flex items-center gap-2"><TrendingUp className="h-5 w-5 text-primary-green" /> Production Trend Visuals</h3>
            <div className="mt-4 space-y-2">
              {trends.map((point) => {
                const mt = Number(point.oil_output_mt || 0);
                const width = Math.max(4, Math.round((mt / maxTrendMt) * 100));
                return (
                  <div key={`${point.reporting_year}-${point.reporting_month}`} className="grid grid-cols-[100px_1fr_120px] items-center gap-2">
                    <span className="text-[10px] text-gray-500 font-bold">{point.reporting_month}/{point.reporting_year}</span>
                    <div className="h-2 rounded-full bg-gray-100 overflow-hidden">
                      <div className="h-2 bg-primary-green rounded-full" style={{ width: `${width}%` }} />
                    </div>
                    <span className="text-[10px] text-right font-black text-slate-800">{fmt(mt)} MT</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'profitability' && (
          <div className="bg-white rounded-3xl border border-gray-100 p-6">
            <h3 className="text-lg font-extrabold text-slate-900 flex items-center gap-2"><FlaskConical className="h-5 w-5 text-primary-green" /> Estimated Profitability Intelligence</h3>
            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full text-xs">
                <thead>
                  <tr className="text-left text-gray-500 uppercase">
                    <th className="py-2 pr-4">Company</th>
                    <th className="py-2 pr-4">Period</th>
                    <th className="py-2 pr-4">Revenue (Est.)</th>
                    <th className="py-2 pr-4">Profit (Est.)</th>
                    <th className="py-2">Margin (Est.)</th>
                  </tr>
                </thead>
                <tbody>
                  {reports.slice(0, 40).map((report) => (
                    <tr key={report.id} className="border-t border-gray-100">
                      <td className="py-2 pr-4 font-bold">{report.company_name}</td>
                      <td className="py-2 pr-4">{report.reporting_month}/{report.reporting_year}</td>
                      <td className="py-2 pr-4">₦{fmt(Number(report.estimated_revenue || 0))}</td>
                      <td className="py-2 pr-4">₦{fmt(Number(report.estimated_profit || 0))}</td>
                      <td className="py-2">{Number(report.estimated_profit_margin || 0).toFixed(2)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'rankings' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="bg-white rounded-3xl border border-gray-100 p-6">
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2"><BarChart3 className="h-4 w-4 text-primary-green" /> Highest Output</h3>
              <div className="mt-3 space-y-2">
                {(rankings?.top_processors_by_output || []).slice(0, 10).map((item, idx) => (
                  <div key={item.company_name} className="bg-slate-50 rounded-xl px-3 py-2 text-xs">
                    <p className="font-bold text-slate-800">{idx + 1}. {item.company_name}</p>
                    <p className="text-[10px] text-primary-green font-black">{fmt(Number(item.total_oil_output_mt || 0))} MT</p>
                  </div>
                ))}
              </div>
            </div>
            <div className="bg-white rounded-3xl border border-gray-100 p-6">
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2"><Gauge className="h-4 w-4 text-primary-green" /> Highest Margin</h3>
              <div className="mt-3 space-y-2">
                {(rankings?.highest_estimated_margin || []).slice(0, 10).map((item, idx) => (
                  <div key={item.company_name} className="bg-slate-50 rounded-xl px-3 py-2 text-xs">
                    <p className="font-bold text-slate-800">{idx + 1}. {item.company_name}</p>
                    <p className="text-[10px] text-primary-green font-black">{Number(item.avg_estimated_profit_margin || 0).toFixed(2)}%</p>
                  </div>
                ))}
              </div>
            </div>
            <div className="bg-white rounded-3xl border border-gray-100 p-6">
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2"><Factory className="h-4 w-4 text-primary-green" /> Most Efficient</h3>
              <div className="mt-3 space-y-2">
                {(rankings?.most_efficient_processors || []).slice(0, 10).map((item, idx) => (
                  <div key={item.company_name} className="bg-slate-50 rounded-xl px-3 py-2 text-xs">
                    <p className="font-bold text-slate-800">{idx + 1}. {item.company_name}</p>
                    <p className="text-[10px] text-primary-green font-black">{Number(item.avg_processing_efficiency_pct || 0).toFixed(2)}%</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
