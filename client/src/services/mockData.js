/**
 * Mock rejim uchun filiallar kesimidagi ma'lumotlar (prod'dagi namunaga mos).
 * Backend ulangach — mocks.js bilan birga o'chiriladi.
 */

import { ALL_BRANCHES } from '@/config/routes';

export { ALL_BRANCHES };

export const MOCK_BRANCHES = [
  { id: 'c7d2e9a1-5b4f-4e6d-8a1c-3f9b2e7d4a60', name: 'IT Live sayxun filial', isActive: true },
  { id: 'b1f6a0d2-4c3e-4f5a-9b8c-2d7e6f1a3c90', name: "Xalqlar do'stligi filiali", isActive: true },
];

const EMPTY_STATS = {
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
};

/** Har bir filialning joriy oydagi holati */
export const BRANCH_DATA = {
  [MOCK_BRANCHES[0].id]: {
    stats: {
      ...EMPTY_STATS,
      activeGroups: 5,
      activeStudents: 23,
      paidThisMonth: 15,
      debtors: 8,
      joinedThisMonth: 23,
      newDebtors: 8,
      trial: 3,
      trialExpired: 3,
    },
    quality: { errors: 0, fixed: 0, unfixable: 0, queued: 23 },
    // Foizlarda: qilindi / qolgan, keldi / kelmadi
    attendance: { done: 100, pending: 0, came: 85.9, missed: 14.1 },
    growthStart: 0,
    growthEnd: 23,
    income: { amount: 9_600_000, count: 20 },
    debt: { amount: 3_066_000, count: 8 },
    finance: { income: 9_600_000, expenses: 6_700_000, profit: 2_295_000 },
  },
  [MOCK_BRANCHES[1].id]: {
    stats: { ...EMPTY_STATS },
    quality: { errors: 0, fixed: 0, unfixable: 0, queued: 1 },
    attendance: null,
    growthStart: 0,
    growthEnd: 0,
    income: { amount: 0, count: 0 },
    debt: { amount: 0, count: 0 },
    finance: null,
  },
};

const sumBy = (items, pick) => items.reduce((total, item) => total + (pick(item) ?? 0), 0);

/** "Barcha filiallar" uchun yig'indi */
export function branchDataFor(branchId) {
  if (branchId !== ALL_BRANCHES) return BRANCH_DATA[branchId] ?? BRANCH_DATA[MOCK_BRANCHES[1].id];

  const items = Object.values(BRANCH_DATA);
  const stats = Object.fromEntries(
    Object.keys(EMPTY_STATS).map((key) => [key, sumBy(items, (item) => item.stats[key])]),
  );
  const finances = items.map((item) => item.finance).filter(Boolean);

  return {
    stats,
    quality: {
      errors: sumBy(items, (item) => item.quality.errors),
      fixed: sumBy(items, (item) => item.quality.fixed),
      unfixable: sumBy(items, (item) => item.quality.unfixable),
      queued: sumBy(items, (item) => item.quality.queued),
    },
    attendance: items.find((item) => item.attendance)?.attendance ?? null,
    growthStart: sumBy(items, (item) => item.growthStart),
    growthEnd: sumBy(items, (item) => item.growthEnd),
    income: {
      amount: sumBy(items, (item) => item.income.amount),
      count: sumBy(items, (item) => item.income.count),
    },
    debt: {
      amount: sumBy(items, (item) => item.debt.amount),
      count: sumBy(items, (item) => item.debt.count),
    },
    finance: finances.length
      ? {
          income: sumBy(finances, (f) => f.income),
          expenses: sumBy(finances, (f) => f.expenses),
          profit: sumBy(finances, (f) => f.profit),
        }
      : null,
  };
}
