/**
 * Backend tayyor bo'lgunga qadar vaqtinchalik javoblar.
 * VITE_API_MOCK=false bo'lganda umuman ishlatilmaydi. Backend ulangach — o'chiriladi.
 */

import { env } from '@/config/env';
import { storage } from '@/utils/storage';

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Backend'dagi kabi xato: { code } — getErrorKey uni tarjima kalitiga aylantiradi. */
const apiError = (code) => Object.assign(new Error(code), { code });

const BRANCHES = [
  { id: 'b1f6a0d2-4c3e-4f5a-9b8c-2d7e6f1a3c90', name: "Xalqlar do'stligi filiali", isActive: true },
  { id: 'c7d2e9a1-5b4f-4e6d-8a1c-3f9b2e7d4a60', name: 'IT Live sayxun filial', isActive: true },
];

const CARD_PREFS_KEY = 'mock_dashboard_cards';

export const mocks = {
  async getPublicOrganization() {
    await delay(150);
    return { name: 'IT Live academy', type: null, logo: null };
  },

  /** Test akkaunt .env dagi VITE_MOCK_PHONE / VITE_MOCK_PASSWORD dan olinadi. */
  async login({ phone, password }) {
    await delay(600);

    const { phone: mockPhone, password: mockPassword } = env.mockUser;
    if (!mockPhone || phone !== mockPhone || password !== mockPassword) {
      throw apiError('invalid_credentials');
    }

    return { access: 'mock-access-token', refresh: 'mock-refresh-token' };
  },

  async requestResetOtp() {
    await delay(600);
    return { telegramUrl: 'https://t.me/markaz_bot' };
  },

  async getProfile() {
    await delay(120);
    return {
      firstName: 'Sahab',
      lastName: 'Admin',
      role: 'founder',
      currentBranchId: BRANCHES[0].id,
      unreadNotifications: 39,
    };
  },

  async getOrganization() {
    await delay(120);
    return {
      name: 'IT Live academy',
      logo: null,
      workStart: '08:00',
      workEnd: '20:00',
      trialDaysLeft: 13,
    };
  },

  async getBranches() {
    await delay(120);
    return BRANCHES;
  },

  async getDashboard() {
    await delay(250);
    return {
      stats: {
        activeGroups: 0,
        activeStudents: 0,
        paidThisMonth: 0,
        debtors: 0,
        oldDebtors: 0,
        joinedThisMonth: 0,
        newDebtors: 0,
        trial: 0,
        trialExpired: 0,
        notAttending: 0,
        frozen: 0,
        leftFromActive: 0,
        leftFromTrial: 0,
        leftButActive: 0,
        restoredFromFrozen: 0,
        restoredFromArchive: 0,
      },
      quality: { errors: 0, fixed: 0, unfixable: 0, queued: 1 },
      attendance: null,
    };
  },

  async getActiveStudentsGrowth({ to }) {
    await delay(200);
    const end = new Date(to);
    const months = Array.from({ length: 6 }, (_, i) => {
      const date = new Date(end.getFullYear(), end.getMonth() - 5 + i, 1);
      return { year: date.getFullYear(), month: date.getMonth(), count: 0 };
    });
    return { start: 0, end: 0, students: 0, months };
  },

  async getIncomeDebt() {
    await delay(200);
    const branch = BRANCHES[0];
    return {
      income: [
        {
          branchId: branch.id,
          branchName: branch.name,
          current: { amount: 0, count: 0 },
          previous: { amount: 0, count: 0 },
        },
      ],
      debt: [
        {
          branchId: branch.id,
          branchName: branch.name,
          current: { amount: 0, count: 0 },
          previous: { amount: 0, count: 0 },
        },
      ],
    };
  },

  async getDashboardCardPrefs() {
    await delay(60);
    return storage.getJSON(CARD_PREFS_KEY);
  },

  async saveDashboardCardPrefs(prefs) {
    storage.setJSON(CARD_PREFS_KEY, prefs);
    return prefs;
  },
};
