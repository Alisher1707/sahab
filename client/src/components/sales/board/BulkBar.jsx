import { ArrowRightLeft, Tags, Trash2, UserRound, X } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { FormField } from '@/components/ui/FormField';
import { FormModal } from '@/components/ui/FormModal';
import { Select } from '@/components/ui/Select';
import { TextArea } from '@/components/ui/TextArea';
import { toast } from '@/components/ui/toast';
import {
  useBulkAssign,
  useBulkDelete,
  useBulkMove,
  useBulkTags,
  useResponsibleOptions,
  useSalesTags,
} from '@/hooks/useSales';

import { errorText } from '../salesUtils';

function ActionModal({ title, onClose, onApply, loading, disabled, children }) {
  const { t } = useTranslation('sales');
  return (
    <FormModal
      size="s"
      title={title}
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="flat" size="l" onClick={onClose}>
            {t('actions.cancel')}
          </Button>
          <Button variant="action" size="l" loading={loading} disabled={disabled} onClick={onApply}>
            {t('bulk.apply')}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-3">{children}</div>
    </FormModal>
  );
}

/** Belgilangan lidlar uchun panel: ustunga ko'chirish, mas'ul, teglar, o'chirish */
export function BulkBar({ ids, stages, onDone, onClear }) {
  const { t } = useTranslation(['sales', 'translation']);
  const move = useBulkMove();
  const assign = useBulkAssign();
  const tagsMutation = useBulkTags();
  const remove = useBulkDelete();
  const { data: staff } = useResponsibleOptions();
  const { data: tags } = useSalesTags();
  const [modal, setModal] = useState(null);
  const [stage, setStage] = useState('');
  const [reason, setReason] = useState('');
  const [responsible, setResponsible] = useState('');
  const [cascade, setCascade] = useState(true);
  const [tagIds, setTagIds] = useState([]);
  const close = () => setModal(null);
  const target = stages.find((item) => item.id === stage);

  const run = (mutation, body) =>
    mutation
      .mutateAsync({ ids, ...body })
      .then((response) => {
        const skipped = Object.entries(response.data?.skipped ?? {}).filter(([, n]) => n > 0);
        toast.success(
          t('bulk.leadCount', { count: response.data?.done ?? ids.length }),
          skipped.length
            ? skipped.map(([key, n]) => t(`bulk.skip.${key}`, { count: n })).join(' · ')
            : undefined,
        );
        close();
        onDone();
      })
      .catch((error) => toast.error(t('bulk.error'), errorText(error)));

  return (
    <>
      <div className="fixed bottom-5 left-1/2 z-30 flex -translate-x-1/2 items-center gap-1.5 rounded-2xl bg-[var(--sh-float)] p-2 shadow-[var(--sh-float-shadow)]">
        <span className="px-2 text-[13px] font-semibold tabular-nums">
          {ids.length} {t('bulk.selectedShort')}
        </span>
        <Button size="m" onClick={() => setModal('stage')}>
          <ArrowRightLeft size={14} />
          {t('bulk.actions.stage')}
        </Button>
        <Button size="m" onClick={() => setModal('assign')}>
          <UserRound size={14} />
          {t('bulk.actions.responsible')}
        </Button>
        <Button size="m" onClick={() => setModal('tags')}>
          <Tags size={14} />
          {t('bulk.actions.tags')}
        </Button>
        <Button variant="flat-danger" size="m" onClick={() => setModal('delete')}>
          <Trash2 size={14} />
          {t('bulk.actions.delete')}
        </Button>
        <Button variant="flat" size="m" iconOnly aria-label={t('board.sumClear')} onClick={onClear}>
          <X size={14} />
        </Button>
      </div>

      {modal === 'stage' && (
        <ActionModal
          title={t('bulk.stage.title')}
          onClose={close}
          loading={move.isPending}
          disabled={!stage || (target?.kind === 'lost' && !reason.trim())}
          onApply={() =>
            run(move, { stage, ...(target?.kind === 'lost' ? { reason: reason.trim() } : {}) })
          }
        >
          <FormField label={t('bulk.stage.target')}>
            <Select
              size="l"
              value={stage}
              placeholder={t('bulk.stage.targetPlaceholder')}
              onChange={setStage}
              options={stages.map((item) => ({ value: item.id, label: item.name }))}
            />
          </FormField>
          {target?.kind === 'lost' && (
            <FormField label={t('translation:salesBoard.lostReason')}>
              <TextArea
                rows={2}
                value={reason}
                placeholder={t('translation:salesBoard.lostPlaceholder')}
                onChange={(event) => setReason(event.target.value)}
              />
            </FormField>
          )}
        </ActionModal>
      )}
      {modal === 'assign' && (
        <ActionModal
          title={t('bulk.assign.title')}
          onClose={close}
          loading={assign.isPending}
          onApply={() => run(assign, { responsible: responsible || null, cascade })}
        >
          <FormField label={t('bulk.assign.who')}>
            <Select
              size="l"
              value={responsible}
              placeholder={t('fields.responsiblePlaceholder')}
              onChange={setResponsible}
              options={(staff?.data ?? []).map((item) => ({ value: item.id, label: item.name }))}
            />
          </FormField>
          <Checkbox
            checked={cascade}
            onChange={setCascade}
            label={
              <span className="text-[13px]">
                {responsible ? t('bulk.assign.cascade') : t('bulk.assign.cascadeNone')}
              </span>
            }
          />
          <span className="text-[12px] text-hint">
            {responsible ? t('bulk.assign.cascadeHint') : t('bulk.assign.noneHint')}
          </span>
        </ActionModal>
      )}
      {modal === 'tags' && (
        <ActionModal
          title={t('bulk.tags.title')}
          onClose={close}
          loading={tagsMutation.isPending}
          disabled={!tagIds.length}
          onApply={() => run(tagsMutation, { add: tagIds })}
        >
          <Select
            size="l"
            multiple
            value={tagIds}
            placeholder={t('bulk.tags.placeholder')}
            onChange={setTagIds}
            options={(tags?.data ?? [])
              .filter((tag) => tag.is_active)
              .map((tag) => ({ value: tag.id, label: tag.name }))}
          />
        </ActionModal>
      )}
      <ConfirmDialog
        open={modal === 'delete'}
        danger
        title={t('bulk.delete.title')}
        message={t('bulk.delete.summary', { count: ids.length })}
        confirmText={t('bulk.delete.confirm')}
        loading={remove.isPending}
        onClose={close}
        onConfirm={() => run(remove, {})}
      />
    </>
  );
}
