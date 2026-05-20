'use client';

import Link from 'next/link';
import { Sprout, ShieldCheck, Map, BarChart3, Users, Award, Landmark, Building2, HelpCircle } from 'lucide-react';

export default function AboutPage() {
  const mandateCards = [
    {
      title: 'National Security Registry',
      desc: 'Creating an authenticated registry mapping real groundnut farmers to eliminate identity fraud and grant diversion.',
      icon: ShieldCheck,
    },
    {
      title: 'GIS Land Indexing',
      desc: 'Mapping target acreage boundaries and soil attributes to optimize seasonal seed and fertilizer allocations.',
      icon: Map,
    },
    {
      title: 'Credit and Fintech Channels',
      desc: 'Partnering with central and agricultural finance nodes to distribute input grants and credit directly.',
      icon: Landmark,
    },
  ];

  const partners = [
    { name: 'Federal Ministry of Agriculture & Food Security', role: 'Regulatory & Subsidy Oversight' },
    { name: 'National Agricultural Extension & Research Liaison', role: 'Seed Technology & Soil Research' },
    { name: 'Central Bank of Nigeria', role: 'Agricultural Development Funds Routing' },
  ];

  return (
    <div className="relative overflow-hidden bg-accent-sand min-h-screen py-12">
      {/* Decorative Orbs */}
      <div className="absolute top-1/4 right-0 w-96 h-96 bg-primary-green/5 rounded-full blur-3xl -z-10" />
      <div className="absolute bottom-1/4 left-0 w-96 h-96 bg-secondary-gold/5 rounded-full blur-3xl -z-10" />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header Hero */}
        <div className="text-center max-w-3xl mx-auto mb-16">
          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-primary-green/10 text-primary-green mb-4">
            <Building2 className="h-3 w-3" />
            Mandate & Infrastructure
          </span>
          <h1 className="text-4xl font-extrabold text-slate-900 sm:text-5xl tracking-tight">
            About the National <br />
            <span className="text-primary-green">Groundnut Intelligence Registry</span>
          </h1>
          <p className="mt-4 text-sm sm:text-base text-gray-600 leading-relaxed">
            Launched under the Federal Agricultural Revitalization Program, the platform provides Nigeria's groundnut value-chain with sovereign data infrastructure, farmer registries, and financial inclusion networks.
          </p>
        </div>

        {/* Vision & Mission Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-20">
          <div className="bg-white p-8 rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition-shadow">
            <h2 className="text-xl font-bold text-slate-900 mb-4 flex items-center gap-2">
              <span className="p-1.5 bg-primary-green/10 text-primary-green rounded-lg">
                <Sprout className="h-5 w-5" />
              </span>
              The Sovereign Vision
            </h2>
            <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
              To restore Nigeria as a premier global exporter of groundnuts by digitizing key production assets. Through authentic verification, we eliminate intermediary leakage and route yield boosting resources directly to validated rural smallholders.
            </p>
          </div>
          <div className="bg-white p-8 rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition-shadow">
            <h2 className="text-xl font-bold text-slate-900 mb-4 flex items-center gap-2">
              <span className="p-1.5 bg-primary-green/10 text-primary-green rounded-lg">
                <Award className="h-5 w-5" />
              </span>
              Strategic Core Mission
            </h2>
            <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
              To onboard and issue biometric-backed unique identities to 1,000,000 groundnut farmers across Northern, Central, and Eastern agricultural belts, building a high-fidelity geospatial record of national arable land indices.
            </p>
          </div>
        </div>

        {/* The Pillars of Mandate */}
        <div className="text-center mb-12">
          <h2 className="text-2xl font-bold text-slate-900">National Core Mandates</h2>
          <p className="text-xs text-gray-500 mt-1">Foundational pillars supporting the agricultural database</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-20">
          {mandateCards.map((card, idx) => (
            <div key={idx} className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm hover:-translate-y-1 transition-transform flex flex-col justify-between">
              <div>
                <div className="bg-primary-green/10 text-primary-green h-10 w-10 rounded-xl flex items-center justify-center font-bold mb-4 border border-primary-green/20">
                  <card.icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-bold text-slate-800 mb-2">{card.title}</h3>
                <p className="text-xs text-gray-500 leading-relaxed">{card.desc}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Partner Section */}
        <div className="bg-slate-900 rounded-3xl p-8 sm:p-12 text-white border border-slate-800 mb-16 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-[300px] h-[300px] bg-primary-green/10 rounded-full blur-3xl -z-10" />
          <div className="max-w-3xl mx-auto text-center">
            <h2 className="text-2xl font-bold mb-2">Platform Intergovernmental Coalition</h2>
            <p className="text-xs text-gray-400 mb-8 max-w-lg mx-auto">
              Integrated across federal networks to guarantee standard alignment, credit access, and security compliance.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-left">
              {partners.map((partner, idx) => (
                <div key={idx} className="bg-white/5 border border-white/10 rounded-xl p-5 hover:bg-white/10 transition-colors">
                  <h4 className="font-bold text-xs text-secondary-gold block uppercase tracking-wider mb-2">Partner Organization</h4>
                  <span className="text-sm font-extrabold block text-white leading-snug">{partner.name}</span>
                  <span className="text-[10px] text-gray-400 block mt-1">{partner.role}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* FAQs */}
        <div className="max-w-3xl mx-auto mb-12">
          <h2 className="text-2xl font-bold text-slate-900 text-center mb-8 flex items-center justify-center gap-2">
            <HelpCircle className="h-6 w-6 text-primary-green" />
            Frequently Asked Questions
          </h2>
          <div className="space-y-4">
            <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm">
              <h4 className="font-extrabold text-sm text-slate-800 mb-2">Why is registration fee required?</h4>
              <p className="text-xs text-gray-500 leading-relaxed">
                The platform registry fee covers the field biometrics collection, soil tests, physical farm verification mapping, and the administration of the sovereign Groundnut ID Card issued to active producers.
              </p>
            </div>
            <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm">
              <h4 className="font-extrabold text-sm text-slate-800 mb-2">How long does ID issuance take?</h4>
              <p className="text-xs text-gray-500 leading-relaxed">
                Once a manual bank transfer is verified by the audit panel, a unique ID is instantly assigned, a validation SMS is sent to the registered phone number, and a physical digital asset identity is prepared.
              </p>
            </div>
            <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm">
              <h4 className="font-extrabold text-sm text-slate-800 mb-2">Can farmers update acreage listings later?</h4>
              <p className="text-xs text-gray-500 leading-relaxed">
                Yes. Active farmers can access their secure panel to log additional farms, list soil varieties, report annual bag outputs, and request coordinates updates.
              </p>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
