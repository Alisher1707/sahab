import { useQuery } from '@tanstack/react-query';

import { organizationService } from '@/services/organization.service';

export const organizationKeys = {
  public: ['organization', 'public'],
};

export function usePublicOrganization() {
  return useQuery({
    queryKey: organizationKeys.public,
    queryFn: organizationService.getPublic,
    staleTime: 10 * 60 * 1000,
  });
}
