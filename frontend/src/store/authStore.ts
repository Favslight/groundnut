import { create } from 'zustand';
import { api } from '../lib/api';

export interface User {
  id: string;
  email: string | null;
  phone_number: string;
  role: 'OVERSEER' | 'SUPER_ADMIN' | 'ADMIN' | 'FARMER';
  full_name: string;
  is_active?: boolean;
  farmer?: {
    id: string;
    farmer_id: string | null;
    state_id: number | null;
    lga_id: number | null;
    profile_photo_url: string | null;
    identity_type: string | null;
    identity_url: string | null;
    is_identity_verified: boolean;
    status: 'PENDING_PAYMENT' | 'PAYMENT_PENDING_APPROVAL' | 'ACTIVE' | 'REJECTED';
    state_name?: string | null;
    lga_name?: string | null;
    created_at?: string | null;
  } | null;
}

interface AuthState {
  user: User | null;
  token: string | null;
  loading: boolean;
  initialized: boolean;
  login: (email: string, pass: string) => Promise<User>;
  register: (data: any) => Promise<User>;
  logout: () => void;
  fetchProfile: () => Promise<void>;
  updateFarmerProfile: (profileData: any) => Promise<void>;
  setInitialized: (init: boolean) => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  token: typeof window !== 'undefined' ? localStorage.getItem('gn_registry_token') : null,
  loading: false,
  initialized: false,

  setInitialized: (initialized) => set({ initialized }),

  login: async (email, password) => {
    set({ loading: true });
    try {
      const res = await api.post('/api/auth/login', { email, password });
      const { token, user } = res.data;
      
      localStorage.setItem('gn_registry_token', token);
      set({ token, user, loading: false });
      return user;
    } catch (err: any) {
      set({ loading: false });
      throw err.response?.data?.message || 'Login failed. Please check credentials.';
    }
  },

  register: async (registerData) => {
    set({ loading: true });
    try {
      const res = await api.post('/api/auth/register', registerData);
      const { token, user } = res.data;
      
      localStorage.setItem('gn_registry_token', token);
      set({ token, user, loading: false });
      return user;
    } catch (err: any) {
      set({ loading: false });
      throw err.response?.data?.message || 'Registration failed.';
    }
  },

  logout: () => {
    localStorage.removeItem('gn_registry_token');
    set({ token: null, user: null });
  },

  fetchProfile: async () => {
    const token = localStorage.getItem('gn_registry_token');
    if (!token) {
      set({ initialized: true });
      return;
    }
    set({ loading: true });
    try {
      const res = await api.get('/api/auth/me');
      set({ user: res.data, token, loading: false, initialized: true });
    } catch (err) {
      localStorage.removeItem('gn_registry_token');
      set({ user: null, token: null, loading: false, initialized: true });
    }
  },

  updateFarmerProfile: async (profileData) => {
    set({ loading: true });
    try {
      const res = await api.put('/api/farmers/profile', profileData);
      const current = get().user;
      if (current) {
        set({
          user: {
            ...current,
            farmer: res.data,
          },
          loading: false,
        });
      }
    } catch (err: any) {
      set({ loading: false });
      throw err.response?.data?.message || 'Failed to update profile.';
    }
  },
}));
