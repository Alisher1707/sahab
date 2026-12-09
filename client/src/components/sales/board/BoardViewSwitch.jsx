import { Kanban, List } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { SegmentedControl } from '@/components/ui/SegmentedControl';

/** Doska / Ro'yxat almashtirgichi (prod `view` URL parametri) */
export function BoardViewSwitch() {
  const { t } = useTranslation('sales');
  const [searchParams, setSearchParams] = useSearchParams();
  const view = searchParams.get('view') === 'list' ? 'list' : 'board';
  return (
    <SegmentedControl
      size="s"
      value={view}
      ariaLabel={t('board.view.board')}
      onChange={(value) =>
        setSearchParams(
          (prev) => {
            const next = new URLSearchParams(prev);
            if (value === 'board') next.delete('view');
            else next.set('view', value);
            return next;
          },
          { replace: true },
        )
      }
      options={[
        {
          value: 'board',
          label: <Kanban size={14} aria-label={t('board.view.board')} />,
          title: t('board.view.board'),
        },
        {
          value: 'list',
          label: <List size={14} aria-label={t('board.view.list')} />,
          title: t('board.view.list'),
        },
      ]}
    />
  );
}
