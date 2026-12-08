import { Code, ExternalLink, Globe, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { FormField } from '@/components/ui/FormField';
import { FormModal } from '@/components/ui/FormModal';
import { SectionCard } from '@/components/ui/SectionCard';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Select } from '@/components/ui/Select';
import { Switch } from '@/components/ui/Switch';
import { TextInput } from '@/components/ui/TextInput';
import { toast } from '@/components/ui/toast';
import { BRANCH_PAGES, branchPath } from '@/config/routes';
import { useBranchId } from '@/hooks/useBranchId';
import {
  useCreateWebForm,
  useDeleteWebForm,
  useLeadSources,
  usePipeline,
  usePipelines,
  useResponsibleOptions,
  useUpdateWebForm,
  useWebFormEvents,
  useWebForms,
} from '@/hooks/useSales';
import { formatNumber } from '@/utils/number';

import { errorText, shortDate } from '../salesUtils';

const TYPES = ['text', 'phone', 'email', 'select', 'textarea', 'number', 'date'];
const TARGETS = ['full_name', 'phone_number', 'comment', 'city'];

const DEFAULT_FIELDS = [
  {
    key: 'name',
    label: 'Ismingiz',
    type: 'text',
    required: true,
    options: [],
    target: 'full_name',
  },
  {
    key: 'phone',
    label: 'Telefon',
    type: 'phone',
    required: true,
    options: [],
    target: 'phone_number',
  },
];

const copy = async (text, message) => {
  await navigator.clipboard.writeText(text);
  toast.success(message);
};

/** Maydon kaliti: lotin harflari, raqam va pastki chiziq */
const keyOf = (label, taken) => {
  const base =
    label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 24) || 'field';
  let key = /^[a-z]/.test(base) ? base : `f_${base}`;
  let n = 2;
  while (taken.includes(key)) key = `${base}_${n++}`;
  return key;
};

/** Saytdagi forma qanday ko'rinishi — jonli namuna */
function FormPreview({ form }) {
  const { t } = useTranslation('sales');
  const color = form.appearance.color;
  return (
    <div className="flex flex-col gap-2.5 rounded-2xl bg-white p-4 text-[#1c1e21] shadow-sm">
      <span className="text-[17px] font-semibold">{form.appearance.title || form.name}</span>
      {form.appearance.subtitle && (
        <span className="text-[13px] text-[#65676b]">{form.appearance.subtitle}</span>
      )}
      {form.fields.map((field) => (
        <span key={field.key} className="flex flex-col gap-1 text-[12px] text-[#444]">
          {field.label}
          {field.required && ' *'}
          <span className="h-8 rounded-lg border border-[#d0d4da]" />
        </span>
      ))}
      <span
        className="rounded-lg py-2 text-center text-[13px] font-semibold text-white"
        style={{ backgroundColor: color }}
      >
        {form.appearance.button_text || t('leadSources.website.form.create')}
      </span>
    </div>
  );
}

