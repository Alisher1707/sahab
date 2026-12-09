import {
  Archive,
  CircleCheck,
  Download,
  GraduationCap,
  Mail,
  Merge,
  Pencil,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';

import { ruleChipText } from '@/components/filters/describe';
import { FilterBar } from '@/components/filters/FilterBar';
import { FilterPanel } from '@/components/filters/FilterPanel';
import { PageHead } from '@/components/layout/PageHead';
import { BatchActionsBar } from '@/components/list/BatchActionsBar';
import { ColumnSettings } from '@/components/list/ColumnSettings';
import { DataTable } from '@/components/list/DataTable';
import { RowMenu } from '@/components/list/RowMenu';
import { SearchBar } from '@/components/list/SearchBar';
import { AddStudentModal } from '@/components/students/addStudent/AddStudentModal';
import { SendSmsModal } from '@/components/students/detail/modals/MiscModals';
import { BulkActivateModal } from '@/components/students/list/BulkActivateModal';
import { BulkArchiveModal } from '@/components/students/list/BulkArchiveModal';
import { BulkEditModal } from '@/components/students/list/BulkEditModal';
import { ImportStudentsModal } from '@/components/students/list/ImportStudentsModal';
import { MergeStudentsModal } from '@/components/students/list/MergeStudentsModal';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Chips } from '@/components/ui/Chips';
import { Label } from '@/components/ui/Label';
import { toast } from '@/components/ui/toast';
import { ALL_BRANCHES, branchPath } from '@/config/routes';
import { useBranchId } from '@/hooks/useBranchId';
import { useBranchLabel } from '@/hooks/useBranchLabel';
import { useColumnSettings } from '@/hooks/useColumnSettings';
import { useFilterPanel } from '@/hooks/useFilterPanel';
import { useFilterFacets, useFilterSchema } from '@/hooks/useFilters';
import { useFilterState } from '@/hooks/useFilterState';
import { useDebouncedValue } from '@/hooks/useGlobalSearch';
import { useStudent } from '@/hooks/useStudentDetail';
import { useStudentChipStats, useStudentsList } from '@/hooks/useStudents';
import { studentsService } from '@/services/students.service';
import { formatDateDot, parseIsoDate } from '@/utils/date';
import { downloadBlob } from '@/utils/exportCsv';
import { formatNumber } from '@/utils/number';
import { formatPhone } from '@/utils/phone';

import { STUDENT_COLUMNS, STUDENT_COLUMNS_DEFAULT, studentStatusMeta } from './studentColumns';

const NAMESPACES = ['student', 'common', 'filters'];

/** Guruh holati → nuqta rangi (o'qiyotganlarda — label rangi) */
const dotColor = (theme) => `var(--sh-text-${theme === 'normal' ? 'secondary' : theme})`;

function GroupsCell({ groups, branchId }) {
  const { t } = useTranslation(NAMESPACES);
  if (!groups.length) return null;
  const days = (g) =>
    g.lessonDays ?? (g.days ?? []).map((d) => t(`translation:weekdaysShort.${d}`)).join('-');
  const describe = (g) => [g.course, g.teacher, days(g)].filter(Boolean).join(' · ');
  const many = groups.length > 1;

  return (
    <div
      className="flex flex-col gap-0.5"
      title={many ? groups.map((g) => [g.name, describe(g)].join(' — ')).join('\n') : undefined}
    >
      <div className="flex items-center gap-1.5">
        {groups.slice(0, 2).map((g) => {
          const meta = studentStatusMeta(g.status, t);
          return (
            <Link
              key={g.id}
              to={branchPath(branchId, `groups/${g.group}`)}
              title={meta.label}
              className="w-fit"
              style={g.status === 'studying' ? undefined : { '--sh-dot': dotColor(meta.theme) }}
            >
              <Label theme="info" dot className="cursor-pointer transition-colors hover:underline">
                {g.name}
              </Label>
            </Link>
          );
        })}
        {groups.length > 2 && <span className="text-xs text-secondary">+{groups.length - 2}</span>}
      </div>
      <span className="text-xs whitespace-nowrap text-secondary">
        {many
          ? [
              t('filters:count.groups', { count: groups.length, n: groups.length }),
              [...new Set(groups.map((g) => g.course).filter(Boolean))].join(', '),
            ]
              .filter(Boolean)
              .join(' · ')
          : describe(groups[0])}
      </span>
    </div>
  );
}

