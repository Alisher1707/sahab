import { MessagesSquare, Plug, Search } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { PageHead } from '@/components/layout/PageHead';
import { Button } from '@/components/ui/Button';
import { Switch } from '@/components/ui/Switch';
import { Tabs } from '@/components/ui/Tabs';
import { TextInput } from '@/components/ui/TextInput';
import { BRANCH_PAGES, branchPath } from '@/config/routes';
import { useBranchId } from '@/hooks/useBranchId';
import { useChats } from '@/hooks/useSales';

const FILTERS = ['all', 'awaiting', 'unread', 'unlinked', 'blocked'];

/** Sotuv → Yozishmalar (prod `sales/chats`): Telegram, Instagram va Messenger suhbatlari */
export default function ChatsPage() {
  const { t } = useTranslation(['lead-chat', 'sales']);
  const navigate = useNavigate();
  const branchId = useBranchId();
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [mine, setMine] = useState(false);
  const { data, isLoading } = useChats({
    filter,
    search: search || undefined,
    mine: mine || undefined,
  });
  const chats = data?.data?.results ?? [];

  return (
    <div className="flex h-full min-h-0 flex-col gap-4">
      <PageHead icon={MessagesSquare} title={t('chats.title')} subtitle={t('chats.subtitle')} />
      <div className="grid min-h-[480px] flex-1 gap-4 lg:grid-cols-[360px_minmax(0,1fr)]">
        <div className="flex min-h-0 flex-col gap-3 rounded-2xl bg-glass p-3">
          <TextInput
            size="m"
            value={search}
            startIcon={<Search size={14} />}
            placeholder={t('chats.search')}
            onChange={(event) => setSearch(event.target.value)}
          />
          <div className="thin-scrollbar overflow-x-auto">
            <Tabs
              size="s"
              value={filter}
              onChange={setFilter}
              items={FILTERS.map((value) => ({ value, label: t(`chats.filters.${value}`) }))}
            />
          </div>
          <label className="flex items-center gap-2 text-[13px] text-secondary">
            <Switch checked={mine} onChange={setMine} />
            {mine ? t('chats.mine') : t('chats.everyone')}
          </label>
          {isLoading ? (
            <span className="h-24 animate-pulse rounded-xl bg-generic" />
          ) : chats.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 py-10 text-center">
              <MessagesSquare size={24} className="text-hint" />
              <span className="text-[14px] font-semibold">
                {filter === 'all' && !search ? t('chats.empty') : t('chats.emptyFilter')}
              </span>
              {filter === 'all' && !search && (
                <>
                  <span className="max-w-xs text-[12px] text-secondary">
                    {t('chats.emptyHint')}
                  </span>
                  <Button
                    size="m"
                    onClick={() =>
                      navigate(branchPath(branchId, `${BRANCH_PAGES.salesLeadSources}/telegram`))
                    }
                  >
                    <Plug size={14} />
                    {t('sales:leadSources.title', { defaultValue: t('chats.title') })}
                  </Button>
                </>
              )}
            </div>
          ) : null}
        </div>
        <div className="flex items-center justify-center rounded-2xl bg-glass p-6 text-[13px] text-hint">
          {t('chats.selectHint')}
        </div>
      </div>
    </div>
  );
}
