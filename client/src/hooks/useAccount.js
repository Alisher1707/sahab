import { useQuery } from '@tanstack/react-query';

import { accountService } from '@/services/account.service';

export const accountKeys = {
  profile: ['account', 'profile'],
  organization: ['account', 'organization'],
  branches: ['account', 'branches'],
};

const LONG_STALE = 5 * 60 * 1000;

export const useProfile = () =>
  useQuery({
    queryKey: accountKeys.profile,
    queryFn: accountService.getProfile,
    staleTime: LONG_STALE,
  });

export const useOrganization = () =>
  useQuery({
    queryKey: accountKeys.organization,
    queryFn: accountService.getOrganization,
    staleTime: LONG_STALE,
  });

export const useBranches = () =>
  useQuery({
    queryKey: accountKeys.branches,
    queryFn: accountService.getBranches,
    staleTime: LONG_STALE,
  });
