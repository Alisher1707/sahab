import { useMatch, useNavigate, useParams, useSearchParams } from 'react-router';

import { PipelineFormModal } from '@/components/sales/PipelineFormModal';
import { BoardViewSwitch } from '@/components/sales/board/BoardViewSwitch';
import { SalesBoard } from '@/components/sales/board/SalesBoard';
import { BRANCH_PAGES, branchPath } from '@/config/routes';
import { useBranchId } from '@/hooks/useBranchId';
import { usePipeline } from '@/hooks/useSales';

/** Sotuv → varonka doskasi (prod `/sales/pipelines/:pipelineId`) */
export default function PipelineBoardPage() {
  const { pipelineId } = useParams();
  const branchId = useBranchId();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const view = searchParams.get('view') === 'list' ? 'list' : 'board';
  const editing = Boolean(useMatch('/:branchId/sales/pipelines/:pipelineId/edit'));
  const { data: pipelineData } = usePipeline(pipelineId);
  const pipeline = pipelineData?.data;
  const base = `${BRANCH_PAGES.salesPipelines}/${pipelineId}`;

  return (
    <>
      <SalesBoard
        pipelineId={pipelineId}
        pipeline={pipeline}
        view={view}
        onLeadClick={(lead) => navigate(branchPath(branchId, `${base}/leads/${lead.id}`))}
        headerActions={<BoardViewSwitch />}
      />
      {editing && pipeline && (
        <PipelineFormModal
          pipeline={pipeline}
          onClose={() => navigate(branchPath(branchId, base))}
        />
      )}
    </>
  );
}
