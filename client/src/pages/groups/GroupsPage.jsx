import {
  Archive,
  CircleCheck,
  Download,
  Folders,
  Mail,
  Pencil,
  Plus,
  Upload,
  Users,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useSearchParams } from 'react-router';

import { FilterBar } from '@/components/filters/FilterBar';
import { EditGroupModal, GroupFormModal } from '@/components/groups/GroupFormModal';
import { BulkEditGroupsModal, GroupSmsModal } from '@/components/groups/GroupListModals';
import { ImportStudentsModal } from '@/components/students/list/ImportStudentsModal';
import { FilterPanel } from '@/components/filters/FilterPanel';
import { PageHead } from '@/components/layout/PageHead';
import { BatchActionsBar } from '@/components/list/BatchActionsBar';
import { ColumnSettings } from '@/components/list/ColumnSettings';
import { DataTable } from '@/components/list/DataTable';
import { RowMenu } from '@/components/list/RowMenu';
import { SearchBar } from '@/components/list/SearchBar';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Label } from '@/components/ui/Label';
import { toast } from '@/components/ui/toast';
import { ALL_BRANCHES, BRANCH_PAGES, branchPath } from '@/config/routes';
import { useBranchId } from '@/hooks/useBranchId';
import { useBranchLabel } from '@/hooks/useBranchLabel';
import { useColumnSettings } from '@/hooks/useColumnSettings';
import { useFilterPanel } from '@/hooks/useFilterPanel';
import { useFilterFacets, useFilterSchema } from '@/hooks/useFilters';
import { useFilterState } from '@/hooks/useFilterState';
import { useDebouncedValue } from '@/hooks/useGlobalSearch';
import {
  useArchiveGroups,
  useCompleteGroup,
  useGroupsList,
  useImportGroups,
  useReorderGroups,
} from '@/hooks/useGroups';
import { groupsService } from '@/services/groups.service';
import { formatDateDot, parseIsoDate } from '@/utils/date';
import { downloadBlob } from '@/utils/exportCsv';
import { formatNumber } from '@/utils/number';

const NAMESPACES = ['group', 'common', 'filters'];

/** Guruhlar jadvali ustunlari (prod) */
const GROUP_COLUMNS = [
  { id: 'id', label: '№' },
  { id: 'name', labelKey: 'list.columns.name', required: true },
  { id: 'course', labelKey: 'list.columns.course', required: true },
  { id: 'teacher', labelKey: 'list.columns.teacher' },
  { id: 'schedule', labelKey: 'list.columns.schedule' },
  { id: 'room', labelKey: 'list.columns.room' },
  { id: 'activeStudentsCount', labelKey: 'list.columns.activeStudentsCount' },
  { id: 'trialStudentsCount', labelKey: 'list.columns.trialStudentsCount' },
  { id: 'frozenStudentsCount', labelKey: 'list.columns.frozenStudentsCount' },
  { id: 'status', labelKey: 'list.columns.status' },
  { id: 'startDate', labelKey: 'list.columns.startDate' },
  { id: 'endDate', labelKey: 'list.columns.endDate' },
  { id: 'price', labelKey: 'list.columns.price' },
  { id: 'tags', labelKey: 'list.columns.tags' },
];

const GROUP_COLUMNS_DEFAULT = {
  id: true,
  name: true,
  course: true,
  teacher: true,
  schedule: true,
  room: true,
  activeStudentsCount: true,
  trialStudentsCount: false,
  frozenStudentsCount: false,
  status: false,
  startDate: false,
  endDate: false,
  price: false,
  tags: true,
};

const dateText = (value, fallback = '') => (value ? formatDateDot(parseIsoDate(value)) : fallback);

