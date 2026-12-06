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

/**
 * Prod tarjima fayllari (prod/<til>/<namespace>.json) — prod saytdan olingan, matnlar
 * so'zma-so'z bir xil. Kerak bo'lganda alohida bo'lak sifatida yuklanadi:
 * useTranslation('student'), useTranslation('common') ...
 * Ularning o'zbekchasi allaqachon yangi alifboda — o'girilmaydi.
 */
const prodNamespaces = import.meta.glob('./prod/*/*.json', { import: 'default' });

const prodBackend = {
  type: 'backend',
  read(language, namespace, callback) {
    const load = prodNamespaces[`./prod/${language}/${namespace}.json`];
    if (!load) {
      callback(null, {});
      return;
    }
    load()
      .then((data) => callback(null, data))
      .catch((error) => callback(error, null));
  },
};

/*
 * Namespace'lar:
 *  - translation — bizning interfeys matnlari (uz uchun yangi alifboga o'giriladi,
 *                  faqat `raw.*` kalitlari prod'dagi kabi o'girilmaydi)
 *  - help        — yordam hujjatlari (prod'dagi kabi o'girilmaydi)
 *  - common, student, sales, ... — prod tarjimalari (prodBackend orqali)
 */
i18n
  .use(prodBackend)
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      uz: { translation: { ...transformResources(uz), raw: uz.raw }, help: helpUz },
      ru: { translation: ru, help: helpRu },
      en: { translation: en, help: helpEn },
    },
    partialBundledLanguages: true,
    ns: ['translation', 'help'],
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
