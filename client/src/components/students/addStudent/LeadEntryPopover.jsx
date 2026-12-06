import { Settings } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';
import { Popover } from '@/components/ui/Popover';
import { Select } from '@/components/ui/Select';
import { useLeadEntry, useLeadStages, useSetLeadEntry } from '@/hooks/useStudents';

const NONE = '__none__';

/**
 * Sarlavha yonidagi "Lidlar bo'limi": shu formadan qo'shilgan o'quvchi uchun lid kartasi
 * "Filial varonkasi"ning qaysi ustunida yaratilishini tanlash (markaz bo'yicha bitta sozlama).
 */
export function LeadEntryPopover() {
  const { t } = useTranslation('sales');
  const [open, setOpen] = useState(false);
  const { data: stages = [] } = useLeadStages();
  const { data: entry } = useLeadEntry();
  const save = useSetLeadEntry();
  const [draft, setDraft] = useState(NONE);

  const current = stages.find((stage) => stage.id === entry?.stageId);

  const handleOpenChange = (next) => {
    setOpen(next);
    if (next) setDraft(entry?.stageId ?? NONE);
  };

  const options = [
    { value: NONE, label: t('studentLeadEntry.none') },
    ...stages.map((stage) => ({ value: stage.id, label: stage.name, dot: stage.color })),
  ];

  return (
    <Popover
      open={open}
      onOpenChange={handleOpenChange}
      placement="bottom-start"
      className="w-[340px] max-w-[90vw] rounded-xl"
      wrapperClassName="min-w-0"
      trigger={
        <Button
          variant={open ? 'flat-action' : 'flat'}
          size="s"
          startIcon={<Settings size={14} aria-hidden="true" />}
          onClick={() => handleOpenChange(!open)}
          aria-label={t('studentLeadEntry.title')}
          className={open ? 'bg-selection' : undefined}
        >
          <span className="max-w-[200px] truncate">
            {current
              ? t('studentLeadEntry.label', { stage: current.name })
              : t('studentLeadEntry.unset')}
          </span>
        </Button>
      }
    >
      <div className="flex flex-col gap-3 p-4">
        <span className="text-[15px] leading-5 font-semibold">{t('studentLeadEntry.title')}</span>
        <Select
          size="m"
          value={draft}
          onChange={setDraft}
          options={options}
          ariaLabel={t('studentLeadEntry.title')}
        />
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] leading-4 text-secondary">
            {draft === NONE ? t('studentLeadEntry.unsetHint') : t('studentLeadEntry.withGroup')}
          </span>
          {draft !== NONE && (
            <span className="text-[11px] leading-4 text-secondary">
              {t('studentLeadEntry.withoutGroup')}
            </span>
          )}
          <span className="text-[11px] leading-4 text-hint">{t('studentLeadEntry.scope')}</span>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="flat" size="m" className="text-primary" onClick={() => setOpen(false)}>
            {t('studentLeadEntry.cancel')}
          </Button>
          <Button
            variant="selected"
            size="m"
            loading={save.isPending}
            onClick={() =>
              save.mutate(draft === NONE ? null : draft, { onSuccess: () => setOpen(false) })
            }
          >
            {t('studentLeadEntry.save')}
          </Button>
        </div>
      </div>
    </Popover>
  );
}
