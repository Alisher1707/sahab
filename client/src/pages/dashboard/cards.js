import {
  ArrowDownToLine,
  CircleCheck,
  CircleDollarSign,
  CirclePause,
  CirclePlay,
  Clock,
  CreditCard,
  Folders,
  GraduationCap,
  RotateCcw,
  TriangleAlert,
  UserMinus,
  UserX,
} from 'lucide-react';

import { BRANCH_PAGES } from '@/config/routes';

/** Talabalar ro'yxatiga filtr bilan o'tish: ?f={"op":"and","rules":[...]} (prod formati) */
const studentsFilter = (field, value) => ({
  page: BRANCH_PAGES.students,
  search: `f=${encodeURIComponent(
    JSON.stringify({ op: 'and', rules: [{ field, op: 'in', value: [value] }] }),
  )}`,
});

const state = (value) => studentsFilter('student_state', value);
const payment = (value) => studentsFilter('payment_status', value);

/**
 * Dashboard kartalari. Tartib — standart (qayta o'rnatishda shu tartib tiklanadi).
 * `tone` — ikonka rangi, `soft` — yordam belgisi va modal uchun och fon (Tailwind palitrasi).
 */
export const DASHBOARD_CARDS = [
  {
    key: 'activeGroups',
    icon: Folders,
    tone: 'text-violet-500',
    soft: 'bg-violet-500/10',
    link: { page: BRANCH_PAGES.groups, search: 'status=active' },
  },
  {
    key: 'activeStudents',
    icon: GraduationCap,
    tone: 'text-blue-500',
    soft: 'bg-blue-500/10',
    link: state('active'),
  },
  {
    key: 'paidThisMonth',
    icon: CreditCard,
    tone: 'text-green-500',
    soft: 'bg-green-500/10',
    link: state('paid_this_month'),
  },
  {
    key: 'debtors',
    icon: CircleDollarSign,
    tone: 'text-red-500',
    soft: 'bg-red-500/10',
    link: payment('debtor'),
    debtorsBoard: true,
  },
  {
    key: 'oldDebtors',
    icon: CircleDollarSign,
    tone: 'text-red-700',
    soft: 'bg-red-700/10',
    link: payment('old_debtor'),
  },
  {
    key: 'joinedThisMonth',
    icon: ArrowDownToLine,
    tone: 'text-emerald-500',
    soft: 'bg-emerald-500/10',
    link: state('joined_this_month'),
  },
  {
    key: 'newDebtors',
    icon: CircleDollarSign,
    tone: 'text-orange-500',
    soft: 'bg-orange-500/10',
    link: payment('new_debtor'),
  },
  {
    key: 'trial',
    icon: Clock,
    tone: 'text-yellow-500',
    soft: 'bg-yellow-500/10',
    link: state('trial'),
  },
  {
    key: 'trialExpired',
    icon: Clock,
    tone: 'text-red-500',
    soft: 'bg-red-500/10',
    link: state('trial_expired'),
  },
  {
    key: 'notAttending',
    icon: TriangleAlert,
    tone: 'text-pink-500',
    soft: 'bg-pink-500/10',
    link: state('not_attending'),
  },
  {
    key: 'frozen',
    icon: CirclePause,
    tone: 'text-sky-500',
    soft: 'bg-sky-500/10',
    link: state('frozen'),
  },
  {
    key: 'leftFromActive',
    icon: UserMinus,
    tone: 'text-rose-500',
    soft: 'bg-rose-500/10',
    link: state('left_from_active'),
  },
  {
    key: 'leftFromTrial',
    icon: UserX,
    tone: 'text-orange-500',
    soft: 'bg-orange-500/10',
    link: state('left_from_trial'),
  },
  {
    key: 'leftButActive',
    icon: CircleCheck,
    tone: 'text-lime-500',
    soft: 'bg-lime-500/10',
    link: state('left_but_active'),
  },
  {
    key: 'restoredFromFrozen',
    icon: CirclePlay,
    tone: 'text-teal-500',
    soft: 'bg-teal-500/10',
    link: state('restored_from_frozen'),
  },
  {
    key: 'restoredFromArchive',
    icon: RotateCcw,
    tone: 'text-amber-500',
    soft: 'bg-amber-500/10',
    link: state('restored_from_archive'),
  },
];

export const DEFAULT_CARD_ORDER = DASHBOARD_CARDS.map((card) => card.key);

const CARDS_BY_KEY = Object.fromEntries(DASHBOARD_CARDS.map((card) => [card.key, card]));

/**
 * Saqlangan sozlamani joriy kartalar bilan birlashtiradi:
 * noma'lum kalitlar tashlanadi, yangi qo'shilgan kartalar oxiriga qo'shiladi.
 */
export function resolveCards(prefs) {
  const saved = (prefs?.order ?? []).filter((key) => CARDS_BY_KEY[key]);
  const order = [...saved, ...DEFAULT_CARD_ORDER.filter((key) => !saved.includes(key))];
  const hidden = new Set(prefs?.hidden ?? []);

  return order.map((key) => ({ ...CARDS_BY_KEY[key], hidden: hidden.has(key) }));
}
