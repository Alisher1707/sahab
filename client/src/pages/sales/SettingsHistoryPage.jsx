import { History, Undo2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { PageHead } from '@/components/layout/PageHead';
import { errorText, shortDate } from '@/components/sales/salesUtils';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Select } from '@/components/ui/Select';
import { toast } from '@/components/ui/toast';
import { usePipelines, useRevertSettings, useSettingsHistory } from '@/hooks/useSales';

const VIA_TONE = { erp: 'info', firdavs: 'brand', revert: 'warning' };

/** Jurnal qatorlari bitta amal (batch) bo'yicha guruhlanadi */
const groupRows = (rows) => {
  const groups = [];
  rows.forEach((row) => {
    const last = groups.at(-1);
    if (last?.id === row.batch) last.rows.push(row);
    else groups.push({ id: row.batch, rows: [row] });
  });
  return groups;
};

/** Sotuv → O'zgarishlar tarixi (prod `/sales/settings-history`) */
export default function SettingsHistoryPage() {
  const { t } = useTranslation('sales');
  const [pipeline, setPipeline] = useState('');
  const [via, setVia] = useState('');
  const [page, setPage] = useState(1);
  const { data: pipelines } = usePipelines();
  const { data, isLoading } = useSettingsHistory({
    pipeline: pipeline || undefined,
    via: via || undefined,
    page,
  });
  const revert = useRevertSettings();
  const [confirm, setConfirm] = useState(null);
  const info = data?.data;
  const groups = groupRows(info?.results ?? []);
  const pages = info ? Math.max(1, Math.ceil(info.count / info.page_size)) : 1;

  const doRevert = (group, force = false) =>
    revert
      .mutateAsync({ batch: group.id, force })
      .then((response) => {
        toast.success(response.message ?? t('settingsHistory.reverted'));
        setConfirm(null);
      })
      .catch((error) => {
        if (error.response?.status === 409)
          setConfirm({ group, conflict: true, message: errorText(error) });
        else {
          toast.error(t('settingsHistory.revertFailed'), errorText(error));
          setConfirm(null);
        }
      });

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
      <PageHead
        icon={History}
        title={t('settingsHistory.title')}
        subtitle={t('settingsHistory.subtitle')}
        actions={
          <div className="flex flex-wrap gap-2">
            <span className="w-[200px]">
              <Select
                size="m"
                value={pipeline}
                onChange={(value) => {
                  setPipeline(value);
                  setPage(1);
                }}
                options={[
                  { value: '', label: t('settingsHistory.allPipelines') },
                  ...(pipelines?.data ?? []).map((item) => ({ value: item.id, label: item.name })),
                ]}
              />
            </span>
            <span className="w-[160px]">
              <Select
                size="m"
                value={via}
                onChange={(value) => {
                  setVia(value);
                  setPage(1);
                }}
                options={[
                  { value: '', label: t('settingsHistory.allSources') },
                  { value: 'erp', label: t('settingsHistory.via.erp') },
                  { value: 'revert', label: t('settingsHistory.via.revert') },
                ]}
              />
            </span>
          </div>
        }
      />
      {isLoading && (
        <div className="flex flex-col gap-3">
          <span className="h-24 animate-pulse rounded-2xl bg-generic" />
          <span className="h-24 animate-pulse rounded-2xl bg-generic" />
        </div>
      )}
      {!isLoading && groups.length === 0 && (
        <div className="rounded-2xl bg-glass p-8 text-center text-[13px] text-secondary">
          {t('settingsHistory.empty')}
        </div>
      )}
      {groups.map((group) => {
        const first = group.rows[0];
        const reverted = group.rows.every((row) => row.reverted_at);
        const canRevert = !reverted && group.rows.every((row) => row.can_revert);
        return (
          <div key={group.id} className="flex flex-col gap-2 rounded-2xl bg-glass p-4">
            <div className="flex flex-wrap items-center gap-2">
              <History size={14} className="text-secondary" />
              <span className="text-[12px] text-secondary">{shortDate(first.created_at)}</span>
              <span className="text-[13px] font-medium">
                {first.user?.name ?? t('settingsHistory.system')}
              </span>
              <Badge tone={VIA_TONE[first.via] ?? 'info'}>
                {t(`settingsHistory.via.${first.via}`)}
              </Badge>
              {first.pipeline && <Badge>{first.pipeline.name}</Badge>}
              {reverted && <Badge tone="warning">{t('settingsHistory.wasReverted')}</Badge>}
              {canRevert && (
                <Button size="s" className="ms-auto" onClick={() => setConfirm({ group })}>
                  <Undo2 size={14} />
                  {t('settingsHistory.revert')}
                </Button>
              )}
            </div>
            <ul className="m-0 flex list-none flex-col gap-1 ps-1">
              {group.rows.map((row) => (
                <li key={row.id} className="text-[13px]">
                  <span className="font-medium">
                    {row.kind_title}
                    {row.label ? ` «${row.label}»` : ''}
                  </span>
                  {row.description && <span className="text-secondary"> — {row.description}</span>}
                </li>
              ))}
            </ul>
          </div>
        );
      })}
      {pages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <Button size="m" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>
            ←
          </Button>
          <span className="text-[13px] text-secondary">
            {page} / {pages}
          </span>
          <Button size="m" disabled={page >= pages} onClick={() => setPage((value) => value + 1)}>
            →
          </Button>
        </div>
      )}
      <ConfirmDialog
        open={Boolean(confirm)}
        danger={Boolean(confirm?.conflict)}
        title={
          confirm?.conflict ? t('settingsHistory.conflictTitle') : t('settingsHistory.revertTitle')
        }
        message={
          confirm?.conflict
            ? confirm.message
            : confirm
              ? t('settingsHistory.revertMessage', { n: confirm.group.rows.length })
              : ''
        }
        confirmText={
          confirm?.conflict ? t('settingsHistory.revertAnyway') : t('settingsHistory.revert')
        }
        loading={revert.isPending}
        onClose={() => setConfirm(null)}
        onConfirm={() => doRevert(confirm.group, Boolean(confirm.conflict))}
      />
    </div>
  );
}
