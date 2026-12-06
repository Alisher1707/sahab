import i18n from 'i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import { initReactI18next } from 'react-i18next';

import { DEFAULT_LANGUAGE, SUPPORTED_LANGUAGES } from './languages';
import en from './locales/en.json';
import helpEn from './locales/help/en.json';
import helpRu from './locales/help/ru.json';
import helpUz from './locales/help/uz.json';
import ru from './locales/ru.json';
import uz from './locales/uz.json';
import { transformResources } from './uzAlphabet';

/*
 * Namespace'lar:
 *  - translation — interfeys matnlari (uz uchun yangi alifboga o'giriladi,
 *                  faqat `raw.*` kalitlari prod'dagi kabi o'girilmaydi)
 *  - help        — yordam hujjatlari (prod'dagi kabi o'girilmaydi)
 */
i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      uz: { translation: { ...transformResources(uz), raw: uz.raw }, help: helpUz },
      ru: { translation: ru, help: helpRu },
      en: { translation: en, help: helpEn },
    },
    defaultNS: 'translation',
    fallbackLng: DEFAULT_LANGUAGE,
    supportedLngs: SUPPORTED_LANGUAGES,
    load: 'languageOnly',
    // Birinchi tashrifda — o'zbekcha (prod kabi), keyin foydalanuvchi tanlovi eslab qolinadi
    detection: {
      order: ['localStorage'],
      lookupLocalStorage: 'i18nextLng',
      caches: ['localStorage'],
    },
    interpolation: {
      escapeValue: false, // React o'zi XSS'dan himoya qiladi
    },
    returnNull: false,
  });

const syncHtmlLang = (lng) => {
  document.documentElement.lang = lng;
};

syncHtmlLang(i18n.resolvedLanguage ?? DEFAULT_LANGUAGE);
i18n.on('languageChanged', syncHtmlLang);

export default i18n;
