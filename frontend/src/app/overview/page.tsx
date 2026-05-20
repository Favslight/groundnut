'use client';

import { BarChart3, TrendingUp, Sprout, Landmark, MapPin, Layers, Award } from 'lucide-react';

export default function OverviewPage() {
  const seedVarieties = [
    { name: 'Samnut 24', yieldRate: '2.5 Tons/Hectare', features: 'High oil content, drought-resistant, mature in 90 days.' },
    { name: 'Samnut 26', yieldRate: '2.8 Tons/Hectare', features: 'Pest-tolerant, excellent confectionary variety, large seeds.' },
    { name: 'Samnut 28', yieldRate: '3.2 Tons/Hectare', features: 'Late maturing, hyper-yielding under irrigated field conditions.' },
  ];

  const historicalMilestones = [
    { year: '1950s', title: 'The Pyramid Era', desc: 'Kano served as a global center of groundnut trade, stacking massive commodity pyramids for rail shipment.' },
    { year: '1980s', title: 'Rosette Virus Outbreak', desc: 'A major pest resurgence severely decimated crop yields and farming enthusiasm across Northern belts.' },
    { year: '2026', title: 'Intelligence Revitalization', desc: 'Federal deployment of digital registry platforms and high-yield seeds brings Nigeria back to global export prominence.' },
  ];

  return (
    <div className="relative overflow-hidden bg-accent-sand min-h-screen py-12">
      {/* Decorative Blur Backgrounds */}
      <div className="absolute top-0 right-0 w-80 h-80 bg-primary-green/5 rounded-full blur-3xl -z-10" />
      <div className="absolute bottom-0 left-0 w-80 h-80 bg-secondary-gold/5 rounded-full blur-3xl -z-10" />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Header Hero */}
        <div className="text-center max-w-3xl mx-auto mb-16">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-primary-green/10 text-primary-green mb-4">
            <Layers className="h-3 w-3" />
            Nigeria's Groundnut Ledger
          </span>
          <h1 className="text-4xl font-extrabold text-slate-900 sm:text-5xl tracking-tight">
            Industry Overview & <br />
            <span className="text-primary-green">Agricultural Forecasts</span>
          </h1>
          <p className="mt-4 text-sm sm:text-base text-gray-600 leading-relaxed">
            Historical groundnut pyramids made Nigeria the epicenter of global oilseeds. Today, the National Platform leverage digital registry biometrics and analytics to scale modern productivity.
          </p>
        </div>

        {/* Dynamic Analytics Dashboard Widget */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-gray-100 shadow-xl mb-16">
          <div className="border-b border-gray-100 pb-6 mb-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-primary-green animate-pulse" />
                Registry Intelligence Dashboard
              </h2>
              <p className="text-xs text-gray-400">Aggregated real-time yield forecasts and crop acreage</p>
            </div>
            <div className="flex gap-2">
              <span className="bg-primary-green/5 text-primary-green font-bold text-xs px-2.5 py-1.5 rounded-lg border border-primary-green/10">
                FY 2026 Live Update
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-accent-sand/40 border border-gray-100 rounded-2xl p-5">
              <span className="text-[10px] text-gray-400 font-bold block uppercase tracking-wider mb-2">Seed Distribution Focus</span>
              <div className="flex justify-between items-end">
                <div>
                  <span className="text-2xl font-black text-slate-900">76.4%</span>
                  <span className="text-[10px] text-primary-green font-bold block mt-0.5">Samnut-24 Dominated</span>
                </div>
                <div className="h-10 w-24 flex items-end gap-1.5">
                  <div className="w-4 bg-primary-green/15 h-4 rounded-sm" />
                  <div className="w-4 bg-primary-green/30 h-6 rounded-sm" />
                  <div className="w-4 bg-primary-green/60 h-8 rounded-sm" />
                  <div className="w-4 bg-primary-green h-10 rounded-sm" />
                </div>
              </div>
            </div>

            <div className="bg-accent-sand/40 border border-gray-100 rounded-2xl p-5">
              <span className="text-[10px] text-gray-400 font-bold block uppercase tracking-wider mb-2">Top Producing States</span>
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between font-bold text-slate-700">
                  <span>1. Kaduna State</span>
                  <span className="text-primary-green font-black">142k Tons</span>
                </div>
                <div className="flex justify-between text-slate-500">
                  <span>2. Kano State</span>
                  <span>120k Tons</span>
                </div>
                <div className="flex justify-between text-slate-500">
                  <span>3. Katsina State</span>
                  <span>95k Tons</span>
                </div>
              </div>
            </div>

            <div className="bg-accent-sand/40 border border-gray-100 rounded-2xl p-5">
              <span className="text-[10px] text-gray-400 font-bold block uppercase tracking-wider mb-2">Subsidy Program Outlay</span>
              <div className="flex items-center gap-3">
                <div className="bg-secondary-gold text-white p-2 rounded-xl">
                  <Landmark className="h-5 w-5" />
                </div>
                <div>
                  <span className="text-xl font-black text-slate-900">₦2.4 Billion</span>
                  <span className="text-[10px] text-gray-400 block">Allocated inputs budget for registry validated farms</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* High-Yield Seed Varieties */}
        <div className="text-center mb-10">
          <h2 className="text-2xl font-bold text-slate-900">High-Yield Seed Distribution</h2>
          <p className="text-xs text-gray-500 mt-1">Approved varieties distributed through federal partnerships</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-20">
          {seedVarieties.map((seed, idx) => (
            <div key={idx} className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm hover:shadow-md transition-shadow relative">
              <div className="bg-primary-green/5 text-primary-green absolute top-6 right-6 p-2 rounded-lg border border-primary-green/10">
                <Sprout className="h-4 w-4" />
              </div>
              <h3 className="text-base font-extrabold text-slate-800 mb-1">{seed.name}</h3>
              <span className="bg-secondary-gold/10 text-secondary-gold font-bold text-[10px] px-2 py-0.5 rounded-full inline-block mb-4">
                {seed.yieldRate}
              </span>
              <p className="text-xs text-gray-500 leading-relaxed">{seed.features}</p>
            </div>
          ))}
        </div>

        {/* Kano Groundnut Pyramids Timeline */}
        <div className="text-center mb-10">
          <h2 className="text-2xl font-bold text-slate-900">The Kano Pyramids Heritage</h2>
          <p className="text-xs text-gray-500 mt-1">A brief historical perspective of groundnut revitalization</p>
        </div>
        <div className="relative border-l border-primary-green/20 ml-4 md:ml-32 pl-6 md:pl-10 space-y-10 mb-20 max-w-2xl mx-auto text-left">
          {historicalMilestones.map((milestone, idx) => (
            <div key={idx} className="relative group">
              <div className="absolute -left-[31px] md:-left-[47px] top-1.5 bg-primary-green border-4 border-white h-5 w-5 rounded-full flex items-center justify-center font-bold text-white text-[10px] shadow" />
              <div className="flex flex-col md:flex-row md:items-center gap-1 md:gap-4 mb-1">
                <span className="text-sm font-black text-primary-green font-mono">{milestone.year}</span>
                <h3 className="text-base font-extrabold text-slate-800 leading-none">{milestone.title}</h3>
              </div>
              <p className="text-xs text-gray-500 leading-relaxed">{milestone.desc}</p>
            </div>
          ))}
        </div>

        {/* call-to-action details */}
        <div className="bg-primary-green rounded-3xl p-8 sm:p-12 text-white border border-primary-green/10 mb-16 text-center max-w-4xl mx-auto relative overflow-hidden">
          <div className="absolute top-0 left-0 w-[400px] h-[400px] bg-white/5 rounded-full blur-3xl -z-10" />
          <h2 className="text-2xl sm:text-3xl font-extrabold mb-4 leading-tight">Scale Your Yield Today</h2>
          <p className="text-xs sm:text-sm text-white/80 max-w-xl mx-auto mb-8">
            Access certified seed varieties, subsidized inputs, and direct finance packages by registering your farm size and crop varieties in our national digital mapping system.
          </p>
          <div className="flex justify-center">
            <a
              href="/auth/register"
              className="bg-secondary-gold text-white hover:bg-secondary-gold-hover text-sm font-semibold px-8 py-3 rounded-xl transition-all shadow-lg shadow-secondary-gold/20 inline-flex items-center gap-2"
            >
              Get Started Now
            </a>
          </div>
        </div>

      </div>
    </div>
  );
}
