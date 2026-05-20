'use client';

import Link from 'next/link';
import { Sprout, Mail, Phone, MapPin } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="bg-slate-900 text-gray-300 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          
          {/* Brand Info */}
          <div className="md:col-span-2">
            <Link href="/" className="flex items-center gap-2 group mb-4">
              <div className="bg-primary-green p-2 rounded-lg text-secondary-gold">
                <Sprout className="h-5 w-5" />
              </div>
              <span className="font-bold text-lg text-white tracking-wide">
                National Groundnut Intelligence Platform
              </span>
            </Link>
            <p className="text-sm text-gray-400 max-w-sm mb-4">
              The national data infrastructure and registry for Nigeria's groundnut value-chain. 
              Powering agricultural identities, industrial intelligence, and membership onboarding.
            </p>
          </div>

          {/* Nav Links */}
          <div>
            <h3 className="text-sm font-semibold text-white tracking-wider uppercase mb-4">Navigation</h3>
            <ul className="space-y-2 text-sm">
              <li>
                <Link href="/" className="hover:text-secondary-gold transition-colors">Home</Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-secondary-gold transition-colors">About the Initiative</Link>
              </li>
              <li>
                <Link href="/overview" className="hover:text-secondary-gold transition-colors">Industry Overview</Link>
              </li>
              <li>
                <Link href="/auth/register" className="hover:text-secondary-gold transition-colors">Farmer Registration</Link>
              </li>
            </ul>
          </div>

          {/* Contact Details */}
          <div>
            <h3 className="text-sm font-semibold text-white tracking-wider uppercase mb-4">Official Contact</h3>
            <ul className="space-y-3 text-sm text-gray-400">
              <li className="flex items-start gap-2">
                <MapPin className="h-4 w-4 text-secondary-gold shrink-0 mt-0.5" />
                <span>Agricultural Headquarters, Kaduna State, Nigeria</span>
              </li>
              <li className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-secondary-gold shrink-0" />
                <span>registry@groundnut.gov.ng</span>
              </li>
              <li className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-secondary-gold shrink-0" />
                <span>+234 62 102 938</span>
              </li>
            </ul>
          </div>

        </div>

        {/* Bottom Line */}
        <div className="mt-8 pt-8 border-t border-slate-800 text-center flex flex-col md:flex-row justify-between items-center text-xs text-gray-500">
          <p>© {new Date().getFullYear()} Federal Ministry of Agriculture & Food Security. All rights reserved.</p>
          <div className="flex gap-4 mt-4 md:mt-0">
            <span className="hover:text-gray-400 cursor-pointer">Privacy Policy</span>
            <span className="hover:text-gray-400 cursor-pointer">Terms of Service</span>
            <span>v1.0.0 (Phase 1 Approved)</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
