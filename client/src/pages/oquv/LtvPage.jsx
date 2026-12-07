import {
  ArrowDownToLine,
  ChartColumnIncreasing,
  ChevronRight,
  CircleDollarSign,
  Clock,
  CreditCard,
  History,
  Megaphone,
  RefreshCw,
  Scale,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { DataTable } from '@/components/list/DataTable';
import { PlainTable } from '@/components/list/PlainTable';
import { PageHead } from '@/components/layout/PageHead';
import { Crumbs, FewBadge, MeterCell, OquvTabs, PersonCell } from '@/components/oquv/OquvParts';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { Chips } from '@/components/ui/Chips';
import { DateRangeSwitcher } from '@/components/ui/DateRangeSwitcher';
import { Dialog } from '@/components/ui/Dialog';
import { Notice } from '@/components/ui/Notice';
import { SectionCard } from '@/components/ui/SectionCard';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Spinner } from '@/components/ui/Spinner';
import { StatCard, StatGrid } from '@/components/ui/StatCard';
import { TextInput } from '@/components/ui/TextInput';
import { toast } from '@/components/ui/toast';
import { branchPath } from '@/config/routes';
import { useBranchId } from '@/hooks/useBranchId';
import { useBranchLabel } from '@/hooks/useBranchLabel';
import {
  useLtv,
  useLtvAcquisition,
  useLtvCohorts,
  useLtvStudents,
  useModmeHistory,
  useOquvPeriod,
  useStartModmeHistory,
} from '@/hooks/useOquv';
import { useToday } from '@/hooks/useToday';
import { useUrlParams } from '@/hooks/useUrlParams';
import { oquvService } from '@/services/oquv.service';
import { cn } from '@/utils/cn';
import { parseIsoDate, startOfDay, startOfMonth, toIsoDate } from '@/utils/date';
import { diffPct, diffText, fmtDec, fmtInt, fmtIsoDate, halfLifeText } from '@/utils/oquv';

/** Kesimlar (prod tartibida) */
const CUTS = [
  'filial',
  'ustoz',
  'kurs',
  'guruh',
  'kelgan_oyi',
  'manba',
  'sotuvchi',
  'dars_vaqti',
  'kunlar',
  'jins',
];
/** Qatorini bosib ichkariga kirish mumkin bo'lgan kesimlar */
const DRILL_CUTS = ['filial', 'ustoz', 'kurs', 'guruh'];
/** Nomi avatar bilan ko'rsatiladigan (odam) kesimlar */
const PERSON_CUTS = ['ustoz', 'sotuvchi'];
/** Nomi bo'yicha (vaqt tartibida) saralanadigan kesimlar */
const ORDERED_CUTS = ['kelgan_oyi', 'dars_vaqti'];

const URL_DEFAULTS = {
  cut: 'filial',
  mode: 'gross',
  branch: '',
  bname: '',
  teacher: '',
  tname: '',
  course: '',
  cname: '',
};

const cutName = (cut, name) =>
  cut === 'kelgan_oyi' && name && /^\d{4}-\d{2}/.test(name)
    ? fmtIsoDate(name.slice(0, 7))
    : name || '—';

