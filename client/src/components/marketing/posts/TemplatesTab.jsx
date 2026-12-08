import { Eye, FileText, ImagePlus, Pencil, Plus, Sparkles, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { FormField } from '@/components/ui/FormField';
import { FormModal } from '@/components/ui/FormModal';
import { SectionCard } from '@/components/ui/SectionCard';
import { Select } from '@/components/ui/Select';
import { Switch } from '@/components/ui/Switch';
import { TextArea } from '@/components/ui/TextArea';
import { TextInput } from '@/components/ui/TextInput';
import { toast } from '@/components/ui/toast';
import { useDebouncedValue } from '@/hooks/useGlobalSearch';
import {
  useBrand,
  useCreateTemplate,
  useDeleteTemplate,
  useSaveBrand,
  useStarterTemplates,
  useTemplatePreview,
  useTemplates,
  useUpdateTemplate,
} from '@/hooks/useMarketing';
import { cn } from '@/utils/cn';

import { NetworkIcon } from './NetworkIcon';
import { NETWORKS, NETWORK_NAMES, errorText } from './postUtils';

const LAYOUTS = ['announce', 'result', 'holiday', 'offer', 'plain'];
const MANUAL = 'manual';

/** Shablondagi o'zgaruvchilar: ma'lumlari va notanishlari */
function scanVariables(text, known) {
  const used = [];
  const unknown = [];
  for (const match of text.matchAll(/\{([A-Za-z_]+)\}/g)) {
    const name = match[1].toUpperCase();
    if (known.includes(name)) {
      if (!used.includes(name)) used.push(name);
    } else if (!unknown.includes(match[0])) unknown.push(match[0]);
  }
  return { used, unknown };
}

/** Hodisa turi bo'yicha qaysi shablon ishlatiladi: faol, nomi alifboda birinchi */
const winnerOf = (items, kind) =>
  items
    .filter((item) => item.is_active && item.event_kind === kind)
    .map((item) => item.name)
    .sort((a, b) => a.localeCompare(b))[0];

function TemplateModal({ row, info, onClose }) {
  const { t } = useTranslation('marketing-posts');
  const create = useCreateTemplate();
  const update = useUpdateTemplate();
  const textRef = useRef(null);
  const [form, setForm] = useState(() => ({
    name: row?.name ?? '',
    event_kind: row?.event_kind ?? MANUAL,
    text_template: row?.text_template ?? '',
    layout: row?.image_style?.layout ?? 'plain',
    networks: row?.networks ?? ['instagram', 'telegram'],
    is_active: row?.is_active ?? true,
  }));
  const set = (changes) => setForm((current) => ({ ...current, ...changes }));
  const event = info.event_kinds.find((item) => item.key === form.event_kind);
  const manual = form.event_kind === MANUAL;
  const eventVars = event?.variables ?? [];
  const { used, unknown } = scanVariables(form.text_template, info.variables);
  const notFilled = manual ? [] : used.filter((name) => !eventVars.includes(name));
  const ordered = [...eventVars, ...info.variables.filter((name) => !eventVars.includes(name))];
  const draft = useDebouncedValue(form.text_template, 400);
  const preview = useTemplatePreview(
    { text_template: draft },
    Boolean(draft.trim()) && !unknown.length,
  );
  const others =
    !manual && form.is_active
      ? info.items.filter(
          (item) => item.id !== row?.id && item.is_active && item.event_kind === form.event_kind,
        )
      : [];

  const insert = (name) => {
    const el = textRef.current;
    const token = `{${name}}`;
    const start = el?.selectionStart ?? form.text_template.length;
    const end = el?.selectionEnd ?? start;
    set({
      text_template: form.text_template.slice(0, start) + token + form.text_template.slice(end),
    });
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(start + token.length, start + token.length);
    });
  };

  const varState = (name) => {
    if (manual)
      return ['KURS', 'FILIAL', 'NARX', 'MARKAZ'].includes(name) ? 'varAuto' : 'varManual';
    return eventVars.includes(name) ? 'varFilled' : 'varEmpty';
  };

  const save = () =>
    (row ? update.mutateAsync({ id: row.id, ...form }) : create.mutateAsync(form))
      .then((response) => {
        toast.success(response.message ?? t('templates.saved'));
        onClose();
      })
      .catch((error) => toast.error(errorText(error)));

  return (
    <FormModal
      size="xl"
      title={row ? t('templates.edit') : t('templates.new')}
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="flat" size="l" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            variant="action"
            size="l"
            loading={create.isPending || update.isPending}
            disabled={!form.name.trim() || !form.text_template.trim() || unknown.length > 0}
            onClick={save}
          >
            {t('common.save')}
          </Button>
        </div>
      }
    >
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-3">
          <FormField label={t('templates.name')}>
            <TextInput
              size="l"
              value={form.name}
              onChange={(event) => set({ name: event.target.value })}
            />
          </FormField>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label={t('templates.event')}>
              <Select
                size="l"
                value={form.event_kind}
                onChange={(value) =>
                  set({
                    event_kind: value,
                    layout:
                      info.event_kinds.find((item) => item.key === value)?.layout ?? form.layout,
                  })
                }
                options={info.event_kinds.map((item) => ({ value: item.key, label: item.label }))}
              />
            </FormField>
            <FormField label={t('ai.layout')}>
              <Select
                size="l"
                value={form.layout}
                onChange={(value) => set({ layout: value })}
                options={LAYOUTS.map((value) => ({ value, label: t(`layouts.${value}`) }))}
              />
            </FormField>
          </div>
          <FormField label={t('templates.text')}>
            <TextArea
              ref={textRef}
              rows={9}
              value={form.text_template}
              invalid={unknown.length > 0}
              onChange={(event) => set({ text_template: event.target.value })}
            />
          </FormField>
          <div className="flex flex-wrap gap-1">
            {ordered.map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => insert(name)}
                title={t(`templates.${varState(name)}`)}
                className={cn(
                  'rounded-md px-1.5 py-0.5 font-mono text-[12px] transition-colors',
                  varState(name) === 'varEmpty'
                    ? 'bg-generic text-hint hover:text-secondary'
                    : 'bg-selection text-text-brand hover:bg-selection/70',
                )}
              >
                {`{${name}}`}
              </button>
            ))}
          </div>
          <span className="text-[12px] text-hint">{t('templates.variablesHint')}</span>
          {used.includes('SABAB') && (
            <span className="text-[12px] text-hint">
              {t('templates.sabab', { hint: t('goals.holiday') })}
            </span>
          )}
          {unknown.length > 0 && (
            <span className="text-[12px] text-text-danger">
              {t('templates.unknownVars', { names: unknown.join(', ') })}
            </span>
          )}
          {notFilled.length > 0 && (
            <span className="text-[12px] text-text-warning">
              {t('templates.notFilled', { names: notFilled.map((name) => `{${name}}`).join(', ') })}
            </span>
          )}
          <span className="text-[12px] text-hint">{t('templates.emptyRule')}</span>
          <div className="flex flex-wrap items-center gap-3">
            {NETWORKS.slice(0, 3).map((network) => (
              <Checkbox
                key={network}
                checked={form.networks.includes(network)}
                onChange={(checked) =>
                  set({
                    networks: checked
                      ? [...form.networks, network]
                      : form.networks.filter((item) => item !== network),
                  })
                }
                label={
                  <span className="inline-flex items-center gap-1 text-[13px]">
                    <NetworkIcon network={network} size={13} />
                    {NETWORK_NAMES[network]}
                  </span>
                }
              />
            ))}
            <span className="ms-auto inline-flex items-center gap-2 text-[13px]">
              {form.is_active ? t('templates.on') : t('templates.off')}
              <Switch checked={form.is_active} onChange={(value) => set({ is_active: value })} />
            </span>
          </div>
          {others.length > 0 && (
            <span className="text-[12px] text-text-warning">
              {t('templates.otherActive', {
                name: others.map((item) => item.name).join('», «'),
                winner: [...others.map((item) => item.name), form.name.trim()].sort((a, b) =>
                  a.localeCompare(b),
                )[0],
              })}
            </span>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <span className="text-[13px] font-semibold">{t('templates.preview')}</span>
          <span className="text-[12px] text-hint">
            {manual ? t('templates.previewManual') : t('templates.previewEvent')}
          </span>
          <div className="min-h-40 rounded-xl bg-generic px-3 py-2 text-[13px] whitespace-pre-wrap">
            {!form.text_template.trim() ? (
              <span className="text-hint">{t('templates.previewEmpty')}</span>
            ) : unknown.length ? (
              <span className="text-text-danger">{t('templates.previewBlocked')}</span>
            ) : (
              (preview.data?.data?.text ?? '…')
            )}
          </div>
        </div>
      </div>
    </FormModal>
  );
}

