import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { fetchWithAuth } from '@/lib/api';
import type {
  SubscriptionPlan,
  SubscriptionStatus,
  TrialStatus,
  PaymentTransaction,
  PaymentInitResponse,
} from '@/types';

const API_BASE = import.meta.env.VITE_API_URL || '/api';

interface SubscriptionPlanApiResponse {
  id: string;
  name: string;
  description?: string;
  userType?: 'student' | 'teacher';
  price_monthly?: number | null;
  price_yearly?: number | null;
  priceMonthly?: number | null;
  priceYearly?: number | null;
  features?: string[];
  ai_grading_quota?: number;
  aiGradingQuota?: number;
  is_active?: number | boolean;
  isActive?: boolean;
}

export function normalizeSubscriptionPlan(plan: SubscriptionPlanApiResponse): SubscriptionPlan {
  const priceMonthly = plan.priceMonthly ?? plan.price_monthly ?? null;
  const priceYearly = plan.priceYearly ?? plan.price_yearly ?? null;

  return {
    id: plan.id,
    name: plan.name,
    description: plan.description,
    userType: plan.userType ?? (plan.id.includes('teacher') ? 'teacher' : 'student'),
    priceMonthly,
    priceYearly,
    features: Array.isArray(plan.features) ? plan.features : [],
    aiGradingQuota: plan.aiGradingQuota ?? plan.ai_grading_quota ?? 0,
    isActive: plan.isActive ?? (plan.is_active === 1 || plan.is_active === true),
  };
}

interface SubscriptionState {
  // State
  plans: SubscriptionPlan[];
  subscriptionStatus: SubscriptionStatus | null;
  trialStatus: TrialStatus | null;
  paymentHistory: PaymentTransaction[];
  isLoading: boolean;
  error: string | null;

  // Actions
  fetchPlans: () => Promise<void>;
  fetchStatus: () => Promise<void>;
  fetchTrialStatus: () => Promise<void>;
  startTrial: () => Promise<boolean>;
  completeTrialTask: (taskId: string) => Promise<boolean>;
  claimBonusWeek: () => Promise<boolean>;
  initializePayment: (planId: string, billingCycle: 'monthly' | 'yearly') => Promise<PaymentInitResponse | null>;
  verifyPayment: (reference: string) => Promise<{
    success: boolean; planId?: string; expiresAt?: string; status?: 'failed' | 'pending' | 'refunded';
  }>;
  fetchPaymentHistory: () => Promise<void>;
  cancelSubscription: () => Promise<boolean>;
  getFeatureAccess: () => Promise<{
    isSubscribed: boolean;
    isTrial: boolean;
    hasAccess: boolean;
    isPremium?: boolean;
    features: Record<string, boolean | number> & {
      whiteboard?: boolean;
      dailyAiLimit?: number;
    };
  }>;
  reset: () => void;
}

const initialState = {
  plans: [],
  subscriptionStatus: null,
  trialStatus: null,
  paymentHistory: [],
  isLoading: false,
  error: null,
};

