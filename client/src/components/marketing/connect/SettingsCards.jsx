import {
  ChartColumn,
  ClipboardList,
  ExternalLink,
  FileSpreadsheet,
  Globe,
  GraduationCap,
  Megaphone,
  Phone,
  PhoneCall,
  Send,
  Settings2,
  Tags,
  UsersRound,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { FacebookIcon } from '@/components/marketing/BrandIcons';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { FormModal } from '@/components/ui/FormModal';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { SectionCard } from '@/components/ui/SectionCard';
import { Select } from '@/components/ui/Select';
import { SettingRow } from '@/components/ui/SettingRow';
import { Switch } from '@/components/ui/Switch';
import { TextInput } from '@/components/ui/TextInput';
import { toast } from '@/components/ui/toast';
import { BRANCH_PAGES, branchPath } from '@/config/routes';
import { useBranchId } from '@/hooks/useBranchId';
import {
  useLeadForms,
  useLeadSourceStandards,
  useMarketingSettings,
  useTestWeeklySummary,
  useUpdateLeadSourceStandards,
  useUpdateMarketingSettings,
} from '@/hooks/useMarketing';
import { cn } from '@/utils/cn';
import { formatStamp } from '@/utils/date';
import { formatNumber } from '@/utils/number';

const errorText = (error) => error.response?.data?.message ?? error.message;
const sameList = (a, b) => a.length === b.length && a.every((item, index) => item === b[index]);

function LoadError({ title, onRetry, loading }) {
  const { t } = useTranslation('marketing-connect');
  return (
    <div className="flex flex-col items-center gap-2 py-4 text-center">
      <span className="text-[13px] text-text-danger">{title}</span>
      <Button size="m" loading={loading} onClick={onRetry}>
        {t('retry')}
      </Button>
    </div>
  );
}

/** Saqlash tugmasi + "Saqlanmagan o'zgarishlar bor" */
function SaveBar({ dirty, disabled, loading, onSave, label, hint, children }) {
  const { t } = useTranslation('marketing-connect');
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button
        variant="action"
        size="l"
        disabled={!dirty || disabled}
        loading={loading}
        onClick={onSave}
      >
        {label ?? t('settings.save')}
      </Button>
      {dirty ? (
        <span className="text-[12px] text-text-warning">{t('settings.unsaved')}</span>
      ) : (
        hint && <span className="text-[12px] text-hint">{hint}</span>
      )}
      {children}
    </div>
  );
}

/** Sozlamani saqlash: muvaffaqiyatda xabar, xatoda server matni */
function useSaveSettings() {
  const update = useUpdateMarketingSettings();
  const save = (body, options) =>
    update.mutate(body, {
      onSuccess: (response) => {
        toast.success(response.message);
        options?.onSuccess?.(response);
      },
      onError: (error) => toast.error(errorText(error)),
    });
  return { save, isPending: update.isPending };
}

const staffOptions = (settings) =>
  (settings.staff ?? []).map((user) => ({ value: user.id, label: user.name }));

/* ---------------- Lead Ads anketalari ---------------- */

