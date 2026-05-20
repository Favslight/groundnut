'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import axios from 'axios';
import {
  Sprout, User as UserIcon, Mail, Lock, Phone, MapPin, Shield,
  Camera, Building2, Tractor, Wheat, ChevronRight, ChevronLeft,
  CheckCircle2, Loader2, Clock, CreditCard, BarChart3, TreePine,
  AlertCircle, BadgeCheck, ArrowRight
} from 'lucide-react';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

// ─── Types ───────────────────────────────────────────────────────────────────
interface State { id: number; name: string; code: string; }
interface Lga   { id: number; name: string; }
interface PlatformSettings {
  paid_registration: boolean;
  registration_fee: number;
  bank_name: string;
  account_name: string;
  account_number: string;
}
interface FarmerProfile {
  status: 'PENDING_PAYMENT' | 'PAYMENT_PENDING_APPROVAL' | 'ACTIVE' | 'REJECTED';
  state_id: number | null;
  lga_id: number | null;
  identity_type: string | null;
  identity_url: string | null;
  profile_photo_url: string | null;
}
interface FarmRecord {
  id: string;
  farm_name: string;
  size_hectares: number;
  latitude: number | null;
  longitude: number | null;
  crop_variety: string;
}
interface ProductionRecord {
  year: number;
  bags_harvested: number;
  yield_kg: number;
}

// ─── Step metadata ────────────────────────────────────────────────────────────
const STEPS = [
  { id: 1, label: 'Account',    icon: UserIcon,    pct: 20  },
  { id: 2, label: 'Identity',   icon: Shield,      pct: 40  },
  { id: 3, label: 'Farm',       icon: Tractor,     pct: 60  },
  { id: 4, label: 'Yield',      icon: BarChart3,   pct: 80  },
  { id: 5, label: 'Payment',    icon: CreditCard,  pct: 100 },
];

// ─── Helper: input class ──────────────────────────────────────────────────────
function inputCls(hasError: boolean) {
  return `block w-full pl-10 pr-3 py-3 border rounded-xl focus:outline-none focus:ring-2 transition-all text-sm ${
    hasError
      ? 'border-red-300 focus:ring-red-400 text-red-900 placeholder-red-300 bg-red-50'
      : 'border-gray-200 focus:ring-primary-green focus:border-primary-green text-gray-900 placeholder-gray-400 bg-white'
  }`;
}

