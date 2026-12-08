import { Check } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { FormModal } from '@/components/ui/FormModal';
import { TextArea } from '@/components/ui/TextArea';
import { TextInput } from '@/components/ui/TextInput';
import { toast } from '@/components/ui/toast';
import { useCreatePipeline, useUpdatePipeline } from '@/hooks/useSales';
import { cn } from '@/utils/cn';

import { SALES_COLORS, errorText } from './salesUtils';

/** Rang tanlash: palitra + o'z rangi */
export function ColorPicker({ value, onChange, customLabel }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {SALES_COLORS.map((color) => (
        <button
          key={color}
          type="button"
          aria-label={color}
          onClick={() => onChange(color)}
          className={cn(
            'flex size-7 items-center justify-center rounded-full ring-offset-2 ring-offset-[var(--sh-float)] transition-shadow',
            value === color && 'ring-2 ring-brand',
          )}
          style={{ backgroundColor: color }}
        >
          {value === color && <Check size={14} className="text-white" />}
        </button>
      ))}
      <label
        className="flex h-7 cursor-pointer items-center gap-1.5 rounded-full border border-line px-2 text-[12px] text-secondary"
        title={customLabel}
      >
        <input
          type="color"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="size-4 cursor-pointer rounded-full border-0 bg-transparent p-0"
        />
        {customLabel}
      </label>
    </div>
  );
}

/** Varonka yaratish / tahrirlash */
export function PipelineFormModal({ pipeline, onClose, onSaved }) {
  const { t } = useTranslation('sales');
  const create = useCreatePipeline();
  const update = useUpdatePipeline();
  const [form, setForm] = useState({
    name: pipeline?.name ?? '',
    color: pipeline?.color ?? SALES_COLORS[0],
    description: pipeline?.description ?? '',
  });
  const set = (changes) => setForm((current) => ({ ...current, ...changes }));
  const pending = create.isPending || update.isPending;

  const save = () =>
    (pipeline ? update.mutateAsync({ id: pipeline.id, ...form }) : create.mutateAsync(form))
      .then((response) => {
        toast.success(response.message);
        onSaved?.(pipeline?.id ?? response.data.id);
        onClose();
      })
      .catch((error) => toast.error(errorText(error)));

  return (
    <FormModal
      size="s"
      title={pipeline ? t('pipelineForm.edit') : t('pipelineForm.create')}
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="flat" size="l" onClick={onClose}>
            {t('actions.cancel')}
          </Button>
          <Button
            variant="action"
            size="l"
            loading={pending}
            disabled={!form.name.trim()}
            onClick={save}
          >
            {t('actions.save')}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <FormField label={t('pipelineForm.name')}>
          <TextInput
            size="l"
            autoFocus
            value={form.name}
            onChange={(event) => set({ name: event.target.value })}
            onKeyDown={(event) => event.key === 'Enter' && form.name.trim() && save()}
          />
        </FormField>
        <FormField label={t('pipelineForm.color')}>
          <ColorPicker
            value={form.color}
            onChange={(color) => set({ color })}
            customLabel={t('pipelineForm.customColor')}
          />
        </FormField>
        <FormField label={t('pipelineForm.description')}>
          <TextArea
            rows={3}
            value={form.description}
            onChange={(event) => set({ description: event.target.value })}
          />
        </FormField>
      </div>
    </FormModal>
  );
}
