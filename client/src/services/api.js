import axios from 'axios';

import { env } from '@/config/env';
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
