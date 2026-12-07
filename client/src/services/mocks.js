/**
 * Backend tayyor bo'lgunga qadar vaqtinchalik javoblar.
 * VITE_API_MOCK=false bo'lganda umuman ishlatilmaydi. Backend ulangach — o'chiriladi.
 */

import { env } from '@/config/env';
import i18n from '@/i18n';
import { storage } from '@/utils/storage';

import { ALL_BRANCHES, BRANCH_DATA, branchDataFor, MOCK_BRANCHES } from './mockData';
import { searchDirectory } from './mockDirectory';

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Backend'dagi kabi xato: axios ko'rinishida { response: { status, data: { code, message } } }.
 * message — server tarjima qilib qaytaradigan matn (getErrorMessage), code — getErrorKey uchun.
 */
const apiError = (code, { status = 400, message } = {}) =>
  Object.assign(new Error(code), { code, response: { status, data: { code, message } } });

const CARD_PREFS_KEY = 'mock_dashboard_cards';
const CURRENT_BRANCH_KEY = 'mock_current_branch';

/** Joriy oyni { amount, count } bilan, o'tgan oyni nol bilan qaytaradi (prod namunasidagidek). */
const comparisonRow = (branch, value) => ({
  branchId: branch.id,
  branchName: branch.name,
  current: value,
  previous: { amount: 0, count: 0 },
});

export const mocks = {
  async getPublicOrganization() {
    await delay(150);
    return { name: 'IT Live academy', type: null, logo: null };
  },

  /** Test akkaunt .env dagi VITE_MOCK_PHONE / VITE_MOCK_PASSWORD dan olinadi. */
  async login({ phone, password }) {
    await delay(600);

    const { phone: mockPhone, password: mockPassword } = env.mockUser;
    // Prod kabi: avval raqam, keyin parol tekshiriladi (401 + server xabari)
    if (!mockPhone || phone !== mockPhone) {
      throw apiError('phone_not_registered', {
        status: 401,
        message: i18n.t('errors.phoneNotRegistered'),
      });
    }
    if (password !== mockPassword) {
      throw apiError('invalid_password', {
        status: 401,
        message: i18n.t('errors.invalidPassword'),
      });
    }

    return { access: 'mock-access-token', refresh: 'mock-refresh-token' };
  },

  async requestResetOtp({ phone }) {
    await delay(600);
    if (phone !== env.mockUser.phone) {
      throw apiError('phone_not_registered', {
        status: 404,
        message: i18n.t('errors.phoneNotRegistered'),
      });
    }
    return { telegramUrl: 'https://t.me/markaz_bot' };
  },

  async getProfile() {
    await delay(120);
    return {
      firstName: 'Sahab',
      lastName: 'Admin',
      role: 'founder',
      currentBranchId: storage.get(CURRENT_BRANCH_KEY) ?? MOCK_BRANCHES[1].id,
      unreadNotifications: 39,
    };
  },

  async setCurrentBranch(branchId) {
    await delay(500);
    storage.set(CURRENT_BRANCH_KEY, branchId);
    return { currentBranchId: branchId };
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
    return MOCK_BRANCHES;
  },

  async getDashboard(branchId) {
    await delay(250);
    const { stats, quality, attendance } = branchDataFor(branchId);
    return { stats, quality, attendance };
  },

  async getActiveStudentsGrowth(branchId, { to }) {
    await delay(200);
    const { growthStart, growthEnd } = branchDataFor(branchId);
    const end = new Date(to);
    const months = Array.from({ length: 6 }, (_, i) => {
      const date = new Date(end.getFullYear(), end.getMonth() - 5 + i, 1);
      return { year: date.getFullYear(), month: date.getMonth(), count: i === 5 ? growthEnd : 0 };
    });
    return { start: growthStart, end: growthEnd, months };
  },

  /** Bitta filial — o'sha filial qatori; "Barcha filiallar" — umumiy + har bir filial. */
  async getIncomeDebt(branchId) {
    await delay(200);
    const branches =
      branchId === ALL_BRANCHES ? MOCK_BRANCHES : MOCK_BRANCHES.filter((b) => b.id === branchId);

    return {
      total:
        branchId === ALL_BRANCHES
          ? {
              income: {
                current: branchDataFor(ALL_BRANCHES).income,
                previous: { amount: 0, count: 0 },
              },
              debt: {
                current: branchDataFor(ALL_BRANCHES).debt,
                previous: { amount: 0, count: 0 },
              },
            }
          : null,
      income: branches.map((branch) => comparisonRow(branch, BRANCH_DATA[branch.id].income)),
      debt: branches.map((branch) => comparisonRow(branch, BRANCH_DATA[branch.id].debt)),
    };
  },

  /** Oylar kesimida tushum, xarajat va sof foyda. Faqat ma'lumoti bor oylar qaytadi. */
  async getFinanceMonthly(branchId, months) {
    await delay(200);
    const { finance } = branchDataFor(branchId);
    if (!finance) return { months: [] };

    const today = new Date();
    return {
      range: months,
      months: [{ year: today.getFullYear(), month: today.getMonth(), ...finance }],
    };
  },

  async globalSearch(query, branchId) {
    await delay(250);
    return { data: searchDirectory(query, branchId) };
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
