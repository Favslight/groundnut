'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '../../../store/authStore';
import { useSettingsStore } from '../../../store/settingsStore';
import { api } from '../../../lib/api';
import Link from 'next/link';
import {
  Sprout,
  User as UserIcon,
  Shield,
  ShieldCheck,
  ShieldAlert,
  CreditCard,
  Plus,
  MapPin,
  TrendingUp,
  Award,
  Layers,
  Sparkles,
  LogOut,
  Map,
  BadgeAlert,
  Loader2,
  Calendar,
  DollarSign
} from 'lucide-react';

interface StateObj {
  id: number;
  name: string;
  code: string;
}

interface LgaObj {
  id: number;
  name: string;
}

interface FarmObj {
  id: string;
  farm_name: string;
  size_hectares: number;
  latitude: number | null;
  longitude: number | null;
  crop_variety: string;
  created_at: string;
}

interface ProductionObj {
  id: string;
  year: number;
  bags_harvested: number;
  yield_kg: number;
}

export default function FarmerPortalDashboard() {
  const router = useRouter();
  const { user, logout, updateFarmerProfile, fetchProfile } = useAuthStore();
  const { settings, fetchSettings } = useSettingsStore();

  const [activeTab, setActiveTab] = useState<'overview' | 'profile' | 'payment' | 'farms' | 'yields'>('overview');

  // Metadata states
  const [states, setStates] = useState<StateObj[]>([]);
  const [lgas, setLgas] = useState<LgaObj[]>([]);
  const [selectedStateId, setSelectedStateId] = useState<number | ''>('');
  const [selectedLgaId, setSelectedLgaId] = useState<number | ''>('');

  // Form states
  const [identityType, setIdentityType] = useState<string>('NIN');
  const [identityNumber, setIdentityNumber] = useState<string>('');
  const [profilePhotoUrl, setProfilePhotoUrl] = useState<string>('');
  const [uploadingPassport, setUploadingPassport] = useState(false);
  const [profileSuccessMsg, setProfileSuccessMsg] = useState<string | null>(null);
  const [profileErrorMsg, setProfileErrorMsg] = useState<string | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  // Payment states
  const [paymentRef, setPaymentRef] = useState<string>('');
  const [paymentReceipt, setPaymentReceipt] = useState<string>('');
  const [paymentAmount, setPaymentAmount] = useState<number>(0);
  const [paymentSuccessMsg, setPaymentSuccessMsg] = useState<string | null>(null);
  const [paymentErrorMsg, setPaymentErrorMsg] = useState<string | null>(null);
  const [paymentLoading, setPaymentLoading] = useState(false);

  // Farm states
  const [farms, setFarms] = useState<FarmObj[]>([]);
  const [farmName, setFarmName] = useState<string>('');
  const [farmSize, setFarmSize] = useState<number>(0);
  const [farmLat, setFarmLat] = useState<number>(0);
  const [farmLng, setFarmLng] = useState<number>(0);
  const [cropVariety, setCropVariety] = useState<string>('Samnut 24');
  const [farmSuccessMsg, setFarmSuccessMsg] = useState<string | null>(null);
  const [farmErrorMsg, setFarmErrorMsg] = useState<string | null>(null);
  const [farmLoading, setFarmLoading] = useState(false);

  // Production states
  const [yields, setYields] = useState<ProductionObj[]>([]);
  const [yieldYear, setYieldYear] = useState<number>(new Date().getFullYear());
  const [bagsHarvested, setBagsHarvested] = useState<number>(0);
  const [yieldKg, setYieldKg] = useState<number>(0);
  const [yieldSuccessMsg, setYieldSuccessMsg] = useState<string | null>(null);
  const [yieldErrorMsg, setYieldErrorMsg] = useState<string | null>(null);
  const [yieldLoading, setYieldLoading] = useState(false);

  useEffect(() => {
    // Reroute if not logged in or not a farmer
    if (!user) {
      router.push('/auth/login');
      return;
    }
    if (user.role !== 'FARMER') {
      router.push('/admin/dashboard');
      return;
    }

    // Load initial data
    loadStates();
    loadFarms();
    loadYields();
    fetchSettings();
  }, [user]);

  // Set default payment amount based on settings fee
  useEffect(() => {
    if (settings) {
      setPaymentAmount(Number(settings.registration_fee));
    }
  }, [settings]);

  // Fetch states
  const loadStates = async () => {
    try {
      const res = await api.get('/api/farmers/states');
      setStates(res.data);
    } catch (err) {
      console.error('Failed to load states', err);
    }
  };

  // Load LGAs when state changes
  useEffect(() => {
    if (selectedStateId) {
      loadLgas(selectedStateId);
    } else {
      setLgas([]);
    }
  }, [selectedStateId]);

  const loadLgas = async (stateId: number) => {
    try {
      const res = await api.get(`/api/farmers/states/${stateId}/lgas`);
      setLgas(res.data);
    } catch (err) {
      console.error('Failed to load LGAs', err);
    }
  };

  // Fetch farms list
  const loadFarms = async () => {
    try {
      const res = await api.get('/api/farmers/farms');
      setFarms(res.data);
    } catch (err) {
      console.error('Failed to load farms', err);
    }
  };

  // Fetch production yields list
  const loadYields = async () => {
    try {
      const res = await api.get('/api/farmers/production');
      setYields(res.data);
    } catch (err) {
      console.error('Failed to load yields', err);
    }
  };

  const uploadPassportPhoto = async (file: File) => {
    setProfileErrorMsg(null);
    setUploadingPassport(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await api.post('/api/farmers/upload-passport', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      const uploadedUrl = typeof res.data?.url === 'string' ? res.data.url : '';
      const normalizedUrl = uploadedUrl.startsWith('/')
        ? `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}${uploadedUrl}`
        : uploadedUrl;

      setProfilePhotoUrl(normalizedUrl);
    } catch (err: any) {
      setProfileErrorMsg(err.response?.data?.message || 'Failed to upload passport photo.');
    } finally {
      setUploadingPassport(false);
    }
  };

  // Profile completion submit
  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSuccessMsg(null);
    setProfileErrorMsg(null);

    if (!selectedStateId || !selectedLgaId) {
      setProfileErrorMsg('Please select both your producing State and Local Government Area (LGA)');
      return;
    }

    if (!identityNumber.trim()) {
      setProfileErrorMsg(`Please enter your ${identityType} number.`);
      return;
    }

    if (!profilePhotoUrl.trim()) {
      setProfileErrorMsg('Please upload your passport photo.');
      return;
    }

    setProfileLoading(true);
    try {
      await updateFarmerProfile({
        state_id: Number(selectedStateId),
        lga_id: Number(selectedLgaId),
        identity_type: identityType,
        identity_number: identityNumber.trim(),
        profile_photo_url: profilePhotoUrl.trim(),
      });
      setProfileSuccessMsg('Registry metadata and address updated successfully!');
      fetchProfile(); // Refresh current session info
    } catch (err: any) {
      setProfileErrorMsg(err || 'Failed to update registry profile details.');
    } finally {
      setProfileLoading(false);
    }
  };

  // Payment upload submit
  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPaymentSuccessMsg(null);
    setPaymentErrorMsg(null);

    if (!paymentRef.trim() || !paymentReceipt.trim() || paymentAmount <= 0) {
      setPaymentErrorMsg('Please fill in bank reference string, payment verification receipt detail, and fee amount.');
      return;
    }

    setPaymentLoading(true);
    try {
      await api.post('/api/payments/upload', {
        payment_reference: paymentRef,
        uploaded_receipt: paymentReceipt,
        amount: Number(paymentAmount),
      });
      setPaymentSuccessMsg('Proof of payment uploaded successfully. The administrative audit panel has been notified!');
      setPaymentRef('');
      setPaymentReceipt('');
      fetchProfile();
    } catch (err: any) {
      setPaymentErrorMsg(err.response?.data?.message || 'Failed to upload proof of payment.');
    } finally {
      setPaymentLoading(false);
    }
  };

  // Farm logging submit
  const handleFarmSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFarmSuccessMsg(null);
    setFarmErrorMsg(null);

    if (!farmName.trim() || farmSize <= 0) {
      setFarmErrorMsg('Please specify a descriptive farm name and acreage size in Hectares.');
      return;
    }

    setFarmLoading(true);
    try {
      await api.post('/api/farmers/farms', {
        farm_name: farmName,
        size_hectares: Number(farmSize),
        latitude: farmLat ? Number(farmLat) : undefined,
        longitude: farmLng ? Number(farmLng) : undefined,
        crop_variety: cropVariety,
      });
      setFarmSuccessMsg('Farm acreage mapped and indexed on registry!');
      setFarmName('');
      setFarmSize(0);
      setFarmLat(0);
      setFarmLng(0);
      loadFarms();
    } catch (err: any) {
      setFarmErrorMsg(err.response?.data?.message || 'Failed to save farm record.');
    } finally {
      setFarmLoading(false);
    }
  };

  // Yield production history submit
  const handleYieldSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setYieldSuccessMsg(null);
    setYieldErrorMsg(null);

    if (!yieldYear || bagsHarvested < 0 || yieldKg < 0) {
      setYieldErrorMsg('Please complete bags harvested and crop weight index metrics.');
      return;
    }

    setYieldLoading(true);
    try {
      await api.post('/api/farmers/production', {
        year: Number(yieldYear),
        bags_harvested: Number(bagsHarvested),
        yield_kg: Number(yieldKg),
      });
      setYieldSuccessMsg('Production output metrics synchronized successfully!');
      setBagsHarvested(0);
      setYieldKg(0);
      loadYields();
    } catch (err: any) {
      setYieldErrorMsg(err.response?.data?.message || 'Failed to save production yield.');
    } finally {
      setYieldLoading(false);
    }
  };

  // Helper status color mapping
  const statusDetails = {
    PENDING_PAYMENT: {
      label: 'Pending Registration Payment',
      color: 'bg-amber-50 border-amber-200 text-amber-800',
      desc: 'Please complete your address mapping and submit bank reference proof below.',
      icon: BadgeAlert,
    },
    PAYMENT_PENDING_APPROVAL: {
      label: 'Payment Pending Review',
      color: 'bg-blue-50 border-blue-200 text-blue-800',
      desc: 'Your payment verification receipt is currently queued in our manual audit ledger.',
      icon: Shield,
    },
    ACTIVE: {
      label: 'Verified Active Member',
      color: 'bg-emerald-50 border-emerald-200 text-emerald-800',
      desc: 'Congratulations! Your unique groundnut farmer identity is verified.',
      icon: ShieldCheck,
    },
    REJECTED: {
      label: 'Verification Rejected',
      color: 'bg-rose-50 border-rose-200 text-rose-800',
      desc: 'Your payment transfer was rejected. Please review administrative feedback and re-submit.',
      icon: ShieldAlert,
    },
  };

  const currentStatus = user?.farmer?.status || 'PENDING_PAYMENT';
  const statusConfig = statusDetails[currentStatus];
  const StatusIcon = statusConfig.icon;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row">
      
      {/* Sidebar Navigation */}
      <aside className="w-full md:w-64 bg-slate-900 text-white shrink-0 border-r border-slate-800 flex flex-col justify-between">
        <div>
          {/* Logo brand */}
          <div className="p-6 border-b border-slate-800 flex items-center gap-2">
            <div className="bg-primary-green p-1.5 rounded-lg text-secondary-gold shrink-0">
              <Sprout className="h-5 w-5" />
            </div>
            <div>
              <span className="font-extrabold text-sm block leading-none text-slate-100">National Groundnut</span>
              <span className="text-[10px] text-primary-green font-bold uppercase tracking-wider block mt-1">Farmer Portal</span>
            </div>
          </div>

          {/* User Session Detail */}
          <div className="p-4 border-b border-slate-800 bg-slate-950/40">
            <span className="text-[10px] text-gray-400 block uppercase tracking-wider font-bold">Logged In As</span>
            <span className="font-extrabold text-xs block text-slate-200 mt-1 truncate">{user?.full_name}</span>
            <span className="text-[9px] bg-secondary-gold text-white font-black px-1.5 py-0.5 rounded uppercase mt-2 inline-block">
              {currentStatus.replace(/_/g, ' ')}
            </span>
          </div>

          {/* Tabs Navlinks */}
          <nav className="p-4 space-y-1.5">
            <button
              onClick={() => setActiveTab('overview')}
              className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-all text-left ${
                activeTab === 'overview'
                  ? 'bg-primary-green text-white shadow-lg shadow-primary-green/10'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
              }`}
            >
              <Layers className="h-4 w-4" />
              Overview & Digital ID
            </button>

            <button
              onClick={() => setActiveTab('profile')}
              className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-all text-left ${
                activeTab === 'profile'
                  ? 'bg-primary-green text-white shadow-lg shadow-primary-green/10'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
              }`}
            >
              <UserIcon className="h-4 w-4" />
              Complete Registry Profile
            </button>

            {currentStatus === 'PENDING_PAYMENT' && (
              <button
                onClick={() => setActiveTab('payment')}
                className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-all text-left ${
                  activeTab === 'payment'
                    ? 'bg-primary-green text-white shadow-lg shadow-primary-green/10'
                    : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                }`}
              >
                <CreditCard className="h-4 w-4" />
                Registry Payment Setup
              </button>
            )}

            <button
              onClick={() => setActiveTab('farms')}
              className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-all text-left ${
                activeTab === 'farms'
                  ? 'bg-primary-green text-white shadow-lg shadow-primary-green/10'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
              }`}
            >
              <Map className="h-4 w-4" />
              Farms Mappings ({farms.length})
            </button>

            <button
              onClick={() => setActiveTab('yields')}
              className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-all text-left ${
                activeTab === 'yields'
                  ? 'bg-primary-green text-white shadow-lg shadow-primary-green/10'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
              }`}
            >
              <TrendingUp className="h-4 w-4" />
              Acreage Crop Yields
            </button>
          </nav>
        </div>

        {/* Log out footer */}
        <div className="p-4 border-t border-slate-800">
          <button
            onClick={logout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2.5 border border-slate-700 hover:bg-slate-800 hover:border-red-500 hover:text-red-500 rounded-xl text-xs font-bold transition-all"
          >
            <LogOut className="h-4 w-4" />
            Logout from Ledger
          </button>
        </div>
      </aside>

      {/* Main Content Pane */}
      <main className="flex-grow p-6 sm:p-10 overflow-y-auto max-w-5xl">
        
        {/* Verification Status Banner */}
        <div className={`mb-8 border rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm ${statusConfig.color}`}>
          <div className="flex items-start gap-3">
            <StatusIcon className="h-5 w-5 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-extrabold uppercase tracking-wide leading-none">{statusConfig.label}</h2>
              <p className="text-xs mt-1.5 opacity-90 leading-relaxed">{statusConfig.desc}</p>
            </div>
          </div>
          {currentStatus === 'PENDING_PAYMENT' && (
            <button
              onClick={() => setActiveTab('payment')}
              className="bg-amber-600 hover:bg-amber-700 text-white text-[10px] font-bold uppercase tracking-wider px-3.5 py-1.5 rounded-lg shrink-0 transition-colors shadow-sm"
            >
              Upload Transfer Proof
            </button>
          )}
        </div>

        {/* TAB 1: OVERVIEW TAB */}
        {activeTab === 'overview' && (
          <div className="space-y-8">
            
            {/* Identity Card Block */}
            <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm relative overflow-hidden">
              <div className="absolute top-0 right-0 w-[200px] h-[200px] bg-primary-green/5 rounded-full blur-3xl -z-10" />
              <div className="border-b border-gray-100 pb-4 mb-6">
                <span className="text-[10px] text-primary-green font-bold uppercase tracking-wider block">AGRICULTURAL ASSET CREDENTIAL</span>
                <h3 className="text-base font-extrabold text-slate-800 mt-1">National Groundnut Digital Identity</h3>
              </div>

              <div className="max-w-md bg-gradient-to-br from-slate-900 to-slate-950 text-white rounded-2xl p-6 border border-slate-800 relative shadow-xl">
                {/* Embedded flag badge & Sprout brand */}
                <div className="flex justify-between items-start mb-6">
                  <div className="flex items-center gap-1.5">
                    <Sprout className="h-5 w-5 text-secondary-gold" />
                    <span className="text-[10px] font-bold uppercase tracking-widest text-slate-300">NG Groundnut Registry</span>
                  </div>
                  <span className="bg-emerald-500 text-[8px] font-extrabold text-white px-2 py-0.5 rounded shadow-sm">
                    {currentStatus === 'ACTIVE' ? 'VERIFIED ACTIVE' : 'PENDING APPROVAL'}
                  </span>
                </div>

                <div className="flex gap-4 items-center mb-6">
                  <div className="h-16 w-16 bg-white/10 rounded-full flex items-center justify-center font-black text-white text-xl border border-white/20 uppercase">
                    {user?.full_name[0]}
                  </div>
                  <div>
                    <h4 className="font-extrabold text-base leading-none text-slate-100">{user?.full_name}</h4>
                    <span className="text-[9px] text-gray-400 block mt-1 uppercase tracking-wider font-mono">
                      State: {user?.farmer?.state_name || 'NOT ASSIGNED'} | LGA: {user?.farmer?.lga_name || 'NOT ASSIGNED'}
                    </span>
                    <div className="mt-2 text-[10px] font-bold text-gray-400">
                      ID Type: <span className="text-secondary-gold font-mono">{user?.farmer?.identity_type || 'NIN'}</span>
                    </div>
                  </div>
                </div>

                <div className="flex justify-between items-end border-t border-white/10 pt-4">
                  <div>
                    <span className="text-[8px] text-gray-400 block uppercase">Farmer Ledger Number</span>
                    <span className="font-mono text-xs text-secondary-gold font-extrabold block mt-0.5 tracking-wider">
                      {user?.farmer?.farmer_id || 'GNF-PENDING-XXXXXX'}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-[8px] text-gray-400 block uppercase">Registry Seeded</span>
                    <span className="font-mono text-[9px] text-slate-300 block mt-0.5">
                      {user?.farmer?.created_at ? new Date(user.farmer.created_at).toLocaleDateString() : '2026'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Quick Metrics Statistics */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-white p-5 border border-gray-100 rounded-2xl shadow-sm">
                <span className="text-[10px] text-gray-400 font-bold block uppercase tracking-wider">Mapped Farm Area</span>
                <span className="text-2xl font-black text-slate-800 block mt-1">
                  {farms.reduce((acc, curr) => acc + Number(curr.size_hectares), 0).toFixed(1)} Hectares
                </span>
                <span className="text-[9px] text-gray-400 block mt-1">Combined size across all logged maps</span>
              </div>
              <div className="bg-white p-5 border border-gray-100 rounded-2xl shadow-sm">
                <span className="text-[10px] text-gray-400 font-bold block uppercase tracking-wider">Historical Bag Yield</span>
                <span className="text-2xl font-black text-slate-800 block mt-1">
                  {yields.reduce((acc, curr) => acc + curr.bags_harvested, 0)} Bags
                </span>
                <span className="text-[9px] text-gray-400 block mt-1">Aggregated year logs from dynamic registry</span>
              </div>
              <div className="bg-white p-5 border border-gray-100 rounded-2xl shadow-sm">
                <span className="text-[10px] text-gray-400 font-bold block uppercase tracking-wider">Fintech Grants Entitlement</span>
                <span className="text-2xl font-black text-primary-green block mt-1">
                  {currentStatus === 'ACTIVE' ? '₦150,000 / Hectare' : '₦0.00 (PENDING)'}
                </span>
                <span className="text-[9px] text-gray-400 block mt-1">Access status for credit subsidy packages</span>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: PROFILE TAB */}
        {activeTab === 'profile' && (
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-gray-100 shadow-sm text-left">
            <div className="border-b border-gray-100 pb-4 mb-6">
              <h3 className="text-lg font-bold text-slate-800">Registry Address & Identity Details</h3>
              <p className="text-xs text-gray-400">Complete location mapping to generate GNF UNIQUE Farmer ID</p>
            </div>

            {profileSuccessMsg && (
              <div className="mb-6 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs px-4 py-3 rounded-xl">
                {profileSuccessMsg}
              </div>
            )}
            {profileErrorMsg && (
              <div className="mb-6 bg-red-50 border border-red-200 text-red-800 text-xs px-4 py-3 rounded-xl">
                {profileErrorMsg}
              </div>
            )}

            <form onSubmit={handleProfileSubmit} className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                
                {/* State Select Dropdown */}
                <div>
                  <label htmlFor="state_id" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                    Agricultural State
                  </label>
                  <select
                    id="state_id"
                    value={selectedStateId}
                    onChange={(e) => {
                      setSelectedStateId(e.target.value ? Number(e.target.value) : '');
                      setSelectedLgaId('');
                    }}
                    className="block w-full border border-gray-300 rounded-xl px-3 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-green bg-white"
                  >
                    <option value="">Select State</option>
                    {states.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.name} ({st.code})
                      </option>
                    ))}
                  </select>
                </div>

                {/* LGA Select Dropdown */}
                <div>
                  <label htmlFor="lga_id" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                    Local Government Area (LGA)
                  </label>
                  <select
                    id="lga_id"
                    value={selectedLgaId}
                    onChange={(e) => setSelectedLgaId(e.target.value ? Number(e.target.value) : '')}
                    disabled={!selectedStateId}
                    className="block w-full border border-gray-300 rounded-xl px-3 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-green bg-white disabled:bg-gray-100 disabled:text-gray-400"
                  >
                    <option value="">Select LGA</option>
                    {lgas.map((lga) => (
                      <option key={lga.id} value={lga.id}>
                        {lga.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Identity Document Selector */}
                <div>
                  <label htmlFor="identity_type" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                    Identity Document Type
                  </label>
                  <select
                    id="identity_type"
                    value={identityType}
                    onChange={(e) => setIdentityType(e.target.value)}
                    className="block w-full border border-gray-300 rounded-xl px-3 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-green bg-white"
                  >
                    <option value="NIN">National Identification Number (NIN)</option>
                    <option value="BVN">Bank Verification Number (BVN)</option>
                    <option value="Voter Card">Permanent Voter Card (PVC)</option>
                  </select>
                </div>

                {/* Identity number */}
                <div>
                  <label htmlFor="identity_number" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                    {identityType} Number
                  </label>
                  <input
                    id="identity_number"
                    type="text"
                    placeholder={identityType === 'NIN' ? 'Enter your 11-digit NIN' : `Enter your ${identityType} number`}
                    value={identityNumber}
                    onChange={(e) => setIdentityNumber(e.target.value)}
                    className="block w-full border border-gray-300 rounded-xl px-3 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-green"
                  />
                </div>

                {/* Passport photo upload */}
                <div>
                  <label htmlFor="profile_photo" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                    Passport Photo Upload
                  </label>
                  <input
                    id="profile_photo"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      await uploadPassportPhoto(file);
                    }}
                    className="block w-full border border-gray-300 rounded-xl px-3 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-green"
                  />
                  {uploadingPassport && (
                    <p className="text-[10px] text-gray-500 mt-2">Uploading passport photo...</p>
                  )}
                  {!uploadingPassport && !!profilePhotoUrl && (
                    <p className="text-[10px] text-emerald-700 mt-2">Passport uploaded successfully.</p>
                  )}
                </div>
              </div>

              <div className="pt-4">
                <button
                  type="submit"
                  disabled={profileLoading}
                  className="inline-flex justify-center items-center py-3 px-6 border border-transparent rounded-xl shadow-md text-xs font-bold text-white bg-primary-green hover:bg-primary-green-hover transition-colors disabled:opacity-50"
                >
                  {profileLoading ? (
                    <>
                      <Loader2 className="animate-spin -ml-1 mr-2 h-4 w-4" />
                      Synchronizing ledger details...
                    </>
                  ) : (
                    'Submit Address & ID details'
                  )}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* TAB 3: PAYMENT TAB */}
        {activeTab === 'payment' && currentStatus === 'PENDING_PAYMENT' && (
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-gray-100 shadow-sm text-left">
            <div className="border-b border-gray-100 pb-4 mb-6">
              <h3 className="text-lg font-bold text-slate-800">Registry Manual Bank Transfer Proof</h3>
              <p className="text-xs text-gray-400">Submit transaction receipt reference matching settings fee requirements</p>
            </div>

            {paymentSuccessMsg && (
              <div className="mb-6 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs px-4 py-3 rounded-xl">
                {paymentSuccessMsg}
              </div>
            )}
            {paymentErrorMsg && (
              <div className="mb-6 bg-red-50 border border-red-200 text-red-800 text-xs px-4 py-3 rounded-xl">
                {paymentErrorMsg}
              </div>
            )}

            {/* Instruction Bank details Card */}
            <div className="mb-8 bg-slate-900 text-white rounded-2xl p-6 border border-slate-800 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-[150px] h-[150px] bg-secondary-gold/5 rounded-full blur-2xl -z-10" />
              <span className="text-[8px] bg-secondary-gold text-white font-black px-2 py-0.5 rounded tracking-wide mb-3 inline-block">
                OFFICIAL BANK DESTINATION DETAILS
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 text-sm">
                <div>
                  <span className="text-[10px] text-gray-400 block uppercase">Bank Name</span>
                  <span className="font-extrabold block text-slate-100 mt-0.5">{settings?.bank_name}</span>
                </div>
                <div>
                  <span className="text-[10px] text-gray-400 block uppercase">Account Name</span>
                  <span className="font-extrabold block text-slate-100 mt-0.5 truncate">{settings?.account_name}</span>
                </div>
                <div>
                  <span className="text-[10px] text-gray-400 block uppercase">Account Number</span>
                  <span className="font-extrabold font-mono text-secondary-gold block mt-0.5">{settings?.account_number}</span>
                </div>
              </div>
              <div className="mt-4 pt-4 border-t border-white/5 flex justify-between items-center text-xs">
                <span className="text-gray-400">Required Membership Fee:</span>
                <span className="font-black text-secondary-gold text-sm font-mono">
                  ₦{settings?.registration_fee ? Number(settings.registration_fee).toLocaleString() : '5,000'}.00
                </span>
              </div>
            </div>

            <form onSubmit={handlePaymentSubmit} className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                <div>
                  <label htmlFor="payment_ref" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                    Bank Transfer Reference / Session ID
                  </label>
                  <input
                    id="payment_ref"
                    type="text"
                    placeholder="e.g. TXN-1029384756"
                    value={paymentRef}
                    onChange={(e) => setPaymentRef(e.target.value)}
                    className="block w-full border border-gray-300 rounded-xl px-3 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-green"
                  />
                </div>

                <div>
                  <label htmlFor="receipt" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                    Receipt String / Full Transfer Name
                  </label>
                  <input
                    id="receipt"
                    type="text"
                    placeholder="e.g. Usman Ibrahim Transfer Reference"
                    value={paymentReceipt}
                    onChange={(e) => setPaymentReceipt(e.target.value)}
                    className="block w-full border border-gray-300 rounded-xl px-3 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-green"
                  />
                </div>

                <div>
                  <label htmlFor="amount" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                    Amount Transferred (₦)
                  </label>
                  <input
                    id="amount"
                    type="number"
                    value={paymentAmount}
                    onChange={(e) => setPaymentAmount(Number(e.target.value))}
                    className="block w-full border border-gray-300 rounded-xl px-3 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-green font-mono"
                  />
                </div>
              </div>

              <div className="pt-4">
                <button
                  type="submit"
                  disabled={paymentLoading}
                  className="inline-flex justify-center items-center py-3 px-6 border border-transparent rounded-xl shadow-md text-xs font-bold text-white bg-primary-green hover:bg-primary-green-hover transition-colors disabled:opacity-50"
                >
                  {paymentLoading ? (
                    <>
                      <Loader2 className="animate-spin -ml-1 mr-2 h-4 w-4" />
                      Queuing verification in ledgers...
                    </>
                  ) : (
                    'Upload manual payment reference'
                  )}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* TAB 4: FARMS TAB */}
        {activeTab === 'farms' && (
          <div className="space-y-8 text-left">
            
            {/* Add farm panel */}
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-gray-100 shadow-sm">
              <div className="border-b border-gray-100 pb-4 mb-6">
                <h3 className="text-lg font-bold text-slate-800">Map & Onboard Farm Acreage</h3>
                <p className="text-xs text-gray-400">Map exact hectares and crop varieties into the soil ledger</p>
              </div>

              {farmSuccessMsg && (
                <div className="mb-6 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs px-4 py-3 rounded-xl">
                  {farmSuccessMsg}
                </div>
              )}
              {farmErrorMsg && (
                <div className="mb-6 bg-red-50 border border-red-200 text-red-800 text-xs px-4 py-3 rounded-xl">
                  {farmErrorMsg}
                </div>
              )}

              <form onSubmit={handleFarmSubmit} className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                  <div>
                    <label htmlFor="farm_name" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                      Descriptive Farm Name
                    </label>
                    <input
                      id="farm_name"
                      type="text"
                      placeholder="e.g. Makarfi North Acreage"
                      value={farmName}
                      onChange={(e) => setFarmName(e.target.value)}
                      className="block w-full border border-gray-300 rounded-xl px-3 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-green"
                    />
                  </div>

                  <div>
                    <label htmlFor="farm_size" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                      Size in Hectares (HA)
                    </label>
                    <input
                      id="farm_size"
                      type="number"
                      step="0.1"
                      placeholder="e.g. 12.5"
                      value={farmSize || ''}
                      onChange={(e) => setFarmSize(Number(e.target.value))}
                      className="block w-full border border-gray-300 rounded-xl px-3 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-green font-mono"
                    />
                  </div>

                  <div>
                    <label htmlFor="variety" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                      Crop Variety Cultivated
                    </label>
                    <select
                      id="variety"
                      value={cropVariety}
                      onChange={(e) => setCropVariety(e.target.value)}
                      className="block w-full border border-gray-300 rounded-xl px-3 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-green bg-white"
                    >
                      <option value="Samnut 24">Samnut 24 (Drought-resistant)</option>
                      <option value="Samnut 26">Samnut 26 (High oil yield)</option>
                      <option value="Samnut 28">Samnut 28 (Irrigated high-yield)</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="lat" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                      Latitude Coordinates
                    </label>
                    <input
                      id="lat"
                      type="number"
                      step="0.000001"
                      placeholder="e.g. 11.234567"
                      value={farmLat || ''}
                      onChange={(e) => setFarmLat(Number(e.target.value))}
                      className="block w-full border border-gray-300 rounded-xl px-3 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-green font-mono"
                    />
                  </div>

                  <div>
                    <label htmlFor="lng" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                      Longitude Coordinates
                    </label>
                    <input
                      id="lng"
                      type="number"
                      step="0.000001"
                      placeholder="e.g. 7.543210"
                      value={farmLng || ''}
                      onChange={(e) => setFarmLng(Number(e.target.value))}
                      className="block w-full border border-gray-300 rounded-xl px-3 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-green font-mono"
                    />
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={farmLoading}
                    className="inline-flex justify-center items-center py-3 px-6 border border-transparent rounded-xl shadow-md text-xs font-bold text-white bg-primary-green hover:bg-primary-green-hover transition-colors disabled:opacity-50"
                  >
                    {farmLoading ? (
                      <>
                        <Loader2 className="animate-spin -ml-1 mr-2 h-4 w-4" />
                        Logging farm boundary...
                      </>
                    ) : (
                      'Map Farm Acreage'
                    )}
                  </button>
                </div>
              </form>
            </div>

            {/* Farms Grid List */}
            <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm">
              <div className="border-b border-gray-100 pb-4 mb-6">
                <h3 className="text-base font-extrabold text-slate-800">My Registered Arable Farms</h3>
              </div>

              {farms.length === 0 ? (
                <div className="text-center py-10 bg-slate-50 rounded-2xl border border-gray-100">
                  <MapPin className="h-10 w-10 text-gray-300 mx-auto mb-2" />
                  <p className="text-xs text-gray-500 font-bold">No farm mappings logged in registry yet</p>
                  <p className="text-[10px] text-gray-400 mt-1">Complete your profile and add farm maps above</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200 text-xs">
                    <thead>
                      <tr className="bg-slate-50 font-bold text-slate-500 uppercase tracking-wider text-left">
                        <th className="px-6 py-4 rounded-l-xl">Farm Name</th>
                        <th className="px-6 py-4">Size (Hectares)</th>
                        <th className="px-6 py-4">Crop Variety</th>
                        <th className="px-6 py-4">Coordinates (Lat, Lng)</th>
                        <th className="px-6 py-4 rounded-r-xl">Date Mapped</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {farms.map((fm) => (
                        <tr key={fm.id} className="hover:bg-slate-50/50 transition-colors">
                          <td className="px-6 py-4 font-extrabold text-slate-800">{fm.farm_name}</td>
                          <td className="px-6 py-4 font-mono font-bold text-slate-700">{fm.size_hectares} HA</td>
                          <td className="px-6 py-4">
                            <span className="bg-primary-green/5 text-primary-green border border-primary-green/10 font-bold px-2 py-0.5 rounded-full text-[10px]">
                              {fm.crop_variety}
                            </span>
                          </td>
                          <td className="px-6 py-4 font-mono text-gray-500">
                            {fm.latitude && fm.longitude ? `${fm.latitude}, ${fm.longitude}` : 'NO GIS FIXED'}
                          </td>
                          <td className="px-6 py-4 text-gray-400">
                            {new Date(fm.created_at).toLocaleDateString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 5: YIELDS TAB */}
        {activeTab === 'yields' && (
          <div className="space-y-8 text-left">
            
            {/* Add production yield history panel */}
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-gray-100 shadow-sm">
              <div className="border-b border-gray-100 pb-4 mb-6">
                <h3 className="text-lg font-bold text-slate-800">Report Seasonal Production Output</h3>
                <p className="text-xs text-gray-400">Report total bags and crop weights harvested to obtain federal yield grants</p>
              </div>

              {yieldSuccessMsg && (
                <div className="mb-6 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs px-4 py-3 rounded-xl">
                  {yieldSuccessMsg}
                </div>
              )}
              {yieldErrorMsg && (
                <div className="mb-6 bg-red-50 border border-red-200 text-red-800 text-xs px-4 py-3 rounded-xl">
                  {yieldErrorMsg}
                </div>
              )}

              <form onSubmit={handleYieldSubmit} className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                  <div>
                    <label htmlFor="year" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                      Harvest Season Year
                    </label>
                    <input
                      id="year"
                      type="number"
                      value={yieldYear}
                      onChange={(e) => setYieldYear(Number(e.target.value))}
                      className="block w-full border border-gray-300 rounded-xl px-3 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-green font-mono"
                    />
                  </div>

                  <div>
                    <label htmlFor="bags" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                      Total Bags Harvested
                    </label>
                    <input
                      id="bags"
                      type="number"
                      placeholder="e.g. 150"
                      value={bagsHarvested || ''}
                      onChange={(e) => setBagsHarvested(Number(e.target.value))}
                      className="block w-full border border-gray-300 rounded-xl px-3 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-green font-mono"
                    />
                  </div>

                  <div>
                    <label htmlFor="kg" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                      Equivalent Crop Weight (KG)
                    </label>
                    <input
                      id="kg"
                      type="number"
                      placeholder="e.g. 7500"
                      value={yieldKg || ''}
                      onChange={(e) => setYieldKg(Number(e.target.value))}
                      className="block w-full border border-gray-300 rounded-xl px-3 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-green font-mono"
                    />
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={yieldLoading}
                    className="inline-flex justify-center items-center py-3 px-6 border border-transparent rounded-xl shadow-md text-xs font-bold text-white bg-primary-green hover:bg-primary-green-hover transition-colors disabled:opacity-50"
                  >
                    {yieldLoading ? (
                      <>
                        <Loader2 className="animate-spin -ml-1 mr-2 h-4 w-4" />
                        Saving seasonal yield...
                      </>
                    ) : (
                      'Log Harvest Yield'
                    )}
                  </button>
                </div>
              </form>
            </div>

            {/* Seasonal yields list */}
            <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm">
              <div className="border-b border-gray-100 pb-4 mb-6">
                <h3 className="text-base font-extrabold text-slate-800">My Seasonal Yield Ledger History</h3>
              </div>

              {yields.length === 0 ? (
                <div className="text-center py-10 bg-slate-50 rounded-2xl border border-gray-100">
                  <TrendingUp className="h-10 w-10 text-gray-300 mx-auto mb-2" />
                  <p className="text-xs text-gray-500 font-bold">No yield history records found in registry</p>
                  <p className="text-[10px] text-gray-400 mt-1">Complete your profile and log production above</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200 text-xs">
                    <thead>
                      <tr className="bg-slate-50 font-bold text-slate-500 uppercase tracking-wider text-left">
                        <th className="px-6 py-4 rounded-l-xl">Harvest Season Year</th>
                        <th className="px-6 py-4">Bags Harvested</th>
                        <th className="px-6 py-4 rounded-r-xl">Yield Weight (KG)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {yields.map((yd) => (
                        <tr key={yd.id} className="hover:bg-slate-50/50 transition-colors">
                          <td className="px-6 py-4 font-mono font-bold text-slate-800">{yd.year}</td>
                          <td className="px-6 py-4 font-bold text-slate-700">{yd.bags_harvested} Bags</td>
                          <td className="px-6 py-4 font-mono font-bold text-slate-700">{Number(yd.yield_kg).toLocaleString()} KG</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

      </main>
    </div>
  );
}