/** "Jalb xarajati": bitta o'quvchini jalb qilish narxi, LTV ÷ narx, qoplanish muddati */
function AcquisitionCard({ period, center, net }) {
  const { t, i18n } = useTranslation('oquv');
  const lng = i18n.language;
  const { data, isLoading } = useLtvAcquisition(period);
  if (isLoading || data === undefined) return null;

  const cps = data?.cps ?? null;
  const ltv = net ? center?.avg_net : center?.avg_ltv;
  const ratio = cps && ltv ? ltv / cps : null;
  const payback = cps && center?.monthly ? cps / center.monthly : null;

  return (
    <SectionCard title={t('ltv.acq.title')} subtitle={t('ltv.acq.subtitle')}>
      {cps ? (
        <StatGrid columns={3}>
          <StatCard
            icon={Megaphone}
            tone="orange"
            label={t('ltv.acq.cps')}
            value={fmtInt(cps)}
            unit={t('common.som')}
            footer={t('ltv.acq.cpsHint', { spend: fmtInt(data.spend), paid: fmtInt(data.paid) })}
          />
          <StatCard
            icon={Scale}
            tone="positive"
            label={t('ltv.acq.ratio')}
            value={ratio === null ? '—' : t('ltv.acq.ratioValue', { value: fmtDec(ratio, lng) })}
            footer={t('ltv.acq.ratioHint')}
          />
          <StatCard
            icon={RefreshCw}
            tone="info"
            label={t('ltv.acq.payback')}
            value={
              payback === null ? '—' : t('ltv.acq.paybackValue', { value: fmtDec(payback, lng) })
            }
            footer={t('ltv.acq.paybackHint')}
          />
        </StatGrid>
      ) : (
        <div className="rounded-xl bg-generic px-3 py-2.5 text-secondary">{t('ltv.acq.none')}</div>
      )}
      {data.unconverted?.length > 0 && (
        <div className="mt-2 text-[12px] text-text-warning">
          {t('ltv.acq.unconverted')}:{' '}
          {data.unconverted.map((u) => `${fmtInt(u.amount)} ${u.currency}`).join(', ')}
        </div>
      )}
    </SectionCard>
  );
}

/** "Kelgan oyiga qarab: bitta o'quvchi qancha to'ladi" (1, 2, 3-oy) */
function CohortsCard({ period }) {
  const { t } = useTranslation('oquv');
  const { data, isLoading } = useLtvCohorts(period);
  if (data && !data.can?.money) return null;

  const rows = (data?.rows ?? []).map((row) => ({ ...row, id: row.month }));
  const max = Math.max(0, ...rows.flatMap((row) => Object.values(row.values).map((v) => v ?? 0)));
  const valueCell = (row, key) => {
    const value = row.values[key];
    return value === null || value === undefined ? (
      <span className="text-secondary">{t('common.early')}</span>
    ) : (
      <MeterCell value={value} max={max} text={fmtInt(value)} />
    );
  };
  const columns = [
    {
      id: 'month',
      name: t('ltv.cohorts.month'),
      template: (row) => <b>{fmtIsoDate(row.month)}</b>,
    },
    {
      id: 'students',
      name: t('ltv.cohorts.students'),
      align: 'end',
      template: (row) => <span className="tabular-nums">{fmtInt(row.students)}</span>,
    },
    { id: 'm1', name: t('ltv.cohorts.m1'), align: 'end', template: (row) => valueCell(row, '1') },
    { id: 'm2', name: t('ltv.cohorts.m2'), align: 'end', template: (row) => valueCell(row, '2') },
    { id: 'm3', name: t('ltv.cohorts.m3'), align: 'end', template: (row) => valueCell(row, '3') },
  ];

  return (
    <SectionCard title={t('ltv.cohorts.title')} subtitle={t('ltv.cohorts.subtitle')} flush>
      <DataTable columns={columns} data={rows} isLoading={isLoading} />
      <div className="px-4 py-3 text-[12px] text-secondary">{t('ltv.cohorts.note')}</div>
    </SectionCard>
  );
}

