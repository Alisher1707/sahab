/** Qo'llab-quvvatlanadigan tillar. Nomlar prod'dagi kabi inglizcha ko'rsatiladi. */
export const LANGUAGES = [
  { code: 'uz', label: 'Uzbek', flag: '/flags/uz.svg' },
  { code: 'ru', label: 'Russian', flag: '/flags/ru.svg' },
  { code: 'en', label: 'English', flag: '/flags/en.svg' },
];

export const DEFAULT_LANGUAGE = 'uz';

export const SUPPORTED_LANGUAGES = LANGUAGES.map((language) => language.code);

export function getLanguage(code) {
  return LANGUAGES.find((language) => language.code === code) ?? LANGUAGES[0];
}