function FormEditor({ form: initial, onClose }) {
  const { t } = useTranslation(['sales', 'translation']);
  const create = useCreateWebForm();
  const update = useUpdateWebForm();
  const { data: pipelines } = usePipelines();
  const { data: sources } = useLeadSources();
  const { data: staff } = useResponsibleOptions();
  const [form, setForm] = useState(() => ({
    name: initial?.name ?? '',
    pipeline: initial?.pipeline ?? pipelines?.data?.[0]?.id ?? '',
    stage: initial?.stage ?? '',
    source: initial?.source ?? '',
    responsible: initial?.responsible ?? '',
    fields: initial?.fields ?? DEFAULT_FIELDS,
    appearance: {
      title: '',
      subtitle: '',
      button_text: '',
      success_text: '',
      color: '#0068ff',
      ...initial?.appearance,
    },
    is_active: initial?.is_active ?? true,
  }));
  const { data: pipeline } = usePipeline(form.pipeline);
  const set = (changes) => setForm((current) => ({ ...current, ...changes }));
  const setField = (index, changes) =>
    set({
      fields: form.fields.map((field, i) => (i === index ? { ...field, ...changes } : field)),
    });
  const setLook = (changes) => set({ appearance: { ...form.appearance, ...changes } });
  const hasPhone = form.fields.some((field) => field.target === 'phone_number');

  const save = () =>
    (initial
      ? update.mutateAsync({
          id: initial.id,
          ...form,
          source: form.source || null,
          responsible: form.responsible || null,
        })
      : create.mutateAsync({
          ...form,
          source: form.source || null,
          responsible: form.responsible || null,
        })
    )
      .then((response) => {
        toast.success(response.message);
        onClose();
      })
      .catch((error) => toast.error(errorText(error)));

  return (
    <FormModal
      size="xl"
      title={initial ? initial.name : t('leadSources.website.form.createTitle')}
      onClose={onClose}
      footer={
        <div className="flex items-center justify-end gap-2">
          {!hasPhone && (
            <span className="me-auto text-[12px] text-text-danger">
              {t('leadSources.website.form.phoneRequired')}
            </span>
          )}
          <Button variant="flat" size="l" onClick={onClose}>
            {t('actions.cancel')}
          </Button>
          <Button
            variant="action"
            size="l"
            loading={create.isPending || update.isPending}
            disabled={
              !form.name.trim() ||
              !form.stage ||
              !hasPhone ||
              form.fields.some((field) => !field.label.trim())
            }
            onClick={save}
          >
            {initial ? t('actions.save') : t('leadSources.website.form.create')}
          </Button>
        </div>
      }
    >
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex min-w-0 flex-col gap-4">
          <span className="text-[13px] text-secondary">{t('leadSources.website.form.hint')}</span>
          <FormField label={t('leadSources.website.form.name')}>
            <TextInput
              size="l"
              value={form.name}
              placeholder={t('leadSources.website.form.namePlaceholder')}
              onChange={(event) => set({ name: event.target.value })}
            />
          </FormField>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label={t('fields.pipeline')}>
              <Select
                size="l"
                value={form.pipeline}
                onChange={(value) => set({ pipeline: value, stage: '' })}
                options={(pipelines?.data ?? []).map((item) => ({
                  value: item.id,
                  label: item.name,
                }))}
              />
            </FormField>
            <FormField label={t('translation:salesSources.formStage')}>
              <Select
                size="l"
                value={form.stage}
                invalid={!form.stage}
                onChange={(value) => set({ stage: value })}
                options={(pipeline?.data?.stages ?? [])
                  .filter((stage) => stage.kind === 'open')
                  .map((stage) => ({ value: stage.id, label: stage.name }))}
              />
            </FormField>
            <FormField label={t('leadForm.source')}>
              <Select
                size="l"
                value={form.source}
                placeholder={t('leadForm.sourcePlaceholder')}
                onChange={(value) => set({ source: value })}
                options={(sources?.data ?? []).map((item) => ({
                  value: item.id,
                  label: item.name,
                }))}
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
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-[13px] font-semibold">
              {t('leadSources.website.form.fields')}
            </span>
            <span className="text-[12px] text-hint">
              {t('leadSources.website.form.fieldsHint')}
            </span>
            {form.fields.map((field, index) => (
              <div
                key={field.key}
                className="flex flex-col gap-2 rounded-xl border border-line p-2.5"
              >
                <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_140px_150px_auto]">
                  <TextInput
                    size="m"
                    value={field.label}
                    invalid={!field.label.trim()}
                    placeholder={t('leadSources.website.form.fieldLabel')}
                    onChange={(event) => setField(index, { label: event.target.value })}
                  />
                  <Select
                    size="m"
                    value={field.type}
                    onChange={(type) => setField(index, { type })}
                    options={TYPES.map((value) => ({
                      value,
                      label: t(`leadSources.website.form.types.${value}`),
                    }))}
                  />
                  <Select
                    size="m"
                    value={field.target ?? ''}
                    onChange={(value) => setField(index, { target: value || null })}
                    options={[
                      { value: '', label: t('translation:salesSources.targetNone') },
                      ...TARGETS.map((value) => ({
                        value,
                        label: t(`translation:salesSources.targets.${value}`),
                      })),
                    ]}
                  />
                  <Button
                    variant="flat-danger"
                    size="m"
                    iconOnly
                    disabled={form.fields.length === 1}
                    aria-label={t('translation:salesSources.removeField')}
                    onClick={() => set({ fields: form.fields.filter((_, i) => i !== index) })}
                  >
                    <X size={14} />
                  </Button>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <Checkbox
                    checked={field.required}
                    onChange={(required) => setField(index, { required })}
                    label={
                      <span className="text-[12px]">{t('leadSources.website.form.required')}</span>
                    }
                  />
                  {field.type === 'select' && (
                    <span className="min-w-[240px] flex-1">
                      <TextInput
                        size="m"
                        value={field.options.join(', ')}
                        placeholder={t('leadSources.website.form.optionsPlaceholder')}
                        onChange={(event) =>
                          setField(index, {
                            options: event.target.value
                              .split(',')
                              .map((item) => item.trim())
                              .filter(Boolean),
                          })
                        }
                      />
                    </span>
                  )}
                </div>
              </div>
            ))}
            <div>
              <Button
                size="m"
                onClick={() =>
                  set({
                    fields: [
                      ...form.fields,
                      {
                        key: keyOf(
                          `field_${form.fields.length + 1}`,
                          form.fields.map((field) => field.key),
                        ),
                        label: '',
                        type: 'text',
                        required: false,
                        options: [],
                        target: null,
                      },
                    ],
                  })
                }
              >
                <Plus size={14} />
                {t('leadSources.website.form.addField')}
              </Button>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-[13px] font-semibold">
              {t('leadSources.website.form.appearance')}
            </span>
            <span className="text-[12px] text-hint">
              {t('leadSources.website.form.appearanceHint')}
            </span>
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField label={t('leadSources.website.form.title')}>
                <TextInput
                  size="m"
                  value={form.appearance.title}
                  onChange={(event) => setLook({ title: event.target.value })}
                />
              </FormField>
              <FormField label={t('leadSources.website.form.buttonText')}>
                <TextInput
                  size="m"
                  value={form.appearance.button_text}
                  onChange={(event) => setLook({ button_text: event.target.value })}
                />
              </FormField>
              <FormField label={t('leadSources.website.form.subtitle')}>
                <TextInput
                  size="m"
                  value={form.appearance.subtitle}
                  onChange={(event) => setLook({ subtitle: event.target.value })}
                />
              </FormField>
              <FormField label={t('leadSources.website.form.successText')}>
                <TextInput
                  size="m"
                  value={form.appearance.success_text}
                  onChange={(event) => setLook({ success_text: event.target.value })}
                />
              </FormField>
              <FormField label={t('leadSources.website.form.color')}>
                <input
                  type="color"
                  value={form.appearance.color}
                  onChange={(event) => setLook({ color: event.target.value })}
                  className="h-8 w-14 cursor-pointer rounded-lg border border-ctl-line bg-ctl p-0.5"
                />
              </FormField>
            </div>
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <span className="text-[13px] font-semibold">{t('leadSources.website.form.preview')}</span>
          <span className="text-[12px] text-hint">{t('leadSources.website.form.previewHint')}</span>
          <FormPreview form={form} />
        </div>
      </div>
    </FormModal>
  );
}