export const useSubscriptionStore = create<SubscriptionState>()(
  persist(
    (set, get) => ({
      ...initialState,

      fetchPlans: async () => {
        set({ isLoading: true, error: null });
        try {
          const token = localStorage.getItem('brilla_token');
          const headers: Record<string, string> = {
            'Content-Type': 'application/json',
          };
          if (token) {
            headers['Authorization'] = `Bearer ${token}`;
          }

          const response = await fetchWithAuth(`${API_BASE}/subscriptions/plans`, { headers });
          const data = await response.json();

          if (data.success && Array.isArray(data.data)) {
            set({
              plans: data.data.map((plan: SubscriptionPlanApiResponse) => normalizeSubscriptionPlan(plan)),
              isLoading: false,
            });
          } else {
            set({ error: data.error || 'Invalid subscription plan response', isLoading: false });
          }
        } catch {
          set({ error: 'Failed to fetch plans', isLoading: false });
        }
      },

      fetchStatus: async () => {
        set({ isLoading: true, error: null });
        try {
          const token = localStorage.getItem('brilla_token');
          if (!token) {
            set({ isLoading: false });
            return;
          }

          const response = await fetchWithAuth(`${API_BASE}/subscriptions/status`, {
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
          });
          const data = await response.json();

          if (data.success) {
            set({
              subscriptionStatus: data.data,
              trialStatus: data.data.trial,
              isLoading: false,
            });
          } else {
            set({ error: data.error, isLoading: false });
          }
        } catch {
          set({ error: 'Failed to fetch subscription status', isLoading: false });
        }
      },

      fetchTrialStatus: async () => {
        try {
          const token = localStorage.getItem('brilla_token');
          if (!token) return;

          const response = await fetchWithAuth(`${API_BASE}/subscriptions/trial/status`, {
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
          });
          const data = await response.json();

          if (data.success) {
            set({ trialStatus: data.data.trial });
          }
        } catch {
          console.error('Failed to fetch trial status');
        }
      },

      startTrial: async () => {
        set({ isLoading: true, error: null });
        try {
          const token = localStorage.getItem('brilla_token');
          if (!token) {
            set({ error: 'Not authenticated', isLoading: false });
            return false;
          }

          const response = await fetchWithAuth(`${API_BASE}/subscriptions/trial/start`, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
          });
          const data = await response.json();

          if (data.success) {
            // Refresh status
            await get().fetchStatus();
            set({ isLoading: false });
            return true;
          } else {
            set({ error: data.error, isLoading: false });
            return false;
          }
        } catch {
          set({ error: 'Failed to start trial', isLoading: false });
          return false;
        }
      },

      completeTrialTask: async (taskId: string) => {
        try {
          const token = localStorage.getItem('brilla_token');
          if (!token) return false;

          const response = await fetchWithAuth(`${API_BASE}/subscriptions/trial/task/${taskId}/complete`, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
          });
          const data = await response.json();

          if (data.success) {
            // Refresh trial status
            await get().fetchTrialStatus();
            return true;
          }
          return false;
        } catch {
          console.error('Failed to complete trial task');
          return false;
        }
      },

      claimBonusWeek: async () => {
        try {
          const token = localStorage.getItem('brilla_token');
          if (!token) return false;

          const response = await fetchWithAuth(`${API_BASE}/subscriptions/trial/bonus-week`, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
          });
          const data = await response.json();

          if (data.success) {
            await get().fetchTrialStatus();
            return true;
          }
          return false;
        } catch {
          console.error('Failed to claim bonus week');
          return false;
        }
      },

      initializePayment: async (planId: string, billingCycle: 'monthly' | 'yearly') => {
        set({ isLoading: true, error: null });
        try {
          const token = localStorage.getItem('brilla_token');
          if (!token) {
            set({ error: 'Not authenticated', isLoading: false });
            return null;
          }

          const response = await fetchWithAuth(`${API_BASE}/payments/initialize`, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ planId, billingCycle }),
          });
          const data = await response.json();

          set({ isLoading: false });

          if (data.success) {
            return data.data as PaymentInitResponse;
          } else {
            set({ error: data.error });
            return null;
          }
        } catch {
          set({ error: 'Failed to initialize payment', isLoading: false });
          return null;
        }
      },

      verifyPayment: async (reference: string) => {
        set({ isLoading: true, error: null });
        try {
          const token = localStorage.getItem('brilla_token');
          if (!token) {
            set({ error: 'Not authenticated', isLoading: false });
            return { success: false };
          }

          const response = await fetchWithAuth(`${API_BASE}/payments/verify/${encodeURIComponent(reference)}`, {
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
          });
          const data = await response.json();

          set({ isLoading: false });

          if (data.success) {
            // Refresh subscription status
            await get().fetchStatus();
            return {
              success: true,
              planId: data.data.planId,
              expiresAt: data.data.expiresAt,
            };
          } else {
            if (data.data?.status === 'refunded') await get().fetchStatus();
            set({ error: data.error });
            return { success: false, status: data.data?.status };
          }
        } catch {
          set({ error: 'Failed to verify payment', isLoading: false });
          return { success: false };
        }
      },

      fetchPaymentHistory: async () => {
        try {
          const token = localStorage.getItem('brilla_token');
          if (!token) return;

          const response = await fetchWithAuth(`${API_BASE}/payments/history`, {
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
          });
          const data = await response.json();

          if (data.success) {
            set({ paymentHistory: data.data });
          }
        } catch {
          console.error('Failed to fetch payment history');
        }
      },

      cancelSubscription: async () => {
        set({ isLoading: true, error: null });
        try {
          const token = localStorage.getItem('brilla_token');
          if (!token) {
            set({ error: 'Not authenticated', isLoading: false });
            return false;
          }

          const response = await fetchWithAuth(`${API_BASE}/subscriptions/cancel`, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
          });
          const data = await response.json();

          set({ isLoading: false });

          if (data.success) {
            await get().fetchStatus();
            return true;
          } else {
            set({ error: data.error });
            return false;
          }
        } catch {
          set({ error: 'Failed to cancel subscription', isLoading: false });
          return false;
        }
      },

      getFeatureAccess: async () => {
        try {
          const token = localStorage.getItem('brilla_token');
          if (!token) {
            return {
              isSubscribed: false,
              isTrial: false,
              hasAccess: false,
              features: {},
            };
          }

          const response = await fetchWithAuth(`${API_BASE}/subscriptions/features`, {
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
          });
          const data = await response.json();

          if (data.success) {
            return data.data;
          }
          return {
            isSubscribed: false,
            isTrial: false,
            hasAccess: false,
            features: {},
          };
        } catch {
          console.error('Failed to fetch feature access');
          return {
            isSubscribed: false,
            isTrial: false,
            hasAccess: false,
            features: {},
          };
        }
      },

      reset: () => set(initialState),
    }),
    {
      name: 'brilla-subscription',
      version: 1,
      partialize: (state) => ({
        subscriptionStatus: state.subscriptionStatus,
        trialStatus: state.trialStatus,
      }),
    }
  )
);
