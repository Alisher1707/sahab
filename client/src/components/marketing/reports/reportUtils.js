import { formatNumber } from '@/utils/number';

/** Jadval ustunlari: kalit, son bosilsa ochiladigan lidlar (metric) va pul ekanligi */
export const COLUMNS = [
  { key: 'spend', money: true },
  { key: 'leads', metric: 'lead' },
  { key: 'cpl', money: true },
  { key: 'contacted', metric: 'contacted' },
  { key: 'trials', metric: 'trial' },
  { key: 'paid', metric: 'paid' },
  { key: 'cps', money: true },
  { key: 'revenue', money: true },
  { key: 'exact_share' },
];

export const money = (value) => (value === null || value === undefined ? '—' : formatNumber(value));
