import { redirect } from 'react-router';

import { branchPath, ROUTES } from '@/config/routes';
import { accountKeys } from '@/hooks/useAccount';
import { accountService } from '@/services/account.service';
import { authService } from '@/services/auth.service';

import { queryClient } from './queryClient';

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

/** "/" — foydalanuvchining joriy filiali dashboardiga yo'naltiradi (prod: /:branchId). */
export async function redirectToBranch() {
  requireAuth();
  let profile;
  try {
    profile = await queryClient.ensureQueryData({
      queryKey: accountKeys.profile,
      queryFn: accountService.getProfile,
    });
  } catch (error) {
    // Token yaroqsiz bo'lib, interceptor uni o'chirgan bo'lsa (masalan login sahifasidan
    // yo'naltirilganda) — xato oynasi o'rniga qayta kirishga
    if (!authService.isAuthenticated()) throw redirect(ROUTES.auth.login);
    throw error;
  }
  throw redirect(branchPath(profile.currentBranchId));
}
