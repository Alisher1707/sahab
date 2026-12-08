/**
 * Marketing uchun umumiy narsalar: kanallar, havola joylashuvlari, qisqa havola manzili.
 */
import { randomBytes } from 'node:crypto';

import { env } from '#src/config/env.js';
import { pick } from '#src/utils/i18n.js';

/** Lid kanallari (prod marketing-connect `channels`) */
export const CHANNELS = [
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

/** Havola qayerda ishlatiladi — [qiymat, { uz, ru, en }] */
const PLACEMENTS = [
  ['banner', { uz: 'Banner', ru: 'Баннер', en: 'Banner' }],
  ['flyer', { uz: 'Flayer', ru: 'Флаер', en: 'Flyer' }],
  ['business_card', { uz: 'Vizitka', ru: 'Визитка', en: 'Business card' }],
  ['billboard', { uz: 'Bilbord', ru: 'Билборд', en: 'Billboard' }],
  ['poster', { uz: 'Afisha', ru: 'Афиша', en: 'Poster' }],
  ['youtube', { uz: 'YouTube', ru: 'YouTube', en: 'YouTube' }],
  ['instagram_bio', { uz: 'Instagram bio', ru: 'Instagram bio', en: 'Instagram bio' }],
  ['telegram_post', { uz: 'Telegram post', ru: 'Пост в Telegram', en: 'Telegram post' }],
  ['blogger', { uz: 'Bloger', ru: 'Блогер', en: 'Blogger' }],
  ['sms', { uz: 'SMS', ru: 'SMS', en: 'SMS' }],
  ['event', { uz: 'Tadbir', ru: 'Мероприятие', en: 'Event' }],
  ['other', { uz: 'Boshqa', ru: 'Другое', en: 'Other' }],
];
export const PLACEMENT_VALUES = PLACEMENTS.map(([value]) => value);

const TARGETS = [
  ['telegram_bot', { uz: 'Telegram bot', ru: 'Telegram-бот', en: 'Telegram bot' }],
  ['website_form', { uz: 'Sayt formasi', ru: 'Форма на сайте', en: 'Website form' }],
  ['landing', { uz: 'Landing', ru: 'Лендинг', en: 'Landing' }],
  ['instagram', { uz: 'Instagram', ru: 'Instagram', en: 'Instagram' }],
  ['url', { uz: 'Boshqa manzil', ru: 'Другой адрес', en: 'Other URL' }],
];
export const TARGET_VALUES = TARGETS.map(([value]) => value);

export const placementOptions = (lang) =>
  PLACEMENTS.map(([value, label]) => ({ value, label: pick(lang, label) }));
export const targetOptions = (lang) =>
  TARGETS.map(([value, label]) => ({ value, label: pick(lang, label) }));
export const placementLabel = (lang, value) => {
  const found = PLACEMENTS.find(([key]) => key === value);
  return found ? pick(lang, found[1]) : value;
};

/** Qisqa havola: `${PUBLIC_URL}/l/<code>` */
export const shortUrl = (code) => `${env.publicUrl}/l/${code}`;

const ALPHABET = 'abcdefghijkmnpqrstuvwxyz23456789';
/** 7 belgili kod (chalkash belgilar — 0/o, 1/l — ishlatilmaydi) */
export function newCode(length = 7) {
  const bytes = randomBytes(length);
  return Array.from(bytes, (byte) => ALPHABET[byte % ALPHABET.length]).join('');
}

/** Foydalanuvchi kiritgan manzil: protokol bo'lmasa https:// qo'shiladi */
export function normalizeUrl(value) {
  const text = String(value ?? '').trim();
  if (!text) return '';
  return /^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`;
}

/** Instagram profili: "@user", "instagram.com/user" yoki to'liq manzil → https://instagram.com/user */
export function instagramUrl(value) {
  const text = String(value ?? '').trim();
  if (!text) return '';
  if (text.startsWith('@')) return `https://instagram.com/${text.slice(1)}`;
  if (!text.includes('.') && !text.includes('/')) return `https://instagram.com/${text}`;
  return normalizeUrl(text);
}
