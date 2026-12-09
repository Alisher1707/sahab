import { useTranslation } from 'react-i18next';

/** Prod tonlari: ok — yashil, wr — sariq, nm — kulrang, er — qizil, in — ko'k, ut — binafsha */
export const TONE_DOT = {
  ok: 'bg-positive',
  wr: 'bg-warning',
  nm: 'bg-hint',
  er: 'bg-danger',
  in: 'bg-[var(--sh-text-info)]',
  ut: 'bg-[var(--sh-text-utility)]',
};
export const TONE_CELL = {
  ok: 'bg-tone-success-bg text-text-positive',
  wr: 'bg-tone-warning-bg text-text-warning',
  nm: 'bg-generic text-hint',
  er: 'bg-tone-danger-bg text-text-danger',
  in: 'bg-tone-info-bg text-text-info',
  ut: 'bg-tone-utility-bg text-text-utility',
};

export const STATUS_TONE = {
  present: 'ok',
  left: 'ok',
  late: 'wr',
  no_out: 'wr',
  waiting: 'nm',
  not_yet: 'nm',
  recheck: 'wr',
  absent: 'er',
  excused: 'in',
  outside: 'in',
  off: 'nm',
  extra: 'ut',
};

const pad = (n) => String(n).padStart(2, '0');
/** ISO vaqt belgisi → "HH:MM" (bugun bo'lmasa "DD.MM HH:MM") */
export function timeOf(at) {
  if (!at) return '';
  const date = new Date(at);
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Daqiqa → "1 s 25 d" / "25 daq" */
export function useDuration() {
  const { t } = useTranslation('davomat');
  return (minutes) => {
    if (!minutes) return '0';
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return h ? t('units.hm', { h, m }) : t('units.min', { n: m });
  };
}

/** Ro'yxat ustunlari uchun kichik sarlavha */
export const th =
  'whitespace-nowrap border-b border-line px-3 py-2 text-start text-[12px] font-medium text-secondary';
export const td = 'border-b border-line px-3 py-2 align-middle text-[13px]';

export const errorText = (error) => error?.response?.data?.message ?? error?.message ?? '';

/** Hafta kunlari (1 — dushanba ... 7 — yakshanba) uchun prod qisqartmalari */
export const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7];
export const weekdayLabel = (t, day) => t(`weekday.${day - 1}`);