/** Talabalar ro'yxati (prod `/students`) */
export default function StudentsPage() {
  const { t } = useTranslation(NAMESPACES);
  const branchId = useBranchId();
  const branchLabel = useBranchLabel();
  const isAll = branchId === ALL_BRANCHES;

  // Qidiruv panelidagi «Yana N ta ro'yxat» havolasi ?search= bilan ochadi
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState(() => searchParams.get('search') ?? '');
  const query = useDebouncedValue(search.trim());
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [selected, setSelected] = useState([]);
  const [addOpen, setAddOpen] = useState(false);
  /** Ochiq oyna: { type: 'archive' | 'edit' | 'activate' | 'merge' | 'import' | 'sms', ids } */
  const [dialog, setDialog] = useState(null);
  const closeDialog = () => setDialog(null);
  const clearSelection = () => setSelected([]);
  const [editId, setEditId] = useState(null);
  const { data: editing } = useStudent(editId);
  const [exporting, setExporting] = useState(false);
  const searchRef = useRef(null);

  const filter = useFilterState('f', 'students');
  const panel = useFilterPanel();
  const { data: schema } = useFilterSchema('students');
  const params = useMemo(
    () => ({ search: query, f: filter.raw, page, pageSize }),
    [query, filter.raw, page, pageSize],
  );
  const { data, isLoading } = useStudentsList(branchId, params);
  const { data: facets } = useFilterFacets(
    'students',
    branchId,
    { search: query, f: filter.raw },
    panel.open || filter.count > 0,
  );
  const { data: stats } = useStudentChipStats(branchId);

  const noun = (n) => t('filters:count.students', { count: n, n: formatNumber(n) });
  const total = data?.count ?? 0;

  const columnSettings = useColumnSettings({
    columns: STUDENT_COLUMNS.map((c) => ({ ...c, label: t(c.labelKey) })),
    initialState: STUDENT_COLUMNS_DEFAULT,
    storageKey: 'students-columns',
  });
  const visible = columnSettings.visibility;

  /* ---------- Holat chiplari ---------- */

  const chips = [
    {
      value: 'active',
      field: 'student_state',
      tone: 'positive',
      label: t('studentsList.chipActive'),
      count: stats?.active,
    },
    {
      value: 'trial',
      field: 'student_state',
      tone: 'warning',
      label: t('studentsList.chipTrial'),
      count: stats?.trial,
    },
    {
      value: 'frozen',
      field: 'student_state',
      tone: 'info',
      label: t('studentsList.chipFrozen'),
      count: stats?.frozen,
    },
    {
      value: 'debtor',
      field: 'payment_status',
      tone: 'danger',
      label: t('studentsList.chipDebtor'),
      count: stats?.debtors,
    },
    {
      value: 'not_attending',
      field: 'student_state',
      tone: 'pink',
      label: t('studentsList.chipNotAttending'),
      count: stats?.notAttending,
    },
  ].map((chip) => ({
    ...chip,
    count: chip.count === undefined ? undefined : formatNumber(chip.count),
  }));

  const single = filter.count === 1 ? filter.rules[0] : null;
  const activeChip =
    chips.find(
      (chip) =>
        single?.field === chip.field &&
        single.value?.length === 1 &&
        single.value[0] === chip.value,
    )?.value ?? '';

  const applyChip = (value) => {
    const chip = chips.find((c) => c.value === value);
    filter.setTree(
      chip
        ? { op: 'and', rules: [{ field: chip.field, op: 'in', value: [chip.value] }] }
        : { op: 'and', rules: [] },
    );
    setPage(1);
  };

  /* ---------- Ustunlar ---------- */

  const columns = useMemo(() => {
    const list = [];
    const offset = (page - 1) * pageSize;
    if (visible.index)
      list.push({
        id: 'index',
        name: t('studentsList.columns.index'),
        width: 50,
        template: (_, i) => offset + i + 1,
      });
    if (visible.student)
      list.push({
        id: 'student',
        name: t('studentsList.columns.student'),
        sortValue: (s) => s.name,
        template: (s) => (
          <div className="flex items-center gap-2.5">
            <Avatar name={s.name} src={s.photo} />
            <div className="flex min-w-0 flex-col leading-tight">
              <Link
                to={branchPath(branchId, `students/${s.id}`)}
                className="w-fit text-start text-[13px] leading-[16.25px] font-semibold text-primary decoration-text-brand hover:underline"
              >
                {s.name}
              </Link>
              {visible.phone && s.phone && (
                <a
                  href={`tel:${s.phone}`}
                  className="w-fit text-[12px] leading-4 text-secondary hover:text-primary"
                >
                  {formatPhone(s.phone)}
                </a>
              )}
            </div>
          </div>
        ),
      });
    if (isAll)
      list.push({
        id: 'branch',
        name: t('studentsList.columns.branch'),
        sortValue: (s) => s.branch,
        template: (s) => <span className="text-[12px] leading-4">{s.branch || '—'}</span>,
      });
    if (visible.groups)
      list.push({
        id: 'groups',
        name: t('studentsList.columns.groups'),
        template: (s) => <GroupsCell groups={s.groups} branchId={branchId} />,
      });
    if (visible.balance)
      list.push({
        id: 'balance',
        name: t('studentsList.columns.balance'),
        align: 'end',
        sortValue: (s) => s.balance,
        template: (s) => (
          <div className="flex flex-col items-end leading-tight">
            <span
              className={
                s.balance > 0
                  ? 'font-semibold text-text-positive tabular-nums'
                  : s.balance < 0
                    ? 'font-semibold text-text-danger tabular-nums'
                    : 'font-semibold text-secondary tabular-nums'
              }
            >
              {s.balance > 0 ? '+' : s.balance < 0 ? '−' : ''}
              {formatNumber(Math.abs(s.balance))}
            </span>
            {s.oldDebt > 0 && (
              <span className="text-xs whitespace-nowrap text-secondary">
                {t('studentsList.oldDebtAmount', { amount: formatNumber(s.oldDebt) })}
              </span>
            )}
          </div>
        ),
      });
    if (visible.contract)
      list.push({
        id: 'contract',
        name: t('studentsList.columns.contract'),
        template: (s) => (
          <Label theme={s.hasContract ? 'success' : 'danger'} dot>
            {s.hasContract ? t('studentsList.contract.yes') : t('studentsList.contract.no')}
          </Label>
        ),
      });
    const text = (id, labelKey, value) =>
      visible[id] &&
      list.push({
        id,
        name: t(labelKey),
        sortValue: value,
        template: (s) => <span className="text-[12px] leading-4">{value(s)}</span>,
      });
    text('parentPhone', 'studentsList.columns.parentPhone', (s) => s.parentPhone);
    text('address', 'studentsList.columns.address', (s) => s.address);
    text('telegram', 'studentsList.columns.telegram', (s) => s.telegram);
    text('passport', 'studentsList.columns.passport', (s) => s.passport);
    text('birthDate', 'studentsList.columns.birthDate', (s) =>
      s.birthDate ? formatDateDot(parseIsoDate(s.birthDate)) : '',
    );
    text('gender', 'studentsList.columns.gender', (s) =>
      s.gender ? t(`common:gender.${s.gender}`, { defaultValue: s.gender }) : '',
    );
    text('createdAt', 'studentsList.columns.createdAt', (s) =>
      s.createdAt ? formatDateDot(parseIsoDate(s.createdAt)) : '',
    );
    text(
      'educationalInstitution',
      'studentsList.columns.educationalInstitution',
      (s) => s.education,
    );
    if (visible.tags)
      list.push({
        id: 'tags',
        name: t('studentsList.columns.tags'),
        template: (s) =>
          s.tags.length ? (
            <div className="flex flex-wrap gap-1">
              {s.tags.map((tag) => (
                <span
                  key={tag.id}
                  className="inline-flex items-center rounded border px-1.5 py-0.5 text-xs font-medium text-white"
                  style={{ backgroundColor: tag.color, borderColor: tag.color }}
                >
                  {tag.name}
                </span>
              ))}
            </div>
          ) : null,
      });
    if (visible.comment)
      list.push({
        id: 'comment',
        name: t('studentsList.columns.comment'),
        width: 200,
        template: (s) => (
          <div className="flex w-[200px] max-w-full items-start">
            {s.comment ? (
              <span className="line-clamp-2 text-[13px] leading-[18px] break-words whitespace-normal">
                {s.comment}
              </span>
            ) : (
              <span className="text-[11px] leading-[14px] text-secondary">—</span>
            )}
          </div>
        ),
      });
    list.push({
      id: 'action',
      name: '',
      width: 50,
      template: (s) => (
        <div className="flex items-center justify-end gap-1">
          <RowMenu
            items={[
              {
                key: 'edit',
                label: t('studentsList.actions.edit'),
                icon: Pencil,
                onSelect: () => setEditId(s.id),
              },
              {
                key: 'delete',
                label: t('studentsList.actions.delete'),
                icon: Trash2,
                danger: true,
                onSelect: () => setDialog({ type: 'archive', ids: [s.id] }),
              },
            ]}
          />
        </div>
      ),
    });
    return columnSettings.orderColumns(list);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- t barqaror
  }, [visible, isAll, branchId, page, pageSize, columnSettings.orderColumns, t]);

  /* ---------- Amallar ---------- */

  const exportExcel = async () => {
    setExporting(true);
    try {
      const blob = await studentsService.exportExcel(branchId, { search: query, f: filter.raw });
      downloadBlob(`students-${new Date().toISOString().slice(0, 10)}.xlsx`, blob);
    } catch {
      toast.error(t('excel.exportError'));
    } finally {
      setExporting(false);
    }
  };

  const openSms = () => {
    if (!selected.length) {
      toast.info(t('translation:lists.selectFirst'));
      return;
    }
    setDialog({ type: 'sms', ids: selected });
  };

  /** Birlashtirish uchun tanlanganlarning API obyektlari (joriy sahifadan) */
  const selectedRaw = (data?.items ?? []).filter((s) => selected.includes(s.id)).map((s) => s.raw);

  return (
    <div className="flex h-full flex-col gap-4">
      <PageHead
        icon={GraduationCap}
        title={t('studentsList.title')}
        subtitle={
          <>
            <span>
              {isLoading ? '…' : noun(total)} · {branchLabel}
            </span>
            {data?.totalDebt > 0 && (
              <Label theme="danger">
                {t('studentsList.totalDebt', { amount: formatNumber(data.totalDebt) })}
              </Label>
            )}
            {data?.totalOldDebt > 0 && (
              <Label theme="warning">
                {t('studentsList.totalOldDebt', { amount: formatNumber(data.totalOldDebt) })}
              </Label>
            )}
          </>
        }
        middle={
          <SearchBar
            barRef={searchRef}
            value={search}
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
            placeholder={t('studentsList.searchAndFilter')}
            filterCount={filter.count}
            filterOpen={panel.open}
            onFilterClick={panel.toggle}
          />
        }
        actions={
          <>
            <ColumnSettings settings={columnSettings} size="head" />
            {selected.length >= 2 &&
              selected.length <= 3 &&
              selectedRaw.length === selected.length && (
                <Button
                  variant="outlined-warning"
                  size="head"
                  onClick={() => setDialog({ type: 'merge', ids: selected })}
                >
                  <Merge size={16} aria-hidden="true" />
                  {t('merge.button')}
                </Button>
              )}
            <Button
              size="head"
              iconOnly
              title={t('excel.export')}
              aria-label={t('excel.export')}
              loading={exporting}
              onClick={exportExcel}
            >
              {!exporting && <Download size={16} />}
            </Button>
            <Button
              size="head"
              iconOnly
              title={t('excel.import')}
              aria-label={t('excel.import')}
              onClick={() => setDialog({ type: 'import' })}
            >
              <Upload size={16} />
            </Button>
            <Button size="head" onClick={openSms}>
              <Mail size={16} aria-hidden="true" />
              <span className="max-sm:hidden">{t('detailHeader.sms')}</span>
            </Button>
            <Button variant="action" size="head" onClick={() => setAddOpen(true)}>
              <Plus size={16} aria-hidden="true" />
              {t('common:create')}
            </Button>
          </>
        }
      >
        <Chips
          items={chips}
          value={activeChip}
          onChange={applyChip}
          allowDeselect
          after={isLoading ? undefined : t('studentsList.totalShort', { n: formatNumber(total) })}
        />
        {!activeChip && (
          <FilterBar
            filter={filter}
            schema={schema}
            panel={panel}
            total={total}
            noun={noun}
            explain={
              facets && {
                base: facets.base,
                steps: facetSteps(facets, filter, schema, t),
                total: facets.total,
              }
            }
          />
        )}
      </PageHead>

      <FilterPanel
        panel={panel}
        anchorRef={searchRef}
        schema={schema}
        filter={filter}
        facets={facets}
        noun={noun}
      />

      <DataTable
        className="flex-1"
        data={data?.items ?? []}
        columns={columns}
        isLoading={isLoading}
        selectedIds={selected}
        onSelectionChange={setSelected}
        pagination={{ page, pageSize, total, onUpdate: setPage }}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setPage(1);
        }}
      />

      <BatchActionsBar
        count={selected.length}
        onClear={() => setSelected([])}
        actions={[
          {
            key: 'edit',
            label: t('common:batchActions.edit'),
            icon: Pencil,
            variant: 'action',
            onClick: () => setDialog({ type: 'edit', ids: selected }),
          },
          {
            key: 'activate',
            label: t('studentsList.bulkActivate.action'),
            icon: CircleCheck,
            variant: 'action',
            onClick: () => setDialog({ type: 'activate', ids: selected }),
          },
          {
            key: 'archive',
            label: t('common:batchActions.archive'),
            icon: Archive,
            variant: 'outlined-danger',
            onClick: () => setDialog({ type: 'archive', ids: selected }),
          },
        ]}
      />

      {dialog?.type === 'archive' && (
        <BulkArchiveModal
          ids={dialog.ids}
          onClose={closeDialog}
          onDone={() => setSelected((ids) => ids.filter((id) => !dialog.ids.includes(id)))}
        />
      )}
      {dialog?.type === 'edit' && (
        <BulkEditModal
          ids={dialog.ids}
          branchId={branchId}
          onClose={closeDialog}
          onDone={clearSelection}
        />
      )}
      {dialog?.type === 'activate' && (
        <BulkActivateModal ids={dialog.ids} onClose={closeDialog} onDone={clearSelection} />
      )}
      {dialog?.type === 'merge' && (
        <MergeStudentsModal students={selectedRaw} onClose={closeDialog} onDone={clearSelection} />
      )}
      {dialog?.type === 'import' && (
        <ImportStudentsModal branchId={branchId} onClose={closeDialog} />
      )}
      {dialog?.type === 'sms' && (
        <SendSmsModal studentIds={dialog.ids} onClose={closeDialog} onDone={clearSelection} />
      )}

      {addOpen && <AddStudentModal open onClose={() => setAddOpen(false)} />}
      {editId && editing?.id === editId && (
        <AddStudentModal open student={editing} onClose={() => setEditId(null)} />
      )}
    </div>
  );
}

/** "Nega shuncha?" qadamlari: har bir shart matni + undan keyingi son */
function facetSteps(facets, filter, schema, t) {
  if (!schema) return [];
  const fields = schema.sections.flatMap((section) => section.fields);
  return (facets.steps ?? []).map((step) => {
    const rule = filter.rules[step.index];
    const field = rule && fields.find((f) => f.key === rule.field);
    if (!field) return { label: '…', count: step.count };
    const text = ruleChipText(rule, field, t);
    return {
      label: [`${text.field}:`, text.op, text.value].filter(Boolean).join(' '),
      count: step.count,
    };
  });
}
