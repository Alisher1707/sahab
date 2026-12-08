import { formatNumber } from '@/utils/number';

/** So'm (yoki valyuta ko'rsatilmagan) — butun son bo'shliq bilan */
export const isSom = (currency) => !currency || currency === 'UZS';

/** Bo'sh qiymat "—" */
export const plain = (value) =>
  value === null || value === undefined || value === '' ? '—' : formatNumber(Number(value));

/** Kabinet valyutasida: USD → "$12,5", so'm → "125 000", boshqa → "12,5 EUR" (prod `P`) */
export function money(value, currency) {
  if (isSom(currency) || value === null || value === undefined || value === '') return plain(value);
  const fixed = Number(value).toFixed(2).replace(/\.00$/, '');
  const [int, frac] = fixed.split('.');
  const text = `${int.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')}${frac ? `,${frac}` : ''}`;
  return currency === 'USD' ? `$${text}` : `${text} ${currency}`;
}

/** Son (null → 0) */
export const count = (value) => formatNumber(value ?? 0);

export const num = (value) => {
  const n = typeof value === 'string' ? Number.parseFloat(value) : (value ?? 0);
  return Number.isFinite(n) ? n : 0;
};

/** Meta holati → kalit va ohang (prod `le`) */
export function statusInfo(status) {
  const value = (status || '').toUpperCase();
  if (value === 'ACTIVE') return { key: 'active', tone: 'success' };
  if (value.includes('PAUSED')) return { key: 'paused', tone: 'neutral' };
  if (value === 'DELETED' || value === 'ARCHIVED') return { key: 'archived', tone: 'neutral' };
  if (value === 'WITH_ISSUES' || value === 'DISAPPROVED') return { key: 'issues', tone: 'danger' };
  if (value === 'PENDING_REVIEW' || value === 'IN_PROCESS' || value.startsWith('PENDING')) {
    return { key: 'review', tone: 'info' };
  }
  return { key: 'other', tone: 'neutral' };
}

const hasActivity = (row) =>
  [
    row.spend,
    row.manual_spend,
    row.impressions,
    row.clicks,
    row.reach,
    row.leads_meta,
    row.leads,
    row.trial,
    row.sales,
  ].some((value) => num(value) !== 0);

/** To'xtatilgan va bu davrda hech qanday faoliyati yo'q kampaniya (prod `Ms`) */
export const isIdle = (row) => {
  const { key } = statusInfo(row.effective_status || row.status);
  return (
    (key === 'paused' || key === 'archived') &&
    row.links.length === 0 &&
    !hasActivity(row) &&
    !row.ads.some(hasActivity)
  );
};

/** Kanallar (prod marketing-connect `Ns`) */
export const SPEND_CHANNELS = [
  'facebook_ads',
  'instagram_ads',
  'messenger_ads',
  'instagram_organic',
  'facebook_organic',
  'messenger_organic',
  'telegram_ads',
  'telegram_channel',
  'telegram_organic',
  'youtube_organic',
  'youtube_ads',
  'website',
  'call',
  'walk_in',
  'referral',
  'link',
  'other',
];
