import { useTranslation } from 'react-i18next';

import { ALL_BRANCHES } from '@/config/routes';

import { useBranches } from './useAccount';
import { useBranchId } from './useBranchId';

/** Sahifa sarlavhalaridagi filial nomi: tanlangan filial yoki "Barcha filiallar" */
export function useBranchLabel() {
  const { t } = useTranslation();
  const branchId = useBranchId();
  const { data: branches = [] } = useBranches();
  if (branchId === ALL_BRANCHES) return t('branch.all');
  return branches.find((branch) => branch.id === branchId)?.name ?? '';
}