/** Guruh o'quvchilari: oylar va to'lagan summa */
function StudentsDialog({ open, onClose, groupId, title, period, net }) {
  const { t } = useTranslation('oquv');
  const branchId = useBranchId();
  const { data, isLoading } = useLtvStudents({ ...period, group: groupId }, open);
  const can = data?.can;
  const rows = (data?.rows ?? []).map((row) => ({ ...row, id: row.student_id }));
  const showNet = net && can?.net;

  const columns = [
    {
      id: 'name',
      name: t('teacher.students'),
      sortValue: (row) => row.name,
      template: (row) => (
        <Link
          className="font-semibold hover:underline"
          to={branchPath(branchId, `students/${row.student_id}`)}
        >
          {row.name || '—'}
        </Link>
      ),
    },
    {
      id: 'status',
      name: t('ltv.students.status'),
      sortValue: (row) => row.status,
      template: (row) =>
        row.status ? t(`common.statusLabel.${row.status}`, { defaultValue: row.status }) : '—',
    },
    {
      id: 'months',
      name: t('ltv.students.months'),
      align: 'end',
      sortValue: (row) => row.months,
      template: (row) => <span className="tabular-nums">{row.months}</span>,
    },
  ];
  if (can?.money) {
    columns.push({
      id: showNet ? 'net' : 'paid',
      name: showNet ? t('ltv.students.net') : t('ltv.students.paid'),
      align: 'end',
      sortValue: (row) => (showNet ? row.net : row.paid),
      template: (row) => (
        <span className="tabular-nums">{fmtInt(showNet ? row.net : row.paid)}</span>
      ),
    });
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="l"
      caption={`${t('ltv.students.title')} — ${title}`}
      footer={{ onCancel: onClose, cancelText: t('common.close') }}
    >
      <div className="max-h-[65vh] overflow-auto">
        <PlainTable
          columns={columns}
          data={rows}
          isLoading={isLoading}
          emptyMessage={t('ltv.students.empty')}
        />
      </div>
    </Dialog>
  );
}

