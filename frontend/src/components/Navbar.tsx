'use client';

import Link from 'next/link';
import { useAuthStore } from '../store/authStore';
import { usePathname } from 'next/navigation';
import { LogOut, Shield, Sprout, Menu, X } from 'lucide-react';
import { useState } from 'react';

export default function Navbar() {
  const { user, logout } = useAuthStore();
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);

  const isActive = (path: string) => pathname === path;

  const industrialLink = user && user.role !== 'FARMER' ? '/admin/industrial' : '/industry';

  const publicLinks = [
    { name: 'Home', href: '/' },
    { name: 'About', href: '/about' },
    { name: 'Industry Overview', href: '/overview' },
    { name: 'Industrial Intelligence', href: industrialLink },
  ];

  return (
    <nav className="glassmorphism sticky top-0 z-50 shadow-sm border-b border-gray-200/50 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16">
          {/* Logo Brand */}
          <div className="flex items-center">
            <Link href="/" className="flex items-center gap-2 group">
              <div className="bg-primary-green p-2 rounded-lg text-secondary-gold transition-transform group-hover:scale-105">
                <Sprout className="h-5 w-5" />
              </div>
              <span className="font-bold text-lg text-primary-green tracking-wide block">
                NG-Platform
              </span>
            </Link>
          </div>

          {/* Desktop Navigation Links */}
          <div className="hidden md:flex md:space-x-8 md:items-center">
            {publicLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={`inline-flex items-center px-1 pt-1 border-b-2 text-sm font-medium transition-colors ${
                  isActive(link.href)
                    ? 'border-primary-green text-primary-green'
                    : 'border-transparent text-gray-500 hover:text-primary-green hover:border-gray-300'
                }`}
              >
                {link.name}
              </Link>
            ))}

            {/* Portal Navigation based on role */}
            {user && (
              <Link
                href={
                  user.role === 'FARMER'
                    ? '/portal/dashboard'
                    : user.role === 'OVERSEER'
                    ? '/admin/dashboard' // Overseer has full access
                    : '/admin/dashboard'
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-primary-green/10 text-primary-green hover:bg-primary-green/20 transition-all"
              >
                <Shield className="h-3.5 w-3.5" />
                Go to Dashboard
              </Link>
            )}
          </div>

          {/* Auth Controls */}
          <div className="hidden md:flex md:items-center md:space-x-4">
            {user ? (
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  <div className="bg-primary-green/10 text-primary-green h-8 w-8 rounded-full flex items-center justify-center font-bold text-sm">
                    {user.full_name[0].toUpperCase()}
                  </div>
                  <div className="text-left leading-none">
                    <span className="block text-xs font-bold text-gray-700">{user.full_name}</span>
                    <span className="text-[10px] text-gray-400 capitalize">{user.role.replace('_', ' ').toLowerCase()}</span>
                  </div>
                </div>
                <button
                  onClick={logout}
                  className="flex items-center gap-1.5 px-3 py-1.5 border border-red-200 text-red-600 text-xs font-medium rounded-lg hover:bg-red-50 transition-colors"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Logout
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <Link
                  href="/auth/login"
                  className="text-gray-600 hover:text-primary-green text-sm font-medium transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  href="/auth/register"
                  className="bg-primary-green text-white hover:bg-primary-green-hover text-sm font-medium px-4 py-2 rounded-lg transition-colors shadow-sm shadow-primary-green/10"
                >
                  Register
                </Link>
              </div>
            )}
          </div>

          {/* Mobile menu button */}
          <div className="flex items-center md:hidden">
            <button
              onClick={() => setIsOpen(!isOpen)}
              className="text-gray-500 hover:text-primary-green p-2 rounded-md hover:bg-gray-100 focus:outline-none"
            >
              {isOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Menu */}
      {isOpen && (
        <div className="md:hidden glassmorphism border-b border-gray-200">
          <div className="pt-2 pb-3 space-y-1 px-4">
            {publicLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setIsOpen(false)}
                className={`block pl-3 pr-4 py-2 border-l-4 text-base font-medium ${
                  isActive(link.href)
                    ? 'bg-primary-green/5 border-primary-green text-primary-green'
                    : 'border-transparent text-gray-500 hover:bg-gray-50 hover:text-primary-green'
                }`}
              >
                {link.name}
              </Link>
            ))}

            {user && (
              <Link
                href={user.role === 'FARMER' ? '/portal/dashboard' : '/admin/dashboard'}
                onClick={() => setIsOpen(false)}
                className="block pl-3 pr-4 py-2 border-l-4 border-transparent text-base font-semibold text-primary-green bg-primary-green/5"
              >
                Go to Dashboard
              </Link>
            )}
          </div>
          
          <div className="pt-4 pb-4 border-t border-gray-200 px-4">
            {user ? (
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="bg-primary-green/10 text-primary-green h-10 w-10 rounded-full flex items-center justify-center font-bold text-md">
                    {user.full_name[0].toUpperCase()}
                  </div>
                  <div>
                    <span className="block text-sm font-bold text-gray-700">{user.full_name}</span>
                    <span className="block text-xs text-gray-400 capitalize">{user.role.replace('_', ' ').toLowerCase()}</span>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setIsOpen(false);
                    logout();
                  }}
                  className="flex items-center gap-1.5 px-3 py-2 border border-red-200 text-red-600 text-xs font-medium rounded-lg hover:bg-red-50 transition-colors"
                >
                  <LogOut className="h-4 w-4" />
                  Logout
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <Link
                  href="/auth/login"
                  onClick={() => setIsOpen(false)}
                  className="text-center block w-full py-2 text-gray-600 hover:text-primary-green text-sm font-medium border border-gray-200 rounded-lg hover:bg-gray-50 transition-all"
                >
                  Sign In
                </Link>
                <Link
                  href="/auth/register"
                  onClick={() => setIsOpen(false)}
                  className="text-center block w-full bg-primary-green text-white hover:bg-primary-green-hover text-sm font-medium py-2 rounded-lg transition-all shadow-sm"
                >
                  Register
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}
