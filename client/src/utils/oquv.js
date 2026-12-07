/**
 * O'quv bo'limi (LTV, ushlab qolish) uchun formatlash yordamchilari — prod'dagi
 * `jy`, `dh`, `D$`, `KW`, `VW`, `HW`, `GW`, `WW` funksiyalarining aynan nusxasi.
 */
import { formatNumber } from './number';

/** uz/ru — kasr vergul bilan */
const commaLocale = (lng) => !lng || /^(uz|ru)/.test(lng);

/** Butun son: 417391.3 → "417 391", null → "—" */
export const fmtInt = (value) =>
  value === null || value === undefined || Number.isNaN(value) ? '—' : formatNumber(value);

/** Kasr (1 xona, ortiqcha nol tashlanadi): 1.15 → "1,1" (uz), 6.4 → "6,4" */
export const fmtDec = (value, lng, digits = 1) => {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  const text = Number(value).toFixed(digits).replace(/\.0+$/, '');
  return commaLocale(lng) ? text.replace('.', ',') : text;
};

/** Foiz: 66.7 → "66,7%" */
export const fmtPct = (value, lng) =>
  value === null || value === undefined ? '—' : `${fmtDec(value, lng)}%`;

/** "2026-12-07" → "07.12.2026", "2026-12" → "12.2026" */
export const fmtIsoDate = (value) => {
  if (!value) return '—';
  const [year, month, day] = value.slice(0, 10).split('-');
  return day ? `${day}.${month}.${year}` : `${month}.${year}`;
};

/** Markazga nisbatan farq matni: "markazdan +28%" */
export const diffText = (t, value) => {
  if (value === null || value === undefined) return '—';
  if (value > 0) return t('common.diffUp', { value });
  if (value < 0) return t('common.diffDown', { value: Math.abs(value) });
  return t('common.diffSame');
};

/** Farq foizi: 28 → "+28%", -9 → "−9%", 0 → "0%" */
export const diffPct = (value) => {
  if (value === null || value === undefined) return '—';
  if (value > 0) return `+${value}%`;
  if (value < 0) return `−${Math.abs(value)}%`;
  return '0%';
};

/** Xavf belgisi matni: { key: 'low_attendance', value: 67 } → "Davomati 67%" */
export const signalText = (t, signal) =>
  t(`risk.signals.${signal.key}`, { value: signal.value ?? '' });

/** "Yarmi neça oyda ketadi": aniq qiymat, "kamida N oy" yoki "—" */
export const halfLifeText = (t, lng, value, min) => {
  if (value !== null && value !== undefined)
    return t('common.months', { value: fmtDec(value, lng) });
  if (min !== null && min !== undefined)
    return t('ltv.cards.halfLifeMin', { value: fmtDec(min, lng) });
  return '—';
};
