'use client';

import Link from 'next/link';
import { Sprout, Users, Map, BarChart3, ShieldCheck, ArrowRight, TrendingUp, Landmark } from 'lucide-react';
import { useAuthStore } from '../store/authStore';

export default function Home() {
  const { user } = useAuthStore();

  const statistics = [
    { label: 'Registered Farmers', value: '45,829', icon: Users, change: '+12% this month' },
    { label: 'Mapped Farmland (Hectares)', value: '112,490', icon: Map, change: '+8% this month' },
    { label: 'Annual Crop Yield (Metric Tons)', value: '380,500', icon: BarChart3, change: '+15% yield gain' },
  ];

  const features = [
    {
      title: 'Digital Agricultural Identity',
      description: 'Provides biometric-backed, state-mapped, and LGA-validated unique Groundnut Farmer IDs (GNF) that serve as national identity assets.',
      icon: ShieldCheck,
    },
    {
      title: 'Farms Registry & GIS Mapping',
      description: 'Enables farmers to log active farm records, total hectares, and precise geographical coordinates for input planning and grants routing.',
      icon: Map,
    },
    {
      title: 'Value-Chain Micro-Grants',
      description: 'Streamlines association payment validation, manual transfer reviews, and sets up scalable paths for automated fintech payments.',
      icon: Landmark,
    },
    {
      title: 'Industrial Production Intelligence',
      description: 'Aggregates yearly bag yields, seasonal output data, and crop variety distributions to generate national agricultural forecasts.',
      icon: TrendingUp,
    },
  ];

  return (
    <div className="relative overflow-hidden bg-accent-sand min-h-screen">
      {/* Background Graphic Elements */}
      <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-primary-green/5 rounded-full blur-3xl -z-10" />
      <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-secondary-gold/5 rounded-full blur-3xl -z-10" />

      {/* Hero Section */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-20 text-center lg:text-left lg:py-24">
        <div className="lg:grid lg:grid-cols-12 lg:gap-8 items-center">
          <div className="sm:max-w-2xl sm:mx-auto lg:col-span-6 lg:mx-0">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-primary-green/10 text-primary-green mb-6">
              <Sprout className="h-3.5 w-3.5" />
              Federal Initiative for Food Security
            </span>
            <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-6xl leading-[1.1]">
              National Groundnut <br className="hidden sm:inline" />
              <span className="text-primary-green">Intelligence Platform</span>
            </h1>
            <p className="mt-4 text-base sm:text-lg text-gray-600 max-w-lg mx-auto lg:mx-0">
              Nigeria's definitive national agricultural registry, identity framework, 
              and value-chain onboarding platform for the modern groundnut industry.
            </p>
            <div className="mt-8 flex flex-col sm:flex-row justify-center lg:justify-start gap-4">
              {user ? (
                <Link
                  href={user.role === 'FARMER' ? '/portal/dashboard' : '/admin/dashboard'}
                  className="inline-flex items-center justify-center px-6 py-3 border border-transparent text-sm font-semibold rounded-xl text-white bg-primary-green hover:bg-primary-green-hover transition-colors shadow-lg shadow-primary-green/15"
                >
                  Enter Dashboard
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              ) : (
                <>
                  <Link
                    href="/auth/register"
                    className="inline-flex items-center justify-center px-6 py-3 border border-transparent text-sm font-semibold rounded-xl text-white bg-primary-green hover:bg-primary-green-hover transition-colors shadow-lg shadow-primary-green/15"
                  >
                    Register as Farmer
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                  <Link
                    href="/about"
                    className="inline-flex items-center justify-center px-6 py-3 border border-gray-300 text-sm font-semibold rounded-xl text-gray-700 bg-white hover:bg-gray-50 transition-colors"
                  >
                    Learn more
                  </Link>
                </>
              )}
            </div>
          </div>
          
          {/* Visual Showcase Card */}
          <div className="mt-12 sm:max-w-lg sm:mx-auto lg:col-span-6 lg:mx-0 lg:mt-0 relative">
            <div className="relative mx-auto w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-gray-100/50">
              <div className="bg-primary-green/5 text-primary-green font-bold text-xs p-3 rounded-lg flex items-center justify-between mb-4 border border-primary-green/10">
                <span>IDENTITY CARD PREVIEW</span>
                <span className="bg-secondary-gold text-white font-extrabold px-1.5 py-0.5 rounded text-[10px]">VERIFIED</span>
              </div>
              <div className="flex gap-4 items-start border-b border-gray-100 pb-4 mb-4">
                <div className="h-16 w-16 bg-primary-green/10 rounded-full flex items-center justify-center font-bold text-primary-green text-xl border border-primary-green/20">
                  U
                </div>
                <div>
                  <h4 className="font-extrabold text-slate-800 text-base leading-none">Usman Ibrahim</h4>
                  <span className="text-[10px] text-gray-400">STATE: KADUNA | LGA: MAKARFI</span>
                  <div className="bg-primary-green text-white font-mono text-xs px-2.5 py-1 rounded mt-2 inline-block">
                    GNF-KD-2026-000034
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 text-left">
                <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                  <span className="text-[10px] text-gray-400 block uppercase">Farm Size</span>
                  <span className="font-extrabold text-sm text-slate-700">12.5 Hectares</span>
                </div>
                <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                  <span className="text-[10px] text-gray-400 block uppercase">Crop Variety</span>
                  <span className="font-extrabold text-sm text-slate-700">Samnut 24</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Real-time National Analytics Registry */}
      <div className="bg-white border-y border-gray-200 py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-8">
            <h2 className="text-2xl font-bold text-slate-900">National Registry Snapshot</h2>
            <p className="text-xs text-gray-500">Real-time indicators across the agricultural intelligence ledger</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {statistics.map((stat, idx) => (
              <div key={idx} className="bg-accent-sand/50 rounded-2xl p-6 border border-gray-100 flex items-center justify-between card-hover-effect">
                <div>
                  <span className="text-xs text-gray-500 block uppercase font-medium">{stat.label}</span>
                  <span className="text-3xl font-extrabold text-slate-950 block mt-1">{stat.value}</span>
                  <span className="text-[10px] text-primary-green font-bold block mt-1">{stat.change}</span>
                </div>
                <div className="bg-primary-green p-3 rounded-xl text-secondary-gold shadow-md shadow-primary-green/10">
                  <stat.icon className="h-6 w-6" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Pillars Section */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="text-center max-w-2xl mx-auto mb-16">
          <h2 className="text-3xl font-extrabold text-slate-900 leading-tight">
            Infrastructure Features & Capabilities
          </h2>
          <p className="text-sm text-gray-500 mt-2">
            Built from raw SQL ledgers and optimized REST backends to deliver bulletproof agricultural registry indices.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {features.map((feature, idx) => (
            <div key={idx} className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm card-hover-effect text-left flex flex-col justify-between">
              <div>
                <div className="bg-primary-green/10 text-primary-green h-12 w-12 rounded-xl flex items-center justify-center font-bold mb-5 border border-primary-green/20">
                  <feature.icon className="h-6 w-6" />
                </div>
                <h3 className="text-lg font-bold text-slate-800 mb-2">{feature.title}</h3>
                <p className="text-xs text-gray-500 leading-relaxed">{feature.description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* CTA Section */}
      <div className="bg-slate-900 text-white py-16 border-t border-slate-800">
        <div className="max-w-5xl mx-auto px-4 text-center sm:px-6 lg:px-8">
          <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
            Empowering Nigeria's Groundnut Revolution
          </h2>
          <p className="mt-4 text-sm text-gray-400 max-w-xl mx-auto">
            Join the national database system to instantly access input subsidies, support grants, state credit facilities, and premium localized agricultural forecasts.
          </p>
          <div className="mt-8 flex justify-center">
            <Link
              href="/auth/register"
              className="bg-secondary-gold text-white hover:bg-secondary-gold-hover text-sm font-semibold px-8 py-3 rounded-xl transition-all shadow-lg shadow-secondary-gold/20 flex items-center gap-2"
            >
              Get Your Digital ID
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