/** Guruhlar ro'yxati (prod `/groups`) */
export default function GroupsPage() {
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
  const [archiveIds, setArchiveIds] = useState(null);
  const [completeTarget, setCompleteTarget] = useState(null);
  const [exporting, setExporting] = useState(false);
  const searchRef = useRef(null);

  const filter = useFilterState('f', 'groups');
  const panel = useFilterPanel();
  const { data: schema } = useFilterSchema('groups');
  const params = useMemo(
    () => ({ search: query, f: filter.raw, page, pageSize }),
    [query, filter.raw, page, pageSize],
  );
  const { data, isLoading } = useGroupsList(branchId, params);
  const { data: facets } = useFilterFacets(
    'groups',
    branchId,
    { search: query, f: filter.raw },
    panel.open || filter.count > 0,
  );
  const archive = useArchiveGroups();
  const complete = useCompleteGroup();

  const noun = (n) => t('filters:count.groups', { count: n, n: formatNumber(n) });
  const total = data?.count ?? 0;
  const rows = data?.items ?? [];
  const hasTags = rows.some((g) => g.tags.length > 0);
  const [formFor, setFormFor] = useState(null);
  const [smsGroup, setSmsGroup] = useState(null);
  const [bulkEdit, setBulkEdit] = useState(false);
  const [importing, setImporting] = useState(false);
  const importGroups = useImportGroups();
  const reorder = useReorderGroups();
  const navigate = useNavigate();
  const days = (g) => g.daysDisplay ?? g.days.map((d) => t(`translation:weekdaysShort.${d}`));

  const columnSettings = useColumnSettings({
    columns: GROUP_COLUMNS.map((c) => ({ ...c, label: c.labelKey ? t(c.labelKey) : c.label })),
    initialState: GROUP_COLUMNS_DEFAULT,
    storageKey: 'groups-columns',
  });
  const visible = columnSettings.visibility;

  const columns = useMemo(() => {
    const list = [];
    const offset = (page - 1) * pageSize;
    if (visible.id)
      list.push({
        id: 'id',
        name: '№',
        width: 40,
        template: (_, i) => (
          <span className="text-[12px] leading-4 text-secondary">{offset + i + 1}</span>
        ),
      });
    if (visible.name)
      list.push({
        id: 'name',
        name: t('list.columns.name'),
        sortValue: (g) => g.name,
        template: (g) => (
          <div className="flex min-w-0 flex-col leading-tight">
            <Link
              to={branchPath(branchId, `${BRANCH_PAGES.groups}/${g.id}`)}
              className="w-fit text-[13px] leading-[16.25px] font-semibold text-primary decoration-text-brand hover:underline"
            >
              {g.name}
            </Link>
            {visible.course && g.course && (
              <span className="w-fit text-[13px] leading-[16.25px] text-secondary">{g.course}</span>
            )}
          </div>
        ),
      });
    if (visible.teacher)
      list.push({
        id: 'teacher',
        name: t('list.columns.teacher'),
        sortValue: (g) => g.teacher,
        template: (g) =>
          g.teacher ? (
            <div className="flex items-center gap-2">
              <Avatar size="s" name={g.teacher} src={g.teacherPhoto} />
              <span className="text-[13px] leading-[18px] font-semibold">{g.teacher}</span>
            </div>
          ) : (
            <Label theme="warning" dot>
              {t('list.columns.noTeacher')}
            </Label>
          ),
      });
    if (visible.schedule)
      list.push({
        id: 'schedule',
        name: t('list.columns.schedule'),
        template: (g) => (
          <div className="flex flex-col leading-tight">
            <span className="text-[13px] leading-[16.25px]">{days(g).join(', ')}</span>
            <span className="text-xs text-secondary">
              {g.startTime && g.endTime ? `${g.startTime}–${g.endTime}` : ''}
            </span>
          </div>
        ),
      });
    if (visible.room)
      list.push({
        id: 'room',
        name: t('list.columns.room'),
        sortValue: (g) => g.room,
        template: (g) => <span className="text-[12px] leading-4">{g.room}</span>,
      });
    if (isAll)
      list.push({
        id: 'branch',
        name: t('list.columns.branch'),
        sortValue: (g) => g.branch,
        template: (g) => <span className="text-[12px] leading-4">{g.branch || '—'}</span>,
      });
    if (visible.activeStudentsCount)
      list.push({
        id: 'activeStudentsCount',
        name: t('list.columns.activeStudentsCount'),
        sortValue: (g) => g.activeCount,
        template: (g) => (
          <span className="inline-flex items-center gap-1.5 text-secondary">
            <Users size={14} aria-hidden="true" />
            <span
              className={
                g.activeCount
                  ? 'font-semibold text-primary tabular-nums'
                  : 'font-semibold tabular-nums'
              }
            >
              {g.activeCount}
            </span>
          </span>
        ),
      });
    if (visible.trialStudentsCount)
      list.push({
        id: 'trialStudentsCount',
        name: t('list.columns.trialStudentsCount'),
        sortValue: (g) => g.trialCount,
        template: (g) => (
          <span className="text-[12px] leading-4 text-text-info">{g.trialCount}</span>
        ),
      });
    if (visible.frozenStudentsCount)
      list.push({
        id: 'frozenStudentsCount',
        name: t('list.columns.frozenStudentsCount'),
        sortValue: (g) => g.frozenCount,
        template: (g) => (
          <span className="text-[12px] leading-4 text-secondary">{g.frozenCount}</span>
        ),
      });
    if (visible.status)
      list.push({
        id: 'status',
        name: t('list.columns.status'),
        template: (g) => (
          <Label
            theme={
              g.status === 'active' ? 'success' : g.status === 'archived' ? 'danger' : 'normal'
            }
          >
            {g.status === 'active'
              ? t('list.status.active')
              : g.status === 'archived'
                ? t('list.status.archived')
                : t('list.status.finished')}
          </Label>
        ),
      });
    if (visible.startDate)
      list.push({
        id: 'startDate',
        name: t('list.columns.startDate'),
        sortValue: (g) => g.startDate,
        template: (g) => <span className="text-[12px] leading-4">{dateText(g.startDate)}</span>,
      });
    if (visible.endDate)
      list.push({
        id: 'endDate',
        name: t('list.columns.endDate'),
        sortValue: (g) => g.endDate,
        template: (g) => <span className="text-[12px] leading-4">{dateText(g.endDate, '—')}</span>,
      });
    if (visible.price)
      list.push({
        id: 'price',
        name: t('list.columns.price'),
        sortValue: (g) => g.price,
        template: (g) => (
          <span className="text-[12px] leading-4 text-text-positive">
            {formatNumber(g.price)} UZS
          </span>
        ),
      });
    if (visible.tags && hasTags)
      list.push({
        id: 'tags',
        name: t('list.columns.tags'),
        template: (g) =>
          g.tags.length ? (
            <div className="flex flex-wrap gap-1">
              {g.tags.map((tag) => (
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
    list.push({
      id: 'action',
      name: '',
      width: 50,
      template: (g) => (
        <RowMenu
          items={[
            {
              key: 'edit',
              label: t('list.actions.edit'),
              icon: Pencil,
              onSelect: () => setFormFor({ id: g.id }),
            },
            {
              key: 'sms',
              label: t('detail.header.sms'),
              icon: Mail,
              onSelect: () => setSmsGroup(g.id),
            },
            ...(g.status === 'active'
              ? [
                  {
                    key: 'complete',
                    label: t('list.actions.complete'),
                    icon: CircleCheck,
                    onSelect: () => setCompleteTarget(g),
                  },
                ]
              : []),
            ...(g.status !== 'archived'
              ? [
                  {
                    key: 'delete',
                    label: t('list.actions.delete'),
                    icon: Archive,
                    danger: true,
                    onSelect: () => setArchiveIds([g.id]),
                  },
                ]
              : []),
          ]}
        />
      ),
    });
    return columnSettings.orderColumns(list);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- notYet/days t'ga bog'liq
  }, [visible, isAll, hasTags, branchId, page, pageSize, columnSettings.orderColumns, t]);

  const exportExcel = async () => {
    setExporting(true);
    try {
      const blob = await groupsService.exportExcel(branchId, { search: query, f: filter.raw });
      downloadBlob(`groups-${new Date().toISOString().slice(0, 10)}.xlsx`, blob);
      toast.success(t('translation:lists.exportDone'));
    } catch {
      toast.error(t('list.excel.exportError'));
    } finally {
      setExporting(false);
    }
  };

  const confirmArchive = () =>
    archive.mutate(archiveIds, {
      onSuccess: () => {
        toast.success(t('common:success'));
        setSelected((ids) => ids.filter((id) => !archiveIds.includes(id)));
        setArchiveIds(null);
      },
      onError: () => toast.error(t('common:error')),
    });

  const confirmComplete = () =>
    complete.mutate(completeTarget.id, {
      onSuccess: () => {
        toast.success(t('common:success'));
        setCompleteTarget(null);
      },
      onError: () => toast.error(t('common:error')),
    });

  return (
    <div className="flex h-full flex-col gap-4">
      <PageHead
        icon={Folders}
        title={t('list.title')}
        subtitle={`${isLoading ? '…' : noun(total)} · ${branchLabel}`}
        middle={
          <SearchBar
            barRef={searchRef}
            value={search}
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
            placeholder={t('list.searchPlaceholder')}
            filterCount={filter.count}
            filterOpen={panel.open}
            onFilterClick={panel.toggle}
          />
        }
        actions={
          <>
            <ColumnSettings settings={columnSettings} size="head" />
            <Button
              size="head"
              iconOnly
              title={t('list.excel.export')}
              aria-label={t('list.excel.export')}
              loading={exporting}
              onClick={exportExcel}
            >
              {!exporting && <Download size={16} />}
            </Button>
            <Button
              size="head"
              iconOnly
              title={t('list.excel.import')}
              aria-label={t('list.excel.import')}
              onClick={() => setImporting(true)}
            >
              <Upload size={16} />
            </Button>
            <Button variant="action" size="head" onClick={() => setFormFor({ id: null })}>
              <Plus size={16} aria-hidden="true" />
              {t('common:create')}
            </Button>
          </>
        }
      >
        <FilterBar filter={filter} schema={schema} panel={panel} total={total} noun={noun} />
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
        data={rows}
        columns={columns}
        isLoading={isLoading}
        selectedIds={selected}
        onSelectionChange={setSelected}
        getRowProps={(g) => ({ danger: g.status === 'archived' })}
        onReorder={(ordered) =>
          reorder.mutate(
            ordered.map((g, index) => ({ id: g.id, order: (page - 1) * pageSize + index })),
            { onError: () => toast.error(t('common:error')) },
          )
        }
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
            onClick: () => setBulkEdit(true),
          },
          {
            key: 'delete',
            label: t('common:batchActions.archive'),
            icon: Archive,
            variant: 'outlined-danger',
            onClick: () => setArchiveIds(selected),
          },
        ]}
      />

      <ConfirmDialog
        open={Boolean(archiveIds)}
        title={t('common:batchActions.archiveTitle')}
        message={
          archiveIds?.length === 1
            ? t('list.actions.deleteConfirmation')
            : t('common:batchActions.archiveConfirm', { count: archiveIds?.length ?? 0 })
        }
        confirmText={t('common:batchActions.archive')}
        danger
        loading={archive.isPending}
        onConfirm={confirmArchive}
        onClose={() => setArchiveIds(null)}
      />

      {smsGroup && <GroupSmsModal groupId={smsGroup} onClose={() => setSmsGroup(null)} />}
      {bulkEdit && (
        <BulkEditGroupsModal
          ids={selected}
          branchId={branchId}
          onClose={() => setBulkEdit(false)}
          onDone={() => setSelected([])}
        />
      )}
      {importing && (
        <ImportStudentsModal
          branchId={branchId}
          title={t('list.excel.import')}
          onClose={() => setImporting(false)}
          fetchTemplate={groupsService.downloadImportTemplate}
          mutation={importGroups}
        />
      )}
      {formFor &&
        (formFor.id ? (
          <EditGroupModal groupId={formFor.id} onClose={() => setFormFor(null)} />
        ) : (
          <GroupFormModal
            onClose={() => setFormFor(null)}
            onSaved={(group) =>
              navigate(branchPath(branchId, `${BRANCH_PAGES.groups}/${group.id}`))
            }
          />
        ))}

      <ConfirmDialog
        open={Boolean(completeTarget)}
        title={completeTarget?.name}
        message={t('list.actions.completeConfirmation')}
        confirmText={t('list.actions.complete')}
        loading={complete.isPending}
        onConfirm={confirmComplete}
        onClose={() => setCompleteTarget(null)}
      />
    </div>
  );
}
