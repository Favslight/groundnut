'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuthStore } from '../../../store/authStore';
import Link from 'next/link';
import {
  Shield, Mail, Lock, Sprout, Loader2, ArrowRight,
  Clock, AlertTriangle, XCircle, CheckCircle2
} from 'lucide-react';
import axios from 'axios';

const loginFormSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

type LoginFormValues = z.infer<typeof loginFormSchema>;

// Different banner types for different farmer statuses
type BannerType = 'error' | 'pending_payment' | 'awaiting_approval' | 'rejected';

interface StatusBanner {
  type: BannerType;
  message: string;
}

export default function LoginPage() {
  const router = useRouter();
  const { login, loading } = useAuthStore();
  const [banner, setBanner] = useState<StatusBanner | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
  });

  const onSubmit = async (data: LoginFormValues) => {
    setBanner(null);
    try {
      const user = await login(data.email, data.password);

      // Route appropriately based on user role
      if (user.role === 'FARMER') {
        router.push('/portal/dashboard');
      } else {
        router.push('/admin/dashboard');
      }
    } catch (err: any) {
      // Check if the error came from the login store (string) or axios (object with error code)
      if (typeof err === 'string') {
        // Parse structured error codes from the API response
        if (err.includes('RegistrationPending') || err.includes('incomplete')) {
          setBanner({ type: 'pending_payment', message: err });
        } else if (err.includes('AwaitingApproval') || err.includes('awaiting admin approval')) {
          setBanner({ type: 'awaiting_approval', message: err });
        } else if (err.includes('RegistrationRejected') || err.includes('rejected')) {
          setBanner({ type: 'rejected', message: err });
        } else {
          setBanner({ type: 'error', message: err });
        }
      } else {
        setBanner({ type: 'error', message: 'Login failed. Please check your credentials.' });
      }
    }
  };

  const bannerConfig = {
    error: {
      bg: 'bg-red-50 border-red-200',
      icon: <Shield className="h-5 w-5 text-red-500 shrink-0 mt-0.5" />,
      title: 'Login Failed',
      textColor: 'text-red-700',
      titleColor: 'text-red-800',
    },
    pending_payment: {
      bg: 'bg-orange-50 border-orange-200',
      icon: <AlertTriangle className="h-5 w-5 text-orange-500 shrink-0 mt-0.5" />,
      title: 'Registration Incomplete',
      textColor: 'text-orange-700',
      titleColor: 'text-orange-800',
    },
    awaiting_approval: {
      bg: 'bg-amber-50 border-amber-200',
      icon: <Clock className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />,
      title: 'Awaiting Admin Approval',
      textColor: 'text-amber-700',
      titleColor: 'text-amber-800',
    },
    rejected: {
      bg: 'bg-red-50 border-red-200',
      icon: <XCircle className="h-5 w-5 text-red-500 shrink-0 mt-0.5" />,
      title: 'Registration Rejected',
      textColor: 'text-red-700',
      titleColor: 'text-red-800',
    },
  };

  return (
    <div className="min-h-screen bg-accent-sand flex flex-col justify-center py-12 sm:px-6 lg:px-8 relative overflow-hidden">
      {/* Dynamic Background Accents */}
      <div className="absolute top-0 right-0 w-[400px] h-[400px] bg-primary-green/5 rounded-full blur-3xl -z-10" />
      <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-secondary-gold/5 rounded-full blur-3xl -z-10" />

      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <Link href="/" className="flex items-center justify-center gap-2 group mb-6">
          <div className="bg-primary-green p-2 rounded-xl text-secondary-gold transition-transform group-hover:scale-105">
            <Sprout className="h-6 w-6" />
          </div>
          <span className="font-extrabold text-xl text-primary-green tracking-wide">
            NG-Platform
          </span>
        </Link>
        <h2 className="text-center text-3xl font-extrabold tracking-tight text-slate-900 leading-tight">
          Agricultural Registry <br />
          <span className="text-primary-green">Secure Portal</span>
        </h2>
        <p className="mt-2 text-center text-xs text-gray-500">
          Enter your credentials to access your agricultural account
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-4 shadow-xl rounded-3xl border border-gray-100 sm:px-10">

          {/* Status-aware banner */}
          {banner && (
            <div className={`mb-5 border rounded-2xl px-4 py-4 ${bannerConfig[banner.type].bg}`}>
              <div className="flex items-start gap-3">
                {bannerConfig[banner.type].icon}
                <div>
                  <p className={`text-sm font-bold mb-1 ${bannerConfig[banner.type].titleColor}`}>
                    {bannerConfig[banner.type].title}
                  </p>
                  <p className={`text-xs leading-relaxed ${bannerConfig[banner.type].textColor}`}>
                    {banner.message}
                  </p>

                  {/* Contextual action links per status */}
                  {banner.type === 'pending_payment' && (
                    <Link
                      href="/auth/register"
                      className="inline-flex items-center gap-1 mt-2 text-xs font-bold text-orange-700 hover:text-orange-900 underline"
                    >
                      Continue Registration <ArrowRight className="h-3 w-3" />
                    </Link>
                  )}
                  {banner.type === 'awaiting_approval' && (
                    <div className="mt-3 bg-amber-100 rounded-xl px-3 py-2 border border-amber-200">
                      <div className="flex items-center gap-2">
                        <Clock className="h-3.5 w-3.5 text-amber-600" />
                        <p className="text-xs text-amber-700 font-semibold">
                          Typical approval time: <strong>24–48 hours</strong>
                        </p>
                      </div>
                      <p className="text-xs text-amber-600 mt-1">
                        Check your SMS and email for an activation notification from the National Groundnut Registry.
                      </p>
                    </div>
                  )}
                  {banner.type === 'rejected' && (
                    <div className="mt-2 space-y-1">
                      <p className="text-xs text-red-600">Options available to you:</p>
                      <ul className="list-disc list-inside text-xs text-red-600 space-y-0.5 ml-1">
                        <li>Contact the registry administrators</li>
                        <li>Re-submit your payment proof from your email</li>
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          <form className="space-y-6" onSubmit={handleSubmit(onSubmit)}>
            {/* Email Address Field */}
            <div>
              <label htmlFor="email" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                Email Address
              </label>
              <div className="mt-1 relative rounded-xl shadow-sm">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                  <Mail className="h-4 w-4" />
                </div>
                <input
                  id="email"
                  type="email"
                  placeholder="e.g. farmer@domain.com"
                  {...register('email')}
                  className={`block w-full pl-10 pr-3 py-3 border rounded-xl focus:outline-none focus:ring-2 transition-all text-sm ${
                    errors.email
                      ? 'border-red-300 focus:ring-red-500 focus:border-red-500 text-red-900 placeholder-red-300'
                      : 'border-gray-300 focus:ring-primary-green focus:border-primary-green text-gray-900 placeholder-gray-400'
                  }`}
                />
              </div>
              {errors.email && (
                <p className="mt-1.5 text-xs text-red-600">{errors.email.message}</p>
              )}
            </div>

            {/* Password Field */}
            <div>
              <label htmlFor="password" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                Password
              </label>
              <div className="mt-1 relative rounded-xl shadow-sm">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                  <Lock className="h-4 w-4" />
                </div>
                <input
                  id="password"
                  type="password"
                  placeholder="••••••••"
                  {...register('password')}
                  className={`block w-full pl-10 pr-3 py-3 border rounded-xl focus:outline-none focus:ring-2 transition-all text-sm ${
                    errors.password
                      ? 'border-red-300 focus:ring-red-500 focus:border-red-500 text-red-900 placeholder-red-300'
                      : 'border-gray-300 focus:ring-primary-green focus:border-primary-green text-gray-900 placeholder-gray-400'
                  }`}
                />
              </div>
              {errors.password && (
                <p className="mt-1.5 text-xs text-red-600">{errors.password.message}</p>
              )}
            </div>

            {/* Submit Button */}
            <div>
              <button
                type="submit"
                disabled={loading}
                className="w-full flex justify-center items-center py-3 px-4 border border-transparent rounded-xl shadow-lg shadow-primary-green/10 text-sm font-semibold text-white bg-primary-green hover:bg-primary-green-hover transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-green disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <Loader2 className="animate-spin -ml-1 mr-2 h-4 w-4" />
                    Verifying Credentials...
                  </>
                ) : (
                  <>
                    Access Portal
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Divider */}
          <div className="mt-6 border-t border-gray-100 pt-6 space-y-3">
            {/* Call to Register */}
            <div className="text-center text-xs">
              <span className="text-gray-500">New groundnut farmer?</span>{' '}
              <Link href="/auth/register" className="font-bold text-primary-green hover:text-primary-green-hover transition-colors">
                Begin Registration
              </Link>
            </div>

            {/* Admin hint */}
            <div className="bg-slate-50 rounded-xl px-4 py-3 border border-slate-100">
              <p className="text-xs text-slate-500 text-center">
                <Shield className="h-3 w-3 inline mr-1 text-slate-400" />
                Administrative staff use credentials provided by the National Overseer.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
