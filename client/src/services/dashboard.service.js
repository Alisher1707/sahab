import { env } from '@/config/env';
import { api } from '@/services/api';
import { mocks } from '@/services/mocks';
import { toIsoDate } from '@/utils/date';

const rangeParams = ({ from, to }) => ({ date_from: toIsoDate(from), date_to: toIsoDate(to) });

/** branchId === 'all' bo'lsa — barcha filiallar (parametr yuborilmaydi) */
const branchParams = (branchId) => (branchId === 'all' ? {} : { branch: branchId });

export const dashboardService = {
  /** Kartalar raqamlari, sifat nazorati va davomat — tanlangan oy bo'yicha */
  async getSummary(branchId, { year, month }) {
    if (env.isMock('dashboard')) return mocks.getDashboard(branchId, { year, month });
    const { data } = await api.get('/management/dashboard/', {
      params: { ...branchParams(branchId), year, month: month + 1 },
    });
    return data;
  },

  async getActiveStudentsGrowth(branchId, range) {
    if (env.isMock('dashboard')) return mocks.getActiveStudentsGrowth(branchId, range);
    const { data } = await api.get('/management/dashboard/growth/', {
      params: { ...branchParams(branchId), ...rangeParams(range) },
    });
    return data;
  },

  async getIncomeDebt(branchId, range) {
    if (env.isMock('dashboard')) return mocks.getIncomeDebt(branchId, range);
    const { data } = await api.get('/management/dashboard/income-debt/', {
      params: { ...branchParams(branchId), ...rangeParams(range) },
    });
    return data;
  },

  /** Tushum, xarajat va sof foyda — oxirgi `months` oy kesimida */
  async getFinanceMonthly(branchId, months) {
    if (env.isMock('dashboard')) return mocks.getFinanceMonthly(branchId, months);
    const { data } = await api.get('/finance/payments/monthly-chart/', {
      params: { ...branchParams(branchId), months },
    });
    return data;
  },

  /** Kartalar tartibi va yashirilganlari: { order: string[], hidden: string[] } | null */
  async getCardPrefs() {
    if (env.useMocks) return mocks.getDashboardCardPrefs();
    const { data } = await api.get('/accounts/preferences/');
    return data?.dashboard_cards ?? null;
  },

  async saveCardPrefs(prefs) {
    if (env.useMocks) return mocks.saveDashboardCardPrefs(prefs);
    await api.patch('/accounts/preferences/', { dashboard_cards: prefs });
    return prefs;
  },
};
