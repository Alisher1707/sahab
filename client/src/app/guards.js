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
  const profile = await queryClient.ensureQueryData({
    queryKey: accountKeys.profile,
    queryFn: accountService.getProfile,
  });
  throw redirect(branchPath(profile.currentBranchId));
}
