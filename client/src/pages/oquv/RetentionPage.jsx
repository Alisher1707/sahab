import {
  ArrowDownToLine,
  ChartSpline,
  ChevronRight,
  CircleCheck,
  ClipboardList,
  Clock,
  RefreshCw,
  Settings,
  TriangleAlert,
  Undo2,
  UserRoundX,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { DataTable } from '@/components/list/DataTable';
import { PageHead } from '@/components/layout/PageHead';
import {
  BigEmpty,
  CallButton,
  Crumbs,
  FewBadge,
  OquvTabs,
  PersonCell,
  RateCell,
} from '@/components/oquv/OquvParts';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { Chips } from '@/components/ui/Chips';
import { DateRangeSwitcher } from '@/components/ui/DateRangeSwitcher';
import { Dialog } from '@/components/ui/Dialog';
import { Label } from '@/components/ui/Label';
import { Notice } from '@/components/ui/Notice';
import { SectionCard } from '@/components/ui/SectionCard';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Select } from '@/components/ui/Select';
import { Spinner } from '@/components/ui/Spinner';
import { StatCard, StatGrid } from '@/components/ui/StatCard';
import { Switch } from '@/components/ui/Switch';
import { TextInput } from '@/components/ui/TextInput';
import { toast } from '@/components/ui/toast';
import { branchPath } from '@/config/routes';
import { useBranchId } from '@/hooks/useBranchId';
import { useBranchLabel } from '@/hooks/useBranchLabel';
import {
  useFrozen,
  useOquvPeriod,
  useOquvSettings,
  useRetention,
  useRetentionCohorts,
  useRetentionReasons,
  useRisk,
  useRiskContacts,
  useRiskRefresh,
  useRiskResult,
  useSaveOquvSettings,
} from '@/hooks/useOquv';
import { useToday } from '@/hooks/useToday';
import { useUrlParams } from '@/hooks/useUrlParams';
import { oquvService } from '@/services/oquv.service';
import { cn } from '@/utils/cn';
import { parseIsoDate, startOfDay, toIsoDate } from '@/utils/date';
import { fmtDec, fmtInt, fmtIsoDate, signalText } from '@/utils/oquv';
import { formatPhone } from '@/utils/phone';

/** Ushlab qolish kesimlari */
const CUTS = ['filial', 'ustoz', 'kurs', 'guruh'];
/** Davr tanlanadigan tablar */
const PERIOD_TABS = ['overview', 'cohorts', 'reasons'];
const TABS = ['overview', 'cohorts', 'reasons', 'risk', 'frozen'];
const RISK_LEVELS = ['high', 'mid', 'low'];
const LEVEL_THEME = { high: 'danger', mid: 'warning', low: 'normal' };
const RESULT_THEME = {
  talked: 'info',
  returning: 'success',
  leaving: 'danger',
  no_answer: 'normal',
};
const RESULTS = ['talked', 'returning', 'leaving', 'no_answer'];
const CHANNELS = ['call', 'sms', 'note'];
const SIGNALS = [
  'consec_absent',
  'no_show',
  'never_came',
  'low_attendance',
  'debt',
  'late',
  'teacher_changed',
  'new_student',
];

/** Kohorta issiqlik shkalasi: [chegara %, fon, matn] */
const HEAT = [
  [90, 'var(--sh-heat-90)', 'var(--sh-heat-ink-on-dark)'],
  [80, 'var(--sh-heat-80)', 'var(--sh-heat-ink-on-dark)'],
  [70, 'var(--sh-heat-70)', 'var(--sh-heat-ink-on-light)'],
  [60, 'var(--sh-heat-60)', 'var(--sh-heat-ink-on-light)'],
  [0, 'var(--sh-heat-0)', 'var(--sh-heat-ink-on-light)'],
];
/** Kurs bo'yicha natija ulushlari */
const OUTCOMES = [
  { key: 'own', color: 'var(--sh-out-own)', text: 'var(--sh-heat-ink-on-dark)' },
  { key: 'moved', color: 'var(--sh-out-moved)', text: 'var(--sh-heat-ink-on-dark)' },
  { key: 'completed', color: 'var(--sh-out-completed)', text: 'var(--sh-heat-ink-on-dark)' },
  { key: 'frozen', color: 'var(--sh-out-frozen)', text: 'var(--sh-heat-ink-on-light)' },
  { key: 'left', color: 'var(--sh-out-left)', text: 'var(--sh-heat-ink-on-dark)' },
];

const TAB_DEFAULTS = { tab: 'overview', level: 'high' };
const OVERVIEW_DEFAULTS = { rcut: 'filial', branch: '', bname: '' };

const daysBetween = (from, to) => Math.round((startOfDay(from) - startOfDay(to)) / 86400000);

/** Butun foizlarga bo'lish (yig'indisi 100, eng katta qoldiqlilarga +1) */
function splitPercents(values) {
  const total = values.reduce((a, b) => a + b, 0) || 1;
  const exact = values.map((v) => (v * 100) / total);
  const floors = exact.map(Math.floor);
  let rest = 100 - floors.reduce((a, b) => a + b, 0);
  exact
    .map((v, i) => [v - floors[i], i])
    .sort((a, b) => b[0] - a[0])
    .forEach(([, i]) => {
      if (rest > 0 && values[i] > 0) {
        floors[i] += 1;
        rest -= 1;
      }
    });
  return floors;
}