/** Sahabdan yaratilgan Lead Ads anketalari (Meta ilovasi sozlangan bo'lsa ko'rinadi) */
export function LeadFormsCard() {
  const { t } = useTranslation('marketing');
  const { data, isLoading, isError } = useLeadForms();
  if (isError || data?.available === false) return null;
  const forms = data?.data ?? [];

  let body;
  if (isLoading) {
    body = <span className="h-12 animate-pulse rounded-xl bg-generic" />;
  } else if (forms.length === 0) {
    body = (
      <div className="flex flex-col items-center gap-2 py-4 text-center">
        <ClipboardList size={20} className="text-hint" />
        <span className="text-[13px] text-secondary">{t('leadForm.empty')}</span>
      </div>
    );
  } else {
    body = (
      <div className="flex flex-col divide-y divide-line">
        {forms.map((form) => (
          <div key={form.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
            <div className="flex min-w-[200px] flex-1 flex-col">
              <span className="flex items-center gap-1.5">
                <span className="text-[13px] font-medium">{form.name}</span>
                {form.form_id ? (
                  form.lead_form?.status && (
                    <Badge tone={form.lead_form.status === 'ACTIVE' ? 'success' : 'info'}>
                      {t(`leadForm.status.${form.lead_form.status}`, {
                        defaultValue: form.lead_form.status,
                      })}
                    </Badge>
                  )
                ) : (
                  <Badge tone="danger">{t('leadForm.failed')}</Badge>
                )}
              </span>
              <span className="text-[12px] text-secondary">
                {form.page?.name}
                {form.stage_name ? ` → ${form.stage_name}` : ''}
              </span>
              {form.error && <span className="text-[12px] text-text-danger">{form.error}</span>}
            </div>
            <div className="flex flex-col items-end">
              <span className="text-[13px] font-semibold tabular-nums">
                {t('leadForm.leads', { n: form.lead_form?.leads_received ?? 0 })}
              </span>
              <span className="text-[12px] text-hint">
                {form.lead_form?.last_lead_at
                  ? t('leadForm.lastLead', { date: formatStamp(form.lead_form.last_lead_at, true) })
                  : t('leadForm.created', {
                      date: formatStamp(form.created_at),
                      by: form.created_by || '—',
                    })}
              </span>
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <SectionCard
      icon={ClipboardList}
      title={t('leadForm.listTitle')}
      count={forms.length || undefined}
    >
      {body}
    </SectionCard>
  );
}

/* ---------------- Lid manbalari ---------------- */

/** Kanal katalogi (prod `P`): kalit, belgi va rangi */
const PROVIDERS = [
  { key: 'facebook' },
  { key: 'telegram', icon: Send, tone: 'bg-telegram/12 text-telegram' },
  { key: 'website', icon: Globe, tone: 'bg-website/12 text-website' },
  { key: 'sheets', icon: FileSpreadsheet, tone: 'bg-sheets/12 text-sheets' },
  { key: 'telephony', icon: Phone, tone: 'bg-tone-info-bg text-text-info' },
  { key: 'platform', icon: GraduationCap, tone: 'bg-selection text-text-brand' },
];

function ProviderIcon({ item }) {
  if (!item.icon) return <FacebookIcon brand size={32} />;
  const Icon = item.icon;
  return (
    <span
      className={cn('flex size-8 shrink-0 items-center justify-center rounded-full', item.tone)}
    >
      <Icon size={16} />
    </span>
  );
}

/** Kanal holati badge'i: ulanganmi, nechta forma / bot / jadval */
function providerState(t, key, status) {
  const off = t('leadSources.catalog.notConnected');
  const item = status?.[key];
  if (!item) return { on: false, label: off };
  switch (key) {
    case 'website':
      return item.configured > 0
        ? { on: true, label: t('leadSources.catalog.formsActive', { count: item.configured }) }
        : { on: false, label: off };
    case 'telegram':
      return item.configured > 0
        ? { on: true, label: t('leadSources.catalog.botsActive', { count: item.configured }) }
        : { on: false, label: off };
    case 'sheets':
      return item.configured > 0
        ? { on: true, label: t('leadSources.catalog.sheetsActive', { count: item.configured }) }
        : { on: false, label: off };
    case 'platform':
      return item.connected
        ? {
            on: true,
            label: item.listed
              ? t('leadSources.catalog.listed')
              : t('leadSources.catalog.connected'),
          }
        : { on: false, label: off };
    default:
      return item.connected
        ? { on: true, label: t('leadSources.catalog.connected') }
        : { on: false, label: off };
  }
}

/** "Manba nomlari": har kanal lidi qaysi manba bilan tushishini tanlash (prod `Be`) */
function StandardsModal({ data, onClose }) {
  const { t } = useTranslation('sales');
  const update = useUpdateLeadSourceStandards();
  const [values, setValues] = useState({});
  const options = data.sources.map((source) => ({ value: source.id, label: source.name }));
  const changes = data.standards.flatMap((row) => {
    const value = values[row.provider];
    return value && value !== (row.source ?? '') ? [{ provider: row.provider, source: value }] : [];
  });

  const save = () =>
    update.mutate(
      { items: changes },
      {
        onSuccess: (response) => {
          toast.success(
            response.data.moved > 0
              ? t('leadSources.standards.savedMoved', { count: response.data.moved })
              : t('leadSources.standards.saved'),
          );
          onClose();
        },
        onError: (error) => toast.error(errorText(error)),
      },
    );

  return (
    <FormModal
      title={t('leadSources.standards.title')}
      size="l"
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="flat" size="l" onClick={onClose}>
            {t('leadSources.standards.cancel')}
          </Button>
          <Button
            variant="action"
            size="l"
            disabled={changes.length === 0}
            loading={update.isPending}
            onClick={save}
          >
            {t('leadSources.standards.save')}
          </Button>
        </div>
      }
    >
      <p className="mt-0 mb-2 text-[13px] text-secondary">{t('leadSources.standards.hint')}</p>
      <div className="flex flex-col divide-y divide-line">
        {data.standards.map((row) => {
          const item = PROVIDERS.find((provider) => provider.key === row.provider);
          return (
            <div
              key={row.provider}
              className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:gap-3"
            >
              <ProviderIcon item={item} />
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="text-[14px] font-semibold">
                  {t(`leadSources.providers.${row.provider}.name`)}
                </span>
                <span className="text-[12px] text-hint">
                  {t('leadSources.standards.following', { count: row.following_count })}
                  {row.other_count > 0 &&
                    ` · ${t('leadSources.standards.other', { count: row.other_count })}`}
                </span>
              </div>
              <div className="w-full sm:w-64">
                <Select
                  size="l"
                  value={values[row.provider] ?? row.source ?? ''}
                  placeholder={row.source_name ?? ''}
                  onChange={(value) =>
                    setValues((current) => ({ ...current, [row.provider]: value }))
                  }
                  options={options}
                />
              </div>
            </div>
          );
        })}
      </div>
    </FormModal>
  );
}

/** Lid manbalari: kanallar katalogi va holati (prod `ft`, Sotuv → Lid manbalari bilan bir xil) */
export function SourcesCard() {
  const { t } = useTranslation('marketing-connect');
  const { t: ts } = useTranslation('sales');
  const navigate = useNavigate();
  const branchId = useBranchId();
  const { data } = useLeadSourceStandards();
  const [editing, setEditing] = useState(false);
  const info = data?.data;
  const standards = new Map((info?.standards ?? []).map((row) => [row.provider, row]));

  return (
    <SectionCard
      title={t('sources.title')}
      subtitle={t('sources.subtitle')}
      actions={
        <Button size="m" disabled={!info} onClick={() => setEditing(true)}>
          <Tags size={14} />
          {ts('leadSources.standards.open')}
        </Button>
      }
      flush
    >
      <div className="grid gap-1 p-2 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
        {PROVIDERS.map((item) => {
          const state = providerState(ts, item.key, info?.status);
          const standard = standards.get(item.key);
          return (
            <button
              key={item.key}
              type="button"
              onClick={() =>
                navigate(branchPath(branchId, `${BRANCH_PAGES.salesLeadSources}/${item.key}`))
              }
              className="flex items-center gap-3 rounded-xl px-2 py-2 text-start transition-colors hover:bg-simple-hover"
            >
              <ProviderIcon item={item} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="line-clamp-2 text-[14px] font-semibold">
                  {ts(`leadSources.providers.${item.key}.name`)}
                </span>
                <span className="line-clamp-2 text-[12px] text-hint">
                  {ts(`leadSources.providers.${item.key}.desc`)}
                </span>
                {standard?.source_name && (
                  <span className="mt-0.5 flex min-w-0 items-start gap-1">
                    <span
                      className="mt-1 size-2 shrink-0 rounded-full bg-hint"
                      style={
                        standard.source_color
                          ? { backgroundColor: standard.source_color }
                          : undefined
                      }
                    />
                    <span
                      className="line-clamp-2 text-[12px] text-secondary"
                      title={standard.source_name}
                    >
                      {ts('leadSources.standards.landsAs', { name: standard.source_name })}
                    </span>
                  </span>
                )}
              </span>
              {info && (
                <Badge tone={state.on ? 'success' : 'neutral'} dot>
                  {state.label}
                </Badge>
              )}
              <ExternalLink
                size={14}
                className="shrink-0 text-hint"
                aria-label={ts('leadSources.opensInSales')}
              />
            </button>
          );
        })}
      </div>
      {editing && info && <StandardsModal data={info} onClose={() => setEditing(false)} />}
    </SectionCard>
  );
}

/* ---------------- Marketing sozlamalari ---------------- */

/** Haftalik xulosa: yoqish, kimga yuborilishi va sinov yuborish (prod `ot`) */
function WeeklySummary({ settings }) {
  const { t } = useTranslation('marketing-connect');
  const { save, isPending } = useSaveSettings();
  const test = useTestWeeklySummary();
  const [enabled, setEnabled] = useState(settings.weekly_summary_enabled);
  const [recipients, setRecipients] = useState(settings.weekly_summary_user_ids);
  const dirty =
    enabled !== settings.weekly_summary_enabled ||
    !sameList(recipients, settings.weekly_summary_user_ids);

  return (
    <div className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0">
      <SettingRow
        icon={ChartColumn}
        tone="info"
        title={t('settings.weekly.title')}
        description={t(enabled ? 'settings.weekly.on' : 'settings.weekly.off')}
        control={<Switch size="l" checked={enabled} disabled={isPending} onChange={setEnabled} />}
      />
      <div className="flex flex-col gap-2 sm:ps-12">
        <FormField label={t('settings.weekly.recipients')}>
          <Select
            size="m"
            multiple
            value={recipients}
            onChange={setRecipients}
            placeholder={t('settings.weekly.recipientsPlaceholder')}
            options={staffOptions(settings)}
          />
        </FormField>
        <span className="text-[12px] text-hint">{t('settings.weekly.recipientsHint')}</span>
        <SaveBar
          dirty={dirty}
          loading={isPending}
          onSave={() =>
            save({ weekly_summary_enabled: enabled, weekly_summary_user_ids: recipients })
          }
        >
          <Button
            variant="outlined"
            size="l"
            loading={test.isPending}
            onClick={() =>
              test.mutate(undefined, {
                onSuccess: (response) => toast.success(response.message),
                onError: (error) => toast.error(errorText(error)),
              })
            }
          >
            <Send size={14} />
            {t('settings.weekly.test')}
          </Button>
          <span className="text-[12px] text-hint">{t('settings.weekly.testHint')}</span>
        </SaveBar>
        {test.data?.data?.telegram === 0 && (
          <span className="text-[12px] text-text-warning">
            {t('settings.weekly.testNoTelegram')}
          </span>
        )}
      </div>
    </div>
  );
}

const FIVE_MINUTE_MODES = ['responsible', 'branch_operators', 'queue'];

/** "5 daqiqa qoidasi": reklama lidiga avtomatik qo'ng'iroq (prod `ct`) */
function FiveMinuteRule({ settings }) {
  const { t } = useTranslation('marketing-connect');
  const { save, isPending } = useSaveSettings();
  const [enabled, setEnabled] = useState(settings.five_minute_enabled);
  const [mode, setMode] = useState(settings.five_minute_mode);
  const [attempts, setAttempts] = useState(String(settings.five_minute_attempts));
  const [operators, setOperators] = useState(settings.five_minute_operators);
  const queue = mode === 'queue';
  const attemptsNumber = attempts === '' ? null : Number(attempts);
  const attemptsValid =
    attemptsNumber !== null &&
    Number.isInteger(attemptsNumber) &&
    attemptsNumber >= 1 &&
    attemptsNumber <= 10;
  const dirty =
    enabled !== settings.five_minute_enabled ||
    mode !== settings.five_minute_mode ||
    attemptsNumber !== settings.five_minute_attempts ||
    (queue && !sameList(operators, settings.five_minute_operators));

  const submit = () =>
    save({
      five_minute_enabled: enabled,
      five_minute_mode: mode,
      ...(attemptsValid ? { five_minute_attempts: attemptsNumber } : {}),
      ...(queue ? { five_minute_operators: operators } : {}),
    });

  return (
    <div className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0">
      <SettingRow
        icon={PhoneCall}
        tone="positive"
        title={t('settings.fiveMinute.title')}
        description={t(enabled ? 'settings.fiveMinute.on' : 'settings.fiveMinute.off')}
        control={<Switch size="l" checked={enabled} disabled={isPending} onChange={setEnabled} />}
      />
      <div className="flex flex-col gap-3 sm:ps-12">
        {enabled && (
          <>
            <div className="flex flex-col gap-1">
              <span className="text-[12px] text-secondary">{t('settings.fiveMinute.mode')}</span>
              <div className="sm:max-w-80">
                <Select
                  size="m"
                  value={mode}
                  onChange={setMode}
                  options={FIVE_MINUTE_MODES.map((value) => ({
                    value,
                    label: t(`settings.fiveMinute.modes.${value}`),
                  }))}
                />
              </div>
              <span className="text-[12px] text-hint">
                {t(`settings.fiveMinute.modeHints.${mode}`)}
              </span>
            </div>
            {queue && (
              <div className="flex flex-col gap-1">
                <FormField label={t('settings.fiveMinute.operators')}>
                  <Select
                    size="m"
                    multiple
                    value={operators}
                    onChange={setOperators}
                    placeholder={t('settings.fiveMinute.operatorsPlaceholder')}
                    options={staffOptions(settings)}
                  />
                </FormField>
                {operators.length === 0 && (
                  <span className="text-[12px] text-text-warning">
                    {t('settings.fiveMinute.operatorsEmpty')}
                  </span>
                )}
              </div>
            )}
            <div className="sm:max-w-60">
              <FormField label={t('settings.fiveMinute.attempts')}>
                <TextInput
                  size="m"
                  type="number"
                  min="1"
                  max="10"
                  value={attempts}
                  invalid={!attemptsValid}
                  onChange={(event) => setAttempts(event.target.value)}
                />
              </FormField>
              <span className="text-[12px] text-hint">{t('settings.fiveMinute.attemptsHint')}</span>
            </div>
          </>
        )}
        <SaveBar
          dirty={dirty}
          disabled={enabled && !attemptsValid}
          loading={isPending}
          onSave={submit}
        />
      </div>
    </div>
  );
}

/** Marketing sozlamalari: haftalik xulosa va "5 daqiqa qoidasi" (prod `lt`) */
export function MarketingSettingsCard() {
  const { t } = useTranslation('marketing-connect');
  const { data, isLoading, isError, isFetching, refetch } = useMarketingSettings();
  const settings = data?.data;

  let body;
  if (isLoading) body = <span className="h-24 animate-pulse rounded-xl bg-generic" />;
  else if (isError || !settings)
    body = <LoadError title={t('settings.loadError')} loading={isFetching} onRetry={refetch} />;
  else
    body = (
      <div className="flex flex-col divide-y divide-line">
        {/* Server qiymati o'zgarsa (saqlangandan keyin) — forma yangi qiymat bilan qayta boshlanadi */}
        <WeeklySummary
          key={`${settings.weekly_summary_enabled}|${settings.weekly_summary_user_ids.join(',')}`}
          settings={settings}
        />
        <FiveMinuteRule
          key={[
            settings.five_minute_enabled,
            settings.five_minute_mode,
            settings.five_minute_attempts,
            settings.five_minute_operators.join(','),
          ].join('|')}
          settings={settings}
        />
      </div>
    );

  return (
    <SectionCard icon={Settings2} title={t('settings.title')} subtitle={t('settings.subtitle')}>
      {body}
    </SectionCard>
  );
}

/* ---------------- Rahbar kalitlari ---------------- */

/** Summa maydoni (so'm) — chapda savol, o'ngda qiymat (prod `_e`) */
function CapField({ label, hint, value, onChange, note }) {
  const { t } = useTranslation('marketing-connect');
  return (
    <label className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
      <span className="flex min-w-0 flex-1 basis-56 flex-col gap-0.5 pt-1">
        <span className="text-[13px]">{label}</span>
        {hint && <span className="text-[12px] text-secondary">{hint}</span>}
      </span>
      <span className="flex w-48 shrink-0 flex-col gap-1">
        <TextInput
          size="m"
          type="number"
          min="0"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          endContent={
            <span className="pe-2 text-[12px] text-secondary">{t('manual.currency')}</span>
          }
        />
        {note && <span className="text-[12px] text-hint">{note}</span>}
      </span>
    </label>
  );
}

const toAmount = (value) => {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? Math.round(number) : 0;
};

/** Sahabdan reklama yoqishga ruxsat va xarajat chegaralari (prod `gt`) */
function AdsKey({ settings }) {
  const { t } = useTranslation('marketing-connect');
  const { save, isPending } = useSaveSettings();
  const [allowed, setAllowed] = useState(settings.ads_management_allowed);
  const [daily, setDaily] = useState(String(settings.ads_daily_cap || ''));
  const [monthly, setMonthly] = useState(String(settings.ads_monthly_cap || ''));
  const capsChanged =
    toAmount(daily) !== settings.ads_daily_cap || toAmount(monthly) !== settings.ads_monthly_cap;
  const dirty = allowed !== settings.ads_management_allowed || (allowed && capsChanged);
  const capNote = (value) =>
    value > 0 ? t('leader.capValue', { amount: formatNumber(value) }) : t('leader.noCap');

  return (
    <div className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0">
      <SettingRow
        icon={Megaphone}
        tone="orange"
        title={t('leader.ads.title')}
        description={t(allowed ? 'leader.ads.on' : 'leader.ads.off')}
        control={<Switch size="l" checked={allowed} disabled={isPending} onChange={setAllowed} />}
      />
      <div className="flex flex-col gap-2 sm:ps-12">
        {allowed && (
          <div className="flex flex-col gap-3">
            <CapField
              label={t('leader.ads.daily')}
              value={daily}
              onChange={setDaily}
              note={capNote(settings.ads_daily_cap)}
            />
            <CapField
              label={t('leader.ads.monthly')}
              hint={t('leader.ads.monthlyHint')}
              value={monthly}
              onChange={setMonthly}
              note={capNote(settings.ads_monthly_cap)}
            />
          </div>
        )}
        <SaveBar
          dirty={dirty}
          loading={isPending}
          label={t('leader.save')}
          hint={allowed ? t('leader.ads.capHint') : undefined}
          onSave={() =>
            save({
              ads_management_allowed: allowed,
              ...(allowed
                ? { ads_daily_cap: toAmount(daily), ads_monthly_cap: toAmount(monthly) }
                : {}),
            })
          }
        />
      </div>
    </div>
  );
}

/** Reklama auditoriyasi: lidlar va sotuvlarni Meta'ga (CAPI) yuborish (prod `jt`) */
function AudienceKey({ settings }) {
  const { t } = useTranslation('marketing-connect');
  const { save, isPending } = useSaveSettings();
  const [enabled, setEnabled] = useState(settings.audience_enabled);
  const [pixel, setPixel] = useState(settings.capi_pixel_id);
  const [token, setToken] = useState('');
  const changed = pixel.trim() !== settings.capi_pixel_id || token.trim() !== '';
  const dirty = enabled !== settings.audience_enabled || (enabled && changed);
  const masked = settings.capi_access_token_masked;

  return (
    <div className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0">
      <SettingRow
        icon={UsersRound}
        tone="info"
        title={t('leader.audience.title')}
        description={t(enabled ? 'leader.audience.on' : 'leader.audience.off')}
        control={<Switch size="l" checked={enabled} disabled={isPending} onChange={setEnabled} />}
      />
      <div className="flex flex-col gap-2 sm:ps-12">
        {enabled && (
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label={t('leader.audience.pixel')}>
              <TextInput
                size="m"
                inputMode="numeric"
                autoComplete="off"
                value={pixel}
                placeholder={t('leader.audience.pixelPlaceholder')}
                onChange={(event) => setPixel(event.target.value.replace(/\D/g, ''))}
              />
            </FormField>
            <div className="flex flex-col gap-1">
              <FormField label={t('leader.audience.token')}>
                <PasswordInput
                  size="m"
                  autoComplete="new-password"
                  value={token}
                  placeholder={
                    settings.capi_access_token_set
                      ? t('leader.audience.tokenSaved', { masked })
                      : t('leader.audience.tokenPlaceholder')
                  }
                  onChange={(event) => setToken(event.target.value)}
                />
              </FormField>
              <span className="text-[12px] text-hint">
                {settings.capi_access_token_set
                  ? t('leader.audience.tokenSet', { masked })
                  : t('leader.audience.tokenNotSet')}
              </span>
            </div>
          </div>
        )}
        <SaveBar
          dirty={dirty}
          loading={isPending}
          label={t('leader.save')}
          onSave={() =>
            save(
              {
                audience_enabled: enabled,
                ...(enabled
                  ? {
                      capi_pixel_id: pixel.trim(),
                      ...(token.trim() ? { capi_access_token: token.trim() } : {}),
                    }
                  : {}),
              },
              { onSuccess: () => setToken('') },
            )
          }
        />
      </div>
    </div>
  );
}

/** Rahbar kalitlari: reklama yoqishga ruxsat va auditoriya (prod `ht`) */
export function LeaderCard() {
  const { t } = useTranslation('marketing-connect');
  const { data, isLoading, isError, isFetching, refetch } = useMarketingSettings();
  const settings = data?.data;

  let body;
  if (isLoading) body = <span className="h-24 animate-pulse rounded-xl bg-generic" />;
  else if (isError || !settings)
    body = <LoadError title={t('settings.loadError')} loading={isFetching} onRetry={refetch} />;
  else
    body = (
      <div className="flex flex-col divide-y divide-line">
        <AdsKey
          key={`${settings.ads_management_allowed}|${settings.ads_daily_cap}|${settings.ads_monthly_cap}`}
          settings={settings}
        />
        <AudienceKey
          key={`${settings.audience_enabled}|${settings.capi_pixel_id}|${settings.capi_access_token_masked}`}
          settings={settings}
        />
      </div>
    );

  return (
    <SectionCard title={t('leader.title')} subtitle={t('leader.subtitle')}>
      {body}
    </SectionCard>
  );
}
