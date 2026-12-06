import { env } from '@/config/env';
import { api } from '@/services/api';
import { mocks } from '@/services/mocks';
import { toIsoDate } from '@/utils/date';

const rangeParams = ({ from, to }) => ({ date_from: toIsoDate(from), date_to: toIsoDate(to) });

export const dashboardService = {
  /** Kartalar raqamlari, sifat nazorati va davomat — tanlangan oy bo'yicha */
  async getSummary({ year, month }) {
    if (env.useMocks) return mocks.getDashboard({ year, month });
    const { data } = await api.get('/management/dashboard/', {
      params: { year, month: month + 1 },
    });
    return data;
  },

  async getActiveStudentsGrowth(range) {
    if (env.useMocks) return mocks.getActiveStudentsGrowth(range);
    const { data } = await api.get('/management/dashboard/active-students/', {
      params: rangeParams(range),
    });
    return data;
  },

  async getIncomeDebt(range) {
    if (env.useMocks) return mocks.getIncomeDebt(range);
    const { data } = await api.get('/management/dashboard/income-debt/', {
      params: rangeParams(range),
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
