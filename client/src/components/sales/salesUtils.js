import { formatNumber } from '@/utils/number';

/** Prod varonka / ustun ranglari palitrasi */
export const SALES_COLORS = [
  '#0068ff',
  '#3b82f6',
  '#0ea5e9',
  '#14b8a6',
  '#22c55e',
  '#84cc16',
  '#f59e0b',
  '#f97316',
  '#ef4444',
  '#ec4899',
  '#8b5cf6',
  '#9ca3af',
];

const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());

/** Vazifa muddati holati: overdue | today | tomorrow | future | none */
export function dueState(dueAt, now = new Date()) {
  if (!dueAt) return 'none';
  const due = new Date(dueAt);
  if (due < now) return 'overdue';
  const days = Math.round((startOfDay(due) - startOfDay(now)) / 864e5);
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  return 'future';
}

export const money = (value) => (value ? formatNumber(value) : '0');

/** Drag-n-drop nishoni: "stage:<id>" yoki "stage:<id>:section:<id>" */
export const dropId = (stageId, sectionId) =>
  sectionId ? `stage:${stageId}:section:${sectionId}` : `stage:${stageId}`;

export const parseDropId = (value) => {
  const [, stage, , section] = String(value).split(':');
  return { stage, section: section ?? null };
};

export const errorText = (error) => error?.response?.data?.message ?? error?.message;

const pad = (n) => String(n).padStart(2, '0');
export const shortDate = (value) => {
  const date = new Date(value);
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
};
