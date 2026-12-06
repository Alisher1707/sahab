import { monthName } from '@/utils/date';

/** Tushum / xarajat / sof foyda qatorlari (ranglar prod'dagi bilan bir xil) */
export const FINANCE_SERIES = [
  { key: 'income', color: '#4DA5F5', dot: 'rounded-full', line: true },
  { key: 'expenses', color: '#E84949', dot: 'rounded-full', line: true },
  { key: 'profit', color: '#22c55e', dot: 'rounded-sm', line: false },
];

/** Prod'dagi kabi: oy nomining 4 harfi + yilning oxirgi 2 raqami — "Deka '26" */
export const financeMonthLabel = ({ year, month }, lng) =>
  `${monthName(month, lng).slice(0, 4)} '${String(year).slice(-2)}`;
