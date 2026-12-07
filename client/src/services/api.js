import axios from 'axios';

import { env } from '@/config/env';
import { ROUTES } from '@/config/routes';
import i18n from '@/i18n';
import { tokenStorage } from '@/services/tokenStorage';

/** Barcha backend so'rovlari shu instance orqali o'tadi. */
export const api = axios.create({
  baseURL: env.apiUrl,
  timeout: 20_000,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const access = tokenStorage.getAccess();
  if (access) {
    config.headers.Authorization = `Bearer ${access}`;
  }
  config.headers['Accept-Language'] = i18n.resolvedLanguage;
  return config;
});

/** Bir vaqtda kelgan 401'lar uchun bitta refresh so'rovi */
let refreshing = null;

function refreshAccess() {
  const refresh = tokenStorage.get()?.refresh;
  if (!refresh) return Promise.reject(new Error('no refresh token'));
  refreshing ??= axios
    .post(`${env.apiUrl}/accounts/token/refresh/`, { refresh })
    .then(({ data }) => {
      tokenStorage.set({ access: data.data.access, refresh });
      return data.data.access;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

/**
 * Access token muddati tugasa — refresh orqali yangilab, so'rov bir marta qaytariladi.
 * Refresh ham yaroqsiz bo'lsa — tokenlar o'chiriladi va login sahifasiga qaytiladi.
 */
api.interceptors.response.use(undefined, async (error) => {
  const { config, response } = error;
  const isAuthCall = config?.url?.startsWith('/accounts/login') || config?.url?.includes('token');
  if (response?.status !== 401 || !config || config._retried || isAuthCall) throw error;

  try {
    const access = await refreshAccess();
    config._retried = true;
    config.headers.Authorization = `Bearer ${access}`;
    return api(config);
  } catch {
    tokenStorage.clear();
    if (window.location.pathname === ROUTES.auth.login) throw error;
    window.location.assign(ROUTES.auth.login);
    // Sahifa qayta yuklanguncha xato oynasi ko'rinmasligi uchun so'rov tugamaydi
    return new Promise(() => {});
  }
});

/**
 * Xatoni foydalanuvchiga ko'rsatiladigan i18n kalitiga aylantiradi.
 * Backend `{ code, message }` qaytarsa, `code` ustun turadi.
 */
export function getErrorKey(error) {
  // Mock xatolari ham axios ko'rinishidagi `response` bilan keladi
  if (!error?.response) {
    if (error?.code === 'invalid_credentials') return 'errors.invalidCredentials';
    return axios.isAxiosError(error) ? 'errors.network' : 'errors.unknown';
  }

  const code = error.response.data?.code;
  if (code === 'phone_not_registered') return 'errors.phoneNotRegistered';
  if (code === 'invalid_password') return 'errors.invalidPassword';
  if (code === 'invalid_credentials' || error.response.status === 401) {
    return 'errors.invalidCredentials';
  }
  return 'errors.unknown';
}

/**
 * Backend qaytargan matnli xabar (prod: `response.data.message`, Accept-Language bo'yicha
 * tarjima qilingan). Bo'lmasa `fallback`.
 */
export function getErrorMessage(error, fallback) {
  return error?.response?.data?.message || fallback;
}
