import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router';

import { BoardViewSwitch } from '@/components/sales/board/BoardViewSwitch';
import { SalesBoard } from '@/components/sales/board/SalesBoard';
import {
  BackfillModal,
  CommentsModal,
  RepliesDrawer,
  SettingsModal,
} from '@/components/sales/social/SocialPanels';
import { SocialStateAlert, SocialStatusBar } from '@/components/sales/social/SocialStatusBar';
import { Button } from '@/components/ui/Button';
import { BRANCH_PAGES, branchPath } from '@/config/routes';
import { useBranchId } from '@/hooks/useBranchId';
import { usePipeline, useSocialSummary } from '@/hooks/useSales';

const PANELS = ['replies', 'settings', 'comments', 'backfill'];

/**
 * Sotuv → Ijtimoiy tarmoqlar (prod `/sales/social`): Instagram Direct, Messenger va Mijozlar boti
 * yozishmalari tushadigan tizim varonkasi + AI suhbatdosh holati va boshqaruvi.
 */
export default function SocialBoardPage() {
  const { t } = useTranslation('marketing-social');
  const branchId = useBranchId();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const view = searchParams.get('view') === 'list' ? 'list' : 'board';
  const panel = PANELS.includes(searchParams.get('panel')) ? searchParams.get('panel') : null;
  const unreadOnly = searchParams.get('chat') === 'unread';
  const setParam = (key, value) =>
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true },
    );
  const { data, isError, isFetching, refetch } = useSocialSummary();
  const summary = data?.data;
  const pipelineId = summary?.pipeline_id;
  const { data: pipelineData } = usePipeline(pipelineId);

  if (isError && !summary) {
    return (
      <div className="flex flex-col items-center gap-3 p-10 text-center">
        <span className="text-[15px] font-semibold">{t('empty.loadError')}</span>
        <span className="text-[13px] text-secondary">{t('empty.loadErrorHint')}</span>
        <Button size="m" loading={isFetching} onClick={() => refetch()}>
          {t('empty.retry')}
        </Button>
      </div>
    );
  }
  if (summary && !summary.module_enabled) {
    return (
      <div className="flex flex-col items-center gap-2 p-10 text-center">
        <span className="text-[15px] font-semibold">{t('empty.moduleOff')}</span>
        <span className="text-[13px] text-secondary">{t('empty.moduleOffHint')}</span>
      </div>
    );
  }
  if (!pipelineId) {
    return (
      <div className="flex gap-2 p-1">
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} className="h-80 w-60 shrink-0 animate-pulse bg-generic" />
        ))}
      </div>
    );
  }

  const openPanel = (name) => setParam('panel', name);
  const closePanel = () => setParam('panel', null);

  return (
    <>
      <SalesBoard
        pipelineId={pipelineId}
        pipeline={pipelineData?.data}
        view={view}
        allowManage={false}
        extraFilters={unreadOnly ? { chat_state: 'unread' } : undefined}
        headerActions={<BoardViewSwitch />}
        onLeadClick={(lead) =>
          navigate(branchPath(branchId, `${BRANCH_PAGES.salesSocial}/leads/${lead.id}`))
        }
        subHeader={() => (
          <div className="flex w-full flex-col gap-1.5">
            <SocialStatusBar
              summary={summary}
              unreadActive={unreadOnly}
              onUnread={() => setParam('chat', unreadOnly ? null : 'unread')}
              onPending={() => openPanel('replies')}
              onSettings={() => openPanel('settings')}
              onComments={() => openPanel('comments')}
              onBackfill={() => openPanel('backfill')}
            />
            <SocialStateAlert summary={summary} onSettings={() => openPanel('settings')} />
          </div>
        )}
      />
      <RepliesDrawer open={panel === 'replies'} onClose={closePanel} />
      {panel === 'settings' && <SettingsModal onClose={closePanel} />}
      {panel === 'comments' && <CommentsModal onClose={closePanel} />}
      {panel === 'backfill' && <BackfillModal onClose={closePanel} />}
    </>
  );
}
