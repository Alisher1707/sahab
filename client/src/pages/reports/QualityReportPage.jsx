import {
  CircleAlert,
  CircleCheck,
  ExternalLink,
  Pencil,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  UserRound,
  Wrench,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';

import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Select } from '@/components/ui/Select';
import { Spinner } from '@/components/ui/Spinner';
import { TextArea } from '@/components/ui/TextArea';
import { TextInput } from '@/components/ui/TextInput';
import { toast } from '@/components/ui/toast';
import { BRANCH_PAGES, branchPath } from '@/config/routes';
import { useBranchId } from '@/hooks/useBranchId';
import { useQualityFindings, useQualityMutation, useQualitySummary } from '@/hooks/useQuality';
import { useToday } from '@/hooks/useToday';
import { qualityService } from '@/services/quality.service';
import { cn } from '@/utils/cn';
import { formatNumber } from '@/utils/number';

const TABS = ['queue', 'open', 'fixed', 'unfixable'];
const CATEGORIES = ['finance', 'attendance', 'timeliness', 'data', 'spelling', 'calls'];
const SEVERITY_BADGE = {
  danger: 'bg-tone-danger-bg text-text-danger',
  warning: 'bg-tone-warning-bg text-text-warning',
  info: 'bg-tone-info-bg text-text-info',
};
const STATUS_BADGE = {
  queued: 'bg-tone-utility-bg text-text-utility',
  open: 'bg-tone-danger-bg text-text-danger',
  fixed: 'bg-tone-success-bg text-text-positive',
  unfixable: 'bg-generic text-secondary',
  dismissed: 'bg-generic text-secondary',
};
const pad = (n) => String(n).padStart(2, '0');
const dateDash = (value) => {
  if (!value) return '';
  const d = new Date(value);
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`;
};
const dateTime = (value) => {
  if (!value) return '';
  const d = new Date(value);
  return `${dateDash(value)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const dayMonth = (iso) => (iso ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}` : '');
const errorText = (error) => error?.response?.data?.message ?? error?.message ?? '';

const Badge = ({ className, children }) => (
  <span
    className={cn(
      'inline-flex h-5 items-center rounded-md px-1.5 text-[12px] font-medium',
      className,
    )}
  >
    {children}
  </span>
);

/** "Xato nima?" matni — qoida shabloni va dalillar */
function useFindingText() {
  const { t } = useTranslation('translation');
  return (finding, part) => {
    const e = finding.evidence ?? {};
    const rule = `qualityPage.rules.${finding.rule_key}`;
    return t(`${rule}.${part}`, {
      ...e,
      date: e.date ? dayMonth(e.date) : '',
      amount: formatNumber(e.amount ?? 0),
      old: formatNumber(e.old ?? 0),
      reasonText: e.reason
        ? t(`${rule}.${e.reason === 'none' ? 'reasonNone' : 'reasonStudying'}`)
        : '',
      missingText: (e.missing ?? []).map?.((key) => t(`${rule}.missing.${key}`)).join(', '),
      defaultValue: '',
    });
  };
}

function Step({ icon: Icon, tone, label, children }) {
  return (
    <div className="grid grid-cols-[20px_190px_1fr] items-start gap-x-2 gap-y-1 max-md:grid-cols-[20px_1fr]">
      <Icon size={16} className={cn('mt-0.5', tone)} />
      <span className="pt-0.5 text-[12px] font-medium text-secondary">{label}</span>
      <div className="text-[13px] max-md:col-span-2">{children}</div>
    </div>
  );
}

/** Bitta xato kartasi (prod `Fd`) */
function FindingCard({ finding, selected, onSelect, branchId }) {
  const { t } = useTranslation(['quality', 'translation']);
  const text = useFindingText();
  const act = useQualityMutation(qualityService.act);
  const [note, setNote] = useState('');
  const [confirm, setConfirm] = useState(null);
  const rule = (key) => t(`translation:qualityPage.rules.${finding.rule_key}.${key}`);
  const consequence = text(finding, 'consequence');
  const active = finding.status === 'queued' || finding.status === 'open';
  const run = (action, doneKey) =>
    act.mutate(
      { id: finding.id, action, note },
      {
        onSuccess: () => {
          setNote('');
          setConfirm(null);
          toast.success(t(`detail.done.${doneKey ?? action}`));
        },
        onError: (error) => toast.error(errorText(error)),
      },
    );
  const roleText = finding.subject?.role
    ? t(`translation:qualityPage.roles.${finding.subject.role}`, {
        defaultValue: finding.subject.role,
      })
    : null;

  return (
    <div className="flex flex-col gap-2 border-t border-line px-4 py-3">
      <div className="flex items-start gap-2">
        {onSelect && (
          <span className="pt-0.5">
            <Checkbox
              checked={selected}
              onChange={() => onSelect(finding.id)}
              aria-label={rule('title')}
            />
          </span>
        )}
        <div className="flex min-w-0 grow flex-wrap items-center gap-1.5">
          <span className="text-[15px] font-semibold">{rule('title')}</span>
          <Badge className={SEVERITY_BADGE[finding.severity]}>
            {t(`severities.${finding.severity}`)}
          </Badge>
          <Badge className="bg-generic text-secondary">{t(`categories.${finding.category}`)}</Badge>
          <Badge className={STATUS_BADGE[finding.status]}>{t(`statuses.${finding.status}`)}</Badge>
          {finding.carried && (
            <span className="text-[12px] text-text-warning">{t('row.carried')}</span>
          )}
          {finding.warned && <span className="text-[12px] text-secondary">{t('row.warned')}</span>}
        </div>
        <span className="shrink-0 text-[12px] text-hint tabular-nums">
          {dateDash(finding.last_seen)}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-1.5 text-[13px]">
        {finding.subject ? (
          <>
            <span className="font-semibold">{finding.subject.name}</span>
            {roleText && (
              <Badge className="bg-tone-success-bg text-text-positive">{roleText}</Badge>
            )}
          </>
        ) : (
          <span className="text-hint">{t('row.noSubject')}</span>
        )}
        {finding.branch && <span className="text-secondary">· {finding.branch}</span>}
      </div>
      <div className="flex flex-col gap-1.5 ps-1">
        <Step icon={CircleAlert} tone="text-text-danger" label={t('detail.steps.what')}>
          <span>
            {finding.subject && <b className="me-1">{finding.subject.name}</b>}
            {finding.occurred_at && (
              <span className="me-1.5 text-[11px] text-hint tabular-nums">
                {dateTime(finding.occurred_at)}
              </span>
            )}
            {text(finding, 'what')}
          </span>
          {consequence && <span className="block text-text-warning">{consequence}</span>}
        </Step>
        <Step icon={CircleCheck} tone="text-text-info" label={t('detail.steps.should')}>
          {rule('should')}
        </Step>
        {active && finding.fixable && (
          <Step icon={Wrench} tone="text-text-positive" label={t('detail.steps.now')}>
            {t('detail.now.fixAuto')}
          </Step>
        )}
      </div>
      {finding.resolved_kind && (
        <span className="text-[12px] text-secondary">
          {finding.resolved_by
            ? t('detail.resolvedLine', {
                kind: t(`detail.kinds.${finding.resolved_kind}`),
                name: finding.resolved_by,
                date: dateDash(finding.resolved_at),
              })
            : t('detail.resolvedLineNoName', {
                kind: t(`detail.kinds.${finding.resolved_kind}`),
                date: dateDash(finding.resolved_at),
              })}
          {finding.note ? ` · ${finding.note}` : ''}
        </span>
      )}
      {active && (
        <>
          <span className="text-[12px] font-semibold">{t('detail.noteRequired')}</span>
          <TextArea
            rows={2}
            value={note}
            placeholder={t('detail.dismissNotePlaceholder')}
            onChange={(event) => setNote(event.target.value)}
          />
          <span className="text-[12px] text-hint">{t('detail.dismissHint')}</span>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="m" disabled title={t('translation:qualityPage.needs.ai')}>
              <Pencil size={14} />
              {t('detail.actions.train')}
            </Button>
            {finding.entity.link && (
              <Link to={branchPath(branchId, finding.entity.link)}>
                <Button size="m" variant="flat">
                  <ExternalLink size={14} />
                  {t('translation:qualityPage.open')}
                </Button>
              </Link>
            )}
            <div className="ms-auto flex flex-wrap items-center gap-2">
              <Button
                size="m"
                variant="flat"
                disabled={!note.trim()}
                onClick={() => setConfirm('dismiss')}
              >
                {t('detail.actions.dismiss')}
              </Button>
              {finding.status === 'queued' ? (
                <>
                  <Button size="m" variant="outlined-warning" onClick={() => setConfirm('warn')}>
                    {t('detail.actions.warn')}
                  </Button>
                  <Button
                    size="m"
                    variant="action"
                    loading={act.isPending}
                    onClick={() => run('approve')}
                  >
                    {t('detail.actions.approve')}
                  </Button>
                </>
              ) : finding.fixable ? (
                <>
                  <Button size="m" onClick={() => setConfirm('ack')}>
                    {t('detail.actions.ack')}
                  </Button>
                  <Button
                    size="m"
                    variant="action"
                    loading={act.isPending}
                    onClick={() => run('fixed', 'fix')}
                  >
                    {t('detail.actions.fix')}
                  </Button>
                </>
              ) : (
                <Button
                  size="m"
                  variant="action"
                  loading={act.isPending}
                  onClick={() => run('ack', 'ackMoved')}
                >
                  {t('detail.actions.ack')}
                </Button>
              )}
            </div>
          </div>
        </>
      )}
      <ConfirmDialog
        open={Boolean(confirm)}
        danger={confirm === 'dismiss'}
        title={
          confirm === 'dismiss'
            ? t('detail.confirm.dismissTitle')
            : confirm === 'warn'
              ? t('detail.confirm.warnTitle')
              : t('detail.confirm.ackFixableTitle')
        }
        message={
          confirm === 'dismiss'
            ? t('detail.confirm.dismiss')
            : confirm === 'warn'
              ? t('detail.confirm.warn')
              : t('detail.confirm.ackFixable')
        }
        confirmText={
          confirm === 'dismiss'
            ? t('detail.actions.dismiss')
            : confirm === 'warn'
              ? t('detail.actions.warn')
              : t('detail.actions.ack')
        }
        loading={act.isPending}
        onClose={() => setConfirm(null)}
        onConfirm={() => run(confirm, confirm === 'ack' ? 'ackMoved' : confirm)}
      />
    </div>
  );
}

/** Navbatdagi bir tur (qoida) xatolari: guruh sarlavhasi va kartalar */
function QueueGroup({ ruleKey, items, selected, onSelect, onSelectMany, branchId }) {
  const { t } = useTranslation(['quality', 'translation']);
  const bulk = useQualityMutation(qualityService.bulkApprove);
  const save = useQualityMutation(qualityService.saveSettings);
  const [confirm, setConfirm] = useState(null);
  const title = t(`translation:qualityPage.rules.${ruleKey}.title`);
  const ids = items.map((item) => item.id);
  const all = ids.every((id) => selected.has(id));
  const some = ids.some((id) => selected.has(id));

  return (
    <div className="flex flex-col">
      <div className="flex flex-wrap items-center gap-2 border-t border-line bg-generic/40 px-4 py-2.5">
        <Checkbox
          checked={all}
          indeterminate={some && !all}
          onChange={(value) => onSelectMany(ids, value)}
        />
        <span className="text-[15px] font-semibold">{title}</span>
        <span className="text-[12px] text-secondary">
          {t('queueGroup.count', { count: items.length })}
        </span>
        <div className="ms-auto flex items-center gap-2">
          <Button size="m" variant="flat" onClick={() => setConfirm('stop')}>
            {t('queueGroup.stopApproval')}
          </Button>
          <Button size="m" variant="outlined-action" onClick={() => setConfirm('approve')}>
            {t('queueGroup.approveAllCount', { count: items.length })}
          </Button>
        </div>
      </div>
      {items.map((finding) => (
        <FindingCard
          key={finding.id}
          finding={finding}
          branchId={branchId}
          selected={selected.has(finding.id)}
          onSelect={onSelect}
        />
      ))}
      <ConfirmDialog
        open={Boolean(confirm)}
        title={
          confirm === 'stop'
            ? t('queueGroup.stopApprovalTitle', { title })
            : t('queueGroup.confirmTitle', { count: items.length })
        }
        message={
          confirm === 'stop'
            ? t('queueGroup.stopApprovalMessage', { title })
            : t('queueGroup.confirmMessage', { title, count: items.length })
        }
        confirmText={confirm === 'stop' ? t('queueGroup.stopApproval') : t('queueGroup.approveAll')}
        loading={bulk.isPending || save.isPending}
        onClose={() => setConfirm(null)}
        onConfirm={() =>
          confirm === 'stop'
            ? save.mutate(
                { rules: { [ruleKey]: { mode: 'auto' } } },
                {
                  onSuccess: () => {
                    setConfirm(null);
                    toast.success(t('queueGroup.stopApprovalDone', { title }));
                  },
                  onError: (error) => toast.error(errorText(error)),
                },
              )
            : bulk.mutate(
                { ids },
                {
                  onSuccess: (response) => {
                    setConfirm(null);
                    toast.success(t('queueGroup.done', { count: response.data.approved }));
                  },
                  onError: (error) => toast.error(errorText(error)),
                },
              )
        }
      />
    </div>
  );
}

/** Hisobotlar → Sifat nazoratchi (prod `/reports/quality`) */
export default function QualityReportPage() {
  const { t } = useTranslation(['quality', 'translation']);
  const branchId = useBranchId();
  const today = useToday();
  const [searchParams, setSearchParams] = useSearchParams();
  const mine = searchParams.get('q_mine') === '1';
  const month = searchParams.get('month') ?? `${today.getFullYear()}-${pad(today.getMonth() + 1)}`;
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('');
  const [severity, setSeverity] = useState('');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(() => new Set());
  const set = (key, value) =>
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true },
    );
  const { data: summaryData } = useQualitySummary(branchId, month);
  const summary = summaryData?.data;
  const queued = summary?.queued ?? 0;
  const rawTab = searchParams.get('tab');
  const tab = TABS.includes(rawTab) ? rawTab : queued > 0 && !mine ? 'queue' : 'open';
  const { data, isLoading } = useQualityFindings(branchId, {
    tab,
    month,
    subject,
    category,
    severity,
    search: search.trim(),
    mine: mine ? 'true' : undefined,
  });
  const run = useQualityMutation(qualityService.run);
  const bulk = useQualityMutation(qualityService.bulkApprove);
  const findings = useMemo(() => data?.data?.results ?? [], [data]);
  const groups = useMemo(() => {
    const map = new Map();
    for (const finding of findings)
      map.set(finding.rule_key, [...(map.get(finding.rule_key) ?? []), finding]);
    // Prod: avval muhim (danger) turlar, keyin xatolari ko'p turlar
    const rank = { danger: 0, warning: 1, info: 2 };
    return [...map.entries()].sort(
      ([, a], [, b]) => rank[a[0].severity] - rank[b[0].severity] || b.length - a.length,
    );
  }, [findings]);
  const toggle = (id) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const toggleMany = (ids, value) =>
    setSelected((current) => {
      const next = new Set(current);
      ids.forEach((id) => (value ? next.add(id) : next.delete(id)));
      return next;
    });
  const counts = {
    queue: queued,
    open: summary?.open ?? 0,
    fixed: summary?.fixed ?? 0,
    unfixable: summary?.unfixable ?? 0,
  };

  return (
    <div className="flex flex-col overflow-hidden rounded-2xl border border-glass-line bg-glass">
      <div className="flex flex-wrap items-center gap-2 px-4 py-3">
        <ShieldCheck size={18} className="shrink-0" />
        <h1 className="me-auto text-[18px] font-semibold">{mine ? t('myTitle') : t('title')}</h1>
        <Button
          size="m"
          loading={run.isPending}
          title={t('recompute.hint')}
          onClick={() =>
            run.mutate(undefined, {
              onSuccess: (response) =>
                toast.success(
                  t('recompute.done', {
                    created: response.data.created,
                    resolved: response.data.resolved,
                    dropped: 0,
                  }),
                ),
              onError: () => toast.error(t('recompute.error')),
            })
          }
        >
          {!run.isPending && <RefreshCw size={14} />}
          {t('recompute.button')}
        </Button>
        <Button
          size="m"
          variant={mine ? 'selected' : 'normal'}
          title={t('filters.mineHint')}
          onClick={() => set('q_mine', mine ? null : '1')}
        >
          <UserRound size={14} />
          {t('filters.mine')}
        </Button>
        <span className="w-[190px]">
          <Select
            size="m"
            value={subject}
            onChange={(value) => setSubject(value ?? '')}
            options={[
              { value: '', label: t('filters.allSubjects') },
              ...(summary?.subjects ?? []).map((row) => ({
                value: row.key,
                label: row.name ?? '—',
              })),
            ]}
          />
        </span>
        <span className="w-[150px]">
          <Select
            size="m"
            value={category}
            onChange={(value) => setCategory(value ?? '')}
            options={[
              { value: '', label: t('filters.allCategories') },
              ...CATEGORIES.map((value) => ({ value, label: t(`categories.${value}`) })),
            ]}
          />
        </span>
        <span className="w-[150px]">
          <Select
            size="m"
            value={severity}
            onChange={(value) => setSeverity(value ?? '')}
            options={[
              { value: '', label: t('filters.allSeverities') },
              ...['danger', 'warning', 'info'].map((value) => ({
                value,
                label: t(`severities.${value}`),
              })),
            ]}
          />
        </span>
        <Link to={branchPath(branchId, `${BRANCH_PAGES.qualityReport}/settings`)}>
          <Button size="m" iconOnly title={t('settingsLink')} aria-label={t('settingsLink')}>
            <Settings size={14} />
          </Button>
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-2 px-4 pb-2">
        <div role="tablist" className="flex flex-wrap gap-1">
          {TABS.map((value) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={tab === value}
              title={t(`tabsHint.${value}`)}
              onClick={() => {
                set('tab', value);
                setSelected(new Set());
              }}
              className={cn(
                'flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium transition-colors',
                tab === value
                  ? 'bg-[var(--sh-seg-on)] text-primary'
                  : 'text-secondary hover:bg-hover',
              )}
            >
              {t(`tabs.${value}`)}
              {counts[value] > 0 && (
                <span className="text-[12px] text-secondary tabular-nums">{counts[value]}</span>
              )}
            </button>
          ))}
        </div>
        <span className="ms-auto w-[320px] max-w-full">
          <TextInput
            size="m"
            value={search}
            startIcon={<Search size={14} />}
            placeholder={t('filters.search')}
            title={t('filters.searchHint')}
            onChange={(event) => setSearch(event.target.value)}
          />
        </span>
      </div>
      <span className="px-4 pb-2 text-[12px] text-hint">{t(`tabsHint.${tab}`)}</span>

      {selected.size > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-t border-line bg-selection px-4 py-2">
          <span className="text-[13px] font-semibold">
            {t('queueGroup.selectedCount', { count: selected.size })}
          </span>
          <Button size="s" variant="flat" onClick={() => setSelected(new Set())}>
            {t('queueGroup.clearSelection')}
          </Button>
          <Button
            className="ms-auto"
            size="m"
            variant="action"
            loading={bulk.isPending}
            onClick={() =>
              bulk.mutate(
                { ids: [...selected] },
                {
                  onSuccess: (response) => {
                    setSelected(new Set());
                    toast.success(t('queueGroup.done', { count: response.data.approved }));
                  },
                  onError: (error) => toast.error(errorText(error)),
                },
              )
            }
          >
            {t('queueGroup.approveSelectedCount', { count: selected.size })}
          </Button>
        </div>
      )}

      {isLoading && !data ? (
        <div className="flex justify-center border-t border-line py-14">
          <Spinner className="size-6" />
        </div>
      ) : findings.length === 0 ? (
        <div className="border-t border-line py-14 text-center text-[13px] text-secondary">
          {search ? t('filters.emptySearch') : mine ? t('empty.mine') : t(`empty.${tab}`)}
        </div>
      ) : tab === 'queue' ? (
        groups.map(([ruleKey, items]) => (
          <QueueGroup
            key={ruleKey}
            ruleKey={ruleKey}
            items={items}
            selected={selected}
            onSelect={toggle}
            onSelectMany={toggleMany}
            branchId={branchId}
          />
        ))
      ) : (
        findings.map((finding) => (
          <FindingCard key={finding.id} finding={finding} branchId={branchId} />
        ))
      )}
    </div>
  );
}