function TemplatesCard() {
  const { t } = useTranslation('marketing-posts');
  const { data, isLoading, isError, isFetching, refetch } = useTemplates();
  const starter = useStarterTemplates();
  const update = useUpdateTemplate();
  const remove = useDeleteTemplate();
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const info = data?.data;
  const items = info?.items ?? [];
  const eventLabel = (key) => info?.event_kinds.find((item) => item.key === key)?.label ?? key;

  const addStarters = () =>
    starter.mutate(undefined, {
      onSuccess: (response) => toast.success(response.message),
      onError: (error) => toast.error(errorText(error)),
    });

  let body;
  if (isLoading) body = <span className="h-32 animate-pulse rounded-xl bg-generic" />;
  else if (isError || !info)
    body = (
      <div className="flex flex-col items-center gap-2 py-6 text-center">
        <span className="text-[13px] text-text-danger">{t('templates.loadError')}</span>
        <Button size="m" loading={isFetching} onClick={() => refetch()}>
          {t('templates.retry')}
        </Button>
      </div>
    );
  else if (items.length === 0)
    body = (
      <div className="flex flex-col items-center gap-2 py-8 text-center">
        <FileText size={20} className="text-hint" />
        <span className="text-[14px] font-semibold">{t('templates.empty')}</span>
        <span className="max-w-md text-[13px] text-secondary">{t('templates.emptyHint')}</span>
        <Button
          variant="outlined-action"
          size="m"
          loading={starter.isPending}
          onClick={addStarters}
        >
          <Sparkles size={14} />
          {t('templates.starter')}
        </Button>
      </div>
    );
  else
    body = (
      <div className="flex flex-col divide-y divide-line">
        {items.map((item) => {
          const manual = item.event_kind === MANUAL;
          const winner = manual ? null : winnerOf(items, item.event_kind);
          return (
            <div key={item.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5">
              <div className="flex min-w-[220px] flex-1 flex-col">
                <span className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[13px] font-semibold">{item.name}</span>
                  {item.is_active && !manual && winner === item.name && (
                    <span title={t('templates.inUseHint', { event: eventLabel(item.event_kind) })}>
                      <Badge tone="success">{t('templates.inUse')}</Badge>
                    </span>
                  )}
                  {item.is_active && !manual && winner !== item.name && (
                    <span title={t('templates.shadowedHint')}>
                      <Badge tone="warning">{t('templates.shadowed', { name: winner })}</Badge>
                    </span>
                  )}
                </span>
                <span className="text-[12px] text-secondary">
                  {manual ? t('templates.manualHint') : eventLabel(item.event_kind)}
                </span>
                <span className="line-clamp-1 text-[12px] text-hint">{item.text_template}</span>
              </div>
              <Switch
                checked={item.is_active}
                disabled={update.isPending}
                aria-label={item.name}
                onChange={(value) =>
                  update.mutate(
                    { id: item.id, is_active: value },
                    { onError: (error) => toast.error(errorText(error)) },
                  )
                }
              />
              <Button
                variant="flat"
                size="m"
                iconOnly
                title={t('templates.edit')}
                aria-label={t('templates.edit')}
                onClick={() => setEditing(item)}
              >
                <Pencil size={14} />
              </Button>
              <Button
                variant="flat-danger"
                size="m"
                iconOnly
                title={t('templates.deleteTitle')}
                aria-label={t('templates.deleteTitle')}
                onClick={() => setDeleting(item)}
              >
                <Trash2 size={14} />
              </Button>
            </div>
          );
        })}
      </div>
    );

  return (
    <SectionCard
      icon={FileText}
      title={t('templates.title')}
      count={items.length || undefined}
      actions={
        info && (
          <div className="flex flex-wrap gap-2">
            {items.length > 0 && (
              <Button size="m" loading={starter.isPending} onClick={addStarters}>
                <Sparkles size={14} />
                {t('templates.starter')}
              </Button>
            )}
            <Button variant="action" size="m" onClick={() => setEditing('new')}>
              <Plus size={14} />
              {t('templates.new')}
            </Button>
          </div>
        )
      }
    >
      {body}
      {editing && info && (
        <TemplateModal
          row={editing === 'new' ? null : editing}
          info={info}
          onClose={() => setEditing(null)}
        />
      )}
      <ConfirmDialog
        open={Boolean(deleting)}
        danger
        title={t('templates.deleteTitle')}
        message={deleting?.name}
        confirmText={t('editor.delete')}
        loading={remove.isPending}
        onClose={() => setDeleting(null)}
        onConfirm={() =>
          remove.mutate(deleting.id, {
            onSuccess: () => {
              setDeleting(null);
              toast.success(t('templates.deleted'));
            },
            onError: (error) => toast.error(errorText(error)),
          })
        }
      />
    </SectionCard>
  );
}

/** Brend to'plami: logo, ranglar, shrift va ohang (prod `ni` ichida) */
function BrandForm({ brand }) {
  const { t } = useTranslation('marketing-posts');
  const save = useSaveBrand();
  const input = useRef(null);
  const [form, setForm] = useState({
    primary_color: brand.primary_color,
    secondary_color: brand.secondary_color,
    font: brand.font,
    tone: brand.tone,
  });
  const [logo, setLogo] = useState(null);
  const [removeLogo, setRemoveLogo] = useState(false);
  const set = (changes) => setForm((current) => ({ ...current, ...changes }));
  const [logoPreview, setLogoPreview] = useState(null);
  const shownLogo = logoPreview ?? (removeLogo ? null : brand.logo_url);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex size-16 items-center justify-center overflow-hidden rounded-xl bg-generic">
          {shownLogo ? (
            <img src={shownLogo} alt="" className="size-full object-contain" />
          ) : (
            <span className="px-1 text-center text-[11px] text-hint">{t('brand.noLogo')}</span>
          )}
        </span>
        <Button size="m" onClick={() => input.current?.click()}>
          <ImagePlus size={14} />
          {t('brand.logo')}
        </Button>
        {shownLogo && (
          <Button
            variant="flat-danger"
            size="m"
            onClick={() => {
              setLogo(null);
              setLogoPreview(null);
              setRemoveLogo(true);
            }}
          >
            {t('media.remove')}
          </Button>
        )}
        <input
          ref={input}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (!file) return;
            setLogo(file);
            setRemoveLogo(false);
            const reader = new FileReader();
            reader.onload = () => setLogoPreview(reader.result);
            reader.readAsDataURL(file);
          }}
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {['primary_color', 'secondary_color'].map((key) => (
          <FormField
            key={key}
            label={t(key === 'primary_color' ? 'brand.primary' : 'brand.secondary')}
          >
            <span className="flex items-center gap-2">
              <input
                type="color"
                value={form[key]}
                onChange={(event) => set({ [key]: event.target.value })}
                className="h-8 w-10 shrink-0 cursor-pointer rounded-lg border border-ctl-line bg-ctl p-0.5"
                aria-label={t(key === 'primary_color' ? 'brand.primary' : 'brand.secondary')}
              />
              <TextInput
                size="l"
                value={form[key]}
                onChange={(event) => set({ [key]: event.target.value })}
              />
            </span>
          </FormField>
        ))}
        <FormField label={t('brand.font')}>
          <Select
            size="l"
            value={form.font}
            onChange={(value) => set({ font: value })}
            options={brand.fonts.map((font) => ({ value: font, label: font }))}
          />
        </FormField>
      </div>
      {!brand.font_available && (
        <span className="text-[12px] text-hint">{t('brand.fontUnavailable')}</span>
      )}
      <FormField label={t('brand.tone')}>
        <TextArea
          rows={3}
          value={form.tone}
          placeholder={t('brand.tonePlaceholder')}
          onChange={(event) => set({ tone: event.target.value })}
        />
      </FormField>
      <div>
        <Button
          variant="action"
          size="l"
          loading={save.isPending}
          onClick={() =>
            save.mutate(
              { ...form, ...(logo ? { logo } : {}), ...(removeLogo ? { remove_logo: true } : {}) },
              {
                onSuccess: () => {
                  setLogo(null);
                  setLogoPreview(null);
                  setRemoveLogo(false);
                  toast.success(t('brand.saved'));
                },
                onError: (error) => toast.error(errorText(error)),
              },
            )
          }
        >
          {t('brand.save')}
        </Button>
      </div>
    </div>
  );
}

function BrandCard() {
  const { t } = useTranslation('marketing-posts');
  const { data, isLoading } = useBrand();
  const brand = data?.data;
  return (
    <SectionCard icon={Eye} tone="pink" title={t('brand.title')} subtitle={t('brand.hint')}>
      {isLoading || !brand ? (
        <span className="h-32 animate-pulse rounded-xl bg-generic" />
      ) : (
        <BrandForm
          key={`${brand.logo_url}|${brand.primary_color}|${brand.secondary_color}|${brand.font}`}
          brand={brand}
        />
      )}
    </SectionCard>
  );
}

/** "Shablonlar va brend" tabi */
export function TemplatesTab() {
  return (
    <div className="flex flex-col gap-4">
      <TemplatesCard />
      <BrandCard />
    </div>
  );
}
