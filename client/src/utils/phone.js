import {
  defaultCountries,
  getActiveFormattingMask,
  guessCountryByPartialPhoneNumber,
} from 'react-international-phone';

const MIN_DIGITS = 6;
const MAX_DIGITS = 15;

const digitsOnly = (value = '') => value.replace(/\D/g, '');

/** E.164 raqamni (+998901234567) davlat va milliy qismga ajratadi. */
function splitPhone(phone) {
  const { country } = guessCountryByPartialPhoneNumber({ phone, countries: defaultCountries });
  const national = country ? digitsOnly(phone).slice(country.dialCode.length) : digitsOnly(phone);
  return { country, national };
}

/** Faqat dial code kiritilgan holat ("+998") ham bo'sh hisoblanadi. */
export function isPhoneEmpty(phone) {
  return splitPhone(phone).national.length === 0;
}

/**
 * Raqam davlat formatiga ko'ra to'liq kiritilganmi.
 * Masalan, O'zbekiston uchun mask "(..) ... .. .." — 9 ta raqam bo'lishi shart.
 */
export function isPhoneComplete(phone) {
  const { country, national } = splitPhone(phone);
  if (!country) return false;

  const mask = getActiveFormattingMask({ phone, country, defaultMask: '' });
  if (mask) {
    return national.length === (mask.match(/\./g) ?? []).length;
  }

  return national.length >= MIN_DIGITS && national.length <= MAX_DIGITS;
}

/** "+998913005617" → "+998 91 300 56 17" (prod jadvallaridagi ko'rinish) */
export function formatPhone(phone) {
  if (!phone) return '';
  const digits = digitsOnly(phone);
  if (digits.startsWith('998') && digits.length === 12) {
    const n = digits.slice(3);
    return `+998 ${n.slice(0, 2)} ${n.slice(2, 5)} ${n.slice(5, 7)} ${n.slice(7)}`;
  }
  return phone.startsWith('+') ? phone : `+${digits}`;
}
