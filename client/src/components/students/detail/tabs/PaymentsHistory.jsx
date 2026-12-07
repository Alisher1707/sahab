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
import { ProofCell, ProofModal } from './PaymentProofs';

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
  const [proofOf, setProofOf] = useState(null);
  // Yangi chek yuklangach oyna yangi ma'lumot bilan ko'rinsin
  const proofPayment = rows.find((row) => row.id === proofOf) ?? null;
  const removed = useSubmit(remove, {
    success: t('payment.toast.deleted'),
    onDone: () => setDeleting(null),
  });

  const columns = [
    ['index', '#'],
    ['date', t('paymentsTab.columns.date')],
    ['method', t('paymentsTab.columns.method')],
    ['amount', t('paymentsTab.columns.amount')],
    ['type', t('paymentsTab.columns.type')],
    ['group', t('paymentsTab.columns.group')],
    ['comment', t('paymentsTab.columns.comment')],
    ['proof', t('paymentsTab.proof.column')],
    ['createdBy', t('paymentsTab.columns.createdBy')],
    ['actions', t('paymentsTab.columns.actions')],
  ];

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
          <table className="sh-table min-w-[940px]">
            <thead>
              <tr>
                {columns.map(([key, label]) => (
                  <th
                    key={key}
                    className={cn((key === 'amount' || key === 'actions') && 'text-end')}
                  >
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => {
                const amount = row.signed_amount ?? (isIncome(row) ? row.amount : -row.amount);
                const awaitingGroup =
                  !row.group && (row.kind === 'payment' || row.kind === 'refund');
                return (
                  <tr key={row.id}>
                    <td className="text-secondary tabular-nums">{index + 1}</td>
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
                    <td>
                      {row.group_name ? (
                        row.group_name
                      ) : awaitingGroup ? (
                        <Label theme="warning" size="xs">
                          {t('ungrouped.badge')}
                        </Label>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="max-w-[220px]">
                      <span className="line-clamp-2 text-secondary">
                        {[row.refund_reason_name, row.deduction_reason_name, row.note]
                          .filter(Boolean)
                          .join(' · ') || '—'}
                      </span>
                    </td>
                    <td>
                      <ProofCell
                        payment={row}
                        studentId={student.id}
                        onOpen={(payment) => setProofOf(payment.id)}
                      />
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

      {proofPayment && (
        <ProofModal
          payment={proofPayment}
          studentId={student.id}
          onClose={() => setProofOf(null)}
        />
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
