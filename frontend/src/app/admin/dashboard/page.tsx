'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '../../../store/authStore';
import { useSettingsStore } from '../../../store/settingsStore';
import { api } from '../../../lib/api';
import Link from 'next/link';
import {
  Sprout,
  Users,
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
  DollarSign,
  UploadCloud,
  FileSpreadsheet,
  Settings,
  History,
  Lock,
  RotateCcw,
  Trash2,
  Search,
  Check,
  X
} from 'lucide-react';

interface FarmerObj {
  id: string;
  user_id: string;
  farmer_id: string | null;
  state_id: number | null;
  lga_id: number | null;
  identity_type: string | null;
  identity_url: string | null;
  is_identity_verified: boolean;
  status: 'PENDING_PAYMENT' | 'PAYMENT_PENDING_APPROVAL' | 'ACTIVE' | 'REJECTED';
  created_at: string;
  full_name: string;
  phone_number: string;
  email: string | null;
  is_active: boolean;
  state_name: string | null;
  state_code: string | null;
  lga_name: string | null;
  farms_count: number;
  total_hectares: string | number;
}

interface PendingPaymentObj {
  id: string;
  farmer_id: string;
  payment_reference: string;
  uploaded_receipt: string;
  amount: string | number;
  status: string;
  created_at: string;
  farmer_name: string;
  farmer_phone: string;
  farmer_id_string?: string | null;
  state_name?: string | null;
  lga_name?: string | null;
}

interface SmsLogObj {
  id: string;
  phone_number: string;
  message: string;
  delivery_status: 'PENDING' | 'SENT' | 'FAILED';
  provider_response: string;
  sent_by_name: string | null;
  sent_at: string;
}

interface AuditLogObj {
  id: string;
  performed_by: string;
  action_type: string;
  entity_affected: string;
  previous_value: any;
  new_value: any;
  ip_address: string;
  timestamp: string;
  user_name: string | null;
  user_role: string | null;
  user_phone: string | null;
}

interface AdminActionObj {
  id: string;
  admin_id: string;
  action_details: string;
  target_user_id: string | null;
  created_at: string;
  admin_name: string;
  target_name: string | null;
}

