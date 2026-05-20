'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { api } from '../../../lib/api';
import { ArrowLeft, BarChart3, Factory, MapPin, TrendingUp } from 'lucide-react';

type CompanyAnalyticsResponse = {
  company: {
    company_name: string;
    description: string;
    state_name?: string | null;
    lga_name?: string | null;
    processing_capacity_mt: number;
    company_category: string;
    established_year?: number | null;
  };
  trend_points: {
    reporting_year: number;
    reporting_month: number;
    oil_output_mt: number;
    oil_output_liters: number;
    estimated_revenue: number;
    estimated_profit: number;
    estimated_profit_margin: number;
    processing_efficiency_pct: number;
  }[];
  source_regions: {
    source_state_name: string;
    source_lga_name: string;
    sourced_mt: number;
  }[];
  labels: string[];
};

const fmt = (n: number) => Number(n || 0).toLocaleString();

export default function CompanyIndustrialPage() {
  const { slug } = useParams<{ slug: string }>();
  const [data, setData] = useState<CompanyAnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    const load = async () => {
      try {
        setLoading(true);
        setError(null);
        const res = await api.get(`/api/analytics/industry/public/companies/${slug}`);
        setData(res.data);
      } catch (err: unknown) {
        const maybeMessage = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
        setError(maybeMessage || 'Failed to load company analytics.');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [slug]);

  const totals = useMemo(() => {
    const trendPoints = data?.trend_points || [];
    return trendPoints.reduce(
      (acc, item) => {
        acc.mt += Number(item.oil_output_mt || 0);
        acc.liters += Number(item.oil_output_liters || 0);
        acc.revenue += Number(item.estimated_revenue || 0);
        acc.profit += Number(item.estimated_profit || 0);
        return acc;
      },
      { mt: 0, liters: 0, revenue: 0, profit: 0 }
    );
  }, [data]);

  if (loading) return <div className="min-h-screen bg-accent-sand p-8 text-sm text-gray-600">Loading company analytics...</div>;
  if (error || !data) return <div className="min-h-screen bg-accent-sand p-8 text-sm text-red-700">{error || 'Company not found'}</div>;

  return (
    <div className="min-h-screen bg-accent-sand">
      <div className="max-w-6xl mx-auto px-4 py-10 space-y-6">
        <Link href="/industry" className="inline-flex items-center gap-2 text-xs font-bold text-primary-green hover:underline">
          <ArrowLeft className="h-4 w-4" />
          Back to Industry Intelligence
        </Link>

        <div className="bg-white rounded-3xl border border-gray-100 p-8">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-primary-green">
            <Factory className="h-4 w-4" />
            Company Benchmark Profile
          </div>
          <h1 className="mt-2 text-3xl font-extrabold text-slate-900">{data.company.company_name}</h1>
          <p className="mt-2 text-sm text-gray-600">{data.company.description}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {data.labels.map((label) => (
              <span key={label} className="text-[10px] font-bold px-2 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                {label}
              </span>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl p-4 border border-gray-100">
            <p className="text-[10px] text-gray-400 font-bold uppercase">Total Output</p>
            <p className="text-xl font-black text-slate-900 mt-1">{fmt(totals.mt)} MT</p>
          </div>
          <div className="bg-white rounded-2xl p-4 border border-gray-100">
            <p className="text-[10px] text-gray-400 font-bold uppercase">Liters</p>
            <p className="text-xl font-black text-slate-900 mt-1">{fmt(totals.liters)} L</p>
          </div>
          <div className="bg-white rounded-2xl p-4 border border-gray-100">
            <p className="text-[10px] text-gray-400 font-bold uppercase">Estimated Revenue</p>
            <p className="text-xl font-black text-slate-900 mt-1">₦{fmt(totals.revenue)}</p>
          </div>
          <div className="bg-white rounded-2xl p-4 border border-gray-100">
            <p className="text-[10px] text-gray-400 font-bold uppercase">Estimated Profit</p>
            <p className="text-xl font-black text-emerald-700 mt-1">₦{fmt(totals.profit)}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-3xl border border-gray-100 p-6">
            <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-primary-green" />
              Monthly Production Trend
            </h2>
            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full text-xs">
                <thead>
                  <tr className="text-left text-gray-500 uppercase">
                    <th className="py-2 pr-4">Period</th>
                    <th className="py-2 pr-4">MT</th>
                    <th className="py-2 pr-4">Liters</th>
                    <th className="py-2 pr-4">Est. Margin</th>
                    <th className="py-2">Efficiency</th>
                  </tr>
                </thead>
                <tbody>
                  {data.trend_points.map((row) => (
                    <tr key={`${row.reporting_year}-${row.reporting_month}`} className="border-t border-gray-100">
                      <td className="py-2 pr-4 font-bold">{row.reporting_month}/{row.reporting_year}</td>
                      <td className="py-2 pr-4">{fmt(Number(row.oil_output_mt || 0))}</td>
                      <td className="py-2 pr-4">{fmt(Number(row.oil_output_liters || 0))}</td>
                      <td className="py-2 pr-4">{Number(row.estimated_profit_margin || 0).toFixed(2)}%</td>
                      <td className="py-2">{Number(row.processing_efficiency_pct || 0).toFixed(2)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-gray-100 p-6">
            <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
              <MapPin className="h-5 w-5 text-primary-green" />
              Source Regions
            </h2>
            <div className="mt-4 space-y-2">
              {data.source_regions.map((region, idx) => (
                <div key={`${region.source_state_name}-${region.source_lga_name}-${idx}`} className="bg-slate-50 rounded-xl px-3 py-2 flex justify-between">
                  <div>
                    <p className="text-xs font-bold text-slate-700">{region.source_state_name}</p>
                    <p className="text-[10px] text-gray-500">{region.source_lga_name}</p>
                  </div>
                  <p className="text-xs font-black text-primary-green">{fmt(Number(region.sourced_mt || 0))} MT</p>
                </div>
              ))}
            </div>
            <div className="mt-6 bg-amber-50 border border-amber-200 rounded-xl p-3">
              <p className="text-[11px] text-amber-800 font-semibold">
                Projected / benchmark values for stakeholder intelligence and architecture demonstration.
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-3xl border border-gray-100 p-6">
          <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-primary-green" />
            Company Metadata
          </h3>
          <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <p><span className="font-bold text-slate-700">State:</span> {data.company.state_name || 'Unspecified'}</p>
            <p><span className="font-bold text-slate-700">LGA:</span> {data.company.lga_name || 'Unspecified'}</p>
            <p><span className="font-bold text-slate-700">Category:</span> {data.company.company_category.replace('_', ' ')}</p>
            <p><span className="font-bold text-slate-700">Capacity:</span> {fmt(Number(data.company.processing_capacity_mt || 0))} MT/year</p>
            <p><span className="font-bold text-slate-700">Established:</span> {data.company.established_year || 'N/A'}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
