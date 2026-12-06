/** 1250000 → "1 250 000" (prod'dagi kabi bo'shliq bilan) */
export function formatNumber(value) {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return Math.round(value)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

/** O'zgarish foizi: oldingi 0 bo'lsa — hisoblab bo'lmaydi (null) */
export function percentChange(current, previous) {
  if (!previous) return null;
  return ((current - previous) / previous) * 100;
}

/**
 * Foiz: 85.9 → "85,9%" (uz/ru — vergul, en — nuqta), 100 → "100%".
 * `signed` — musbat qiymat oldiga "+" qo'yiladi.
 */
export function formatPercent(value, lng = 'uz', { signed = false } = {}) {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  const rounded = Math.round(value * 10) / 10;
  const text = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  const localized = lng === 'en' ? text : text.replace('.', ',');
  return `${signed && rounded > 0 ? '+' : ''}${localized}%`;
}

/** Katta summa grafik o'qi uchun: 2500000 → "2,5 mln", 0 → "0" */
export function formatCompactMillions(value, lng = 'uz', unit = 'mln') {
  if (!value) return '0';
  const millions = value / 1_000_000;
  const text = Number.isInteger(millions)
    ? String(millions)
    : String(Math.round(millions * 10) / 10);
  return `${lng === 'en' ? text : text.replace('.', ',')} ${unit}`;
}
