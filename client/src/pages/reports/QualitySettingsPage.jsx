import { ChevronLeft, RefreshCw, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Spinner } from '@/components/ui/Spinner';
import { Switch } from '@/components/ui/Switch';
import { TextInput } from '@/components/ui/TextInput';
import { toast } from '@/components/ui/toast';
import { BRANCH_PAGES, branchPath } from '@/config/routes';
import { useBranchId } from '@/hooks/useBranchId';
import { useQualityMutation, useQualitySettings } from '@/hooks/useQuality';
import { qualityService } from '@/services/quality.service';
import { cn } from '@/utils/cn';

const CATEGORIES = ['finance', 'attendance', 'timeliness', 'data', 'spelling', 'calls'];
const errorText = (error) => error?.response?.data?.message ?? error?.message ?? '';

const Card = ({ className, children }) => (
  <div className={cn('rounded-2xl border border-glass-line bg-glass p-5', className)}>
    {children}
  </div>
);

/** Bitta qoida: kalit, nomi, teglar, tavsif, chegaralar, daraja va rejim */
function RuleRow({ rule, onChange }) {
  const { t } = useTranslation(['quality', 'translation']);
  const r = (key) => t(`translation:qualityPage.rules.${rule.key}.${key}`);
  const [values, setValues] = useState(() =>
    Object.fromEntries(rule.params.map((p) => [p.key, p.value])),
  );
  const saveParam = (key) => {
    const value = Number(values[key]);
    if (Number.isFinite(value) && value !== rule.params.find((p) => p.key === key)?.value)
      onChange({ params: { [key]: value } });
  };

  return (
    <div
      className={cn(
        'flex flex-wrap gap-x-6 gap-y-3 border-b border-line py-4 last:border-b-0',
        !rule.enabled && 'opacity-60',
      )}
    >
      <div className="flex min-w-[320px] flex-1 flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <Switch checked={rule.enabled} onChange={(value) => onChange({ enabled: value })} />
          <span className="text-[16px] font-semibold">{r('title')}</span>
          {!rule.fixable && (
            <span
              className="rounded-md bg-generic px-1.5 text-[12px] leading-5 text-secondary"
              title={t('settings.rule.hints.notFixable')}
            >
              {t('settings.rule.notFixable')}
            </span>
          )}
          <span className="rounded-md bg-tone-success-bg px-1.5 text-[12px] leading-5 text-text-positive">
            {t('translation:qualityPage.rightWay')}
          </span>
          <span className="text-[12px] text-hint">{t('translation:qualityPage.noFeedback')}</span>
        </div>
        <span className="text-[13px] text-secondary">{r('desc')}</span>
        {rule.needs && (
          <span className="text-[12px] text-text-warning">
            {t(`translation:qualityPage.needs.${rule.needs}`)}
          </span>
        )}
        {rule.params.map((param) => (
          <div key={param.key} className="flex flex-wrap items-center gap-3 pt-1">
            <span className="min-w-0 flex-1 text-[13px]">{r(`params.${param.key}`)}</span>
            <span className="flex w-[150px] items-center gap-2">
              <TextInput
                size="m"
                type="number"
                min={0}
                value={values[param.key]}
                onChange={(event) =>
                  setValues((current) => ({ ...current, [param.key]: event.target.value }))
                }
                onBlur={() => saveParam(param.key)}
              />
              <span className="text-[12px] text-secondary">
                {t(`translation:qualityPage.units.${param.unit}`)}
              </span>
            </span>
          </div>
        ))}
      </div>
      <div className="flex items-start gap-3">
        <label className="flex flex-col gap-1">
          <span className="text-[13px] font-medium">{t('settings.rule.severity')}</span>
          <span className="w-[160px]">
            <Select
              size="m"
              value={rule.severity}
              onChange={(value) => value && onChange({ severity: value })}
              options={['danger', 'warning', 'info'].map((value) => ({
                value,
                label:
                  value === rule.default_severity
                    ? `${t(`severities.${value}`)} ${t('translation:qualityPage.defaultSuffix')}`
                    : t(`severities.${value}`),
              }))}
            />
          </span>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[13px] font-medium">{t('settings.rule.mode')}</span>
          <span className="w-[130px]" title={t(`settings.modeHints.${rule.mode}`)}>
            <Select
              size="m"
              value={rule.mode}
              onChange={(value) => value && onChange({ mode: value })}
              options={['manual', 'semi', 'auto'].map((value) => ({
                value,
                label: t(`settings.modes.${value}`),
              }))}
            />
          </span>
        </label>
      </div>
    </div>
  );
}

