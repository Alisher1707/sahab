import { Navigate, useParams } from 'react-router';

import { BRANCH_PAGES, branchPath } from '@/config/routes';

/** Prod eski manzillari `/marketing/social[/leads/:leadId]` → Sotuv bo'limidagi doska */
export default function SocialRedirect() {
  const { branchId, leadId } = useParams();
  const page = leadId ? `${BRANCH_PAGES.salesSocial}/leads/${leadId}` : BRANCH_PAGES.salesSocial;
  return <Navigate to={branchPath(branchId, page)} replace />;
}