/** Kesim jadvali: har qator — o'quvchilar soni, o'rtacha LTV, markazga nisbatan ... */
function BreakdownTable({ cut, rows, center, can, net, isLoading, onRowClick }) {
  const { t, i18n } = useTranslation('oquv');
  const lng = i18n.language;
  const money = Boolean(can?.money);
  const avgKey = net ? 'avg_net' : 'avg_ltv';
  const totalKey = net ? 'total_net' : 'total';
  const ordered = ORDERED_CUTS.includes(cut);

  const sorted = [...rows].sort((a, b) =>
    ordered
      ? String(a.key).localeCompare(String(b.key))
      : (money
          ? (b[avgKey] ?? 0) - (a[avgKey] ?? 0)
          : (b.diff_pct ?? -999) - (a.diff_pct ?? -999)) || (b.students ?? 0) - (a.students ?? 0),
  );
  const max = Math.max(0, ...sorted.map((row) => row[avgKey] ?? 0));
  const drill = DRILL_CUTS.includes(cut) && Boolean(onRowClick);
  const data = sorted.map((row) => ({ ...row, id: row.key }));
  if (center && data.length > 1) {
    data.push({
      id: '__total__',
      key: '__total__',
      name: t('common.all'),
      isTotal: true,
      students: center.students,
      avg_ltv: center.avg_ltv,
      avg_net: center.avg_net,
      avg_months: center.avg_months,
      monthly: center.monthly,
      total: center.total,
      total_net: center.total_net,
    });
  }

  const nameCell = (row) => {
    if (row.isTotal) return <b>{row.name}</b>;
    const name = row.legacy_group ? t('ltv.legacyGroup') : cutName(cut, row.name);
    let sub;
    if (row.legacy_group) sub = row.branch_name ?? undefined;
    else if (cut === 'ustoz' && row.groups) sub = `${t('ltv.cols.groups')}: ${row.groups}`;
    else if (row.foreign) sub = t('ltv.foreign');
    return (
      <div className="flex items-center">
        {PERSON_CUTS.includes(cut) ? (
          <PersonCell name={name} sub={sub} />
        ) : (
          <div className="flex flex-col leading-tight">
            <b className="font-semibold">{name}</b>
            {sub && <span className="text-[12px] text-secondary">{sub}</span>}
          </div>
        )}
        {row.few && <FewBadge />}
      </div>
    );
  };

  const columns = [
    { id: 'name', name: t(`ltv.cuts.${cut}`), template: nameCell },
    {
      id: 'students',
      name: t('ltv.cols.students'),
      align: 'end',
      template: (row) => <span className="tabular-nums">{fmtInt(row.students)}</span>,
    },
  ];
  if (money) {
    columns.push({
      id: avgKey,
      name: t(net ? 'ltv.cols.avgNet' : 'ltv.cols.avgLtv'),
      align: 'end',
      template: (row) => (
        <MeterCell
          value={row[avgKey]}
          max={max}
          text={fmtInt(row[avgKey])}
          tone={row.few ? 'neutral' : 'brand'}
          dim={row.few}
        />
      ),
    });
  }
  columns.push(
    {
      id: 'diff_pct',
      name: t('ltv.cols.diff'),
      align: 'end',
      template: (row) =>
        row.isTotal || row.diff_pct === undefined || row.diff_pct === null ? (
          '—'
        ) : (
          <span
            className={cn(
              'font-semibold tabular-nums',
              row.diff_pct > 0 && 'text-text-positive',
              row.diff_pct < 0 && 'text-text-danger',
            )}
          >
            {diffPct(row.diff_pct)}
          </span>
        ),
    },
    {
      id: 'avg_months',
      name: t('ltv.cols.months'),
      align: 'end',
      template: (row) =>
        row.avg_months === undefined ? (
          '—'
        ) : (
          <span className="tabular-nums">
            {t('common.months', { value: fmtDec(row.avg_months, lng) })}
          </span>
        ),
    },
  );
  if (money && cut !== 'ustoz') {
    columns.push(
      {
        id: 'monthly',
        name: t('ltv.cols.monthly'),
        align: 'end',
        template: (row) => <span className="tabular-nums">{fmtInt(row.monthly)}</span>,
      },
      {
        id: totalKey,
        name: t('ltv.cols.total'),
        align: 'end',
        template: (row) => <span className="tabular-nums">{fmtInt(row[totalKey])}</span>,
      },
    );
  }
  if (cut === 'ustoz') {
    columns.push({
      id: 'starters',
      name: t('ltv.cols.starters'),
      align: 'end',
      template: (row) =>
        row.isTotal ? (
          '—'
        ) : (
          <span className="tabular-nums" title={t('ltv.startersHint')}>
            <b className="text-text-positive">{row.starters_studying ?? 0}</b>
            <span className="text-secondary"> / {row.starters ?? 0}</span>
          </span>
        ),
    });
  }
  if (drill) {
    columns.push({
      id: 'go',
      name: '',
      width: 36,
      template: (row) =>
        row.isTotal || row.foreign ? (
          <span />
        ) : (
          <ChevronRight size={14} className="text-secondary" aria-hidden="true" />
        ),
    });
  }

  return (
    <DataTable
      columns={columns}
      data={data}
      isLoading={isLoading}
      onRowClick={
        drill
          ? (row) => {
              if (!row.isTotal && !row.foreign) onRowClick(row);
            }
          : undefined
      }
      getRowProps={(row) => ({
        className: cn(row.isTotal && 'font-semibold', row.few && 'opacity-75'),
      })}
    />
  );
}

