import { Info } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ActivationChargeNote } from '@/components/students/ActivationChargeNote';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { DatePicker } from '@/components/ui/DatePicker';
import { FormField } from '@/components/ui/FormField';
import { Label } from '@/components/ui/Label';
import { PlainDialog } from '@/components/ui/PlainDialog';
import { Spinner } from '@/components/ui/Spinner';
import { toast } from '@/components/ui/toast';
import { useBulkActivate, useBulkActivatePreview } from '@/hooks/useStudents';
import { getErrorMessage } from '@/services/api';
import { cn } from '@/utils/cn';
import { toIsoDate } from '@/utils/date';
import { formatNumber } from '@/utils/number';

/** Har talaba uchun belgilangan guruhlar bo'yicha jami va balans (prod: wn) */
function summarize(students, checked) {
  return students
    .map((student) => {
      let balance = student.current_balance;
      const rows = student.rows.map((row) => {
        const on = checked.has(row.student_group_id);
        if (on) balance -= row.total;
        return { ...row, checked: on, balance_after: balance };
      });
      const picked = rows.filter((row) => row.checked);
      return {
        ...student,
        rows,
        total: picked.reduce((sum, row) => sum + row.total, 0),
        balance_after: balance,
        selectedCount: picked.length,
      };
    })
    .filter((student) => student.rows.length > 0);
}

/** Tanlanganlarni faollashtirish: sinovdagi guruhlar, yechuvlar va balans (prod bulkActivate) */
export function BulkActivateModal({ ids, onClose, onDone }) {
  const { t } = useTranslation(['student', 'common']);
  const [date, setDate] = useState(null);
  const activeFrom = date ? toIsoDate(date) : undefined;
  const { data, isFetching } = useBulkActivatePreview(ids, activeFrom, true);
  const activate = useBulkActivate();
  const [manual, setManual] = useState(null);

  const allIds = useMemo(
    () => new Set((data?.students ?? []).flatMap((s) => s.rows.map((r) => r.student_group_id))),
    [data],
  );
  const checked = manual ?? allIds;
  const students = useMemo(() => (data ? summarize(data.students, checked) : []), [data, checked]);
  const total = students.reduce((sum, s) => sum + s.total, 0);
  const count = students.reduce((sum, s) => sum + s.selectedCount, 0);
  const lessons = students.reduce(
    (sum, s) => sum + s.rows.reduce((acc, row) => acc + (row.checked ? row.lessons : 0), 0),
    0,
  );
  const withSelection = students.filter((s) => s.selectedCount > 0).length;
  const skipped = (data?.skipped ?? []).filter((s) => s.reason === 'no_trial_group');

  const toggle = (rowIds, on) =>
    setManual(() => {
      const next = new Set(checked);
      rowIds.forEach((id) => (on ? next.add(id) : next.delete(id)));
      return next;
    });

  const submit = () =>
    activate.mutate(
      { studentGroupIds: [...checked], activeFrom },
      {
        onSuccess: (result) => {
          const failed = result?.data?.failed ?? [];
          if (failed.length) toast.error(failed.map((f) => f.student_name).join(', '));
          else toast.success(result?.message ?? t('common:success'));
          onDone?.();
          onClose();
        },
        onError: (error) => toast.error(getErrorMessage(error, t('common:error'))),
      },
    );

  return (
    <PlainDialog
      onClose={onClose}
      width="w-[560px]"
      title={t('studentsList.bulkActivate.title')}
      subtitle={t('studentsList.bulkActivate.subtitle', { count })}
      footer={
        <>
          <Button size="l" onClick={onClose}>
            {t('common:cancel')}
          </Button>
          <Button
            variant="outlined-action"
            size="l"
            loading={activate.isPending}
            disabled={!count}
            onClick={submit}
          >
            {t('studentsList.bulkActivate.confirm', { count })}
          </Button>
        </>
      }
    >
      <FormField label={t('studentsList.bulkActivate.activeFrom')}>
        <DatePicker value={date} onChange={setDate} />
      </FormField>
      {data && (
        <ActivationChargeNote
          note={{ has_charges: count > 0, lessons, amount: total, charge_on: data.charge_on }}
          loading={isFetching}
          students={withSelection}
        />
      )}
      {isFetching && !data ? (
        <div className="flex justify-center py-8">
          <Spinner />
        </div>
      ) : (
        <div className={cn('flex flex-col gap-3 transition-opacity', isFetching && 'opacity-50')}>
          {students.map((student) => (
            <div key={student.student_id} className="flex flex-col gap-2 rounded-xl bg-inset p-3">
              <div className="flex items-center justify-between gap-2">
                <Checkbox
                  checked={student.selectedCount === student.rows.length}
                  indeterminate={
                    student.selectedCount > 0 && student.selectedCount < student.rows.length
                  }
                  onChange={(on) =>
                    toggle(
                      student.rows.map((row) => row.student_group_id),
                      on,
                    )
                  }
                  label={<span className="text-[13px] font-semibold">{student.student_name}</span>}
                />
                {student.multi_group && (
                  <Label theme="warning" size="xs">
                    {t('studentsList.bulkActivate.multiGroup', { count: student.rows.length })}
                  </Label>
                )}
              </div>
              {student.rows.map((row) => (
                <div
                  key={row.student_group_id}
                  className="flex items-center justify-between gap-3 ps-6"
                >
                  <Checkbox
                    checked={row.checked}
                    onChange={(on) => toggle([row.student_group_id], on)}
                    label={
                      <span
                        className={cn(
                          'text-[13px]',
                          row.checked ? 'text-primary' : 'text-secondary',
                        )}
                      >
                        {row.group_name}
                      </span>
                    }
                  />
                  <span
                    className={cn(
                      'text-[13px] whitespace-nowrap',
                      row.checked ? 'text-primary' : 'text-secondary',
                    )}
                  >
                    {formatNumber(row.total)} UZS
                  </span>
                </div>
              ))}
              {student.selectedCount > 0 && (
                <div className="flex items-center justify-between gap-3 border-t border-line pt-2 text-xs">
                  <span className="text-secondary">{t('studentsList.bulkActivate.balance')}</span>
                  <span
                    className={cn(
                      'whitespace-nowrap',
                      student.balance_after < 0 ? 'text-text-danger' : 'text-primary',
                    )}
                  >
                    {formatNumber(student.current_balance)} → {formatNumber(student.balance_after)}{' '}
                    UZS
                  </span>
                </div>
              )}
            </div>
          ))}
          {!students.length && (
            <p className="m-0 text-[13px] text-secondary">
              {t('studentsList.bulkActivate.nothingToActivate')}
            </p>
          )}
        </div>
      )}
      {skipped.length > 0 && (
        <div className="flex items-start gap-2 text-xs text-secondary">
          <Info size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
          {t('studentsList.bulkActivate.skippedNoTrial', { count: skipped.length })}
        </div>
      )}
      <div className="flex items-center justify-between gap-3 border-t border-line pt-3 text-[13px] font-semibold">
        <span>{t('studentsList.bulkActivate.grandTotal')}</span>
        <span className="whitespace-nowrap">{formatNumber(total)} UZS</span>
      </div>
    </PlainDialog>
  );
}
