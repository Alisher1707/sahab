import { redirect } from 'react-router';

import { ROUTES } from '@/config/routes';
import { authService } from '@/services/auth.service';

/** Faqat kirgan foydalanuvchilar uchun sahifalar. */
export function requireAuth() {
  if (!authService.isAuthenticated()) {
    throw redirect(ROUTES.auth.login);
  }
  return null;
}

/** Login/parol tiklash — kirgan foydalanuvchi qayta ko'rmaydi. */
export function requireGuest() {
  if (authService.isAuthenticated()) {
    throw redirect(ROUTES.home);
  }
  return null;
}
