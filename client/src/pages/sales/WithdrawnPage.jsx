import { Pencil, Search, UserMinus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { PageHead } from '@/components/layout/PageHead';
import { errorText } from '@/components/sales/salesUtils';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { FormModal } from '@/components/ui/FormModal';
import { Select } from '@/components/ui/Select';
import { TextArea } from '@/components/ui/TextArea';
import { TextInput } from '@/components/ui/TextInput';
import { toast } from '@/components/ui/toast';
import { useDebouncedValue } from '@/hooks/useGlobalSearch';
import { useUpdateWithdrawn, useWithdrawn } from '@/hooks/useSales';
import { formatDateDot, parseIsoDate } from '@/utils/date';
import { formatPhone } from '@/utils/phone';

const STATUS_TONE = {
  left_from_trial: 'info',
  left_from_active: 'danger',
  left_from_frozen: 'warning',
};
const STATUSES = Object.keys(STATUS_TONE);
const dot = (value) => (value ? formatDateDot(parseIsoDate(value)) : '—');

function EditModal({ row, reasons, onClose }) {
  const { t } = useTranslation('common');
  const update = useUpdateWithdrawn();
  const [reason, setReason] = useState(row.reason?.id ?? '');
  const [comment, setComment] = useState(row.comment);
  return (
    <FormModal
      size="s"
      title={`${t('withdrawnStudents.editModal.title')} · ${row.student.full_name}`}
      onClose={onClose}
      footer={
        <div className="flex justify-end">
          <Button
            variant="action"
            size="l"
            loading={update.isPending}
            onClick={() =>
              update
                .mutateAsync({ id: row.id, reason: reason || null, comment })
                .then(() => onClose())
                .catch((error) => toast.error(errorText(error)))
            }
          >
            {t('withdrawnStudents.editModal.save')}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        <FormField label={t('withdrawnStudents.table.reasonForRemoval')}>
          <Select
            size="l"
            value={reason}
            onChange={setReason}
            options={reasons.map((item) => ({ value: item.id, label: item.name }))}
          />
        </FormField>
        <FormField label={t('withdrawnStudents.table.comment')}>
          <TextArea rows={3} value={comment} onChange={(event) => setComment(event.target.value)} />
        </FormField>
      </div>
    </FormModal>
  );
}

/** Sotuv → Chiqib ketganlar (prod `sales/withdrawn`) */
export default function WithdrawnPage() {
  const { t } = useTranslation('common');
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({
    status: '',
    reason: '',
    course: '',
    group: '',
    teacher: '',
  });
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null);
  const debounced = useDebouncedValue(search.trim(), 300);
  const params = {
    search: debounced || undefined,
    page,
    ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value)),
  };
  const { data, isLoading } = useWithdrawn(params);
  const info = data?.data;
  const rows = info?.results ?? [];
  const options = info?.options ?? { courses: [], groups: [], teachers: [], reasons: [] };
  const pages = info ? Math.max(1, Math.ceil(info.count / info.page_size)) : 1;
  const setFilter = (key, value) => {
    setFilters((current) => ({ ...current, [key]: value }));
    setPage(1);
  };
  const filterSelect = (key, label, list) => (
    <span className="w-[170px]">
      <Select
        size="m"
        value={filters[key]}
        onChange={(value) => setFilter(key, value)}
        options={[{ value: '', label }, ...list]}
      />
    </span>
  );
  const head = 'px-3 py-2 text-start text-[11.5px] font-medium whitespace-nowrap text-secondary';
  const cell = 'px-3 py-2 align-top';

  return (
    <div className="flex flex-col gap-4">
      <PageHead
        icon={UserMinus}
        title={t('withdrawnStudents.title')}
        subtitle={info ? `${info.count}` : undefined}
      />
      <div className="flex flex-wrap items-center gap-2">
        <span className="w-[260px]">
          <TextInput
            size="m"
            value={search}
            startIcon={<Search size={14} />}
            placeholder={t('withdrawnStudents.filters.search')}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
          />
        </span>
        {filterSelect(
          'status',
          t('withdrawnStudents.filters.status'),
          STATUSES.map((value) => ({ value, label: t(`withdrawnStudents.status.${value}`) })),
        )}
        {filterSelect(
          'reason',
          t('withdrawnStudents.table.reasonForRemoval'),
          options.reasons.map((item) => ({ value: item.id, label: item.name })),
        )}
        {filterSelect(
          'course',
          t('withdrawnStudents.filters.course'),
          options.courses.map((item) => ({ value: item.id, label: item.name })),
        )}
        {filterSelect(
          'group',
          t('withdrawnStudents.filters.group'),
          options.groups.map((item) => ({ value: item.id, label: item.name })),
        )}
        {filterSelect(
          'teacher',
          t('withdrawnStudents.filters.teacher'),
          options.teachers.map((item) => ({ value: item.id, label: item.name })),
        )}
        {(search || Object.values(filters).some(Boolean)) && (
          <Button
            variant="flat"
            size="m"
            onClick={() => {
              setSearch('');
              setFilters({ status: '', reason: '', course: '', group: '', teacher: '' });
              setPage(1);
            }}
          >
            {t('withdrawnStudents.filters.reset')}
          </Button>
        )}
      </div>
      <div className="thin-scrollbar overflow-x-auto rounded-2xl bg-glass">
        <table className="w-full min-w-[1100px] border-collapse text-[13px]">
          <thead>
            <tr>
              {[
                'student',
                'course',
                'group',
                'teacher',
                'status',
                'reasonForRemoval',
                'comment',
                'enrolledDate',
                'leftDate',
              ].map((key) => (
                <th key={key} className={head}>
                  {t(`withdrawnStudents.table.${key}`)}
                </th>
              ))}
              <th className={head} />
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <tr>
                <td colSpan={10} className="p-6">
                  <span className="block h-24 animate-pulse rounded-xl bg-generic" />
                </td>
              </tr>
            )}
            {!isLoading && rows.length === 0 && (
              <tr>
                <td colSpan={10} className="p-8 text-center text-secondary">
                  {t('withdrawnStudents.boardEmpty')}
                </td>
              </tr>
            )}
            {rows.map((row) => (
              <tr key={row.id} className="border-t border-line hover:bg-simple-hover">
                <td className={cell}>
                  <span className="block font-medium">{row.student.full_name}</span>
                  <span className="text-[12px] text-secondary">
                    {formatPhone(row.student.phone_number)}
                  </span>
                </td>
                <td className={cell}>{row.course ?? '—'}</td>
                <td className={cell}>{row.group.name}</td>
                <td className={cell}>{row.teacher ?? '—'}</td>
                <td className={cell}>
                  <Badge tone={STATUS_TONE[row.status]}>
                    {t(`withdrawnStudents.status.${row.status}`)}
                  </Badge>
                </td>
                <td className={cell}>{row.reason?.name ?? '—'}</td>
                <td className={`${cell} max-w-[220px] text-secondary`}>{row.comment || '—'}</td>
                <td className={`${cell} whitespace-nowrap tabular-nums`}>
                  {dot(row.enrolled_date)}
                </td>
                <td className={`${cell} whitespace-nowrap tabular-nums`}>{dot(row.left_date)}</td>
                <td className={cell}>
                  <Button
                    variant="flat"
                    size="s"
                    iconOnly
                    aria-label={t('withdrawnStudents.edit')}
                    title={t('withdrawnStudents.edit')}
                    onClick={() => setEditing(row)}
                  >
                    <Pencil size={13} />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <Button size="m" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>
            ←
          </Button>
          <span className="text-[13px] text-secondary">
            {page} / {pages}
          </span>
          <Button size="m" disabled={page >= pages} onClick={() => setPage((value) => value + 1)}>
            →
          </Button>
        </div>
      )}
      {editing && (
        <EditModal row={editing} reasons={options.reasons} onClose={() => setEditing(null)} />
      )}
    </div>
  );
}