function EmbedModal({ form, onClose }) {
  const { t } = useTranslation('sales');
  const [mode, setMode] = useState('script');
  const codes = {
    script: `<script src="${form.script_url}" async></script>`,
    iframe: `<iframe src="${form.url}" width="100%" height="560" style="border:0;max-width:480px"></iframe>`,
    link: form.url,
    api: `POST ${form.submit_url}\nContent-Type: application/json\n\n${JSON.stringify(
      Object.fromEntries(form.fields.map((field) => [field.key, field.label])),
      null,
      2,
    )}`,
  };
  const hints = {
    script: t('leadSources.website.embed.scriptHint'),
    iframe: t('leadSources.website.embed.iframeHint'),
    link: t('leadSources.website.embed.linkHint'),
    api: t('leadSources.website.embed.apiHint'),
  };
  return (
    <FormModal
      size="l"
      title={t('leadSources.website.embed.title', { name: form.name })}
      onClose={onClose}
    >
      <div className="flex flex-col gap-3">
        <span className="text-[13px] text-secondary">{t('leadSources.website.embed.hint')}</span>
        {!form.configured && (
          <span className="rounded-xl bg-tone-warning-bg px-3 py-2 text-[13px] text-text-warning">
            {t('leadSources.website.embed.notConfigured')}
          </span>
        )}
        <SegmentedControl
          value={mode}
          onChange={setMode}
          options={[
            { value: 'script', label: t('leadSources.website.embed.script') },
            { value: 'iframe', label: t('leadSources.website.embed.iframe') },
            { value: 'link', label: t('leadSources.website.embed.link') },
            { value: 'api', label: t('leadSources.website.embed.api') },
          ]}
        />
        <span className="text-[12px] text-hint">{hints[mode]}</span>
        <pre className="m-0 thin-scrollbar overflow-x-auto rounded-xl bg-generic p-3 text-[12px] break-all whitespace-pre-wrap">
          {codes[mode]}
        </pre>
        <div className="flex gap-2">
          <Button
            variant="action"
            size="m"
            onClick={() => copy(codes[mode], t('leadSources.website.embed.copied'))}
          >
            {t('leadSources.website.embed.copy')}
          </Button>
          <Button size="m" onClick={() => window.open(form.url, '_blank', 'noopener')}>
            <ExternalLink size={14} />
            {t('leadSources.website.embed.preview')}
          </Button>
        </div>
      </div>
    </FormModal>
  );
}

