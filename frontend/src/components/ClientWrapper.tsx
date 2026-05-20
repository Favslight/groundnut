'use client';

import { useEffect } from 'react';
import { useAuthStore } from '../store/authStore';
import { useSettingsStore } from '../store/settingsStore';
import Navbar from './Navbar';
import Footer from './Footer';
import { usePathname } from 'next/navigation';
import { Loader2 } from 'lucide-react';

export default function ClientWrapper({ children }: { children: React.ReactNode }) {
  const { fetchProfile, initialized } = useAuthStore();
  const { fetchSettings } = useSettingsStore();
  const pathname = usePathname();

  useEffect(() => {
    fetchProfile();
    fetchSettings();
  }, [fetchProfile, fetchSettings]);

  if (!initialized) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-accent-sand">
        <div className="flex flex-col items-center p-8 bg-white/80 rounded-2xl shadow-xl shadow-primary-green/5 border border-primary-green/10 backdrop-blur-md max-w-sm text-center">
          <Loader2 className="h-10 w-10 animate-spin text-primary-green mb-4" />
          <h2 className="text-base font-bold text-primary-green tracking-wide mb-1">
            National Agricultural Infrastructure
          </h2>
          <p className="text-xs text-gray-500">
            Authorizing secure session credentials and initializing registry nodes...
          </p>
        </div>
      </div>
    );
  }

  // Hide general Navbar and Footer on admin sidebars or farmer portals
  const isDashboard =
    pathname.startsWith('/portal') ||
    pathname.startsWith('/admin') ||
    pathname.startsWith('/overseer');

  if (isDashboard) {
    return <>{children}</>;
  }

  return (
    <>
      <Navbar />
      <main className="flex-grow">{children}</main>
      <Footer />
    </>
  );
}
