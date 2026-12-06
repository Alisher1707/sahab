import { useParams } from 'react-router';

/** URL'dagi joriy filial ID'si: /:branchId/... */
export function useBranchId() {
  return useParams().branchId;
}