/** "Muzlatganlar": muzlatilgan va boshqa guruhda o'qimayotganlar */
function FrozenTab() {
  const { t } = useTranslation('oquv');
  const branchId = useBranchId();
  const { data, isLoading } = useFrozen();
  const rows = (data?.rows ?? []).map((row) => ({ ...row, id: row.membership_id }));
  const notYet = () => toast.info(t('translation:lists.notYet'));

  const columns = [
    {
      id: 'student',
      name: t('frozen.cols.student'),
      template: (row) => (
        <PersonCell
          name={row.name || '—'}
          nameNode={
            <Link
              className="hover:underline"
              to={branchPath(branchId, `students/${row.student_id}`)}
            >
              {row.name || '—'}
            </Link>
          }
          sub={row.phone ? formatPhone(row.phone) : undefined}
        />
      ),
    },
    {
      id: 'group',
      name: t('frozen.cols.group'),
      template: (row) => (
        <Link className="hover:underline" to={branchPath(branchId, `groups/${row.group_id}`)}>
          {row.group_name}
        </Link>
      ),
    },
    {
      id: 'since',
      name: t('frozen.cols.since'),
      template: (row) =>
        row.since ? (
          <span className="tabular-nums">
            {fmtIsoDate(row.since)}
            {row.days !== null && (
              <span className="text-secondary"> · {t('frozen.days', { count: row.days })}</span>
            )}
          </span>
        ) : (
          '—'
        ),
    },
    {
      id: 'come_back',
      name: t('frozen.cols.comeBack'),
      template: (row) => <span className="tabular-nums">{fmtIsoDate(row.come_back_date)}</span>,
    },
    {
      id: 'comment',
      name: t('frozen.cols.comment'),
      template: (row) => (
        <span className="line-clamp-2 max-w-[320px] text-secondary" title={row.comment}>
          {row.comment || '—'}
        </span>
      ),
    },
    {
      id: 'actions',
      name: '',
      align: 'end',
      template: (row) => (
        <div className="flex items-center justify-end gap-1.5">
          {row.phone && <CallButton phone={row.phone} />}
          <Button variant="outlined-action" size="s" onClick={notYet}>
            <Undo2 size={14} aria-hidden="true" />
            {t('frozen.return')}
          </Button>
        </div>
      ),
    },
  ];

  return (
    <SectionCard
      title={t('retention.tabs.frozen')}
      count={data?.count}
      subtitle={t('frozen.subtitle')}
      flush
    >
      <DataTable columns={columns} data={rows} isLoading={isLoading} />
    </SectionCard>
  );
}

