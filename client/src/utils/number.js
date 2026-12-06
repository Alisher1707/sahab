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