/** Sifat nazoratchi sozlamalari (prod `/reports/quality/settings`) */
export default function QualitySettingsPage() {
  const { t } = useTranslation(['quality', 'translation']);
  const branchId = useBranchId();
  const { data } = useQualitySettings();
  const save = useQualityMutation(qualityService.saveSettings);
  const run = useQualityMutation(qualityService.run);
  const [prompt, setPrompt] = useState('');
  const settings = data?.data;
  const update = (body) =>
    save.mutate(body, {
      onSuccess: () => toast.success(t('settings.saved')),
      onError: (error) => toast.error(errorText(error)),
    });

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <div className="flex flex-wrap items-start gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-selection text-text-brand">
            <ShieldCheck size={20} />
          </span>
          <div className="flex min-w-0 grow flex-col">
            <h1 className="text-[18px] font-semibold">{t('settings.title')}</h1>
            <span className="text-[13px] text-secondary">{t('settings.subtitle')}</span>
          </div>
          <Link to={branchPath(branchId, BRANCH_PAGES.qualityReport)}>
            <Button size="l">
              <ChevronLeft size={16} />
              {t('settings.openReport')}
            </Button>
          </Link>
          <Button
            size="l"
            variant="action"
            loading={run.isPending}
            onClick={() =>
              run.mutate(undefined, {
                onSuccess: (response) =>
                  toast.success(
                    t('settings.runDone', {
                      created: response.data.created,
                      updated: response.data.updated,
                      resolved: response.data.resolved,
                    }),
                  ),
                onError: (error) => toast.error(errorText(error)),
              })
            }
          >
            {!run.isPending && <RefreshCw size={16} />}
            {t('settings.runNow')}
          </Button>
        </div>
        {settings && (
          <div className="mt-4 flex flex-col gap-3">
            <label className="flex items-start gap-3">
              <Switch
                checked={settings.self_approve}
                onChange={(value) => update({ self_approve: value })}
              />
              <span className="flex flex-col">
                <span className="text-[14px] font-medium">{t('settings.selfApprove')}</span>
                <span className="text-[12px] text-secondary">{t('settings.selfApproveHint')}</span>
              </span>
            </label>
            <label className="flex items-center gap-3">
              <Switch
                checked={settings.notify_important}
                onChange={(value) => update({ notify_important: value })}
              />
              <span className="text-[14px] font-medium">{t('settings.notifyImportant')}</span>
            </label>
          </div>
        )}
      </Card>

      <Card>
        <h2 className="text-[18px] font-semibold">{t('settings.rules')}</h2>
        <p className="mt-1 text-[12px] text-secondary">{t('settings.rulesHint')}</p>
        <p className="text-[12px] text-secondary">{t('settings.modesHint')}</p>
        {!settings ? (
          <Spinner className="m-auto mt-6 block size-6" />
        ) : (
          CATEGORIES.map((category) => {
            const rules = settings.rules.filter((rule) => rule.category === category);
            if (!rules.length) return null;
            return (
              <div key={category} className="mt-4">
                <h3 className="border-b border-line pb-1 text-[15px] font-semibold">
                  {t(`categories.${category}`)}
                </h3>
                {rules.map((rule) => (
                  <RuleRow
                    key={rule.key}
                    rule={rule}
                    onChange={(patch) => update({ rules: { [rule.key]: patch } })}
                  />
                ))}
              </div>
            );
          })
        )}
      </Card>

      <Card>
        <h2 className="text-[18px] font-semibold">{t('settings.local.title')}</h2>
        <p className="mt-1 text-[12px] text-secondary">{t('settings.local.hint')}</p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="min-w-[280px] flex-1">
            <TextInput
              size="l"
              value={prompt}
              placeholder={t('settings.local.placeholder')}
              onChange={(event) => setPrompt(event.target.value)}
            />
          </span>
          <Button
            size="l"
            disabled={!prompt.trim()}
            onClick={() =>
              toast.error(t('settings.local.notMeasurable'), t('translation:qualityPage.needs.ai'))
            }
          >
            {t('settings.local.preview')}
          </Button>
          <Button size="l" variant="action" disabled>
            {t('settings.local.create')}
          </Button>
        </div>
        <span className="mt-3 block text-[13px] text-secondary">{t('settings.local.empty')}</span>
      </Card>

      <Card>
        <h2 className="text-[18px] font-semibold">{t('settings.dictionary.title')}</h2>
        <p className="mt-1 text-[12px] text-secondary">{t('settings.dictionary.hint')}</p>
        <span className="mt-3 block text-[13px] text-secondary">
          {t('settings.dictionary.empty')}
        </span>
      </Card>
    </div>
  );
}
