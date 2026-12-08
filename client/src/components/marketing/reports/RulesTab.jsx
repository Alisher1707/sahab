import { History, Pencil, Plus, Sparkles, Target, Trash2, TrendingUp, Wallet } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { FormField } from '@/components/ui/FormField';
import { FormModal } from '@/components/ui/FormModal';
import { SectionCard } from '@/components/ui/SectionCard';
import { Select } from '@/components/ui/Select';
import { Switch } from '@/components/ui/Switch';
import { TextArea } from '@/components/ui/TextArea';
import { TextInput } from '@/components/ui/TextInput';
import { toast } from '@/components/ui/toast';
import {
  useCreateRule,
  useDeleteRule,
  useForecast,
  useRuleAi,
  useRuleRuns,
  useRules,
  useSetPlan,
  useUpdateRule,
} from '@/hooks/useMarketing';
import { formatDateDot } from '@/utils/date';
import { formatNumber } from '@/utils/number';

import { money } from './reportUtils';

const errorText = (error) => error?.response?.data?.message ?? error?.message;
const pad = (n) => String(n).padStart(2, '0');
const stamp = (value) => {
  const date = new Date(value);
  return `${formatDateDot(date)} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

/* ---------------- Prognoz ---------------- */

function ForecastCards() {
  const { t } = useTranslation('marketing-reports');
  const { data, isLoading } = useForecast();
  const setPlan = useSetPlan();
  const [editing, setEditing] = useState(false);
  const [plan, setPlanValue] = useState('');
  const info = data?.data;
  if (isLoading || !info) return <span className="h-36 animate-pulse rounded-2xl bg-generic" />;

  const pct = info.plan_pct;
  const savePlan = () =>
    setPlan.mutate(plan === '' ? null : Number(plan), {
      onSuccess: () => setEditing(false),
      onError: (error) => toast.error(errorText(error)),
    });

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <SectionCard icon={TrendingUp} title={t('rules.forecast.leadsTitle')}>
        <div className="flex flex-col gap-2">
          <span className="flex items-baseline gap-1">
            <span className="text-[28px] font-semibold tabular-nums">
              {formatNumber(info.forecast)}
            </span>
            {info.monthly_lead_plan ? (
              <span className="text-[13px] text-secondary">
                {t('rules.forecast.ofPlan', { plan: formatNumber(info.monthly_lead_plan) })}
              </span>
            ) : null}
          </span>
          {info.monthly_lead_plan ? (
            <span className="h-2 overflow-hidden rounded-full bg-generic">
              <span
                className={
                  pct >= 100 ? 'block h-full bg-text-positive' : 'block h-full bg-text-warning'
                }
                style={{ width: `${Math.min(100, pct ?? 0)}%` }}
              />
            </span>
          ) : (
            <span className="text-[12px] text-hint">{t('rules.forecast.noPlan')}</span>
          )}
          <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[12px]">
            <span className="text-secondary">{t('rules.forecast.soFar')}</span>
            <span className="text-end tabular-nums">{formatNumber(info.so_far)}</span>
            <span className="text-secondary">{t('rules.forecast.daily')}</span>
            <span className="text-end tabular-nums">{info.daily}</span>
            <span className="text-secondary">{t('rules.forecast.daysLeft')}</span>
            <span className="text-end tabular-nums">{info.days_left}</span>
            {pct !== null && (
              <>
                <span className="text-secondary">{t('rules.forecast.planPct')}</span>
                <span className="text-end tabular-nums">{pct}%</span>
              </>
            )}
          </div>
          {editing ? (
            <div className="flex flex-col gap-2">
              <FormField label={t('rules.forecast.plan')}>
                <TextInput
                  size="m"
                  type="number"
                  min="0"
                  value={plan}
                  onChange={(event) => setPlanValue(event.target.value)}
                />
              </FormField>
              <div className="flex gap-2">
                <Button variant="action" size="m" loading={setPlan.isPending} onClick={savePlan}>
                  {t('save')}
                </Button>
                <Button variant="flat" size="m" onClick={() => setEditing(false)}>
                  {t('cancel')}
                </Button>
              </div>
            </div>
          ) : (
            <div>
              <Button
                size="m"
                onClick={() => {
                  setPlanValue(info.monthly_lead_plan ? String(info.monthly_lead_plan) : '');
                  setEditing(true);
                }}
              >
                <Target size={14} />
                {t('rules.forecast.editPlan')}
              </Button>
            </div>
          )}
        </div>
      </SectionCard>
      <SectionCard icon={Wallet} tone="orange" title={t('rules.forecast.budgetTitle')}>
        <span className="text-[13px] text-secondary">{t('rules.forecast.noBudgets')}</span>
      </SectionCard>
      <SectionCard icon={Sparkles} tone="positive" title={t('rules.forecast.cpsTitle')}>
        <div className="flex flex-col gap-2">
          <span className="text-[28px] font-semibold tabular-nums">
            {info.cps === null ? '—' : `${money(info.cps)} ${t('currency')}`}
          </span>
          <span className="text-[12px] text-hint">{t('rules.forecast.cpsHint')}</span>
          <span className="flex justify-between text-[12px]">
            <span className="text-secondary">{t('rules.forecast.paidCpl')}</span>
            <span className="tabular-nums">
              {info.paid_cpl === null
                ? t('rules.forecast.noSpend')
                : `${money(info.paid_cpl)} ${t('currency')}`}
            </span>
          </span>
        </div>
      </SectionCard>
    </div>
  );
}

/* ---------------- Qoidalar ---------------- */

const unitText = (t, unit, value, campaigns) => {
  if (unit === 'campaign') {
    return value
      ? (campaigns.find((item) => item.id === value)?.name ?? '—')
      : t('rules.allCampaigns');
  }
  if (unit === 'money') return t('rules.unit.money', { n: formatNumber(value ?? 0) });
  return t(`rules.unit.${unit}`, { n: value });
};

function RuleModal({ info, rule, preset, onClose }) {
  const { t } = useTranslation('marketing-reports');
  const create = useCreateRule();
  const update = useUpdateRule();
  const base = rule ?? preset;
  const [form, setForm] = useState(() => ({
    kind: base?.kind ?? '',
    name: base?.name ?? '',
    params: { ...base?.params },
    action: base?.action ?? 'notify',
    recipients: base?.recipients ?? [],
    cooldown_hours: String(base?.cooldown_hours ?? 24),
    text: base?.text ?? '',
    is_active: base?.is_active ?? true,
  }));
  const set = (changes) => setForm((current) => ({ ...current, ...changes }));
  const kind = info.kinds.find((item) => item.key === form.kind);
  const pickKind = (value) => {
    const next = info.kinds.find((item) => item.key === value);
    set({
      kind: value,
      name: form.name || next.label,
      params: Object.fromEntries(next.params.map((param) => [param.key, param.default])),
      action: 'notify',
    });
  };
  const body = {
    name: form.name,
    params: form.params,
    action: form.action,
    recipients: form.recipients,
    cooldown_hours: Number(form.cooldown_hours) || 24,
    text: form.text,
    is_active: form.is_active,
  };
  const save = () =>
    (rule
      ? update.mutateAsync({ id: rule.id, ...body })
      : create.mutateAsync({ kind: form.kind, ...body })
    )
      .then((response) => {
        toast.success(response.message);
        onClose();
      })
      .catch((error) => toast.error(errorText(error)));

  return (
    <FormModal
      size="m"
      title={rule ? t('rules.editTitle') : t('rules.newTitle')}
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="flat" size="l" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button
            variant="action"
            size="l"
            disabled={!form.kind || !form.name.trim()}
            loading={create.isPending || update.isPending}
            onClick={save}
          >
            {t('save')}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        {!rule && (
          <FormField label={t('rules.field.kind')}>
            <Select
              size="l"
              value={form.kind}
              placeholder={t('rules.kindPlaceholder')}
              onChange={pickKind}
              options={info.kinds.map((item) => ({ value: item.key, label: item.label }))}
            />
          </FormField>
        )}
        <FormField label={t('rules.field.name')}>
          <TextInput
            size="l"
            value={form.name}
            onChange={(event) => set({ name: event.target.value })}
          />
        </FormField>
        {kind?.params.map((param) => (
          <FormField
            key={param.key}
            label={t(`rules.param.${form.kind}.${param.key}`, {
              defaultValue: t(`rules.param.${param.key}`),
            })}
          >
            {param.unit === 'campaign' ? (
              <Select
                size="l"
                value={form.params[param.key] ?? ''}
                onChange={(value) =>
                  set({ params: { ...form.params, [param.key]: value || null } })
                }
                options={[
                  { value: '', label: t('rules.allCampaigns') },
                  ...info.campaigns.map((item) => ({ value: item.id, label: item.name })),
                ]}
              />
            ) : (
              <TextInput
                size="l"
                type="number"
                min="0"
                value={form.params[param.key] ?? ''}
                onChange={(event) =>
                  set({
                    params: {
                      ...form.params,
                      [param.key]: event.target.value === '' ? 0 : Number(event.target.value),
                    },
                  })
                }
                endContent={
                  <span className="pe-2 text-[12px] text-secondary">
                    {t(`rules.unitName.${param.unit}`)}
                  </span>
                }
              />
            )}
            {form.kind === 'cpl_up' && param.key === 'threshold' && (
              <span className="mt-1 block text-[12px] text-hint">
                {t('rules.param.cpl_up.thresholdHint')}
              </span>
            )}
          </FormField>
        ))}
        {kind && (
          <FormField label={t('rules.field.action')}>
            <Select
              size="l"
              value={form.action}
              onChange={(value) => set({ action: value })}
              options={kind.actions.map((value) => ({ value, label: t(`rules.action.${value}`) }))}
            />
            {form.action === 'pause_campaign' && (
              <span className="mt-1 block text-[12px] text-hint">{t('rules.pauseHint')}</span>
            )}
          </FormField>
        )}
        <FormField label={t('rules.field.recipients')}>
          <Select
            size="l"
            multiple
            value={form.recipients}
            placeholder={t('rules.recipientsDefault')}
            onChange={(value) => set({ recipients: value })}
            options={info.staff.map((user) => ({ value: user.id, label: user.name }))}
          />
        </FormField>
        <FormField label={t('rules.field.cooldown')}>
          <TextInput
            size="l"
            type="number"
            min="1"
            max="720"
            value={form.cooldown_hours}
            onChange={(event) => set({ cooldown_hours: event.target.value })}
          />
        </FormField>
        <FormField label={t('rules.field.text')}>
          <TextArea
            rows={2}
            value={form.text}
            placeholder={t('rules.textPlaceholder')}
            onChange={(event) => set({ text: event.target.value })}
          />
        </FormField>
        <span className="flex items-center justify-between text-[13px]">
          {t('rules.field.active')}
          <Switch checked={form.is_active} onChange={(value) => set({ is_active: value })} />
        </span>
      </div>
    </FormModal>
  );
}

function RunsModal({ rule, onClose }) {
  const { t } = useTranslation('marketing-reports');
  const { data, isLoading } = useRuleRuns(rule.id);
  const items = data?.data?.items ?? [];
  return (
    <FormModal size="m" title={t('rules.runsTitle', { name: rule.name })} onClose={onClose}>
      {isLoading ? (
        <span className="block h-24 animate-pulse rounded-xl bg-generic" />
      ) : items.length === 0 ? (
        <span className="text-[13px] text-secondary">{t('rules.runsEmpty')}</span>
      ) : (
        <div className="flex flex-col divide-y divide-line">
          {items.map((run) => (
            <div key={run.id} className="flex flex-col py-2">
              <span className="text-[13px]">{run.message}</span>
              <span className="text-[12px] text-hint">{stamp(run.created_at)}</span>
            </div>
          ))}
        </div>
      )}
    </FormModal>
  );
}

function RulesCard() {
  const { t } = useTranslation('marketing-reports');
  const { data, isLoading } = useRules();
  const update = useUpdateRule();
  const remove = useDeleteRule();
  const ai = useRuleAi();
  const [prompt, setPrompt] = useState('');
  const [modal, setModal] = useState(null);
  const [runs, setRuns] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const info = data?.data;
  const items = info?.items ?? [];

  const ruleLine = (rule) => {
    const kind = info.kinds.find((item) => item.key === rule.kind);
    const params = (kind?.params ?? []).map((param) =>
      unitText(t, param.unit, rule.params[param.key], info.campaigns),
    );
    return [
      rule.kind === 'weekly_summary' ? t('rules.weeklyHint') : rule.kind_label,
      ...params,
      t(`rules.action.${rule.action}`),
      rule.recipients.length
        ? t('rules.recipientsCount', { n: rule.recipients.length })
        : t('rules.recipientsLeaders'),
      t('rules.cooldownValue', { n: rule.cooldown_hours }),
    ].join(' · ');
  };

  return (
    <SectionCard
      title={t('rules.listTitle')}
      count={items.length || undefined}
      subtitle={t('rules.subtitle')}
      actions={
        info && (
          <Button variant="action" size="m" onClick={() => setModal({})}>
            <Plus size={14} />
            {t('rules.add')}
          </Button>
        )
      }
    >
      {isLoading || !info ? (
        <span className="h-32 animate-pulse rounded-xl bg-generic" />
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2 rounded-xl bg-generic p-3">
            <div className="flex gap-2">
              <TextInput
                size="l"
                value={prompt}
                placeholder={t('rules.ai.placeholder')}
                onChange={(event) => setPrompt(event.target.value)}
              />
              <Button
                variant="outlined-action"
                size="l"
                disabled={!prompt.trim()}
                loading={ai.isPending}
                onClick={() =>
                  ai.mutate(prompt, {
                    onError: (error) => toast.error(t('rules.ai.failed'), errorText(error)),
                  })
                }
              >
                <Sparkles size={14} />
                {ai.isPending ? t('rules.ai.running') : t('rules.ai.send')}
              </Button>
            </div>
            <span className="text-[12px] text-hint">{t('rules.ai.hint')}</span>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-[13px] font-semibold">{t('rules.presetsTitle')}</span>
            <span className="text-[12px] text-hint">{t('rules.presetsHint')}</span>
            <div className="flex flex-wrap gap-1.5">
              {info.kinds.map((kind) => (
                <Button
                  key={kind.key}
                  size="m"
                  onClick={() =>
                    setModal({
                      preset: {
                        kind: kind.key,
                        name: kind.label,
                        params: Object.fromEntries(
                          kind.params.map((param) => [param.key, param.default]),
                        ),
                      },
                    })
                  }
                >
                  {kind.label}
                </Button>
              ))}
            </div>
          </div>

          {items.length === 0 ? (
            <div className="py-6 text-center">
              <span className="block text-[14px] font-semibold">{t('rules.empty')}</span>
              <span className="text-[13px] text-secondary">{t('rules.emptyHint')}</span>
            </div>
          ) : (
            <div className="flex flex-col divide-y divide-line">
              {items.map((rule) => (
                <div key={rule.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5">
                  <div className="flex min-w-[240px] flex-1 flex-col">
                    <span className="flex items-center gap-1.5">
                      <span className="text-[13px] font-semibold">{rule.name}</span>
                      {rule.is_preset && (
                        <span title={t('rules.presetHint')}>
                          <Badge tone="info">{t('rules.preset')}</Badge>
                        </span>
                      )}
                    </span>
                    <span className="text-[12px] text-secondary">{ruleLine(rule)}</span>
                    <span className="text-[12px] text-hint">
                      {rule.fired > 0 ? t('rules.fired', { n: rule.fired }) : t('rules.neverFired')}
                    </span>
                  </div>
                  <Switch
                    checked={rule.is_active}
                    disabled={update.isPending}
                    title={rule.is_active ? t('rules.switchOff') : t('rules.switchOn')}
                    aria-label={rule.name}
                    onChange={(value) =>
                      update.mutate(
                        { id: rule.id, is_active: value },
                        { onError: (error) => toast.error(errorText(error)) },
                      )
                    }
                  />
                  <Button
                    variant="flat"
                    size="m"
                    iconOnly
                    title={t('rules.menu.runs')}
                    aria-label={t('rules.menu.runs')}
                    onClick={() => setRuns(rule)}
                  >
                    <History size={14} />
                  </Button>
                  {!rule.is_preset && (
                    <>
                      <Button
                        variant="flat"
                        size="m"
                        iconOnly
                        title={t('rules.menu.edit')}
                        aria-label={t('rules.menu.edit')}
                        onClick={() => setModal({ rule })}
                      >
                        <Pencil size={14} />
                      </Button>
                      <Button
                        variant="flat-danger"
                        size="m"
                        iconOnly
                        title={t('rules.menu.delete')}
                        aria-label={t('rules.menu.delete')}
                        onClick={() => setDeleting(rule)}
                      >
                        <Trash2 size={14} />
                      </Button>
                    </>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      {modal && info && (
        <RuleModal
          info={info}
          rule={modal.rule}
          preset={modal.preset}
          onClose={() => setModal(null)}
        />
      )}
      {runs && <RunsModal rule={runs} onClose={() => setRuns(null)} />}
      <ConfirmDialog
        open={Boolean(deleting)}
        danger
        title={t('rules.deleteTitle')}
        message={t('rules.deleteMessage')}
        confirmText={t('rules.menu.delete')}
        loading={remove.isPending}
        onClose={() => setDeleting(null)}
        onConfirm={() =>
          remove.mutate(deleting.id, {
            onSuccess: () => setDeleting(null),
            onError: (error) => toast.error(errorText(error)),
          })
        }
      />
    </SectionCard>
  );
}

/** "Qoidalar va prognoz" tabi */
export function RulesTab() {
  return (
    <div className="flex flex-col gap-4">
      <ForecastCards />
      <RulesCard />
    </div>
  );
}
