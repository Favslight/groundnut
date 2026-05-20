import { create } from 'zustand';
import { api } from '../lib/api';

export interface PlatformSettings {
  id: number;
  paid_registration: boolean;
  registration_fee: number;
  bank_name: string;
  account_name: string;
  account_number: string;
}

interface SettingsState {
  settings: PlatformSettings | null;
  loading: boolean;
  fetchSettings: () => Promise<void>;
  updateSettings: (newSettings: Omit<PlatformSettings, 'id'>) => Promise<void>;
}

export const useSettingsStore = create<SettingsState>((set) => ({
  settings: null,
  loading: false,

  fetchSettings: async () => {
    set({ loading: true });
    try {
      const res = await api.get('/api/settings');
      set({ settings: res.data, loading: false });
    } catch (err) {
      // Graceful fallback defaults if API is not yet loaded/seeded
      set({
        settings: {
          id: 1,
          paid_registration: true,
          registration_fee: 5000.0,
          bank_name: 'Central Bank of Nigeria',
          account_name: 'National Groundnut Association Development Fund',
          account_number: '1029384756',
        },
        loading: false,
      },);
    }
  },

  updateSettings: async (settingsData) => {
    set({ loading: true });
    try {
      const res = await api.put('/api/settings', settingsData);
      set({ settings: res.data, loading: false });
    } catch (err: any) {
      set({ loading: false });
      throw err.response?.data?.message || 'Failed to update platform settings.';
    }
  },
}));
