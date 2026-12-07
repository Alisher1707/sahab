import { Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Label } from '@/components/ui/Label';
import { SectionCard } from '@/components/ui/SectionCard';
import { Spinner } from '@/components/ui/Spinner';
import { useDeletePayment, useStudentPayments } from '@/hooks/useStudentDetail';
import { cn } from '@/utils/cn';

import { fmtDate, KIND_THEME, signedMoney } from '../helpers';
import { useSubmit } from '../hooks';

const NS = ['student', 'common'];

/** Daromad yo'nalishidagi yozuvlar (balansni oshiradi) */
const isIncome = (row) =>
  row.kind === 'payment' || (row.kind === 'transfer' && row.direction === 'in');

/** To'lovlar tarixi jadvali (prod paymentsTab.paymentHistory) */
export function PaymentsHistory({ student, onEdit }) {
  const { t } = useTranslation(NS);
  const { data: rows = [], isLoading } = useStudentPayments(student.id);
  const remove = useDeletePayment(student.id);
  const [deleting, setDeleting] = useState(null);
  const removed = useSubmit(remove, {
    success: t('payment.toast.deleted'),
    onDone: () => setDeleting(null),
  });

  const columns = ['date', 'method', 'amount', 'type', 'group', 'comment', 'createdBy', 'actions'];

  return (
    <SectionCard title={t('paymentsTab.paymentHistory')} count={rows.length} flush>
      {isLoading ? (
        <div className="flex justify-center py-8">
          <Spinner />
        </div>
      ) : rows.length === 0 ? (
        <p className="m-0 py-8 text-center text-[13px] text-secondary">
          {t('paymentsTab.noPayments')}
        </p>
      ) : (
        <div className="thin-scrollbar overflow-x-auto">
          <table className="sh-table min-w-[860px]">
            <thead>
              <tr>
                {columns.map((key) => (
                  <th
                    key={key}
                    className={cn((key === 'amount' || key === 'actions') && 'text-end')}
                  >
                    {t(`paymentsTab.columns.${key}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const amount = row.signed_amount ?? (isIncome(row) ? row.amount : -row.amount);
                return (
                  <tr key={row.id}>
                    <td className="whitespace-nowrap">{fmtDate(row.date)}</td>
                    <td>{row.payment_method_name || '—'}</td>
                    <td
                      className={cn(
                        'text-end font-[550] whitespace-nowrap',
                        amount > 0 ? 'text-text-positive' : amount < 0 && 'text-text-danger',
                      )}
                    >
                      {signedMoney(amount)}
                    </td>
                    <td>
                      <Label theme={KIND_THEME[row.kind] ?? 'normal'} size="xs">
                        {t(`paymentsTab.kind.${row.kind}`)}
                      </Label>
                    </td>
                    <td>{row.group_name || '—'}</td>
                    <td className="max-w-[220px]">
                      <span className="line-clamp-2 text-secondary">
                        {[row.refund_reason_name, row.deduction_reason_name, row.note]
                          .filter(Boolean)
                          .join(' · ') || '—'}
                      </span>
                    </td>
                    <td className="whitespace-nowrap text-secondary">
                      {row.received_by_name || t('paymentsTab.history.system')}
                    </td>
                    <td className="text-end">
                      {row.kind !== 'charge' && (
                        <span className="sh-row-actions inline-flex gap-1">
                          {row.kind === 'payment' && (
                            <Button
                              variant="flat"
                              size="s"
                              iconOnly
                              title={t('paymentsTab.actions.edit')}
                              aria-label={t('paymentsTab.actions.edit')}
                              onClick={() => onEdit(row)}
                            >
                              <Pencil size={14} />
                            </Button>
                          )}
                          <Button
                            variant="flat-danger"
                            size="s"
                            iconOnly
                            title={t('paymentsTab.actions.delete')}
                            aria-label={t('paymentsTab.actions.delete')}
                            onClick={() => setDeleting(row)}
                          >
                            <Trash2 size={14} />
                          </Button>
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleting)}
        danger
        title={t('paymentsTab.deleteConfirm.title')}
        message={t('paymentsTab.deleteConfirm.message')}
        confirmText={t('paymentsTab.deleteConfirm.confirm')}
        loading={remove.isPending}
        onClose={() => setDeleting(null)}
        onConfirm={() => removed(deleting.id)}
      />
    </SectionCard>
  );
}