/** "Kelgan oyi va kurs": kohorta jadvali va kurslar bo'yicha natija ulushlari */
function CohortsTab({ period }) {
  const { t, i18n } = useTranslation('oquv');
  const lng = i18n.language;
  const { data, isLoading } = useRetentionCohorts(period);
  if (isLoading && !data) return <Spinner className="mx-auto size-6" />;
  if (!data) return <BigEmpty text={t('common.noData')} />;

  const heatCell = (cell) => {
    if (!cell || cell.pct === null)
      return <span className="text-secondary">{t('common.early')}</span>;
    const [, background, color] =
      HEAT.find(([min]) => (cell.pct ?? 0) >= min) ?? HEAT[HEAT.length - 1];
    return (
      <span
        className="inline-flex min-w-[96px] flex-col items-center rounded-lg px-2 py-1 leading-tight"
        style={{ background, color }}
        title={t('retention.cards.ofN', { stayed: fmtInt(cell.stayed), n: fmtInt(cell.n) })}
      >
        <b className="tabular-nums">{fmtDec(cell.pct, lng)}%</b>
        <small className="tabular-nums opacity-80">
          {fmtInt(cell.stayed)} / {fmtInt(cell.n)}
        </small>
      </span>
    );
  };

  const rows = data.cohorts.map((row) => ({ ...row, id: row.month }));
  const columns = [
    {
      id: 'month',
      name: t('retention.cohorts.month'),
      template: (row) => <b>{fmtIsoDate(row.month)}</b>,
    },
    {
      id: 'students',
      name: t('retention.cohorts.came'),
      align: 'end',
      template: (row) => <span className="tabular-nums">{fmtInt(row.students)}</span>,
    },
    { id: 'd30', name: t('retention.cohorts.d30'), template: (row) => heatCell(row.values[30]) },
    { id: 'd60', name: t('retention.cohorts.d60'), template: (row) => heatCell(row.values[60]) },
    { id: 'd90', name: t('retention.cohorts.d90'), template: (row) => heatCell(row.values[90]) },
  ];
  const courses = [...data.courses.rows].sort(
    (a, b) =>
      (b.own + b.moved + b.completed) / (b.n || 1) - (a.own + a.moved + a.completed) / (a.n || 1),
  );

  return (
    <div className="flex flex-col gap-4">
      <SectionCard
        title={t('retention.cohorts.title')}
        subtitle={t('retention.cohorts.subtitle')}
        flush
      >
        <DataTable columns={columns} data={rows} />
        <div className="flex flex-wrap items-center gap-3 px-4 py-3 text-[12px] text-secondary">
          <span>{t('retention.cohorts.scale')}</span>
          {['s60', 's70', 's80', 's90', 's100'].map((key, index) => (
            <span key={key} className="flex items-center gap-1.5">
              <i
                className="inline-block size-3 rounded"
                style={{ background: HEAT[HEAT.length - 1 - index][1] }}
              />
              {t(`retention.cohorts.${key}`)}
            </span>
          ))}
        </div>
      </SectionCard>

      <SectionCard
        title={t('retention.cohorts.coursesTitle', { days: data.courses.days })}
        subtitle={t('retention.cohorts.coursesSub', {
          from: fmtIsoDate(data.courses.from),
          to: fmtIsoDate(data.courses.to),
        })}
      >
        <div className="mb-3 flex flex-wrap gap-3 text-[12px] text-secondary">
          {OUTCOMES.map((outcome) => (
            <span key={outcome.key} className="flex items-center gap-1.5">
              <i className="inline-block size-3 rounded" style={{ background: outcome.color }} />
              {t(`retention.cohorts.${outcome.key}`)}
            </span>
          ))}
        </div>
        {!courses.length && <BigEmpty text={t('common.noData')} />}
        <div className="flex flex-col gap-2">
          {courses.map((course) => {
            const values = OUTCOMES.map((outcome) => course[outcome.key]);
            const percents = splitPercents(values);
            return (
              <div
                key={course.key}
                className="grid grid-cols-[minmax(120px,220px)_1fr] items-center gap-3"
              >
                <div className="flex min-w-0 flex-col leading-tight">
                  <b className="truncate">{course.name}</b>
                  <span className="text-[12px] text-secondary">
                    {t('ltv.count', { count: course.n })}
                  </span>
                </div>
                <div className="flex h-7 gap-0.5 overflow-hidden rounded-lg">
                  {OUTCOMES.map((outcome, index) =>
                    values[index] ? (
                      <i
                        key={outcome.key}
                        className="flex items-center justify-center text-[12px] font-semibold not-italic"
                        style={{
                          flex: `${percents[index] || 0.5} 0 0`,
                          background: outcome.color,
                          color: outcome.text,
                        }}
                        title={`${t(`retention.cohorts.${outcome.key}`)}: ${values[index]}`}
                      >
                        {percents[index] >= 6 ? `${percents[index]}%` : ''}
                      </i>
                    ) : null,
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </SectionCard>
    </div>
  );
}

/** "Umumiy": 5 ta ko'rsatkich va filial/ustoz/kurs/guruh bo'yicha jadval */
function OverviewTab({ period, onOpenRisk }) {
  const { t, i18n } = useTranslation('oquv');
  const lng = i18n.language;
  const branchLabel = useBranchLabel();
  const [state, setState] = useUrlParams(OVERVIEW_DEFAULTS);
  const cut = CUTS.includes(state.rcut) ? state.rcut : 'filial';
  const { data, isLoading } = useRetention(cut, {
    ...period,
    ...(state.branch ? { branch: state.branch } : {}),
  });
  const total = data?.total;
  const meta = data?.meta;
  const risk = total?.risk;

  const rows = (data?.rows ?? []).map((row) => ({ ...row, id: row.key ?? row.name ?? '' }));
  rows.sort((a, b) => (b.r60_pct ?? -1) - (a.r60_pct ?? -1) || (b.d30.n ?? 0) - (a.d30.n ?? 0));
  if (total && rows.length > 1) {
    rows.push({ ...total, id: '__total__', name: t('common.all'), isTotal: true });
  }
  const drill = cut === 'filial' && !state.branch;

  const nameCell = (row) =>
    row.isTotal ? (
      <b>{row.name}</b>
    ) : (
      <div className="flex items-center">
        {cut === 'ustoz' ? <PersonCell name={row.name || '—'} /> : <b>{row.name || '—'}</b>}
        {row.few && <FewBadge />}
      </div>
    );

  const columns = [
    { id: 'name', name: t(`retention.cuts.${cut}`), template: nameCell },
    {
      id: 'trial',
      name: t('retention.cols.trial'),
      align: 'end',
      template: (row) => <RateCell cell={row.trial} lng={lng} />,
    },
    {
      id: 'd30',
      name: t('retention.cols.d30'),
      align: 'end',
      template: (row) => <RateCell cell={row.d30} lng={lng} />,
    },
    {
      id: 'd60',
      name: t('retention.cols.d60'),
      align: 'end',
      template: (row) => <RateCell cell={row.d60} lng={lng} />,
    },
    {
      id: 'churn',
      name: t('retention.cols.churn'),
      align: 'end',
      template: (row) => <RateCell cell={row.churn} meter={false} lng={lng} />,
    },
  ];
  if (cut === 'filial' || cut === 'ustoz') {
    columns.push({
      id: 'risk',
      name: t('retention.cols.risk'),
      align: 'end',
      template: (row) =>
        row.risk ? (
          <span className="tabular-nums">
            <b>{fmtInt(row.risk.high + row.risk.mid)}</b>
            <span className="text-secondary">
              {' · '}
              {t('retention.cols.riskHigh', { count: row.risk.high })}
            </span>
          </span>
        ) : (
          '—'
        ),
    });
  }
  if (drill) {
    columns.push({
      id: 'go',
      name: '',
      width: 36,
      template: (row) =>
        row.isTotal ? (
          <span />
        ) : (
          <ChevronRight size={14} className="text-secondary" aria-hidden="true" />
        ),
    });
  }

  const rate = (cell) => {
    const known = cell?.pct !== null && cell?.pct !== undefined;
    return {
      value: known ? fmtDec(cell.pct, lng) : '—',
      unit: known ? '%' : undefined,
      meter: cell?.pct ?? undefined,
      footer: cell
        ? t('retention.cards.ofN', { stayed: fmtInt(cell.stayed), n: fmtInt(cell.n) })
        : undefined,
    };
  };
  const trial = rate(total?.trial);
  const d30 = rate(total?.d30);
  const d60 = rate(total?.d60);
  const churnKnown = total?.churn.pct !== null && total?.churn.pct !== undefined;

  const crumbs = [
    {
      key: 'root',
      label: state.branch ? t('common.allBranches') : branchLabel,
      onClick: () => setState({ branch: '', bname: '', rcut: 'filial' }),
    },
    state.branch && { key: 'b', label: state.bname },
  ].filter(Boolean);

  return (
    <div className="flex flex-col gap-4">
      {meta?.legacy_start && (
        <Notice
          theme="info"
          message={t('retention.legacyNote', { date: fmtIsoDate(meta.legacy_start) })}
        />
      )}
      <StatGrid columns={5}>
        <StatCard
          icon={CircleCheck}
          tone="positive"
          label={t('retention.cards.trial')}
          value={trial.value}
          unit={trial.unit}
          meter={trial.meter}
          footer={
            trial.footer && meta
              ? `${trial.footer} · ${t('retention.cards.trialPeriod', {
                  from: fmtIsoDate(meta.trial_from),
                  to: fmtIsoDate(meta.trial_to),
                })}`
              : trial.footer
          }
        />
        <StatCard icon={Clock} tone="info" label={t('retention.cards.d30')} {...d30} />
        <StatCard icon={Clock} tone="brand" label={t('retention.cards.d60')} {...d60} />
        <StatCard
          icon={UserRoundX}
          tone="danger"
          label={t('retention.cards.churn')}
          value={churnKnown ? fmtDec(total.churn.pct, lng) : '—'}
          unit={churnKnown ? '%' : undefined}
          footer={
            total && meta
              ? t('retention.cards.churnHint', {
                  month: fmtIsoDate(meta.churn_month),
                  left: fmtInt(total.churn.left),
                  n: fmtInt(total.churn.n),
                  frozen: fmtInt(total.churn.frozen),
                })
              : undefined
          }
        />
        <StatCard
          icon={TriangleAlert}
          tone="warning"
          label={t('retention.cards.risk')}
          value={risk ? fmtInt(risk.high + risk.mid) : '—'}
          footer={
            risk
              ? t('retention.cards.riskHint', { high: fmtInt(risk.high), mid: fmtInt(risk.mid) })
              : undefined
          }
          onClick={onOpenRisk}
        />
      </StatGrid>

      <SectionCard
        title={t('ltv.by', { cut: t(`retention.cuts.${cut}`) })}
        count={data ? t('ltv.count', { count: data.rows.length }) : undefined}
        subtitle={
          cut === 'ustoz' ? t('retention.teacherHint') : drill ? t('common.openRow') : undefined
        }
        flush
        tabs={
          <div className="flex flex-col gap-2 px-4 pb-3">
            <Chips
              items={CUTS.map((value) => ({ value, label: t(`retention.cuts.${value}`) }))}
              value={cut}
              onChange={(rcut) => setState({ rcut })}
            />
            <Crumbs items={crumbs} />
          </div>
        }
      >
        <DataTable
          columns={columns}
          data={rows}
          isLoading={isLoading}
          onRowClick={
            drill
              ? (row) => {
                  if (!row.isTotal && row.key) {
                    setState({ branch: row.key, bname: row.name ?? '', rcut: 'ustoz' });
                  }
                }
              : undefined
          }
          getRowProps={(row) => ({ className: cn(row.isTotal && 'font-semibold') })}
        />
      </SectionCard>
    </div>
  );
}

/** "Sabablar": nega ketdi va qachon payqaymiz */
function ReasonsTab({ period }) {
  const { t, i18n } = useTranslation('oquv');
  const lng = i18n.language;
  const { data, isLoading } = useRetentionReasons(period);
  if (isLoading && !data) return <Spinner className="mx-auto size-6" />;
  if (!data || !data.total) return <BigEmpty text={t('common.noData')} />;

  const max = Math.max(1, ...data.rows.map((row) => row.count));
  const reasonName = (row) => {
    if (row.kind === 'frozen') return t('retention.reasons.frozen');
    if (row.kind === 'none' || !row.name) return t('retention.reasons.noReason');
    return row.name;
  };
  const process = data.process;
  const facts = [
    process.median_gap_days !== null && {
      big: t('retention.reasons.gap', { value: fmtInt(process.median_gap_days) }),
      text: t('retention.reasons.gapHint'),
    },
    process.late14_pct !== null && {
      big: `${fmtDec(process.late14_pct, lng)}%`,
      text: t('retention.reasons.late14'),
    },
    process.never_came_pct !== null && {
      big: `${fmtDec(process.never_came_pct, lng)}%`,
      text: t('retention.reasons.neverCame'),
    },
    process.first_day_pct !== null && {
      big: `${fmtDec(process.first_day_pct, lng)}%`,
      text: t('retention.reasons.firstDay'),
    },
    process.mass_pct !== null && {
      big: `${fmtDec(process.mass_pct, lng)}%`,
      text: t('retention.reasons.mass'),
    },
  ].filter(Boolean);

  return (
    <div className="flex flex-col gap-4">
      {data.unknown_pct >= 10 && (
        <Notice
          theme="warning"
          title={t('retention.reasons.bannerUnknown', { pct: fmtDec(data.unknown_pct, lng) })}
          message={t('retention.reasons.bannerUnknownHint')}
        />
      )}
      <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
        <SectionCard
          title={t('retention.reasons.title')}
          count={fmtInt(data.total)}
          subtitle={t('retention.reasons.subtitle', {
            from: fmtIsoDate(data.from),
            to: fmtIsoDate(data.to),
            lost: fmtInt(data.lost),
            frozen: fmtInt(data.frozen),
          })}
        >
          <div className="flex flex-col gap-2.5">
            {data.rows.map((row) => (
              <div
                key={row.key}
                className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto_auto] items-center gap-3"
              >
                <span className="flex min-w-0 items-center gap-1.5">
                  <span className="truncate">{reasonName(row)}</span>
                  {row.unknown && (
                    <Label theme="warning" size="xs">
                      {t('retention.reasons.unknown')}
                    </Label>
                  )}
                </span>
                <div className="sh-meter">
                  <i style={{ width: `${Math.round((row.count / max) * 100)}%` }} />
                </div>
                <b className="min-w-[40px] text-end tabular-nums">{fmtInt(row.count)}</b>
                <span className="min-w-[48px] text-end text-secondary tabular-nums">
                  {row.pct === null ? '' : `${fmtDec(row.pct, lng)}%`}
                </span>
              </div>
            ))}
          </div>
        </SectionCard>
        <SectionCard
          title={t('retention.reasons.whenTitle')}
          subtitle={t('retention.reasons.whenSub')}
        >
          <div className="flex flex-col gap-3">
            {facts.map((fact) => (
              <div key={fact.text} className="flex items-baseline gap-3">
                <b className="min-w-[72px] text-[20px] tabular-nums">{fact.big}</b>
                <span className="text-secondary">{fact.text}</span>
              </div>
            ))}
          </div>
        </SectionCard>
      </div>
    </div>
  );
}

/** Sozlamadagi kichik son maydoni */
function NumberField({ value, onChange, disabled, width = 72 }) {
  const parse = (text) => {
    const number = Number(String(text).replace(',', '.'));
    return Number.isFinite(number) ? number : 0;
  };
  return (
    <span className="shrink-0" style={{ width }}>
      <TextInput
        size="m"
        value={String(value)}
        disabled={disabled}
        onChange={(event) => onChange(parse(event.target.value))}
      />
    </span>
  );
}

/** "Xavf belgilari" sozlamalari (butun markaz uchun) */
function SettingsDialog({ open, onClose }) {
  const { t } = useTranslation('oquv');
  const { data } = useOquvSettings(open);
  const save = useSaveOquvSettings();
  const [draft, setDraft] = useState(null);
  const [responsible, setResponsible] = useState({});
  const [minSample, setMinSample] = useState('15');
  const [syncedFor, setSyncedFor] = useState(null);

  // Ochilganda serverdagi qiymatlardan qoralama tayyorlash
  const syncKey = open && data ? data : null;
  if (syncKey !== syncedFor) {
    setSyncedFor(syncKey);
    if (syncKey) {
      setDraft(JSON.parse(JSON.stringify(data.risk)));
      setResponsible({ ...data.task_responsible });
      setMinSample(String(data.min_sample));
    }
  }

  if (!open || !draft || !data) return null;

  const patch = (key, value) => setDraft({ ...draft, [key]: { ...draft[key], ...value } });
  const submit = () =>
    save.mutate(
      {
        risk: draft,
        task_responsible: Object.fromEntries(Object.entries(responsible).filter(([, v]) => v)),
        min_sample: Math.max(1, Math.round(Number(minSample.replace(',', '.')) || 0)),
      },
      {
        onSuccess: () => {
          toast.success(t('common.saved'));
          onClose();
        },
        onError: (error) => toast.error(error?.response?.data?.message ?? String(error)),
      },
    );

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="l"
      caption={t('settings.title')}
      footer={{
        onCancel: onClose,
        cancelText: t('common.cancel'),
        onApply: submit,
        applyText: t('common.save'),
        loading: save.isPending,
      }}
    >
      <div className="flex flex-col gap-4">
        <span className="text-secondary">{t('settings.hint')}</span>
        <div className="flex flex-col divide-y divide-line rounded-xl border border-line">
          {SIGNALS.map((key) => {
            const signal = draft[key];
            const extra =
              signal.weight !== undefined
                ? 'weight'
                : signal.multiplier !== undefined
                  ? 'multiplier'
                  : null;
            return (
              <div
                key={key}
                className="grid grid-cols-[auto_minmax(0,1fr)_72px_minmax(0,150px)_150px] items-center gap-3 px-3 py-2"
              >
                <Switch checked={signal.on} onChange={(on) => patch(key, { on })} />
                <span className={signal.on ? '' : 'text-secondary'}>
                  {t(`risk.signals.${key}`, { value: 'N' })}
                </span>
                <NumberField
                  value={signal.value}
                  disabled={!signal.on}
                  onChange={(value) => patch(key, { value })}
                />
                <span className="text-[12px] leading-tight text-secondary">
                  {t(`settings.units.${key}`)}
                </span>
                {extra ? (
                  <span className="flex items-center justify-end gap-1.5">
                    <span className="text-[12px] text-secondary">{t(`settings.${extra}`)}</span>
                    <NumberField
                      width={56}
                      value={signal[extra] ?? 0}
                      disabled={!signal.on}
                      onChange={(value) => patch(key, { [extra]: value })}
                    />
                  </span>
                ) : (
                  <span />
                )}
              </div>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <span className="font-semibold">{t('settings.levels')}</span>
          <span className="flex items-center gap-1.5">
            <span className="text-secondary">{t('settings.highLabel')}</span>
            <NumberField
              width={56}
              value={draft.levels.high}
              onChange={(high) => setDraft({ ...draft, levels: { ...draft.levels, high } })}
            />
          </span>
          <span className="flex items-center gap-1.5">
            <span className="text-secondary">{t('settings.midLabel')}</span>
            <NumberField
              width={56}
              value={draft.levels.mid}
              onChange={(mid) => setDraft({ ...draft, levels: { ...draft.levels, mid } })}
            />
          </span>
        </div>
        <Checkbox
          checked={draft.auto_task_high}
          onChange={(checked) => setDraft({ ...draft, auto_task_high: checked })}
          label={<span className="text-[15px]">{t('settings.autoTask')}</span>}
        />
        {draft.auto_task_high && (
          <div className="flex flex-col gap-2">
            <span className="font-semibold">{t('settings.responsible')}</span>
            <span className="text-secondary">{t('settings.responsibleHint')}</span>
            {data.responsible.map((branch) => (
              <div key={branch.branch_id} className="flex flex-wrap items-center gap-3">
                <span className="min-w-[160px]">{branch.name}</span>
                <Select
                  size="m"
                  className="w-[280px]"
                  value={responsible[branch.branch_id] ?? ''}
                  onChange={(value) =>
                    setResponsible({ ...responsible, [branch.branch_id]: value })
                  }
                  options={[
                    { value: '', label: t('settings.auto') },
                    ...branch.users.map((user) => ({ value: user.id, label: user.name })),
                  ]}
                />
              </div>
            ))}
          </div>
        )}
        <span className="flex items-center gap-2">
          <span className="text-secondary">{t('settings.minSample')}</span>
          <span className="w-[72px] shrink-0">
            <TextInput
              size="m"
              value={minSample}
              onChange={(event) => setMinSample(event.target.value)}
            />
          </span>
        </span>
        <div>
          <Button
            variant="flat"
            size="l"
            onClick={() => setDraft(JSON.parse(JSON.stringify(data.defaults)))}
          >
            {t('settings.reset')}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

/** Xavfdagi o'quvchi bilan bog'lanish natijasi */
function ResultDialog({ entry, onClose }) {
  const { t } = useTranslation('oquv');
  const [result, setResult] = useState('');
  const [channel, setChannel] = useState('call');
  const [note, setNote] = useState('');
  const save = useRiskResult();
  const { data: history } = useRiskContacts(entry?.id ?? null);

  const close = () => {
    setResult('');
    setChannel('call');
    setNote('');
    onClose();
  };

  const submit = () => {
    if (!entry) return;
    if (!result && !note.trim()) {
      toast.warning(t('risk.modal.need'));
      return;
    }
    save.mutate(
      { entryId: entry.id, result, channel, note: note.trim() },
      {
        onSuccess: () => {
          toast.success(t('common.saved'));
          close();
        },
        onError: (error) => toast.error(error?.response?.data?.message ?? String(error)),
      },
    );
  };

  return (
    <Dialog
      open={Boolean(entry)}
      onClose={close}
      size="m"
      caption={t('risk.modal.title', { name: entry?.name ?? '' })}
      footer={{
        onCancel: close,
        cancelText: t('common.cancel'),
        onApply: submit,
        applyText: t('common.save'),
        loading: save.isPending,
      }}
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <span className="font-semibold">{t('risk.modal.result')}</span>
          <div className="flex flex-wrap gap-2">
            {RESULTS.map((key) => (
              <Button
                key={key}
                size="l"
                variant={result === key ? 'outlined-action' : 'outlined'}
                aria-pressed={result === key}
                onClick={() => setResult(result === key ? '' : key)}
              >
                {t(`risk.results.${key}`)}
              </Button>
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="font-semibold">{t('risk.modal.channel')}</span>
          <SegmentedControl
            size="s"
            className="h-7 w-full [&>button]:flex-1"
            value={channel}
            onChange={setChannel}
            options={CHANNELS.map((key) => ({ value: key, label: t(`risk.channels.${key}`) }))}
          />
        </div>
        <label className="flex flex-col gap-1.5">
          <span className="font-semibold">{t('risk.modal.note')}</span>
          <textarea
            rows={2}
            value={note}
            placeholder={t('risk.modal.notePlaceholder')}
            onChange={(event) => setNote(event.target.value)}
            className="min-h-[52px] resize-y rounded-xl border border-ctl-line bg-ctl px-3 py-2 text-[13px] text-primary outline-none placeholder:text-hint hover:border-line-hover focus:border-line-active"
          />
        </label>
        <div className="flex flex-col gap-2">
          <span className="font-semibold">{t('risk.modal.history')}</span>
          {!history?.length && <span className="text-secondary">{t('risk.modal.noHistory')}</span>}
          {history?.map((item) => (
            <div key={item.id} className="flex flex-col gap-0.5 rounded-lg bg-generic px-3 py-2">
              <div className="flex flex-wrap items-center gap-2 text-[12px] text-secondary">
                <span>{fmtIsoDate(item.at)}</span>
                <span>·</span>
                <span>{t(`risk.channels.${item.channel}`)}</span>
                {item.actor && (
                  <>
                    <span>·</span>
                    <span>{item.actor}</span>
                  </>
                )}
                {item.result && (
                  <Label theme={RESULT_THEME[item.result]} size="xs">
                    {t(`risk.results.${item.result}`)}
                  </Label>
                )}
              </div>
              {item.note && <span className="whitespace-pre-line">{item.note}</span>}
            </div>
          ))}
        </div>
      </div>
    </Dialog>
  );
}

/** "Xavf ostida": kim bilan bugun gaplashish kerak */
function RiskTab() {
  const { t } = useTranslation('oquv');
  const branchId = useBranchId();
  const today = useToday();
  const [state, setState] = useUrlParams(TAB_DEFAULTS);
  const level = RISK_LEVELS.includes(state.level) ? state.level : 'high';
  const { data, isLoading } = useRisk(level);
  const { data: settings } = useOquvSettings();
  const [entry, setEntry] = useState(null);
  const [staleOpen, setStaleOpen] = useState(false);

  const updated = data?.updated ? parseIsoDate(data.updated) : today;
  const noShowDays = settings?.risk.no_show?.value ?? 10;
  const staleStudents = (data?.stale_groups ?? []).reduce((total, g) => total + g.students, 0);
  const rows = data?.rows ?? [];

  const columns = [
    {
      id: 'student',
      name: t('risk.cols.student'),
      template: (row) => (
        <PersonCell
          name={row.name || '—'}
          nameNode={
            <Link
              className="hover:underline"
              to={branchPath(branchId, `students/${row.student_id}`)}
            >
              {row.name || '—'}
            </Link>
          }
          sub={[row.course_name, row.group_name].filter(Boolean).join(' · ')}
        />
      ),
    },
    {
      id: 'level',
      name: t('risk.cols.level'),
      template: (row) => (
        <Label theme={LEVEL_THEME[row.level]} size="s" className="rounded-lg">
          {t(`risk.levels.${row.level}`)}
        </Label>
      ),
    },
    {
      id: 'signals',
      name: t('risk.cols.signals'),
      template: (row) => (
        <div className="flex max-w-[360px] flex-wrap gap-1">
          {row.signals.map((signal) => (
            <Label key={signal.key} theme="normal" size="xs" className="rounded-md">
              {signalText(t, signal)}
            </Label>
          ))}
        </div>
      ),
    },
    {
      id: 'last_present',
      name: t('risk.cols.lastPresent'),
      template: (row) =>
        row.last_present ? (
          <span className="font-semibold tabular-nums">
            {fmtIsoDate(row.last_present)}
            <span className="font-normal text-secondary">
              {' · '}
              {t('risk.daysAgo', { count: daysBetween(updated, parseIsoDate(row.last_present)) })}
            </span>
          </span>
        ) : (
          <span className="text-secondary">{t('risk.never')}</span>
        ),
    },
    {
      id: 'result',
      name: t('risk.cols.result'),
      template: (row) => (
        <div className="flex items-center gap-1.5">
          {row.last_result ? (
            <Label theme={RESULT_THEME[row.last_result]} size="s" className="gap-1">
              <CircleCheck size={12} aria-hidden="true" />
              {t(`risk.results.${row.last_result}`)}
            </Label>
          ) : (
            <span className="text-secondary">—</span>
          )}
          {row.task_id && (
            <span title={t('risk.task')} className="text-secondary">
              <ClipboardList size={14} aria-hidden="true" />
            </span>
          )}
        </div>
      ),
    },
    {
      id: 'actions',
      name: '',
      align: 'end',
      template: (row) => (
        <div className="flex items-center justify-end gap-1.5">
          {row.phone && <CallButton phone={row.phone} label={t('risk.call')} />}
          {data?.can_work && (
            <Button size="s" onClick={() => setEntry(row)}>
              {t('risk.resultBtn')}
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <Chips
        items={RISK_LEVELS.map((key) => ({
          value: key,
          label: t(`risk.levels.${key}`),
          count: fmtInt(data?.counts[key] ?? 0),
          tone: key === 'high' ? 'danger' : key === 'mid' ? 'warning' : 'neutral',
        }))}
        value={level}
        onChange={(next) => setState({ level: next })}
        after={data?.updated ? t('risk.updated', { date: fmtIsoDate(data.updated) }) : undefined}
      />
      {data?.stale_groups.length > 0 && (
        <Notice
          theme="warning"
          title={t('risk.staleBanner', { count: data.stale_groups.length, days: noShowDays })}
          message={t('risk.staleHint', { students: staleStudents })}
          actions={
            <Button variant="normal" size="l" onClick={() => setStaleOpen(true)}>
              {t('risk.staleShow')}
            </Button>
          }
        />
      )}
      <SectionCard flush>
        <DataTable columns={columns} data={rows} isLoading={isLoading} />
      </SectionCard>
      <ResultDialog entry={entry} onClose={() => setEntry(null)} />
      <Dialog
        open={staleOpen}
        onClose={() => setStaleOpen(false)}
        size="s"
        caption={t('risk.staleTitle')}
        footer={{ onCancel: () => setStaleOpen(false), cancelText: t('common.close') }}
      >
        <div className="flex flex-col gap-1.5">
          {data?.stale_groups.map((group) => (
            <Link
              key={group.group_id}
              to={branchPath(branchId, `groups/${group.group_id}`)}
              className="flex items-center justify-between rounded-lg px-2 py-1.5 hover:bg-generic"
            >
              <b>{group.name}</b>
              <span className="text-secondary">{t('ltv.count', { count: group.students })}</span>
            </Link>
          ))}
        </div>
      </Dialog>
    </div>
  );
}

/** Excel (mock: CSV) uchun jadval */
function riskTable(t, rows) {
  return {
    rows,
    columns: [
      { header: t('risk.cols.student'), value: (row) => row.name },
      { header: t('risk.cols.level'), value: (row) => t(`risk.levels.${row.level}`) },
      {
        header: t('risk.cols.signals'),
        value: (row) => row.signals.map((s) => signalText(t, s)).join(', '),
      },
      { header: t('risk.cols.lastPresent'), value: (row) => fmtIsoDate(row.last_present) },
    ],
  };
}

/** Ushlab qolish: kelgan o'quvchining qanchasi o'qishda qolyapti */
export default function RetentionPage() {
  const { t } = useTranslation('oquv');
  const branchId = useBranchId();
  const branchLabel = useBranchLabel();
  const today = useToday();
  const { period, setRange } = useOquvPeriod();
  const [state, setState] = useUrlParams(TAB_DEFAULTS);
  const [overview] = useUrlParams(OVERVIEW_DEFAULTS);
  const tab = TABS.includes(state.tab) ? state.tab : 'overview';
  const retentionParams = { ...period, ...(overview.branch ? { branch: overview.branch } : {}) };
  const { data: retention } = useRetention(overview.rcut, retentionParams);
  const { data: risk } = useRisk('high');
  const refresh = useRiskRefresh();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [exporting, setExporting] = useState(false);

  const riskCount = risk ? risk.counts.high + risk.counts.mid : undefined;
  const tabs = TABS.map((key) => ({
    value: key,
    label: t(`retention.tabs.${key}`),
    count:
      key === 'risk' && riskCount !== undefined
        ? fmtInt(riskCount)
        : key === 'frozen' && risk
          ? fmtInt(risk.frozen_count)
          : undefined,
  }));

  const handleExport = async () => {
    setExporting(true);
    try {
      if (tab === 'risk') {
        await oquvService.riskExport(branchId, riskTable(t, risk?.rows ?? []));
      } else {
        await oquvService.retentionExport(branchId, overview.rcut, retentionParams, {
          rows: retention?.rows ?? [],
          columns: [{ header: t('retention.cols.name'), value: (row) => row.name }],
        });
      }
    } catch {
      toast.error(t('common.noData'));
    } finally {
      setExporting(false);
    }
  };

  const handleRefresh = () =>
    refresh.mutate(undefined, {
      onSuccess: (result) =>
        toast.success(
          t('risk.refreshDone', { opened: result.opened ?? 0, closed: result.closed ?? 0 }),
        ),
    });

  const riskSide = tab === 'risk' || tab === 'frozen';
  const subtitle = `${t(riskSide ? 'risk.subtitle' : 'retention.subtitle')} · ${branchLabel}`;
  const range = {
    from: parseIsoDate(retention?.period.from ?? period.date_from) ?? startOfDay(today),
    to: parseIsoDate(retention?.period.to ?? period.date_to) ?? startOfDay(today),
  };

  return (
    <div className="flex flex-col gap-4">
      <PageHead
        icon={ChartSpline}
        iconTone="positive"
        title={t('retention.title')}
        subtitle={subtitle}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {PERIOD_TABS.includes(tab) && (
              <DateRangeSwitcher
                value={range}
                onChange={({ from, to }) => setRange(toIsoDate(from), toIsoDate(to))}
              />
            )}
            {tab === 'risk' && (
              <Button size="head" loading={refresh.isPending} onClick={handleRefresh}>
                <RefreshCw size={16} aria-hidden="true" />
                {t('common.refresh')}
              </Button>
            )}
            {(tab === 'risk' || tab === 'overview') && (
              <Button
                size="head"
                iconOnly
                onClick={() => setSettingsOpen(true)}
                title={t('settings.title')}
                aria-label={t('settings.title')}
              >
                <Settings size={16} aria-hidden="true" />
              </Button>
            )}
            {(tab === 'overview' || tab === 'risk') && (
              <Button
                size="head"
                iconOnly
                loading={exporting}
                onClick={handleExport}
                title={t('common.excel')}
                aria-label={t('common.excel')}
              >
                <ArrowDownToLine size={16} aria-hidden="true" />
              </Button>
            )}
          </div>
        }
      >
        <OquvTabs value="qolish" />
      </PageHead>

      <Chips items={tabs} value={tab} onChange={(next) => setState({ tab: next })} />

      {tab === 'overview' && (
        <OverviewTab period={period} onOpenRisk={() => setState({ tab: 'risk' })} />
      )}
      {tab === 'cohorts' && <CohortsTab period={period} />}
      {tab === 'reasons' && <ReasonsTab period={period} />}
      {tab === 'risk' && <RiskTab />}
      {tab === 'frozen' && <FrozenTab />}

      <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}
