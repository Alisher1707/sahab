import { Kanban, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Navigate, useMatch, useNavigate } from 'react-router';

import { PipelineFormModal } from '@/components/sales/PipelineFormModal';
import { Button } from '@/components/ui/Button';
import { BRANCH_PAGES, branchPath } from '@/config/routes';
import { useBranchId } from '@/hooks/useBranchId';
import { usePipelines } from '@/hooks/useSales';

/** Sotuv bosh sahifasi: birinchi varonkaga yo'naltiradi, varonka bo'lmasa — yaratishga taklif */
export default function SalesIndexPage() {
  const { t } = useTranslation('sales');
  const navigate = useNavigate();
  const branchId = useBranchId();
  const creating = Boolean(useMatch('/:branchId/sales/pipelines/create'));
  const { data, isLoading } = usePipelines();
  const pipelines = data?.data ?? [];
  const goPipeline = (id) => navigate(branchPath(branchId, `${BRANCH_PAGES.salesPipelines}/${id}`));
  const closeCreate = () => navigate(branchPath(branchId, BRANCH_PAGES.sales));

  if (isLoading) return <span className="block h-96 animate-pulse rounded-2xl bg-generic" />;
  if (pipelines.length && creating) {
    return <PipelineFormModal onClose={closeCreate} onSaved={goPipeline} />;
  }
  if (pipelines.length) {
    return (
      <Navigate
        to={branchPath(branchId, `${BRANCH_PAGES.salesPipelines}/${pipelines[0].id}`)}
        replace
      />
    );
  }

  return (
    <div className="flex flex-col items-center gap-3 py-24 text-center">
      <span className="flex size-14 items-center justify-center rounded-2xl bg-selection text-text-brand">
        <Kanban size={26} />
      </span>
      <span className="text-[18px] font-semibold">{t('empty.title')}</span>
      <span className="max-w-sm text-[13px] text-secondary">{t('empty.subtitle')}</span>
      <Button
        variant="action"
        size="l"
        onClick={() => navigate(branchPath(branchId, `${BRANCH_PAGES.salesPipelines}/create`))}
      >
        <Plus size={14} />
        {t('panel.create')}
      </Button>
      {creating && <PipelineFormModal onClose={closeCreate} onSaved={goPipeline} />}
    </div>
  );
}
