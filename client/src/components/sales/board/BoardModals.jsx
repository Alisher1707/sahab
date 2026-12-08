import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { FormModal } from '@/components/ui/FormModal';
import { PhoneInput } from '@/components/ui/PhoneInput';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Select } from '@/components/ui/Select';
import { TextArea } from '@/components/ui/TextArea';
import { TextInput } from '@/components/ui/TextInput';
import { toast } from '@/components/ui/toast';
import {
  useCreateLead,
  useCreateSection,
  useCreateStage,
  useLeadSources,
  useResponsibleOptions,
  useSalesTags,
  useUpdateSection,
  useUpdateStage,
} from '@/hooks/useSales';

import { ColorPicker } from '../PipelineFormModal';
import { errorText } from '../salesUtils';

function ModalFooter({ onClose, onSave, loading, disabled, saveLabel }) {
  const { t } = useTranslation('sales');
  return (
    <div className="flex justify-end gap-2">
      <Button variant="flat" size="l" onClick={onClose}>
        {t('actions.cancel')}
      </Button>
      <Button variant="action" size="l" loading={loading} disabled={disabled} onClick={onSave}>
        {saveLabel ?? t('actions.save')}
      </Button>
    </div>
  );
}

/** Ustun yaratish / tahrirlash: nomi, rangi, turi (ish bosqichi / muvaffaqiyatli / yo'qotilgan) */
export function StageFormModal({ pipelineId, stage, afterId, onClose }) {
  const { t } = useTranslation(['sales', 'translation']);
  const create = useCreateStage();
  const update = useUpdateStage();
  const [form, setForm] = useState({
    name: stage?.name ?? '',
    color: stage?.color ?? '#9ca3af',
    kind: stage?.kind ?? 'open',
  });
  const set = (changes) => setForm((current) => ({ ...current, ...changes }));
  const save = () =>
    (stage
      ? update.mutateAsync({ id: stage.id, ...form })
      : create.mutateAsync({ pipeline: pipelineId, after_id: afterId ?? null, ...form })
    )
      .then((response) => {
        toast.success(response.message);
        onClose();
      })
      .catch((error) => toast.error(errorText(error)));

  return (
    <FormModal
      size="s"
      title={stage ? t('stageForm.edit') : t('stageForm.create')}
      onClose={onClose}
      footer={
        <ModalFooter
          onClose={onClose}
          onSave={save}
          loading={create.isPending || update.isPending}
          disabled={!form.name.trim()}
        />
      }
    >
      <div className="flex flex-col gap-4">
        <FormField label={t('stageForm.name')}>
          <TextInput
            size="l"
            autoFocus
            value={form.name}
            onChange={(event) => set({ name: event.target.value })}
          />
        </FormField>
        <FormField label={t('stageForm.color')}>
          <ColorPicker
            value={form.color}
            onChange={(color) => set({ color })}
            customLabel={t('pipelineForm.customColor')}
          />
        </FormField>
        <FormField label={t('translation:salesBoard.stageKind')}>
          <SegmentedControl
            value={form.kind}
            onChange={(kind) => set({ kind })}
            options={['open', 'won', 'lost'].map((value) => ({
              value,
              label: t(`stageKinds.${value}`),
            }))}
          />
        </FormField>
      </div>
    </FormModal>
  );
}

/** Ustun ichidagi bo'lim */
export function SectionFormModal({ stage, section, onClose }) {
  const { t } = useTranslation('sales');
  const create = useCreateSection();
  const update = useUpdateSection();
  const [name, setName] = useState(section?.name ?? '');
  const save = () =>
    (section
      ? update.mutateAsync({ id: section.id, name })
      : create.mutateAsync({ stage: stage.id, name })
    )
      .then((response) => {
        toast.success(response.message);
        onClose();
      })
      .catch((error) => toast.error(errorText(error)));
  return (
    <FormModal
      size="s"
      title={section ? t('sectionForm.edit') : t('sectionForm.create')}
      onClose={onClose}
      footer={
        <ModalFooter
          onClose={onClose}
          onSave={save}
          loading={create.isPending || update.isPending}
          disabled={!name.trim()}
        />
      }
    >
      <FormField label={t('sectionForm.name')}>
        <TextInput
          size="l"
          autoFocus
          value={name}
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => event.key === 'Enter' && name.trim() && save()}
        />
      </FormField>
    </FormModal>
  );
}

