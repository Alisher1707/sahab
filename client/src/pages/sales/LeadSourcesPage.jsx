import {
  FileSpreadsheet,
  Globe,
  GraduationCap,
  Pencil,
  Phone,
  Plug,
  Plus,
  Send,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';

import { PageHead } from '@/components/layout/PageHead';
import { FacebookIcon } from '@/components/marketing/BrandIcons';
import { ColorPicker } from '@/components/sales/PipelineFormModal';
import { errorText } from '@/components/sales/salesUtils';
import { WebsitePanel } from '@/components/sales/sources/WebsitePanel';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { FormField } from '@/components/ui/FormField';
import { FormModal } from '@/components/ui/FormModal';
import { SectionCard } from '@/components/ui/SectionCard';
import { Switch } from '@/components/ui/Switch';
import { TextInput } from '@/components/ui/TextInput';
import { toast } from '@/components/ui/toast';
import { BRANCH_PAGES, branchPath } from '@/config/routes';
import { useBranchId } from '@/hooks/useBranchId';
import {
  useCreateSource,
  useCreateTag,
  useDeleteSource,
  useDeleteTag,
  useIntegrations,
  useLeadSources,
  useSalesTags,
  useUpdateSource,
  useUpdateTag,
} from '@/hooks/useSales';
import { cn } from '@/utils/cn';

/** Kanallar katalogi (prod `P`) */
const PROVIDERS = [
  { key: 'facebook' },
  { key: 'telegram', icon: Send, tone: 'bg-telegram/12 text-telegram' },
  { key: 'website', icon: Globe, tone: 'bg-website/12 text-website' },
  { key: 'sheets', icon: FileSpreadsheet, tone: 'bg-sheets/12 text-sheets' },
  { key: 'telephony', icon: Phone, tone: 'bg-tone-info-bg text-text-info' },
  { key: 'platform', icon: GraduationCap, tone: 'bg-selection text-text-brand' },
];

function ProviderIcon({ item, size = 32 }) {
  if (!item.icon) return <FacebookIcon brand size={size} />;
  const Icon = item.icon;
  return (
    <span
      className={cn('flex shrink-0 items-center justify-center rounded-full', item.tone)}
      style={{ width: size, height: size }}
    >
      <Icon size={size / 2} />
    </span>
  );
}

/** Kanal holati: ulanganmi, nechta forma / bot / jadval */
function stateOf(t, key, status) {
  const item = status?.[key];
  const off = { on: false, label: t('leadSources.catalog.notConnected') };
  if (!item) return off;
  if (key === 'website' && item.configured > 0)
    return { on: true, label: t('leadSources.catalog.formsActive', { count: item.configured }) };
  if (key === 'telegram' && item.configured > 0)
    return { on: true, label: t('leadSources.catalog.botsActive', { count: item.configured }) };
  if (key === 'sheets' && item.configured > 0)
    return { on: true, label: t('leadSources.catalog.sheetsActive', { count: item.configured }) };
  if (['facebook', 'telephony', 'platform'].includes(key) && item.connected)
    return { on: true, label: t('leadSources.catalog.connected') };
  return off;
}

/** Facebook: ulanish Marketing → Ulash sahifasida */
function FacebookPanel({ connected }) {
  const { t } = useTranslation(['sales', 'translation']);
  const navigate = useNavigate();
  const branchId = useBranchId();
  return (
    <SectionCard>
      <div className="flex flex-col items-center gap-3 py-6 text-center">
        <FacebookIcon brand size={48} />
        <span className="text-[17px] font-semibold">{t('leadSources.facebook.hero.title')}</span>
        <span className="max-w-xl text-[13px] text-secondary">
          {t('leadSources.facebook.hero.text')}
        </span>
        <Badge tone={connected ? 'success' : 'neutral'} dot>
          {connected ? t('leadSources.catalog.connected') : t('leadSources.catalog.notConnected')}
        </Badge>
        <Button
          variant="action"
          size="l"
          onClick={() => navigate(branchPath(branchId, BRANCH_PAGES.marketingConnect))}
        >
          <Plug size={14} />
          {t('translation:salesSources.openConnect')}
        </Button>
      </div>
    </SectionCard>
  );
}

/** Kalitlari platformada sozlanmagan kanal (Telegram bot, Sheets, telefoniya, Sahab platformasi) */
function UnavailablePanel({ item }) {
  const { t } = useTranslation(['sales', 'translation']);
  const title = t(`leadSources.${item.key}.hero.title`, {
    defaultValue: t(`leadSources.providers.${item.key}.name`),
  });
  const text = t(`leadSources.${item.key}.hero.text`, {
    defaultValue: t(`leadSources.${item.key}.summary`, {
      defaultValue: t(`leadSources.providers.${item.key}.desc`),
    }),
  });
  return (
    <SectionCard>
      <div className="flex flex-col items-center gap-3 py-6 text-center">
        <ProviderIcon item={item} size={48} />
        <span className="text-[17px] font-semibold">{title}</span>
        <span className="max-w-xl text-[13px] text-secondary">{text}</span>
        <div className="max-w-xl rounded-xl bg-tone-info-bg px-4 py-3 text-start text-[13px]">
          <span className="block font-semibold">
            {t('translation:salesSources.notAvailableTitle')}
          </span>
          <span className="text-secondary">{t('translation:salesSources.notAvailable')}</span>
        </div>
      </div>
    </SectionCard>
  );
}

function TaxonomyModal({ kind, row, onClose }) {
  const { t } = useTranslation('sales');
  const ns = kind === 'source' ? 'sourceForm' : 'tagForm';
  const create = (kind === 'source' ? useCreateSource : useCreateTag)();
  const update = (kind === 'source' ? useUpdateSource : useUpdateTag)();
  const [name, setName] = useState(row?.name ?? '');
  const [color, setColor] = useState(row?.color ?? '#64748b');
  const save = () =>
    (row ? update.mutateAsync({ id: row.id, name, color }) : create.mutateAsync({ name, color }))
      .then(() => onClose())
      .catch((error) => toast.error(errorText(error)));
  return (
    <FormModal
      size="s"
      title={row ? row.name : t(`${ns}.create`)}
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="flat" size="l" onClick={onClose}>
            {t('actions.cancel')}
          </Button>
          <Button
            variant="action"
            size="l"
            loading={create.isPending || update.isPending}
            disabled={!name.trim()}
            onClick={save}
          >
            {t('actions.save')}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <FormField label={t(`${ns}.name`)}>
          <TextInput
            size="l"
            autoFocus
            value={name}
            placeholder={t(`${ns}.namePlaceholder`)}
            onChange={(event) => setName(event.target.value)}
          />
        </FormField>
        <FormField label={t(`${ns}.color`)}>
          <ColorPicker value={color} onChange={setColor} customLabel={t(`${ns}.customColor`)} />
        </FormField>
      </div>
    </FormModal>
  );
}

/** Manbalar yoki teglar ro'yxati: nom, rang, lidlar soni, faol/nofaol, tahrirlash va o'chirish */
function TaxonomyList({ kind }) {
  const { t } = useTranslation('sales');
  const ns = kind === 'source' ? 'sourceForm' : 'tagForm';
  const { data } = (kind === 'source' ? useLeadSources : useSalesTags)();
  const update = (kind === 'source' ? useUpdateSource : useUpdateTag)();
  const remove = (kind === 'source' ? useDeleteSource : useDeleteTag)();
  const [modal, setModal] = useState(null);
  const rows = data?.data ?? [];
  return (
    <SectionCard
      title={t(`${ns}.title`)}
      count={rows.length || undefined}
      actions={
        <Button size="m" onClick={() => setModal({ type: 'edit' })}>
          <Plus size={14} />
          {t(`${ns}.create`)}
        </Button>
      }
    >
      {rows.length === 0 ? (
        <span className="text-[13px] text-hint">{t(`${ns}.empty`)}</span>
      ) : (
        <div className="flex flex-col divide-y divide-line">
          {rows.map((row) => (
            <div key={row.id} className="flex items-center gap-2 py-2">
              <span
                className="size-3 shrink-0 rounded-full"
                style={{ backgroundColor: row.color ?? undefined }}
              />
              <span
                className={cn('min-w-0 flex-1 truncate text-[13px]', !row.is_active && 'text-hint')}
              >
                {row.name}
                {!row.is_active && ` · ${t(`${ns}.inactive`)}`}
              </span>
              <span className="text-[12px] text-hint">
                {t(`${ns}.leadCount`, { count: row.lead_count })}
              </span>
              <Switch
                checked={row.is_active}
                title={row.is_active ? t(`${ns}.deactivate`) : t(`${ns}.activate`)}
                aria-label={row.name}
                onChange={(value) =>
                  update.mutate(
                    { id: row.id, is_active: value },
                    { onError: (error) => toast.error(errorText(error)) },
                  )
                }
              />
              <Button
                variant="flat"
                size="s"
                iconOnly
                aria-label={row.name}
                onClick={() => setModal({ type: 'edit', row })}
              >
                <Pencil size={13} />
              </Button>
              <Button
                variant="flat-danger"
                size="s"
                iconOnly
                aria-label={t(`${ns}.deleteTitle`)}
                onClick={() => setModal({ type: 'delete', row })}
              >
                <Trash2 size={13} />
              </Button>
            </div>
          ))}
        </div>
      )}
      {modal?.type === 'edit' && (
        <TaxonomyModal kind={kind} row={modal.row} onClose={() => setModal(null)} />
      )}
      <ConfirmDialog
        open={modal?.type === 'delete'}
        danger
        title={t(`${ns}.deleteTitle`)}
        message={
          modal?.row
            ? t(`${ns}.deleteMessage`, { name: modal.row.name, count: modal.row.lead_count })
            : ''
        }
        confirmText={t(`${ns}.deleteConfirm`)}
        loading={remove.isPending}
        onClose={() => setModal(null)}
        onConfirm={() =>
          remove.mutate(modal.row.id, {
            onSuccess: () => setModal(null),
            onError: (error) => toast.error(errorText(error)),
          })
        }
      />
    </SectionCard>
  );
}

/** Sotuv → Lid manbalari (prod `/sales/lead-sources/:provider`) */
export default function LeadSourcesPage() {
  const { t } = useTranslation('sales');
  const { provider: param } = useParams();
  const navigate = useNavigate();
  const branchId = useBranchId();
  const { data } = useIntegrations();
  const status = data?.data?.status;
  const active =
    PROVIDERS.find((item) => item.key === param) ??
    PROVIDERS.find((item) => item.key === 'website');
  const open = (key) =>
    navigate(branchPath(branchId, `${BRANCH_PAGES.salesLeadSources}/${key}`), { replace: true });

  let panel;
  if (active.key === 'website') panel = <WebsitePanel />;
  else if (active.key === 'facebook')
    panel = <FacebookPanel connected={status?.facebook?.connected} />;
  else panel = <UnavailablePanel item={active} />;

  return (
    <div className="flex flex-col gap-4">
      <PageHead icon={Plug} title={t('leadSources.title')} subtitle={t('leadSources.subtitle')} />
      <div className="grid gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
        <div className="flex h-fit flex-col gap-1 rounded-2xl bg-glass p-2">
          {PROVIDERS.map((item) => {
            const state = stateOf(t, item.key, status);
            const selected = item.key === active.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => open(item.key)}
                className={cn(
                  'flex items-center gap-3 rounded-xl px-2 py-2 text-start transition-colors',
                  selected ? 'bg-selection' : 'hover:bg-simple-hover',
                )}
              >
                <ProviderIcon item={item} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span
                    className={cn(
                      'truncate text-[13px] font-semibold',
                      selected && 'text-text-brand',
                    )}
                  >
                    {t(`leadSources.providers.${item.key}.name`)}
                  </span>
                  <span className="truncate text-[12px] text-hint">
                    {t(`leadSources.providers.${item.key}.desc`)}
                  </span>
                </span>
                {status && (
                  <Badge tone={state.on ? 'success' : 'neutral'} dot>
                    {state.label}
                  </Badge>
                )}
              </button>
            );
          })}
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          {panel}
          <div className="grid gap-4 xl:grid-cols-2">
            <TaxonomyList kind="source" />
            <TaxonomyList kind="tag" />
          </div>
        </div>
      </div>
    </div>
  );
}