function EventsModal({ form, onClose }) {
  const { t } = useTranslation(['sales', 'translation']);
  const navigate = useNavigate();
  const branchId = useBranchId();
  const { data, isLoading } = useWebFormEvents(form.id);
  const rows = data?.data ?? [];
  return (
    <FormModal
      size="l"
      title={`${t('translation:salesSources.events')} · ${form.name}`}
      onClose={onClose}
    >
      <span className="mb-2 block text-[12px] text-hint">
        {t('leadSources.website.events.hint')}
      </span>
      {isLoading ? (
        <span className="block h-24 animate-pulse rounded-xl bg-generic" />
      ) : rows.length === 0 ? (
        <span className="text-[13px] text-secondary">{t('leadSources.website.events.empty')}</span>
      ) : (
        <div className="flex flex-col divide-y divide-line">
          {rows.map((row) => (
            <div key={row.id} className="flex items-center gap-3 py-2">
              <div className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-medium">
                  {row.status === 'created'
                    ? row.full_name
                    : t('translation:salesSources.eventError')}
                </span>
                {row.page_url && (
                  <span className="block truncate text-[12px] text-hint">
                    {t('translation:salesSources.page')}: {row.page_url}
                  </span>
                )}
              </div>
              <span className="text-[12px] text-hint">{shortDate(row.created_at)}</span>
              {row.lead_id && row.pipeline_id && (
                <Button
                  size="s"
                  onClick={() =>
                    navigate(
                      branchPath(
                        branchId,
                        `${BRANCH_PAGES.salesPipelines}/${row.pipeline_id}/leads/${row.lead_id}`,
                      ),
                    )
                  }
                >
                  {t('translation:salesSources.openLead')}
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
    </FormModal>
  );
}

/** Veb-sayt formasi paneli (prod `WebsitePanel`) */
export function WebsitePanel() {
  const { t } = useTranslation(['sales', 'translation']);
  const { data, isLoading } = useWebForms();
  const update = useUpdateWebForm();
  const remove = useDeleteWebForm();
  const [modal, setModal] = useState(null);
  const forms = data?.data ?? [];

  if (isLoading) return <span className="block h-48 animate-pulse rounded-2xl bg-generic" />;

  return (
    <div className="flex flex-col gap-4">
      {forms.length === 0 ? (
        <SectionCard>
          <div className="flex flex-col items-center gap-3 py-6 text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-website/12 text-website">
              <Globe size={22} />
            </span>
            <span className="text-[17px] font-semibold">{t('leadSources.website.hero.title')}</span>
            <span className="max-w-xl text-[13px] text-secondary">
              {t('leadSources.website.hero.text')}
            </span>
            <div className="grid w-full max-w-2xl gap-3 sm:grid-cols-3">
              {['1', '2', '3'].map((step) => (
                <div
                  key={step}
                  className="flex flex-col gap-1 rounded-xl bg-generic p-3 text-start"
                >
                  <span className="text-[13px] font-semibold">
                    {step}. {t(`leadSources.website.hero.steps.${step}.title`)}
                  </span>
                  <span className="text-[12px] text-secondary">
                    {t(`leadSources.website.hero.steps.${step}.text`)}
                  </span>
                </div>
              ))}
            </div>
            <Button variant="action" size="l" onClick={() => setModal({ type: 'edit' })}>
              <Plus size={14} />
              {t('leadSources.website.hero.create')}
            </Button>
          </div>
        </SectionCard>
      ) : (
        <SectionCard
          title={t('leadSources.website.summary', { count: forms.length })}
          actions={
            <Button variant="action" size="m" onClick={() => setModal({ type: 'edit' })}>
              <Plus size={14} />
              {t('leadSources.website.newForm')}
            </Button>
          }
        >
          <div className="flex flex-col divide-y divide-line">
            {forms.map((form) => (
              <div key={form.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5">
                <div className="flex min-w-[220px] flex-1 flex-col">
                  <span className="flex items-center gap-1.5">
                    <span className="text-[13px] font-semibold">{form.name}</span>
                    {!form.configured && <Badge tone="warning">{t('fields.notSet')}</Badge>}
                  </span>
                  <span className="text-[12px] text-secondary">
                    {form.fields.length} {t('leadSources.website.fieldsShort')} ·{' '}
                    <button
                      type="button"
                      className="text-text-brand hover:underline"
                      onClick={() => setModal({ type: 'events', form })}
                    >
                      {t('board.total', { count: formatNumber(form.leads_count) })}
                    </button>
                    {form.last_lead_at && ` · ${shortDate(form.last_lead_at)}`}
                  </span>
                </div>
                <Switch
                  checked={form.is_active}
                  title={
                    form.is_active
                      ? t('translation:salesSources.active')
                      : t('translation:salesSources.inactive')
                  }
                  aria-label={form.name}
                  onChange={(value) =>
                    update.mutate(
                      { id: form.id, is_active: value },
                      { onError: (error) => toast.error(errorText(error)) },
                    )
                  }
                />
                <Button
                  size="m"
                  title={t('leadSources.website.embedButtonHint')}
                  onClick={() => setModal({ type: 'embed', form })}
                >
                  <Code size={14} />
                  {t('leadSources.website.embedButton')}
                </Button>
                <Button
                  variant="flat"
                  size="m"
                  iconOnly
                  aria-label={t('actions.save')}
                  onClick={() => setModal({ type: 'edit', form })}
                >
                  <Pencil size={14} />
                </Button>
                <Button
                  variant="flat-danger"
                  size="m"
                  iconOnly
                  aria-label={t('leadSources.website.deleteTitle')}
                  onClick={() => setModal({ type: 'delete', form })}
                >
                  <Trash2 size={14} />
                </Button>
              </div>
            ))}
          </div>
        </SectionCard>
      )}
      {modal?.type === 'edit' && <FormEditor form={modal.form} onClose={() => setModal(null)} />}
      {modal?.type === 'embed' && <EmbedModal form={modal.form} onClose={() => setModal(null)} />}
      {modal?.type === 'events' && <EventsModal form={modal.form} onClose={() => setModal(null)} />}
      <ConfirmDialog
        open={modal?.type === 'delete'}
        danger
        title={t('leadSources.website.deleteTitle')}
        message={
          modal?.form ? t('leadSources.website.deleteMessage', { name: modal.form.name }) : ''
        }
        confirmText={t('leadSources.website.deleteConfirm')}
        loading={remove.isPending}
        onClose={() => setModal(null)}
        onConfirm={() =>
          remove.mutate(modal.form.id, {
            onSuccess: () => setModal(null),
            onError: (error) => toast.error(errorText(error)),
          })
        }
      />
    </div>
  );
}