/** Yo'qotilgan ustunga o'tkazishda sabab so'raladi */
export function LostReasonModal({ lead, onConfirm, onClose, loading }) {
  const { t } = useTranslation('translation');
  const [reason, setReason] = useState('');
  return (
    <FormModal
      size="s"
      title={`${t('salesBoard.lostTitle')} · ${lead.full_name}`}
      onClose={onClose}
      footer={
        <ModalFooter
          onClose={onClose}
          onSave={() => onConfirm(reason.trim())}
          loading={loading}
          disabled={!reason.trim()}
          saveLabel={t('salesBoard.lostConfirm')}
        />
      }
    >
      <div className="flex flex-col gap-2">
        <span className="text-[13px] text-secondary">{t('salesBoard.lostHint')}</span>
        <TextArea
          rows={3}
          autoFocus
          value={reason}
          placeholder={t('salesBoard.lostPlaceholder')}
          onChange={(event) => setReason(event.target.value)}
        />
      </div>
    </FormModal>
  );
}

/** Yangi lid: ism va telefon majburiy, qolgani ixtiyoriy */
export function AddLeadModal({ pipelineId, stage, onClose, onCreated }) {
  const { t } = useTranslation(['sales', 'translation']);
  const create = useCreateLead();
  const { data: sources } = useLeadSources();
  const { data: staff } = useResponsibleOptions();
  const { data: tags } = useSalesTags();
  const [form, setForm] = useState({
    full_name: '',
    phone_number: '',
    source: '',
    responsible: '',
    budget: '',
    tags: [],
    comment: '',
  });
  const set = (changes) => setForm((current) => ({ ...current, ...changes }));
  const save = () =>
    create
      .mutateAsync({
        pipeline: pipelineId,
        stage: stage.id,
        full_name: form.full_name.trim(),
        phone_number: form.phone_number || null,
        source: form.source || null,
        responsible: form.responsible || null,
        budget: form.budget === '' ? null : Number(form.budget),
        tags: form.tags,
        comment: form.comment,
      })
      .then((response) => {
        toast.success(
          t('translation:salesBoard.leadCreated'),
          response.duplicates?.length
            ? t('translation:salesBoard.duplicatesFound', { count: response.duplicates.length })
            : undefined,
        );
        onCreated?.(response.data);
        onClose();
      })
      .catch((error) => toast.error(errorText(error)));

  return (
    <FormModal
      size="m"
      title={`${t('leadForm.create')} · ${stage.name}`}
      onClose={onClose}
      footer={
        <ModalFooter
          onClose={onClose}
          onSave={save}
          loading={create.isPending}
          disabled={!form.full_name.trim()}
          saveLabel={t('leadForm.submitCreate')}
        />
      }
    >
      <div className="flex flex-col gap-3">
        <span className="text-[12px] text-hint">{t('leadForm.mainHint')}</span>
        <FormField label={t('leadForm.fullName')}>
          <TextInput
            size="l"
            autoFocus
            value={form.full_name}
            placeholder={t('leadForm.fullNamePlaceholder')}
            onChange={(event) => set({ full_name: event.target.value })}
          />
        </FormField>
        <FormField label={t('leadForm.phone')}>
          <PhoneInput
            size="l"
            value={form.phone_number}
            onChange={(value) => set({ phone_number: value })}
          />
        </FormField>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label={t('leadForm.source')}>
            <Select
              size="l"
              value={form.source}
              placeholder={t('leadForm.sourcePlaceholder')}
              onChange={(value) => set({ source: value })}
              options={(sources?.data ?? [])
                .filter((item) => item.is_active)
                .map((item) => ({ value: item.id, label: item.name }))}
            />
          </FormField>
          <FormField label={t('fields.responsible')}>
            <Select
              size="l"
              value={form.responsible}
              placeholder={t('fields.responsiblePlaceholder')}
              onChange={(value) => set({ responsible: value })}
              options={(staff?.data ?? []).map((item) => ({ value: item.id, label: item.name }))}
            />
          </FormField>
          <FormField label={t('translation:salesBoard.budget')}>
            <TextInput
              size="l"
              type="number"
              min="0"
              value={form.budget}
              onChange={(event) => set({ budget: event.target.value })}
            />
          </FormField>
          <FormField label={t('leadForm.tags')}>
            <Select
              size="l"
              multiple
              value={form.tags}
              placeholder={t('leadForm.tagsPlaceholder')}
              onChange={(value) => set({ tags: value })}
              options={(tags?.data ?? [])
                .filter((item) => item.is_active)
                .map((item) => ({ value: item.id, label: item.name }))}
            />
          </FormField>
        </div>
        <FormField label={t('translation:salesBoard.comment')}>
          <TextArea
            rows={2}
            value={form.comment}
            onChange={(event) => set({ comment: event.target.value })}
          />
        </FormField>
      </div>
    </FormModal>
  );
}