/** "Modme'dan eski to'lovlar": Modme'ga kirib, eski to'lov va yechuvlarni olish */
function ModmeDialog({ open, onClose }) {
  const { t } = useTranslation('oquv');
  const { data, isLoading } = useModmeHistory(open);
  const start = useStartModmeHistory();
  const [url, setUrl] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [snapshotOnly, setSnapshotOnly] = useState(false);

  const close = () => {
    setPassword('');
    onClose();
  };

  const submit = () => {
    if (!url.trim() || !phone.trim() || !password) {
      toast.warning(t('modme.need'));
      return;
    }
    start.mutate(
      {
        url: url.trim(),
        phone: phone.trim(),
        password,
        ...(snapshotOnly && { snapshot_only: true }),
      },
      {
        onSuccess: () => setPassword(''),
        onError: () => toast.error(t('modme.failed')),
      },
    );
  };

  const legacy = data?.legacy;
  const field = (label, input) => (
    <label className="flex flex-col gap-1">
      <span className="text-[13px] font-semibold text-primary">{label}</span>
      {input}
    </label>
  );

  return (
    <Dialog
      open={open}
      onClose={close}
      size="l"
      caption={t('modme.title')}
      footer={{
        onCancel: close,
        cancelText: t('common.cancel'),
        onApply: submit,
        applyText: t('modme.start'),
        loading: start.isPending,
      }}
    >
      {isLoading ? (
        <Spinner />
      ) : (
        <div className="flex flex-col gap-3">
          <span className="text-secondary">{t('modme.intro')}</span>
          {legacy && legacy.payment + legacy.charge > 0 && (
            <Notice
              theme="info"
              message={t('modme.existing', { p: fmtInt(legacy.payment), c: fmtInt(legacy.charge) })}
            />
          )}
          {field(
            t('modme.url'),
            <TextInput
              size="l"
              placeholder="markaz.modme.uz"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
            />,
          )}
          {field(
            t('modme.login'),
            <TextInput
              size="l"
              placeholder="+998 90 123 45 67"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
            />,
          )}
          {field(
            t('modme.password'),
            <TextInput
              size="l"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />,
          )}
          <span className="text-[12px] text-secondary">{t('modme.passwordHint')}</span>
          <Checkbox
            checked={snapshotOnly}
            onChange={setSnapshotOnly}
            label={
              <span className="flex flex-col">
                <span className="text-[15px]">{t('modme.snapshotOnly')}</span>
                <span className="text-[12px] text-secondary">{t('modme.snapshotOnlyHint')}</span>
              </span>
            }
          />
        </div>
      )}
    </Dialog>
  );
}

/** Excel (mock: CSV) uchun jadval ustunlari */
function exportTable(t, cut, rows, net) {
  const avgKey = net ? 'avg_net' : 'avg_ltv';
  const totalKey = net ? 'total_net' : 'total';
  return {
    rows,
    columns: [
      { header: t(`ltv.cuts.${cut}`), value: (row) => cutName(cut, row.name) },
      { header: t('ltv.cols.students'), value: (row) => row.students },
      { header: t(net ? 'ltv.cols.avgNet' : 'ltv.cols.avgLtv'), value: (row) => row[avgKey] },
      { header: t('ltv.cols.diff'), value: (row) => row.diff_pct },
      { header: t('ltv.cols.months'), value: (row) => row.avg_months },
      { header: t('ltv.cols.monthly'), value: (row) => row.monthly },
      { header: t('ltv.cols.total'), value: (row) => row[totalKey] },
    ],
  };
}