export default function AdminPortalDashboard() {
  const router = useRouter();
  const { user, logout, token, fetchProfile } = useAuthStore();
  const { settings, fetchSettings, updateSettings } = useSettingsStore();

  const [activeTab, setActiveTab] = useState<'farmers' | 'payments' | 'sms' | 'settings' | 'audit'>('farmers');

  // Authorization checks
  useEffect(() => {
    if (!user) {
      router.push('/auth/login');
      return;
    }
    if (user.role === 'FARMER') {
      router.push('/portal/dashboard');
      return;
    }
    fetchSettings();
    loadFarmers();
    loadPendingPayments();
  }, [user]);

  useEffect(() => {
    if (!user || user.role === 'FARMER') return;
    const intervalId = setInterval(() => {
      loadFarmers();
      loadPendingPayments();
    }, 30000);
    return () => clearInterval(intervalId);
  }, [user]);

  // Dynamic lists states
  const [farmers, setFarmers] = useState<FarmerObj[]>([]);
  const [pendingPayments, setPendingPayments] = useState<PendingPaymentObj[]>([]);
  const [smsLogs, setSmsLogs] = useState<SmsLogObj[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogObj[]>([]);
  const [adminActions, setAdminActions] = useState<AdminActionObj[]>([]);

  // Search & Filter
  const [farmerSearch, setFarmerSearch] = useState('');
  const [farmerStatusFilter, setFarmerStatusFilter] = useState('ALL');

  // Loading states
  const [farmersLoading, setFarmersLoading] = useState(false);
  const [paymentsLoading, setPaymentsLoading] = useState(false);
  const [smsLoading, setSmsLoading] = useState(false);
  const [auditLoading, setAuditLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Review Payment Modal/Input States
  const [reviewPaymentId, setReviewPaymentId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState<string>('');
  const [paymentSuccessMsg, setPaymentSuccessMsg] = useState<string | null>(null);
  const [paymentErrorMsg, setPaymentErrorMsg] = useState<string | null>(null);

  // Settings modification form
  const [paidReg, setPaidReg] = useState(true);
  const [regFee, setRegFee] = useState(5000);
  const [bankName, setBankName] = useState('Central Bank of Nigeria');
  const [accName, setAccName] = useState('National Groundnut Development Registry');
  const [accNumber, setAccNumber] = useState('1234567890');
  const [settingsSuccessMsg, setSettingsSuccessMsg] = useState<string | null>(null);
  const [settingsErrorMsg, setSettingsErrorMsg] = useState<string | null>(null);

  // SMS Upload States
  const [smsFile, setSmsFile] = useState<File | null>(null);
  const [smsCampaignMsg, setSmsCampaignMsg] = useState('');
  const [smsSuccessMsg, setSmsSuccessMsg] = useState<string | null>(null);
  const [smsErrorMsg, setSmsErrorMsg] = useState<string | null>(null);

  // Refresh settings fields on load
  useEffect(() => {
    if (settings) {
      setPaidReg(settings.paid_registration);
      setRegFee(Number(settings.registration_fee));
      setBankName(settings.bank_name);
      setAccName(settings.account_name);
      setAccNumber(settings.account_number);
    }
  }, [settings]);

  // Load lists on active tab changes
  useEffect(() => {
    if (activeTab === 'farmers') loadFarmers();
    if (activeTab === 'payments') loadPendingPayments();
    if (activeTab === 'sms') {
      loadSmsLogs();
    }
    if (activeTab === 'audit') {
      loadAuditLogs();
      loadAdminActions();
    }
  }, [activeTab]);

  // 1. Fetch Farmers
  const loadFarmers = async () => {
    setFarmersLoading(true);
    try {
      const res = await api.get('/api/farmers');
      setFarmers(res.data);
    } catch (err) {
      console.error('Failed to load farmers', err);
    } finally {
      setFarmersLoading(false);
    }
  };

  // 2. Fetch Pending Payments
  const loadPendingPayments = async () => {
    setPaymentsLoading(true);
    try {
      const res = await api.get('/api/payments/pending');
      setPendingPayments(res.data);
    } catch (err) {
      console.error('Failed to load pending payments', err);
    } finally {
      setPaymentsLoading(false);
    }
  };

  // 3. Fetch SMS logs
  const loadSmsLogs = async () => {
    try {
      const res = await api.get('/api/sms/logs');
      setSmsLogs(res.data);
    } catch (err) {
      console.error('Failed to load SMS logs', err);
    }
  };

  // 4. Fetch Audit Logs & Admin Actions
  const loadAuditLogs = async () => {
    setAuditLoading(true);
    try {
      const res = await api.get('/api/audit/logs');
      setAuditLogs(res.data);
    } catch (err) {
      console.error('Failed to load audit logs', err);
    } finally {
      setAuditLoading(false);
    }
  };

  const loadAdminActions = async () => {
    try {
      const res = await api.get('/api/audit/admin-actions');
      setAdminActions(res.data);
    } catch (err) {
      console.error('Failed to load admin actions', err);
    }
  };

  // ==========================================
  // ADMIN TRANSFERS REVIEW (Approve / Reject)
  // ==========================================
  const handleReviewPayment = async (paymentId: string, action: 'APPROVE' | 'REJECT') => {
    setPaymentSuccessMsg(null);
    setPaymentErrorMsg(null);

    if (action === 'REJECT' && !rejectionReason.trim()) {
      setPaymentErrorMsg('Please state a reason for payment rejection.');
      return;
    }

    setActionLoading(paymentId);
    try {
      const res = await api.post(`/api/payments/${paymentId}/review`, {
        action,
        rejection_reason: action === 'REJECT' ? rejectionReason : undefined,
      });

      setPaymentSuccessMsg(res.data.message || `Payment ${action.toLowerCase()}d successfully.`);
      setReviewPaymentId(null);
      setRejectionReason('');
      loadPendingPayments();
    } catch (err: any) {
      setPaymentErrorMsg(err.response?.data?.message || 'Payment review operation failed.');
    } finally {
      setActionLoading(null);
    }
  };

  // ==========================================
  // PLATFORM SETTINGS MODIFICATION
  // ==========================================
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsSuccessMsg(null);
    setSettingsErrorMsg(null);

    try {
      await updateSettings({
        paid_registration: paidReg,
        registration_fee: Number(regFee),
        bank_name: bankName,
        account_name: accName,
        account_number: accNumber,
      });
      setSettingsSuccessMsg('Platform configuration limits modified in registry!');
    } catch (err: any) {
      setSettingsErrorMsg(err || 'Failed to update settings parameters.');
    }
  };

  // ==========================================
  // SMS CAMPAIGN UPLOADER (Legacy Excel Sheet)
  // ==========================================
  const handleSmsCampaignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSmsSuccessMsg(null);
    setSmsErrorMsg(null);

    if (!smsFile) {
      setSmsErrorMsg('Please choose an Excel (.xlsx) or CSV spreadsheet list file.');
      return;
    }

    setSmsLoading(true);
    try {
      const formData = new FormData();
      formData.append('file', smsFile);

      const res = await api.post('/api/sms/campaign', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      setSmsSuccessMsg(`Campaign dispatched! Extracted: ${res.data.numbers_extracted_count} numbers. Preview: ${res.data.numbers_preview.join(', ')}`);
      setSmsFile(null);
      loadSmsLogs();
    } catch (err: any) {
      setSmsErrorMsg(err.response?.data?.message || 'Spreadsheet campaign upload failed.');
    } finally {
      setSmsLoading(false);
    }
  };

  // ==========================================
  // OVERSEER EMERGENCIES OVERRIDES
  // ==========================================

  // Overseer Override 1: Toggle User Status
  const handleToggleUserStatus = async (farmer: FarmerObj) => {
    setActionLoading(farmer.id);
    const newStatus = !farmer.is_active;
    try {
      await api.post('/api/audit/override/user-status', {
        userId: farmer.user_id,
        is_active: newStatus,
      });
      loadFarmers();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Override toggle status failed.');
    } finally {
      setActionLoading(null);
    }
  };

  // Overseer Override 2: Impersonate any user
  const handleImpersonateUser = async (farmer: FarmerObj) => {
    if (!confirm(`Generate debug token & override administrative session to login as "${farmer.full_name}"?`)) {
      return;
    }

    setActionLoading(farmer.id);
    try {
      const res = await api.post('/api/audit/override/impersonate', {
        userId: farmer.user_id,
      });

      // Write target user credentials and token to override local storage
      localStorage.setItem('gn_registry_token', res.data.token);
      
      // Sync state and route to portal
      alert(`Debug impersonation token active. Routing to portal as: ${farmer.full_name}`);
      window.location.href = '/portal/dashboard';
    } catch (err: any) {
      alert(err.response?.data?.message || 'Impersonation override failed.');
      setActionLoading(null);
    }
  };

  // Overseer Override 3: Undo Payment Operation
  const handleUndoPayment = async (farmer: FarmerObj) => {
    if (!confirm(`Revert verified payment states and completely wipe assigned unique groundnut Farmer ID for "${farmer.full_name}"?`)) {
      return;
    }

    setActionLoading(farmer.id);
    try {
      // Find the last reviewed payment of this farmer
      const histRes = await api.get('/api/payments/history');
      const paymentsList = histRes.data as PendingPaymentObj[];
      const targetPayment = paymentsList.find((p) => p.farmer_name === farmer.full_name && p.status !== 'PENDING');

      if (!targetPayment) {
        alert('Could not identify a completed reviewed payment for this farmer in payment history.');
        setActionLoading(null);
        return;
      }

      const res = await api.post('/api/audit/override/undo-payment', {
        paymentId: targetPayment.id,
      });

      alert(res.data.message || 'Payment review successfully undone.');
      loadFarmers();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Undo payment review override failed.');
    } finally {
      setActionLoading(null);
    }
  };

  // Overseer Override 4: Permanently Delete User
  const handlePermanentlyDeleteUser = async (farmer: FarmerObj) => {
    if (!confirm(`CRITICAL HAZARD: Cascade delete all records, mapped farms, yields, and database references for "${farmer.full_name}" permanently?`)) {
      return;
    }

    setActionLoading(farmer.id);
    try {
      const res = await api.post('/api/audit/override/delete-user', {
        userId: farmer.user_id,
      });

      alert(res.data.message || 'Farmer successfully cascade deleted.');
      loadFarmers();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Delete user override failed.');
    } finally {
      setActionLoading(null);
    }
  };

  // Filtered farmers computation
  const filteredFarmers = farmers.filter((fm) => {
    const matchesSearch =
      fm.full_name.toLowerCase().includes(farmerSearch.toLowerCase()) ||
      fm.phone_number.includes(farmerSearch) ||
      (fm.farmer_id && fm.farmer_id.toLowerCase().includes(farmerSearch.toLowerCase()));

    const matchesStatus =
      farmerStatusFilter === 'ALL' || fm.status === farmerStatusFilter;

    return matchesSearch && matchesStatus;
  });

  const pendingPaymentCount = farmers.filter((fm) => fm.status === 'PENDING_PAYMENT').length;
  const pendingApprovalCount = farmers.filter((fm) => fm.status === 'PAYMENT_PENDING_APPROVAL').length;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row">
      
      {/* Sidebar navigation */}
      <aside className="w-full md:w-64 bg-slate-900 text-white shrink-0 border-r border-slate-800 flex flex-col justify-between">
        <div>
          {/* Logo brand */}
          <div className="p-6 border-b border-slate-800 flex items-center gap-2">
            <div className="bg-primary-green p-1.5 rounded-lg text-secondary-gold shrink-0">
              <Sprout className="h-5 w-5" />
            </div>
            <div>
              <span className="font-extrabold text-sm block leading-none text-slate-100">National Groundnut</span>
              <span className="text-[10px] text-secondary-gold font-bold uppercase tracking-wider block mt-1">Audit Platform</span>
            </div>
          </div>

          {/* User Session Detail */}
          <div className="p-4 border-b border-slate-800 bg-slate-950/40">
            <span className="text-[10px] text-gray-400 block uppercase tracking-wider font-bold">Audit Officer</span>
            <span className="font-extrabold text-xs block text-slate-200 mt-1 truncate">{user?.full_name}</span>
            <span className="text-[9px] bg-red-500 text-white font-black px-1.5 py-0.5 rounded uppercase mt-2 inline-block">
              {user?.role.replace(/_/g, ' ')}
            </span>
          </div>

          {/* Tabs Navlinks */}
          <nav className="p-4 space-y-1.5">
            <Link
              href="/admin/industrial"
              className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-all text-left bg-secondary-gold/15 text-secondary-gold hover:bg-secondary-gold/25 border border-secondary-gold/45 shadow-lg shadow-secondary-gold/10"
            >
              <Layers className="h-4 w-4" />
              Phase 2 Industrial Intelligence
            </Link>
            <button
              onClick={() => setActiveTab('farmers')}
              className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-all text-left ${
                activeTab === 'farmers'
                  ? 'bg-primary-green text-white shadow-lg shadow-primary-green/10'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
              }`}
            >
              <Users className="h-4 w-4" />
              Farmers Registry ({farmers.length})
            </button>

            <button
              onClick={() => setActiveTab('payments')}
              className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-all text-left ${
                activeTab === 'payments'
                  ? 'bg-primary-green text-white shadow-lg shadow-primary-green/10'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
              }`}
            >
              <CreditCard className="h-4 w-4" />
              Manual Payments Review ({pendingPayments.length})
            </button>

            <button
              onClick={() => setActiveTab('sms')}
              className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-all text-left ${
                activeTab === 'sms'
                  ? 'bg-primary-green text-white shadow-lg shadow-primary-green/10'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
              }`}
            >
              <FileSpreadsheet className="h-4 w-4" />
              SMS campaigns & Logs
            </button>

            {(user?.role === 'SUPER_ADMIN' || user?.role === 'OVERSEER') && (
              <>
                <button
                  onClick={() => setActiveTab('settings')}
                  className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-all text-left ${
                    activeTab === 'settings'
                      ? 'bg-primary-green text-white shadow-lg shadow-primary-green/10'
                      : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                  }`}
                >
                  <Settings className="h-4 w-4" />
                  Platform Settings
                </button>

                <button
                  onClick={() => setActiveTab('audit')}
                  className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-all text-left ${
                    activeTab === 'audit'
                      ? 'bg-primary-green text-white shadow-lg shadow-primary-green/10'
                      : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                  }`}
                >
                  <History className="h-4 w-4" />
                  Security Audit Logs
                </button>
              </>
            )}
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
        <div className="mb-6 bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 rounded-3xl p-5 sm:p-6 border border-slate-700 text-left">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <p className="text-[10px] uppercase tracking-[0.2em] text-secondary-gold font-black">Phase 2 Console</p>
              <h2 className="text-lg sm:text-xl font-extrabold text-white mt-1">Industrial Processing Intelligence</h2>
              <p className="text-xs text-slate-300 mt-1">
                Companies, monthly reports, profitability, trends, rankings, and public analytics pages are live here.
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <span className="text-[10px] font-bold px-2 py-1 rounded-full bg-secondary-gold/20 text-secondary-gold border border-secondary-gold/30">DEMO DATA</span>
                <span className="text-[10px] font-bold px-2 py-1 rounded-full bg-secondary-gold/20 text-secondary-gold border border-secondary-gold/30">ESTIMATED</span>
                <span className="text-[10px] font-bold px-2 py-1 rounded-full bg-secondary-gold/20 text-secondary-gold border border-secondary-gold/30">INDUSTRY BENCHMARK</span>
              </div>
            </div>
            <Link
              href="/admin/industrial"
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-secondary-gold text-slate-900 hover:bg-yellow-300 px-5 py-3 text-xs font-black shadow-xl shadow-secondary-gold/20"
            >
              <Sparkles className="h-4 w-4" />
              Open Phase 2 Admin Console
            </Link>
          </div>
        </div>
        
        {/* TAB 1: FARMERS REGISTRY LIST */}
        {activeTab === 'farmers' && (
          <div className="space-y-6 text-left">
            
            {/* Search Header panel */}
            <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <h3 className="text-lg font-bold text-slate-800">Groundnut Farmers Database</h3>
                <p className="text-xs text-gray-400">Total ledger counts: {filteredFarmers.length} registered profiles</p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-bold px-2 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                    Pending Payment: {pendingPaymentCount}
                  </span>
                  <span className="text-[10px] font-bold px-2 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                    Awaiting Approval: {pendingApprovalCount}
                  </span>
                </div>
              </div>
              
              <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
                {/* Search input */}
                <div className="relative rounded-xl shadow-sm shrink-0 w-full sm:w-60">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                    <Search className="h-4 w-4" />
                  </div>
                  <input
                    type="text"
                    placeholder="Search name, phone, GNF ID..."
                    value={farmerSearch}
                    onChange={(e) => setFarmerSearch(e.target.value)}
                    className="block w-full pl-9 pr-3 py-2.5 border border-gray-300 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-primary-green bg-slate-50"
                  />
                </div>

                {/* Status selector filter */}
                <select
                  value={farmerStatusFilter}
                  onChange={(e) => setFarmerStatusFilter(e.target.value)}
                  className="border border-gray-300 rounded-xl px-3 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-primary-green bg-white"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="ACTIVE">Verified Active</option>
                  <option value="PAYMENT_PENDING_APPROVAL">Pending Review</option>
                  <option value="PENDING_PAYMENT">Pending Payment</option>
                  <option value="REJECTED">Rejected</option>
                </select>
                <button
                  onClick={loadFarmers}
                  className="px-3 py-2.5 border border-gray-300 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  Refresh Farmers
                </button>
              </div>
            </div>

            {/* Farmers Database Table */}
            <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm overflow-hidden">
              {farmersLoading ? (
                <div className="text-center py-10">
                  <Loader2 className="h-8 w-8 animate-spin text-primary-green mx-auto mb-2" />
                  <p className="text-xs text-gray-400">Querying registry database...</p>
                </div>
              ) : filteredFarmers.length === 0 ? (
                <div className="text-center py-10 bg-slate-50 rounded-2xl border border-gray-100">
                  <Users className="h-10 w-10 text-gray-300 mx-auto mb-2" />
                  <p className="text-xs text-gray-500 font-bold">No farmer profiles match search filters</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200 text-xs">
                    <thead>
                      <tr className="bg-slate-50 font-bold text-slate-500 uppercase tracking-wider text-left">
                        <th className="px-6 py-4 rounded-l-xl">Farmer Name</th>
                        <th className="px-6 py-4">Unique GNF ID</th>
                        <th className="px-6 py-4">Location (State/LGA)</th>
                        <th className="px-6 py-4">Farms (Size)</th>
                        <th className="px-6 py-4">Status</th>
                        <th className="px-6 py-4 rounded-r-xl text-center">Administrative Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {filteredFarmers.map((fm) => (
                        <tr key={fm.id} className={`hover:bg-slate-50/50 transition-colors ${!fm.is_active ? 'opacity-50 bg-red-50/20' : ''}`}>
                          <td className="px-6 py-4">
                            <span className="font-extrabold text-slate-800 block text-sm leading-tight">{fm.full_name}</span>
                            <span className="text-[10px] text-gray-400 block mt-1 font-mono">{fm.phone_number}</span>
                          </td>
                          <td className="px-6 py-4 font-mono font-bold text-slate-600">
                            {fm.farmer_id || (
                              <span className="text-[10px] text-gray-400 italic">Not generated</span>
                            )}
                          </td>
                          <td className="px-6 py-4">
                            {fm.state_name && fm.lga_name ? (
                              <span className="text-slate-600">
                                {fm.state_name} / <span className="font-semibold text-slate-700">{fm.lga_name}</span>
                              </span>
                            ) : (
                              <span className="text-[10px] text-gray-400 italic">Address incomplete</span>
                            )}
                          </td>
                          <td className="px-6 py-4">
                            <span className="bg-primary-green/5 text-primary-green border border-primary-green/10 font-bold px-2 py-0.5 rounded-full text-[10px]">
                              {fm.farms_count} Farms ({Number(fm.total_hectares).toFixed(1)} HA)
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <span className={`font-bold px-2.5 py-1 rounded text-[10px] inline-block ${
                              fm.status === 'ACTIVE'
                                ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                                : fm.status === 'PAYMENT_PENDING_APPROVAL'
                                ? 'bg-blue-50 border border-blue-200 text-blue-800'
                                : fm.status === 'REJECTED'
                                ? 'bg-red-50 border border-red-200 text-red-800'
                                : 'bg-amber-50 border border-amber-200 text-amber-800'
                            }`}>
                              {fm.status.replace(/_/g, ' ')}
                            </span>
                          </td>
                          
                          {/* Administrative OVERSEER overrides panel inline */}
                          <td className="px-6 py-4 text-center">
                            <div className="flex justify-center gap-2">
                              {user?.role === 'OVERSEER' ? (
                                <>
                                  {/* Toggle Active Status */}
                                  <button
                                    onClick={() => handleToggleUserStatus(fm)}
                                    title={fm.is_active ? 'Deactivate User Account' : 'Activate User Account'}
                                    className={`p-1.5 rounded-lg border transition-colors ${
                                      fm.is_active
                                        ? 'border-amber-200 text-amber-600 hover:bg-amber-50'
                                        : 'border-emerald-200 text-emerald-600 hover:bg-emerald-50'
                                    }`}
                                  >
                                    <Lock className="h-3.5 w-3.5" />
                                  </button>

                                  {/* Impersonate debug */}
                                  <button
                                    onClick={() => handleImpersonateUser(fm)}
                                    title="Impersonate Farmer (Debug Session Token)"
                                    className="p-1.5 rounded-lg border border-purple-200 text-purple-600 hover:bg-purple-50 transition-colors"
                                  >
                                    <Sparkles className="h-3.5 w-3.5" />
                                  </button>

                                  {/* Undo reviewed payment */}
                                  {fm.status === 'ACTIVE' && (
                                    <button
                                      onClick={() => handleUndoPayment(fm)}
                                      title="Undo Reviewed Payment Review"
                                      className="p-1.5 rounded-lg border border-blue-200 text-blue-600 hover:bg-blue-50 transition-colors"
                                    >
                                      <RotateCcw className="h-3.5 w-3.5" />
                                    </button>
                                  )}

                                  {/* Permanent Delete cascade */}
                                  <button
                                    onClick={() => handlePermanentlyDeleteUser(fm)}
                                    title="Permanently Cascade Delete User Account"
                                    className="p-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 transition-colors"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </>
                              ) : (
                                <span className="text-[10px] text-gray-400 italic">No actions available</span>
                              )}
                            </div>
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

        {/* TAB 2: PENDING MANUAL PAYMENTS AUDIT REVIEW */}
        {activeTab === 'payments' && (
          <div className="space-y-6 text-left">
            <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h3 className="text-lg font-bold text-slate-800">Pending Registration Payment Transfers</h3>
                <p className="text-xs text-gray-400">Queue of manual bank transfers awaiting manual proof authentication audits</p>
              </div>
              <button
                onClick={loadPendingPayments}
                className="px-3 py-2.5 border border-gray-300 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Refresh Payments
              </button>
            </div>

            {paymentSuccessMsg && (
              <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs px-4 py-3 rounded-xl">
                {paymentSuccessMsg}
              </div>
            )}
            {paymentErrorMsg && (
              <div className="bg-red-50 border border-red-200 text-red-800 text-xs px-4 py-3 rounded-xl">
                {paymentErrorMsg}
              </div>
            )}

            {/* Pending payments cards */}
            {paymentsLoading ? (
              <div className="bg-white rounded-3xl p-10 text-center border border-gray-100 shadow-sm">
                <Loader2 className="h-8 w-8 animate-spin text-primary-green mx-auto mb-2" />
                <p className="text-xs text-gray-400">Syncing audit database records...</p>
              </div>
            ) : pendingPayments.length === 0 ? (
              <div className="bg-white rounded-3xl p-10 text-center border border-gray-100 shadow-sm">
                <ShieldCheck className="h-10 w-10 text-emerald-500 mx-auto mb-2" />
                <p className="text-xs text-gray-500 font-bold">All payments reviewed successfully!</p>
                <p className="text-[10px] text-gray-400 mt-1">Pending payments queue is fully cleared.</p>
                <p className="text-[10px] text-amber-600 mt-2">
                  Farmers still in registration before payment: {pendingPaymentCount}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {pendingPayments.map((pay) => (
                  <div key={pay.id} className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm hover:shadow-md transition-shadow">
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-gray-50 pb-4 mb-4 gap-2">
                      <div>
                        <span className="text-[9px] text-gray-400 block uppercase font-bold">MANUAL TRANSFER REQUEST</span>
                        <h4 className="font-extrabold text-sm text-slate-800 mt-0.5">{pay.farmer_name}</h4>
                        <span className="text-[10px] text-gray-500 font-mono block mt-0.5">Phone: {pay.farmer_phone}</span>
                      </div>
                      <div className="text-right">
                        <span className="text-[9px] text-gray-400 block uppercase">Submitting Time</span>
                        <span className="text-[11px] font-bold text-slate-700 block mt-0.5">
                          {new Date(pay.created_at).toLocaleString()}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mb-6 text-xs text-left">
                      <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                        <span className="text-[9px] text-gray-400 block uppercase font-bold">Bank Session reference ID</span>
                        <span className="font-mono font-black text-slate-800 block mt-1 tracking-wider">{pay.payment_reference}</span>
                      </div>
                      <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                        <span className="text-[9px] text-gray-400 block uppercase font-bold">Receipt description details</span>
                        <span className="font-extrabold text-slate-800 block mt-1 truncate">{pay.uploaded_receipt}</span>
                      </div>
                      <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                        <span className="text-[9px] text-gray-400 block uppercase font-bold">Fee Transferred Amount</span>
                        <span className="font-mono font-black text-primary-green block mt-1 text-sm">
                          ₦{Number(pay.amount).toLocaleString()}.00
                        </span>
                      </div>
                    </div>

                    {/* Controls */}
                    <div className="border-t border-gray-50 pt-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                      {reviewPaymentId === pay.id ? (
                        <div className="w-full space-y-4">
                          <textarea
                            placeholder="Provide rejection reason e.g. Payment reference mismatch, incorrect amount transferred..."
                            value={rejectionReason}
                            onChange={(e) => setRejectionReason(e.target.value)}
                            className="block w-full border border-red-200 bg-red-50/10 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-red-500 leading-relaxed"
                            rows={2}
                          />
                          <div className="flex gap-2 justify-end">
                            <button
                              onClick={() => {
                                setReviewPaymentId(null);
                                setRejectionReason('');
                              }}
                              className="px-3.5 py-1.5 border border-gray-200 text-gray-500 rounded-lg text-[10px] font-bold hover:bg-slate-50"
                            >
                              Cancel
                            </button>
                            <button
                              onClick={() => handleReviewPayment(pay.id, 'REJECT')}
                              disabled={actionLoading !== null}
                              className="px-3.5 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-[10px] font-bold shadow-sm"
                            >
                              Confirm Reject
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <span className="text-[10px] text-gray-400 block font-bold">
                            Mapping: {pay.state_name || 'NO STATE ASSOCIATED YET'}
                          </span>
                          
                          <div className="flex gap-2 w-full sm:w-auto justify-end">
                            <button
                              onClick={() => setReviewPaymentId(pay.id)}
                              className="px-4 py-2 border border-red-200 text-red-600 rounded-xl text-[10px] font-bold hover:bg-red-50 transition-colors"
                            >
                              Reject Proof
                            </button>
                            <button
                              onClick={() => handleReviewPayment(pay.id, 'APPROVE')}
                              disabled={actionLoading !== null}
                              className="px-4 py-2 bg-primary-green hover:bg-primary-green-hover text-white rounded-xl text-[10px] font-bold shadow-md shadow-primary-green/10 flex items-center gap-1.5 transition-colors"
                            >
                              {actionLoading === pay.id ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Check className="h-3 w-3" />
                              )}
                              Approve Proof & Issue GNF ID
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: SMS CAMPAIGNS & LOGS */}
        {activeTab === 'sms' && (
          <div className="space-y-8 text-left">
            
            {/* Upload legacy campaign panel */}
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-gray-100 shadow-sm">
              <div className="border-b border-gray-100 pb-4 mb-6">
                <h3 className="text-lg font-bold text-slate-800">Launch Onboarding SMS Campaign</h3>
                <p className="text-xs text-gray-400">Upload legacy spreadsheet lists (`farmers_old.xlsx`) to dispatch simulated onboarding SMS invitations</p>
              </div>

              {smsSuccessMsg && (
                <div className="mb-6 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs px-4 py-3 rounded-xl break-words">
                  {smsSuccessMsg}
                </div>
              )}
              {smsErrorMsg && (
                <div className="mb-6 bg-red-50 border border-red-200 text-red-800 text-xs px-4 py-3 rounded-xl">
                  {smsErrorMsg}
                </div>
              )}

              <form onSubmit={handleSmsCampaignSubmit} className="space-y-6">
                <div className="border-2 border-dashed border-slate-200 rounded-2xl p-6 text-center hover:border-primary-green transition-colors relative">
                  <input
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    onChange={(e) => {
                      if (e.target.files && e.target.files[0]) {
                        setSmsFile(e.target.files[0]);
                      }
                    }}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
                  <UploadCloud className="h-10 w-10 text-gray-400 mx-auto mb-2" />
                  <span className="block text-xs font-bold text-slate-700">
                    {smsFile ? smsFile.name : 'Click or Drag spreadsheet file (.xlsx, .csv)'}
                  </span>
                  <span className="block text-[10px] text-gray-400 mt-1">Automatic columns detector extracts phone data matches</span>
                </div>

                <div>
                  <button
                    type="submit"
                    disabled={smsLoading}
                    className="inline-flex justify-center items-center py-3 px-6 border border-transparent rounded-xl shadow-md text-xs font-bold text-white bg-primary-green hover:bg-primary-green-hover transition-colors disabled:opacity-50"
                  >
                    {smsLoading ? (
                      <>
                        <Loader2 className="animate-spin -ml-1 mr-2 h-4 w-4" />
                        Dispatched campaign task in background...
                      </>
                    ) : (
                      'Launch SMS Onboarding Campaign'
                    )}
                  </button>
                </div>
              </form>
            </div>

            {/* Campaign logs datagrid */}
            <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm">
              <div className="border-b border-gray-100 pb-4 mb-6 flex justify-between items-center">
                <h3 className="text-base font-extrabold text-slate-800">Audit Registry Campaign SMS Logs</h3>
                <button
                  onClick={loadSmsLogs}
                  className="text-primary-green hover:text-primary-green-hover text-xs font-bold flex items-center gap-1"
                >
                  Refresh Logs
                </button>
              </div>

              {smsLogs.length === 0 ? (
                <div className="text-center py-10 bg-slate-50 rounded-2xl border border-gray-100">
                  <FileSpreadsheet className="h-10 w-10 text-gray-300 mx-auto mb-2" />
                  <p className="text-xs text-gray-500 font-bold">No SMS messages sent from platform yet</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200 text-xs">
                    <thead>
                      <tr className="bg-slate-50 font-bold text-slate-500 uppercase tracking-wider text-left">
                        <th className="px-6 py-4 rounded-l-xl font-bold">Target Number</th>
                        <th className="px-6 py-4 font-bold">Dispatched SMS Message</th>
                        <th className="px-6 py-4 font-bold">Delivery Status</th>
                        <th className="px-6 py-4 font-bold">Sent By</th>
                        <th className="px-6 py-4 rounded-r-xl font-bold">Sent Time</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {smsLogs.slice(0, 50).map((log) => (
                        <tr key={log.id} className="hover:bg-slate-50/50 transition-colors">
                          <td className="px-6 py-4 font-mono font-bold text-slate-800">{log.phone_number}</td>
                          <td className="px-6 py-4 max-w-xs truncate text-gray-600" title={log.message}>
                            {log.message}
                          </td>
                          <td className="px-6 py-4">
                            <span className={`font-bold px-2 py-0.5 rounded-full text-[9px] ${
                              log.delivery_status === 'SENT'
                                ? 'bg-emerald-50 text-emerald-700'
                                : log.delivery_status === 'FAILED'
                                ? 'bg-rose-50 text-rose-700'
                                : 'bg-amber-50 text-amber-700'
                            }`}>
                              {log.delivery_status}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-gray-600 font-semibold">{log.sent_by_name || 'System Auto'}</td>
                          <td className="px-6 py-4 text-gray-400">
                            {new Date(log.sent_at).toLocaleString()}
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

        {/* TAB 4: PLATFORM SETTINGS */}
        {activeTab === 'settings' && (user?.role === 'SUPER_ADMIN' || user?.role === 'OVERSEER') && (
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-gray-100 shadow-sm text-left max-w-2xl">
            <div className="border-b border-gray-100 pb-4 mb-6">
              <h3 className="text-lg font-bold text-slate-800">Registry Rules & Bank Routing</h3>
              <p className="text-xs text-gray-400">Modify global registration payments, parameters, bank names, and fee thresholds</p>
            </div>

            {settingsSuccessMsg && (
              <div className="mb-6 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs px-4 py-3 rounded-xl">
                {settingsSuccessMsg}
              </div>
            )}
            {settingsErrorMsg && (
              <div className="mb-6 bg-red-50 border border-red-200 text-red-800 text-xs px-4 py-3 rounded-xl">
                {settingsErrorMsg}
              </div>
            )}

            <form onSubmit={handleSaveSettings} className="space-y-6">
              
              {/* Payment toggle */}
              <div className="flex items-center justify-between bg-slate-50 p-4 border border-slate-100 rounded-2xl">
                <div>
                  <span className="text-xs font-bold text-slate-800 block">Require Paid Registration Fee</span>
                  <span className="text-[10px] text-gray-400 block mt-0.5">
                    If disabled, farmers instantly activate without bank verification transfers
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={paidReg}
                  onChange={(e) => setPaidReg(e.target.checked)}
                  className="h-4 w-4 text-primary-green focus:ring-primary-green border-gray-300 rounded"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div>
                  <label htmlFor="reg_fee" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                    Membership Registration Fee (₦)
                  </label>
                  <input
                    id="reg_fee"
                    type="number"
                    value={regFee}
                    onChange={(e) => setRegFee(Number(e.target.value))}
                    disabled={!paidReg}
                    className="block w-full border border-gray-300 rounded-xl px-3 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-green font-mono disabled:bg-gray-100 disabled:text-gray-400"
                  />
                </div>

                <div>
                  <label htmlFor="b_name" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                    Official Bank Name
                  </label>
                  <input
                    id="b_name"
                    type="text"
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    disabled={!paidReg}
                    className="block w-full border border-gray-300 rounded-xl px-3 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-green disabled:bg-gray-100"
                  />
                </div>

                <div>
                  <label htmlFor="a_name" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                    Account Name Destination
                  </label>
                  <input
                    id="a_name"
                    type="text"
                    value={accName}
                    onChange={(e) => setAccName(e.target.value)}
                    disabled={!paidReg}
                    className="block w-full border border-gray-300 rounded-xl px-3 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-green disabled:bg-gray-100"
                  />
                </div>

                <div>
                  <label htmlFor="a_num" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                    Account Number Details
                  </label>
                  <input
                    id="a_num"
                    type="text"
                    value={accNumber}
                    onChange={(e) => setAccNumber(e.target.value)}
                    disabled={!paidReg}
                    className="block w-full border border-gray-300 rounded-xl px-3 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-green font-mono disabled:bg-gray-100"
                  />
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="inline-flex justify-center items-center py-3 px-6 border border-transparent rounded-xl shadow-md text-xs font-bold text-white bg-primary-green hover:bg-primary-green-hover transition-colors"
                >
                  Save Settings Parameters
                </button>
              </div>
            </form>
          </div>
        )}

        {/* TAB 5: SYSTEM SECURITY AUDIT LOGS */}
        {activeTab === 'audit' && (user?.role === 'SUPER_ADMIN' || user?.role === 'OVERSEER') && (
          <div className="space-y-8 text-left">
            
            {/* Audit list panel */}
            <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm">
              <div className="border-b border-gray-100 pb-4 mb-6 flex justify-between items-center">
                <h3 className="text-base font-extrabold text-slate-800">High-Fidelity Security Audit Trails</h3>
                <button
                  onClick={loadAuditLogs}
                  className="text-primary-green hover:text-primary-green-hover text-xs font-bold"
                >
                  Refresh Ledgers
                </button>
              </div>

              {auditLoading ? (
                <div className="text-center py-10">
                  <Loader2 className="h-8 w-8 animate-spin text-primary-green mx-auto mb-2" />
                  <p className="text-xs text-gray-400">Syncing audit security logs...</p>
                </div>
              ) : auditLogs.length === 0 ? (
                <div className="text-center py-10 bg-slate-50 rounded-2xl border border-gray-100">
                  <History className="h-10 w-10 text-gray-300 mx-auto mb-2" />
                  <p className="text-xs text-gray-500 font-bold">No security logs recorded in database yet</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200 text-xs">
                    <thead>
                      <tr className="bg-slate-50 font-bold text-slate-500 uppercase tracking-wider text-left">
                        <th className="px-6 py-4 rounded-l-xl">Action Type</th>
                        <th className="px-6 py-4">Entity Affected</th>
                        <th className="px-6 py-4">Officer User</th>
                        <th className="px-6 py-4">IP Address</th>
                        <th className="px-6 py-4 rounded-r-xl">Timestamp</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {auditLogs.map((log) => (
                        <tr key={log.id} className="hover:bg-slate-50/50 transition-colors">
                          <td className="px-6 py-4">
                            <span className="font-extrabold text-slate-800 font-mono tracking-wide">{log.action_type}</span>
                          </td>
                          <td className="px-6 py-4 text-slate-600">{log.entity_affected}</td>
                          <td className="px-6 py-4">
                            <span className="font-bold text-slate-700 block">{log.user_name || 'System Auto'}</span>
                            <span className="text-[10px] text-gray-400 capitalize">{log.user_role?.replace('_', ' ').toLowerCase() || ''}</span>
                          </td>
                          <td className="px-6 py-4 font-mono text-gray-500">{log.ip_address || 'Internal host'}</td>
                          <td className="px-6 py-4 text-gray-400">
                            {new Date(log.timestamp).toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Admin actions logs table below */}
            <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm">
              <div className="border-b border-gray-100 pb-4 mb-6">
                <h3 className="text-base font-extrabold text-slate-800">Administrative Operations Registry</h3>
              </div>

              {adminActions.length === 0 ? (
                <div className="text-center py-10 bg-slate-50 rounded-2xl border border-gray-100">
                  <Shield className="h-10 w-10 text-gray-300 mx-auto mb-2" />
                  <p className="text-xs text-gray-500 font-bold">No admin actions registered in ledger yet</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200 text-xs">
                    <thead>
                      <tr className="bg-slate-50 font-bold text-slate-500 uppercase tracking-wider text-left">
                        <th className="px-6 py-4 rounded-l-xl">Executing Officer</th>
                        <th className="px-6 py-4">Operational details</th>
                        <th className="px-6 py-4 rounded-r-xl">Execution Time</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {adminActions.map((act) => (
                        <tr key={act.id} className="hover:bg-slate-50/50 transition-colors">
                          <td className="px-6 py-4 font-extrabold text-slate-800">{act.admin_name}</td>
                          <td className="px-6 py-4 text-slate-600 font-medium leading-relaxed max-w-sm break-words">{act.action_details}</td>
                          <td className="px-6 py-4 text-gray-400">
                            {new Date(act.created_at).toLocaleString()}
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

      </main>
    </div>
  );
}
