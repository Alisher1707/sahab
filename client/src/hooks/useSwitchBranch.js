import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';

import { accountService } from '@/services/account.service';

import { accountKeys } from './useAccount';
import { useBranchId } from './useBranchId';

const MIN_LOADER_MS = 400;

/**
 * Filialni almashtirish: serverda joriy filialni saqlaydi va o'sha sahifani
 * yangi filial uchun ochadi (/:branchId/qolgan/qism).
 */
export function useSwitchBranch() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const branchId = useBranchId();
  const [switching, setSwitching] = useState(false);

  const switchBranch = useCallback(
    async (nextBranchId) => {
      if (nextBranchId === branchId) return;

      setSwitching(true);
      const startedAt = Date.now();
      try {
        await accountService.setCurrentBranch(nextBranchId);
        queryClient.setQueryData(accountKeys.profile, (profile) =>
          profile ? { ...profile, currentBranchId: nextBranchId } : profile,
        );

        const rest = location.pathname.split('/').slice(2).join('/');
        navigate(`/${nextBranchId}${rest ? `/${rest}` : ''}${location.search}`);
      } finally {
        const elapsed = Date.now() - startedAt;
        setTimeout(() => setSwitching(false), Math.max(0, MIN_LOADER_MS - elapsed));
      }
    },
    [branchId, location.pathname, location.search, navigate, queryClient],
  );

  return { switchBranch, switching };
}