/** LTV: o'quvchi markazga qancha pul olib keladi */
export default function LtvPage() {
  const { t, i18n } = useTranslation('oquv');
  const lng = i18n.language;
  const branchId = useBranchId();
  const branchLabel = useBranchLabel();
  const todayRaw = useToday();
  const { period, setRange } = useOquvPeriod();
  const [state, setState] = useUrlParams(URL_DEFAULTS);
  const cut = CUTS.includes(state.cut) ? state.cut : 'filial';
  const params = {
    cut,
    ...period,
    branch: state.branch || undefined,
    teacher: state.teacher || undefined,
    course: state.course || undefined,
  };
  const { data, isLoading, isFetching } = useLtv(params);
  const [groupRow, setGroupRow] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [modmeOpen, setModmeOpen] = useState(false);

  const can = data?.can;
  const money = Boolean(can?.money);
  const net = money && Boolean(can?.net) && state.mode === 'net';
  const center = data?.center;

  const openRow = (row) => {
    if (cut === 'filial') setState({ branch: row.key, bname: row.name ?? '', cut: 'ustoz' });
    else if (cut === 'ustoz') setState({ teacher: row.key, tname: row.name ?? '', cut: 'guruh' });
    else if (cut === 'kurs') setState({ course: row.key, cname: row.name ?? '', cut: 'guruh' });
    else if (cut === 'guruh') setGroupRow(row);
  };
  const resetDrill = () =>
    setState({
      branch: '',
      bname: '',
      teacher: '',
      tname: '',
      course: '',
      cname: '',
      cut: 'filial',
    });
  const crumbs = [
    { key: 'root', label: state.branch ? t('ltv.crumb.all') : branchLabel, onClick: resetDrill },
    state.branch && {
      key: 'b',
      label: state.bname,
      onClick: () => setState({ teacher: '', tname: '', course: '', cname: '', cut: 'ustoz' }),
    },
    state.teacher && { key: 't', label: state.tname },
    state.course && { key: 'c', label: state.cname },
  ].filter(Boolean);

  const handleExport = async () => {
    setExporting(true);
    try {
      await oquvService.ltvExport(branchId, params, exportTable(t, cut, data?.rows ?? [], net));
    } catch {
      toast.error(t('common.noData'));
    } finally {
      setExporting(false);
    }
  };

  // Pul ko'rish huquqi bo'lmasa: filiallar bo'yicha o'rtacha (prod'dagi kabi)
  const visible =
    !money && cut === 'filial' ? (data?.rows ?? []).filter((row) => !row.foreign) : [];
  const visibleStudents = visible.reduce((total, row) => total + (row.students ?? 0), 0);
  const weighted = (key) =>
    visibleStudents
      ? visible.reduce((total, row) => total + (row.students ?? 0) * (row[key] ?? 0), 0) /
        visibleStudents
      : undefined;
  const own = visible.length
    ? {
        students: visibleStudents,
        avg_months: weighted('avg_months'),
        diff_pct: visibleStudents ? Math.round(weighted('diff_pct') ?? 0) : null,
      }
    : undefined;
  const lifeSource = visible.length
    ? [...visible].sort((a, b) => (b.students ?? 0) - (a.students ?? 0))[0]
    : center;
  const halfLife = halfLifeText(t, lng, lifeSource?.half_life, lifeSource?.half_life_min);
  const leftAvg =
    lifeSource?.left_avg !== undefined && lifeSource?.left_avg !== null
      ? t('ltv.cards.leftAvg', { value: fmtDec(lifeSource.left_avg, lng) })
      : undefined;

  const stats = money ? (
    <StatGrid columns={4}>
      <StatCard
        icon={CreditCard}
        label={t(net ? 'ltv.cards.avgNet' : 'ltv.cards.avgLtv')}
        value={fmtInt(net ? center?.avg_net : center?.avg_ltv)}
        unit={t('common.som')}
        footer={t('ltv.cards.avgLtvHint')}
      />
      <StatCard
        icon={CircleDollarSign}
        tone="positive"
        label={t('ltv.cards.monthly')}
        value={fmtInt(center?.monthly)}
        unit={t('common.som')}
        footer={t('ltv.cards.monthlyHint')}
      />
      <StatCard
        icon={Clock}
        tone="info"
        label={t('ltv.cards.months')}
        value={fmtDec(center?.avg_months, lng)}
        unit={t('common.monthsUnit')}
        footer={`${t('ltv.cards.halfLife')}: ${halfLife}${leftAvg ? ` · ${leftAvg}` : ''}`}
      />
      <StatCard
        icon={Users}
        tone="utility"
        label={t('ltv.cards.payers')}
        value={fmtInt(center?.students)}
        footer={t('ltv.cards.payersHint', {
          total: fmtInt(net ? center?.total_net : center?.total),
        })}
      />
    </StatGrid>
  ) : (
    <StatGrid columns={4}>
      <StatCard
        icon={Users}
        tone="utility"
        label={t('ltv.cards.payers')}
        value={fmtInt(own?.students ?? center?.students)}
      />
      <StatCard
        icon={Clock}
        tone="info"
        label={t('ltv.cards.months')}
        value={fmtDec(own?.avg_months ?? center?.avg_months, lng)}
        unit={t('common.monthsUnit')}
        footer={
          own
            ? t('ltv.cards.centerMonths', { value: fmtDec(center?.avg_months, lng) })
            : t('ltv.cards.monthsHint')
        }
      />
      <StatCard
        icon={ChartColumnIncreasing}
        label={t('ltv.cards.halfLife')}
        value={halfLife}
        footer={leftAvg}
      />
      <StatCard
        icon={CreditCard}
        tone={own && (own.diff_pct ?? 0) < 0 ? 'danger' : 'positive'}
        label={t('ltv.cards.avgLtv')}
        value={own ? diffPct(own.diff_pct) : '—'}
        colorValue={Boolean(own)}
        footer={own ? diffText(t, own.diff_pct) : t('ltv.cards.vsCenter')}
      />
    </StatGrid>
  );

  // Server javobidagi davr; yuklanguncha — joriy oy boshidan bugungacha
  const today = startOfDay(todayRaw);
  const range = {
    from: parseIsoDate(data?.period.from ?? period.date_from) ?? startOfMonth(today),
    to: parseIsoDate(data?.period.to ?? period.date_to) ?? today,
  };

  return (
    <div className="flex flex-col gap-4">
      <PageHead
        icon={ChartColumnIncreasing}
        title={t('ltv.title')}
        subtitle={`${t('ltv.subtitle')} · ${branchLabel}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <DateRangeSwitcher
              value={range}
              onChange={({ from, to }) => setRange(toIsoDate(from), toIsoDate(to))}
            />
            {money && can?.net && (
              <SegmentedControl
                title={t('ltv.netHint')}
                value={state.mode === 'net' ? 'net' : 'gross'}
                onChange={(mode) => setState({ mode })}
                options={[
                  { value: 'gross', label: t('ltv.gross') },
                  { value: 'net', label: t('ltv.net') },
                ]}
              />
            )}
            {can?.leadership && (
              <Button
                size="head"
                iconOnly
                onClick={() => setModmeOpen(true)}
                title={t('modme.button')}
                aria-label={t('modme.button')}
              >
                <History size={16} aria-hidden="true" />
              </Button>
            )}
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
          </div>
        }
      >
        <OquvTabs value="ltv" />
      </PageHead>

      {data && !period.date_from && (
        <Notice
          theme={data.legacy ? 'info' : 'warning'}
          title={t('ltv.banner', { date: fmtIsoDate(data.period.from) })}
          message={t(data.legacy ? 'ltv.bannerLegacy' : 'ltv.bannerHint')}
        />
      )}

      {stats}

      {money && !state.branch && <AcquisitionCard period={period} center={center} net={net} />}

      <SectionCard
        title={t('ltv.by', { cut: t(`ltv.cuts.${cut}`) })}
        count={data ? t('ltv.count', { count: data.rows.length }) : undefined}
        subtitle={
          cut === 'ustoz'
            ? t('ltv.attribution')
            : DRILL_CUTS.includes(cut)
              ? t('common.openRow')
              : undefined
        }
        flush
        tabs={
          <div className="flex flex-col gap-2 px-4 pb-3">
            <Chips
              items={CUTS.map((value) => ({ value, label: t(`ltv.cuts.${value}`) }))}
              value={cut}
              onChange={(next) => setState({ cut: next })}
            />
            <Crumbs items={crumbs} onClear={crumbs.length > 1 ? resetDrill : undefined} />
          </div>
        }
      >
        <BreakdownTable
          cut={cut}
          rows={data?.rows ?? []}
          center={center}
          can={can}
          net={net}
          isLoading={isLoading || (isFetching && !data)}
          onRowClick={openRow}
        />
        {cut === 'ustoz' && (
          <div className="px-4 py-3 text-[12px] text-secondary">{t('ltv.startersHint')}</div>
        )}
      </SectionCard>

      {cut === 'kelgan_oyi' && money && <CohortsCard period={period} />}

      {can?.leadership && <ModmeDialog open={modmeOpen} onClose={() => setModmeOpen(false)} />}

      <StudentsDialog
        open={Boolean(groupRow)}
        onClose={() => setGroupRow(null)}
        groupId={groupRow?.key}
        title={groupRow?.name ?? ''}
        period={period}
        net={net}
      />
    </div>
  );
}