// ─── Field wrapper ────────────────────────────────────────────────────────────
function Field({ label, error, icon: Icon, children }: {
  label: string; error?: string; icon: any; children: React.ReactNode;
}) {
  return (
    <div>
      <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">{label}</label>
      <div className="relative rounded-xl shadow-sm">
        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
          <Icon className="h-4 w-4" />
        </div>
        {children}
      </div>
      {error && <p className="mt-1 text-xs text-red-600 flex items-center gap-1"><AlertCircle className="h-3 w-3" />{error}</p>}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
export default function RegisterPage() {
  const [step, setStep]       = useState(1);
  const [wizToken, setWizToken] = useState<string | null>(null); // registration-only JWT
  const [farmerName, setFarmerName] = useState('');
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [submitting, setSubmitting]   = useState(false);
  const [done, setDone]               = useState(false);        // welcome screen
  const [uploadingPassport, setUploadingPassport] = useState(false);
  const [primaryFarmId, setPrimaryFarmId] = useState<string | null>(null);

  // Fetch data
  const [states, setStates]     = useState<State[]>([]);
  const [lgas, setLgas]         = useState<Lga[]>([]);
  const [settings, setSettings] = useState<PlatformSettings | null>(null);

  // ── Step 1 fields ──
  const [s1, setS1] = useState({ full_name: '', email: '', phone_number: '', password: '', confirm: '' });
  const [e1, setE1] = useState<Record<string, string>>({});

  // ── Step 2 fields ──
  const [s2, setS2] = useState({ state_id: '', lga_id: '', identity_type: 'NIN', identity_number: '', profile_photo_url: '' });
  const [e2, setE2] = useState<Record<string, string>>({});

  // ── Step 3 fields ──
  const [s3, setS3] = useState({ farm_name: '', size_hectares: '', latitude: '', longitude: '', crop_variety: '' });
  const [e3, setE3] = useState<Record<string, string>>({});

  // ── Step 4 fields (optional but encouraged) ──
  const [s4, setS4] = useState({ year: String(new Date().getFullYear() - 1), bags_harvested: '', yield_kg: '' });
  const [skipStep4, setSkipStep4] = useState(false);

  // ── Step 5 fields ──
  const [s5, setS5] = useState({ payment_reference: '', uploaded_receipt: '' });
  const [e5, setE5] = useState<Record<string, string>>({});

  // ── Load states & settings on mount ──
  useEffect(() => {
    axios.get(`${API_BASE}/api/farmers/states`).then(r => setStates(r.data)).catch(() => {});
    axios.get(`${API_BASE}/api/settings`).then(r => setSettings(r.data)).catch(() => {});
  }, []);

  // ── Load LGAs when state changes ──
  useEffect(() => {
    if (!s2.state_id) { setLgas([]); return; }
    axios.get(`${API_BASE}/api/farmers/states/${s2.state_id}/lgas`).then(r => setLgas(r.data)).catch(() => {});
  }, [s2.state_id]);

  const pct = STEPS[step - 1].pct;

  // ─── Authd axios helper ───────────────────────────────────────────────────
  const authd = useCallback((token: string) =>
    axios.create({ baseURL: API_BASE, headers: { Authorization: `Bearer ${token}` } }),
    []
  );

  function getResumeStep(farmer: FarmerProfile | null, farms: FarmRecord[], yields: ProductionRecord[]) {
    if (!farmer) return 2;
    if (farmer.status === 'REJECTED') return 5;
    if (farmer.status === 'PAYMENT_PENDING_APPROVAL') return 5;
    if (farmer.status === 'ACTIVE') return 5;

    const hasIdentity = !!(
      farmer.state_id &&
      farmer.lga_id &&
      farmer.identity_type &&
      farmer.identity_url &&
      farmer.profile_photo_url
    );
    if (!hasIdentity) return 2;
    if (!farms.length) return 3;
    if (!yields.length) return 4;
    return 5;
  }

  async function hydrateRegistrationProgress(token: string, fallbackName?: string) {
    const api = authd(token);
    const [meRes, farmsRes, yieldsRes] = await Promise.all([
      api.get('/api/auth/me'),
      api.get('/api/farmers/farms'),
      api.get('/api/farmers/production'),
    ]);

    const farmer = (meRes.data?.farmer || null) as FarmerProfile | null;
    const farms = (Array.isArray(farmsRes.data) ? farmsRes.data : []) as FarmRecord[];
    const yields = (Array.isArray(yieldsRes.data) ? yieldsRes.data : []) as ProductionRecord[];

    const firstName = (meRes.data?.full_name || fallbackName || '').trim().split(' ')[0];
    if (firstName) setFarmerName(firstName);

    if (farmer) {
      setS2((prev) => ({
        ...prev,
        state_id: farmer.state_id ? String(farmer.state_id) : '',
        lga_id: farmer.lga_id ? String(farmer.lga_id) : '',
        identity_type: farmer.identity_type || prev.identity_type,
        identity_number: farmer.identity_url || '',
        profile_photo_url: farmer.profile_photo_url || '',
      }));
    }

    if (farms.length > 0) {
      const firstFarm = farms[0];
      setPrimaryFarmId(firstFarm.id);
      setS3({
        farm_name: firstFarm.farm_name || '',
        size_hectares: firstFarm.size_hectares ? String(firstFarm.size_hectares) : '',
        latitude: firstFarm.latitude !== null && firstFarm.latitude !== undefined ? String(firstFarm.latitude) : '',
        longitude: firstFarm.longitude !== null && firstFarm.longitude !== undefined ? String(firstFarm.longitude) : '',
        crop_variety: firstFarm.crop_variety || '',
      });
    }

    if (yields.length > 0) {
      const latestYield = yields[0];
      setS4({
        year: String(latestYield.year),
        bags_harvested: String(latestYield.bags_harvested ?? ''),
        yield_kg: String(latestYield.yield_kg ?? ''),
      });
    }

    if (farmer?.status === 'PAYMENT_PENDING_APPROVAL') {
      setDone(true);
      return;
    }

    setStep(getResumeStep(farmer, farms, yields));
  }

  async function uploadPassportPhoto(file: File) {
    if (!wizToken) {
      setGlobalError('Your registration session expired. Please restart registration.');
      return;
    }

    setUploadingPassport(true);
    setGlobalError(null);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await authd(wizToken).post('/api/farmers/upload-passport', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      const uploadedUrl = typeof res.data?.url === 'string' ? res.data.url : '';
      const normalizedUrl = uploadedUrl.startsWith('/') ? `${API_BASE}${uploadedUrl}` : uploadedUrl;

      setS2((prev) => ({ ...prev, profile_photo_url: normalizedUrl }));
      setE2((prev) => ({ ...prev, profile_photo_url: '' }));
    } catch (err: any) {
      setE2((prev) => ({
        ...prev,
        profile_photo_url: err.response?.data?.message || 'Failed to upload passport photo.',
      }));
    } finally {
      setUploadingPassport(false);
    }
  }

  // ─── Step 1 validation & submit ──────────────────────────────────────────
  async function submitStep1() {
    const errs: Record<string, string> = {};
    if (!s1.full_name.trim() || s1.full_name.trim().length < 3) errs.full_name = 'Full name must be at least 3 characters';
    if (!s1.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s1.email)) errs.email = 'Valid email is required';
    if (!s1.phone_number || s1.phone_number.replace(/\D/g,'').length < 10) errs.phone_number = 'Valid Nigerian phone number required (min 10 digits)';
    if (!s1.password || s1.password.length < 6) errs.password = 'Password must be at least 6 characters';
    if (s1.password !== s1.confirm) errs.confirm = 'Passwords do not match';
    setE1(errs);
    if (Object.keys(errs).length) return;

    setSubmitting(true);
    setGlobalError(null);
    try {
      const res = await axios.post(`${API_BASE}/api/auth/register`, {
        full_name:    s1.full_name.trim(),
        email:        s1.email.toLowerCase().trim(),
        phone_number: s1.phone_number.trim(),
        password:     s1.password,
        role:         'FARMER',
      });
      const token = res.data.token as string;
      setWizToken(token);
      setFarmerName(s1.full_name.trim().split(' ')[0]);
      await hydrateRegistrationProgress(token, s1.full_name);
    } catch (err: any) {
      setGlobalError(err.response?.data?.message || 'Registration failed. This email may already be registered.');
    } finally {
      setSubmitting(false);
    }
  }

  // ─── Step 2 validation & submit ──────────────────────────────────────────
  async function submitStep2() {
    const errs: Record<string, string> = {};
    if (!s2.state_id) errs.state_id = 'Please select your state';
    if (!s2.lga_id)   errs.lga_id   = 'Please select your LGA';
    if (!s2.identity_type) errs.identity_type = 'Identity type is required';
    if (!s2.identity_number.trim()) errs.identity_number = `${s2.identity_type} number is required`;
    if (!s2.profile_photo_url.trim()) errs.profile_photo_url = 'Passport photo upload is required';
    setE2(errs);
    if (Object.keys(errs).length) return;

    setSubmitting(true);
    setGlobalError(null);
    try {
      await authd(wizToken!).put('/api/farmers/profile', {
        state_id:          Number(s2.state_id),
        lga_id:            Number(s2.lga_id),
        identity_type:     s2.identity_type,
        identity_number:   s2.identity_number.trim(),
        profile_photo_url: s2.profile_photo_url.trim(),
      });
      setStep(3);
    } catch (err: any) {
      setGlobalError(err.response?.data?.message || 'Failed to save identity information.');
    } finally {
      setSubmitting(false);
    }
  }

  // ─── Step 3 validation & submit ──────────────────────────────────────────
  async function submitStep3() {
    const errs: Record<string, string> = {};
    if (!s3.farm_name.trim()) errs.farm_name = 'Farm name is required';
    if (!s3.size_hectares || isNaN(Number(s3.size_hectares)) || Number(s3.size_hectares) <= 0)
      errs.size_hectares = 'Valid farm size in hectares is required';
    if (!s3.crop_variety.trim()) errs.crop_variety = 'Crop variety is required';
    setE3(errs);
    if (Object.keys(errs).length) return;

    setSubmitting(true);
    setGlobalError(null);
    try {
      const farmPayload = {
        farm_name:     s3.farm_name.trim(),
        size_hectares: Number(s3.size_hectares),
        latitude:      s3.latitude ? Number(s3.latitude) : undefined,
        longitude:     s3.longitude ? Number(s3.longitude) : undefined,
        crop_variety:  s3.crop_variety.trim(),
      };
      if (primaryFarmId) {
        await authd(wizToken!).put(`/api/farmers/farms/${primaryFarmId}`, farmPayload);
      } else {
        const createRes = await authd(wizToken!).post('/api/farmers/farms', farmPayload);
        if (createRes.data?.id) setPrimaryFarmId(createRes.data.id);
      }
      setStep(4);
    } catch (err: any) {
      setGlobalError(err.response?.data?.message || 'Failed to save farm details.');
    } finally {
      setSubmitting(false);
    }
  }

  // ─── Step 4 (production) — optional ──────────────────────────────────────
  async function submitStep4() {
    if (skipStep4) { setStep(5); return; }
    setSubmitting(true);
    setGlobalError(null);
    try {
      if (s4.bags_harvested && s4.yield_kg) {
        await authd(wizToken!).post('/api/farmers/production', {
          year:           Number(s4.year),
          bags_harvested: Number(s4.bags_harvested),
          yield_kg:       Number(s4.yield_kg),
        });
      }
      setStep(5);
    } catch (err: any) {
      setGlobalError(err.response?.data?.message || 'Failed to save yield history.');
    } finally {
      setSubmitting(false);
    }
  }

  // ─── Step 5 — payment ────────────────────────────────────────────────────
  async function submitStep5() {
    const errs: Record<string, string> = {};
    const proofInput = s5.payment_reference.trim() || s5.uploaded_receipt.trim();
    if (!proofInput) errs.payment_reference = 'Enter your full name or transaction reference as payment proof';
    setE5(errs);
    if (Object.keys(errs).length) return;

    setSubmitting(true);
    setGlobalError(null);
    try {
      await authd(wizToken!).post('/api/payments/upload', {
        payment_reference: (s5.payment_reference.trim() || proofInput),
        uploaded_receipt:  (s5.uploaded_receipt.trim() || proofInput),
        amount:            settings?.registration_fee || 5000,
      });
      setDone(true);
    } catch (err: any) {
      setGlobalError(err.response?.data?.message || 'Failed to submit payment proof.');
    } finally {
      setSubmitting(false);
    }
  }

  // ─── Welcome / Pending screen ─────────────────────────────────────────────
  if (done) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary-green via-emerald-800 to-slate-900 flex flex-col items-center justify-center px-6 py-12 relative overflow-hidden">
        {/* Decorative circles */}
        <div className="absolute top-10 right-10 w-72 h-72 bg-white/5 rounded-full blur-3xl" />
        <div className="absolute bottom-10 left-10 w-72 h-72 bg-secondary-gold/10 rounded-full blur-3xl" />

        <div className="relative bg-white/10 backdrop-blur-xl border border-white/20 rounded-3xl shadow-2xl p-10 max-w-lg w-full text-center">
          {/* Success badge */}
          <div className="flex justify-center mb-6">
            <div className="relative">
              <div className="w-24 h-24 bg-secondary-gold/20 rounded-full flex items-center justify-center animate-pulse">
                <BadgeCheck className="h-12 w-12 text-secondary-gold" />
              </div>
              <div className="absolute -top-1 -right-1 w-7 h-7 bg-green-400 rounded-full flex items-center justify-center shadow-lg">
                <CheckCircle2 className="h-4 w-4 text-white" />
              </div>
            </div>
          </div>

          <h1 className="text-3xl font-extrabold text-white mb-2">
            Welcome, {farmerName}! 🌾
          </h1>
          <p className="text-emerald-200 text-sm mb-6">
            Your registration with the <span className="text-secondary-gold font-semibold">National Groundnut Intelligence Platform</span> is complete.
          </p>

          {/* Status card */}
          <div className="bg-amber-500/20 border border-amber-400/30 rounded-2xl p-5 mb-6 text-left">
            <div className="flex items-start gap-3">
              <Clock className="h-5 w-5 text-secondary-gold shrink-0 mt-0.5" />
              <div>
                <p className="text-white font-bold text-sm mb-1">Awaiting Payment Verification</p>
                <p className="text-amber-200 text-xs leading-relaxed">
                  Your payment proof has been submitted and is currently being reviewed by our administrators. 
                  You will receive a confirmation notification via <strong>SMS and email</strong> once your 
                  account is activated — usually within <strong>24–48 hours</strong>.
                </p>
              </div>
            </div>
          </div>

          {/* What happens next */}
          <div className="text-left space-y-3 mb-8">
            {[
              { icon: CheckCircle2, text: 'Registration details recorded in national registry', done: true },
              { icon: CheckCircle2, text: 'Farm and yield data saved to agricultural ledger', done: true },
              { icon: CheckCircle2, text: 'Payment proof submitted for admin review', done: true },
              { icon: Clock,        text: 'Admin approves payment and activates your account', done: false },
              { icon: TreePine,     text: 'You receive your unique GNF Farmer ID via SMS', done: false },
            ].map((item, i) => (
              <div key={i} className="flex items-center gap-3">
                <item.icon className={`h-4 w-4 shrink-0 ${item.done ? 'text-green-400' : 'text-white/30'}`} />
                <span className={`text-xs ${item.done ? 'text-emerald-200' : 'text-white/40 line-through'}`}>{item.text}</span>
              </div>
            ))}
          </div>

          <Link
            href="/auth/login"
            className="inline-flex items-center gap-2 bg-secondary-gold text-primary-green font-bold px-6 py-3 rounded-xl hover:bg-yellow-400 transition-colors text-sm"
          >
            Return to Login
            <ArrowRight className="h-4 w-4" />
          </Link>
          <p className="mt-4 text-xs text-white/40">
            Do not attempt to login until you receive the activation SMS/email.
          </p>
        </div>
      </div>
    );
  }

  // ─── Main wizard shell ────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-accent-sand flex flex-col py-10 sm:px-6 lg:px-8 relative overflow-hidden">
      {/* Background glows */}
      <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-primary-green/5 rounded-full blur-3xl -z-10" />
      <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-secondary-gold/5 rounded-full blur-3xl -z-10" />

      <div className="mx-auto w-full max-w-2xl px-4">

        {/* Logo */}
        <Link href="/" className="flex items-center justify-center gap-2 group mb-8">
          <div className="bg-primary-green p-2 rounded-xl text-secondary-gold transition-transform group-hover:scale-105">
            <Sprout className="h-6 w-6" />
          </div>
          <span className="font-extrabold text-xl text-primary-green tracking-wide">NG-Platform</span>
        </Link>

        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 leading-tight">
            Farmer Registry <span className="text-primary-green">Onboarding</span>
          </h1>
          <p className="mt-2 text-sm text-gray-500">Complete all steps to join Nigeria's groundnut value-chain network</p>
        </div>

        {/* ── Progress bar ── */}
        <div className="mb-8">
          <div className="flex justify-between items-center mb-2">
            <span className="text-xs font-bold text-primary-green uppercase tracking-wider">
              Step {step} of {STEPS.length}
            </span>
            <span className="text-xs font-extrabold text-primary-green">{pct}%</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2.5 overflow-hidden">
            <div
              className="bg-gradient-to-r from-primary-green to-secondary-gold h-2.5 rounded-full transition-all duration-700 ease-out"
              style={{ width: `${pct}%` }}
            />
          </div>

          {/* Step dots */}
          <div className="flex justify-between mt-4">
            {STEPS.map((s) => {
              const Icon = s.icon;
              const active    = s.id === step;
              const completed = s.id < step;
              const canJumpBack = s.id <= step;
              return (
                <div key={s.id} className="flex flex-col items-center gap-1">
                  <button
                    type="button"
                    disabled={!canJumpBack || submitting}
                    onClick={() => canJumpBack && setStep(s.id)}
                    className={`w-9 h-9 rounded-full flex items-center justify-center transition-all duration-300 shadow-sm ${
                      completed ? 'bg-primary-green text-white' :
                      active    ? 'bg-primary-green text-secondary-gold ring-4 ring-primary-green/20 scale-110' :
                                  'bg-gray-200 text-gray-400'
                    } ${canJumpBack ? 'cursor-pointer' : 'cursor-not-allowed'}`}
                  >
                    {completed
                      ? <CheckCircle2 className="h-4 w-4" />
                      : <Icon className="h-4 w-4" />
                    }
                  </button>
                  <span className={`text-[10px] font-bold hidden sm:block ${
                    active ? 'text-primary-green' : completed ? 'text-primary-green/60' : 'text-gray-400'
                  }`}>{s.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* ── Card ── */}
        <div className="bg-white rounded-3xl shadow-xl border border-gray-100 px-6 py-8 sm:px-10">

          {/* Global error */}
          {globalError && (
            <div className="mb-5 bg-red-50 border border-red-200 text-red-700 text-xs px-4 py-3 rounded-xl flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{globalError}</span>
            </div>
          )}

          {/* ══════════════════════════════════════════════════════════════
              STEP 1 — Account Setup
          ══════════════════════════════════════════════════════════════ */}
          {step === 1 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">Account Setup</h2>
                <p className="text-xs text-gray-500 mt-0.5">Create your secure login credentials for the national registry</p>
              </div>

              <Field label="Full Legal Name" error={e1.full_name} icon={UserIcon}>
                <input
                  type="text"
                  placeholder="e.g. Usman Ibrahim Makarfi"
                  value={s1.full_name}
                  onChange={e => setS1(p => ({ ...p, full_name: e.target.value }))}
                  className={inputCls(!!e1.full_name)}
                />
              </Field>

              <Field label="Email Address" error={e1.email} icon={Mail}>
                <input
                  type="email"
                  placeholder="e.g. usman@domain.com"
                  value={s1.email}
                  onChange={e => setS1(p => ({ ...p, email: e.target.value }))}
                  className={inputCls(!!e1.email)}
                />
              </Field>

              <Field label="Phone Number" error={e1.phone_number} icon={Phone}>
                <input
                  type="tel"
                  placeholder="e.g. 08012345678"
                  value={s1.phone_number}
                  onChange={e => setS1(p => ({ ...p, phone_number: e.target.value }))}
                  className={inputCls(!!e1.phone_number)}
                />
              </Field>

              <div className="grid grid-cols-2 gap-4">
                <Field label="Password" error={e1.password} icon={Lock}>
                  <input
                    type="password"
                    placeholder="Min. 6 characters"
                    value={s1.password}
                    onChange={e => setS1(p => ({ ...p, password: e.target.value }))}
                    className={inputCls(!!e1.password)}
                  />
                </Field>
                <Field label="Confirm Password" error={e1.confirm} icon={Lock}>
                  <input
                    type="password"
                    placeholder="Repeat password"
                    value={s1.confirm}
                    onChange={e => setS1(p => ({ ...p, confirm: e.target.value }))}
                    className={inputCls(!!e1.confirm)}
                  />
                </Field>
              </div>

              <button
                onClick={submitStep1}
                disabled={submitting}
                className="w-full flex justify-center items-center gap-2 py-3.5 rounded-xl font-bold text-sm text-white bg-primary-green hover:bg-primary-green-hover shadow-lg shadow-primary-green/20 transition-all disabled:opacity-60"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Create Account <ChevronRight className="h-4 w-4" /></>}
              </button>

              <p className="text-center text-xs text-gray-500">
                Already registered?{' '}
                <Link href="/auth/login" className="font-bold text-primary-green hover:underline">Sign in here</Link>
              </p>
            </div>
          )}

          {/* ══════════════════════════════════════════════════════════════
              STEP 2 — Location & Identity
          ══════════════════════════════════════════════════════════════ */}
          {step === 2 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">Location & Identity Verification</h2>
                <p className="text-xs text-gray-500 mt-0.5">Your state, LGA and government-issued ID for registry verification</p>
              </div>

              <div className="bg-blue-50 border border-blue-100 rounded-xl p-4">
                <p className="text-xs font-bold text-blue-800 mb-1">Required for completion</p>
                <p className="text-xs text-blue-700">
                  Submit your identity number and upload your passport photo in this step. You cannot be approved without them.
                </p>
              </div>

              {/* State */}
              <Field label="State of Origin" error={e2.state_id} icon={MapPin}>
                <select
                  value={s2.state_id}
                  onChange={e => setS2(p => ({ ...p, state_id: e.target.value, lga_id: '' }))}
                  className={inputCls(!!e2.state_id) + ' appearance-none'}
                >
                  <option value="">— Select State —</option>
                  {states.map(st => <option key={st.id} value={st.id}>{st.name}</option>)}
                </select>
              </Field>

              {/* LGA */}
              <Field label="Local Government Area (LGA)" error={e2.lga_id} icon={Building2}>
                <select
                  value={s2.lga_id}
                  onChange={e => setS2(p => ({ ...p, lga_id: e.target.value }))}
                  disabled={!s2.state_id}
                  className={inputCls(!!e2.lga_id) + ' appearance-none disabled:bg-gray-50 disabled:cursor-not-allowed'}
                >
                  <option value="">— Select LGA —</option>
                  {lgas.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select>
              </Field>

              {/* Identity type */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                  Government ID Type
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {['NIN', 'BVN', 'Voter Card', 'Passport', "Driver's Licence", 'Others'].map(t => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setS2(p => ({ ...p, identity_type: t }))}
                      className={`py-2 px-2 text-center text-xs font-bold rounded-xl border transition-all ${
                        s2.identity_type === t
                          ? 'bg-primary-green text-white border-primary-green shadow-sm'
                          : 'border-gray-200 text-gray-500 hover:border-primary-green hover:text-primary-green'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
                {e2.identity_type && <p className="mt-1 text-xs text-red-600">{e2.identity_type}</p>}
              </div>

              {/* Identity number */}
              <Field label={`${s2.identity_type} Number`} error={e2.identity_number} icon={Shield}>
                <input
                  type="text"
                  placeholder={s2.identity_type === 'NIN' ? 'Enter your 11-digit NIN' : `Enter your ${s2.identity_type} number`}
                  value={s2.identity_number}
                  onChange={e => setS2(p => ({ ...p, identity_number: e.target.value }))}
                  className={inputCls(!!e2.identity_number)}
                />
              </Field>

              {/* Passport upload */}
              <Field label="Passport Photo Upload" error={e2.profile_photo_url} icon={Camera}>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    await uploadPassportPhoto(file);
                  }}
                  className={`block w-full pl-10 pr-3 py-3 border rounded-xl focus:outline-none focus:ring-2 transition-all text-sm ${
                    e2.profile_photo_url
                      ? 'border-red-300 focus:ring-red-400 bg-red-50'
                      : 'border-gray-200 focus:ring-primary-green focus:border-primary-green bg-white'
                  }`}
                />
              </Field>
              {uploadingPassport && (
                <p className="text-xs text-gray-500 flex items-center gap-1">
                  <Loader2 className="h-3 w-3 animate-spin" /> Uploading passport photo...
                </p>
              )}
              {!!s2.profile_photo_url && !uploadingPassport && (
                <p className="text-xs text-emerald-700">Passport uploaded successfully.</p>
              )}

              <div className="flex gap-3 pt-2">
                <button
                  onClick={() => setStep(1)}
                  className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-bold text-sm text-gray-600 bg-gray-100 hover:bg-gray-200 transition-all"
                >
                  <ChevronLeft className="h-4 w-4" /> Back
                </button>
                <button
                  onClick={submitStep2}
                  disabled={submitting}
                  className="flex-[2] flex justify-center items-center gap-2 py-3 rounded-xl font-bold text-sm text-white bg-primary-green hover:bg-primary-green-hover shadow-lg shadow-primary-green/20 transition-all disabled:opacity-60"
                >
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Save & Continue <ChevronRight className="h-4 w-4" /></>}
                </button>
              </div>
            </div>
          )}

          {/* ══════════════════════════════════════════════════════════════
              STEP 3 — Farm Details
          ══════════════════════════════════════════════════════════════ */}
          {step === 3 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">Farm Information</h2>
                <p className="text-xs text-gray-500 mt-0.5">Register your primary groundnut farm in the national agricultural ledger</p>
              </div>

              <Field label="Farm Name" error={e3.farm_name} icon={Tractor}>
                <input
                  type="text"
                  placeholder="e.g. Makarfi North Groundnut Farm"
                  value={s3.farm_name}
                  onChange={e => setS3(p => ({ ...p, farm_name: e.target.value }))}
                  className={inputCls(!!e3.farm_name)}
                />
              </Field>

              <div className="grid grid-cols-2 gap-4">
                <Field label="Farm Size (Hectares)" error={e3.size_hectares} icon={MapPin}>
                  <input
                    type="number"
                    min="0.1" step="0.1"
                    placeholder="e.g. 15.5"
                    value={s3.size_hectares}
                    onChange={e => setS3(p => ({ ...p, size_hectares: e.target.value }))}
                    className={inputCls(!!e3.size_hectares)}
                  />
                </Field>
                <Field label="Crop Variety" error={e3.crop_variety} icon={Wheat}>
                  <input
                    type="text"
                    placeholder="e.g. Samnut 24"
                    value={s3.crop_variety}
                    onChange={e => setS3(p => ({ ...p, crop_variety: e.target.value }))}
                    className={inputCls(!!e3.crop_variety)}
                  />
                </Field>
              </div>

              <div className="bg-blue-50 rounded-xl p-4 border border-blue-100">
                <p className="text-xs font-bold text-blue-700 mb-3 flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5" /> GPS Coordinates <span className="font-normal text-blue-500">(optional but recommended)</span>
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Latitude" icon={MapPin}>
                    <input
                      type="number" step="any"
                      placeholder="e.g. 11.1541"
                      value={s3.latitude}
                      onChange={e => setS3(p => ({ ...p, latitude: e.target.value }))}
                      className={inputCls(false)}
                    />
                  </Field>
                  <Field label="Longitude" icon={MapPin}>
                    <input
                      type="number" step="any"
                      placeholder="e.g. 7.7193"
                      value={s3.longitude}
                      onChange={e => setS3(p => ({ ...p, longitude: e.target.value }))}
                      className={inputCls(false)}
                    />
                  </Field>
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button onClick={() => setStep(2)}
                  className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-bold text-sm text-gray-600 bg-gray-100 hover:bg-gray-200 transition-all">
                  <ChevronLeft className="h-4 w-4" /> Back
                </button>
                <button onClick={submitStep3} disabled={submitting}
                  className="flex-[2] flex justify-center items-center gap-2 py-3 rounded-xl font-bold text-sm text-white bg-primary-green hover:bg-primary-green-hover shadow-lg shadow-primary-green/20 transition-all disabled:opacity-60">
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Save Farm Data <ChevronRight className="h-4 w-4" /></>}
                </button>
              </div>
            </div>
          )}

          {/* ══════════════════════════════════════════════════════════════
              STEP 4 — Production History (optional)
          ══════════════════════════════════════════════════════════════ */}
          {step === 4 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">Previous Yield History</h2>
                <p className="text-xs text-gray-500 mt-0.5">Help us understand your groundnut production track record</p>
              </div>

              <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-amber-800">This step is optional</p>
                  <p className="text-xs text-amber-600 mt-0.5">You can skip and add production records later from your dashboard</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSkipStep4(!skipStep4)}
                  className={`ml-4 px-4 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                    skipStep4
                      ? 'bg-amber-500 text-white border-amber-500'
                      : 'border-amber-400 text-amber-700 hover:bg-amber-100'
                  }`}
                >
                  {skipStep4 ? '✓ Skipping' : 'Skip Step'}
                </button>
              </div>

              {!skipStep4 && (
                <>
                  <Field label="Harvest Year" icon={BarChart3}>
                    <input
                      type="number"
                      min="2000" max={new Date().getFullYear()}
                      value={s4.year}
                      onChange={e => setS4(p => ({ ...p, year: e.target.value }))}
                      className={inputCls(false)}
                    />
                  </Field>
                  <div className="grid grid-cols-2 gap-4">
                    <Field label="Bags Harvested" icon={Wheat}>
                      <input
                        type="number" min="0"
                        placeholder="e.g. 120"
                        value={s4.bags_harvested}
                        onChange={e => setS4(p => ({ ...p, bags_harvested: e.target.value }))}
                        className={inputCls(false)}
                      />
                    </Field>
                    <Field label="Yield Weight (KG)" icon={BarChart3}>
                      <input
                        type="number" min="0" step="0.1"
                        placeholder="e.g. 6000"
                        value={s4.yield_kg}
                        onChange={e => setS4(p => ({ ...p, yield_kg: e.target.value }))}
                        className={inputCls(false)}
                      />
                    </Field>
                  </div>
                </>
              )}

              <div className="flex gap-3 pt-2">
                <button onClick={() => setStep(3)}
                  className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-bold text-sm text-gray-600 bg-gray-100 hover:bg-gray-200 transition-all">
                  <ChevronLeft className="h-4 w-4" /> Back
                </button>
                <button onClick={submitStep4} disabled={submitting}
                  className="flex-[2] flex justify-center items-center gap-2 py-3 rounded-xl font-bold text-sm text-white bg-primary-green hover:bg-primary-green-hover shadow-lg shadow-primary-green/20 transition-all disabled:opacity-60">
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <>{skipStep4 ? 'Skip to Payment' : 'Save & Continue'} <ChevronRight className="h-4 w-4" /></>}
                </button>
              </div>
            </div>
          )}

          {/* ══════════════════════════════════════════════════════════════
              STEP 5 — Payment
          ══════════════════════════════════════════════════════════════ */}
          {step === 5 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">Registration Payment</h2>
                <p className="text-xs text-gray-500 mt-0.5">Complete your registration fee transfer and submit proof below</p>
              </div>

              {/* Bank details card */}
              <div className="bg-gradient-to-br from-primary-green to-emerald-700 rounded-2xl p-5 text-white shadow-lg">
                <div className="flex items-center gap-2 mb-4 opacity-80">
                  <CreditCard className="h-4 w-4" />
                  <span className="text-xs font-bold uppercase tracking-wider">Transfer to this Account</span>
                </div>
                <div className="space-y-3">
                  <div className="flex justify-between items-start">
                    <span className="text-xs text-white/60">Bank</span>
                    <span className="text-sm font-bold text-right max-w-[60%]">{settings?.bank_name || '—'}</span>
                  </div>
                  <div className="flex justify-between items-start">
                    <span className="text-xs text-white/60">Account Name</span>
                    <span className="text-sm font-bold text-right max-w-[60%]">{settings?.account_name || '—'}</span>
                  </div>
                  <div className="border-t border-white/20 pt-3 flex justify-between items-center">
                    <span className="text-xs text-white/60">Account Number</span>
                    <span className="text-2xl font-extrabold font-mono text-secondary-gold tracking-widest">
                      {settings?.account_number || '—'}
                    </span>
                  </div>
                  <div className="bg-white/10 rounded-xl px-4 py-2 flex justify-between items-center">
                    <span className="text-xs text-white/70 font-semibold">Registration Fee</span>
                    <span className="text-lg font-extrabold text-secondary-gold">
                      ₦{settings?.registration_fee ? Number(settings.registration_fee).toLocaleString() : '5,000'}.00
                    </span>
                  </div>
                </div>
              </div>

              <div className="bg-blue-50 rounded-xl px-4 py-3 border border-blue-100">
                <p className="text-xs text-blue-700">
                  <strong>How to submit:</strong> Transfer the exact amount above to the account, then enter your full name or bank transaction reference as proof below.
                </p>
              </div>

              {/* Transaction reference */}
              <Field label="Payment Proof Input (Full Name or Transaction Reference)" error={e5.payment_reference} icon={CreditCard}>
                <input
                  type="text"
                  placeholder="e.g. Aisha Musa or TXN240519ABCD1234"
                  value={s5.payment_reference}
                  onChange={e => setS5(p => ({ ...p, payment_reference: e.target.value }))}
                  className={inputCls(!!e5.payment_reference)}
                />
              </Field>

              {/* Receipt description */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Receipt / Transfer Details
                </label>
                <textarea
                  rows={3}
                  placeholder="Optional extra details: screenshot URL, bank email text, or payment narration"
                  value={s5.uploaded_receipt}
                  onChange={e => setS5(p => ({ ...p, uploaded_receipt: e.target.value }))}
                  className={`block w-full px-4 py-3 border rounded-xl focus:outline-none focus:ring-2 transition-all text-sm resize-none ${
                    e5.uploaded_receipt
                      ? 'border-red-300 focus:ring-red-400 bg-red-50'
                      : 'border-gray-200 focus:ring-primary-green focus:border-primary-green bg-white'
                  }`}
                />
                {e5.uploaded_receipt && (
                  <p className="mt-1 text-xs text-red-600 flex items-center gap-1">
                    <AlertCircle className="h-3 w-3" />{e5.uploaded_receipt}
                  </p>
                )}
              </div>

              <div className="flex gap-3 pt-2">
                <button onClick={() => setStep(4)}
                  className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-bold text-sm text-gray-600 bg-gray-100 hover:bg-gray-200 transition-all">
                  <ChevronLeft className="h-4 w-4" /> Back
                </button>
                <button onClick={submitStep5} disabled={submitting}
                  className="flex-[2] flex justify-center items-center gap-2 py-3.5 rounded-xl font-bold text-sm text-white bg-primary-green hover:bg-primary-green-hover shadow-lg shadow-primary-green/20 transition-all disabled:opacity-60">
                  {submitting
                    ? <><Loader2 className="h-4 w-4 animate-spin" /> Submitting...</>
                    : <><CheckCircle2 className="h-4 w-4" /> Submit Payment Proof</>
                  }
                </button>
              </div>
            </div>
          )}

        </div>

        {/* Footer note */}
        <p className="text-center text-xs text-gray-400 mt-6">
          National Groundnut Intelligence Platform · Secure Registration Portal
        </p>
      </div>
    </div>
  );
}
