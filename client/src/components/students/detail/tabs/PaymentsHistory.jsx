import { ChevronLeft, ChevronRight, Pencil, Printer, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ColumnSettings } from '@/components/list/ColumnSettings';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Label } from '@/components/ui/Label';
import { Spinner } from '@/components/ui/Spinner';
import { useColumnSettings } from '@/hooks/useColumnSettings';
import { useDeletePayment, useStudentPayments } from '@/hooks/useStudentDetail';
import { cn } from '@/utils/cn';
import { formatNumber } from '@/utils/number';

import { fmtDateDash, fmtDateTimeDash, KIND_THEME } from '../helpers';
import { useSubmit } from '../hooks';
import { ReceiptModal } from '../PaymentReceipt';
import { ProofCell, ProofModal } from './PaymentProofs';

const NS = ['student', 'common'];

/** Prod Qt: "#" ustuni boshida yashirin */
const INITIAL_VISIBILITY = {
  index: false,
  date: true,
  payment_method: true,
  amount: true,
  kind: true,
  group: true,
  note: true,
  proof: true,
  received_by_name: true,
  actions: true,
};

/**
 * Yozuvning tanlangan versiyasi (prod Zr): tarixda 2+ holat bo'lsa, ko'rsatilayotgan versiya
 * maydonlari jadvalda almashadi; `real` — joriy (haqiqiy) yozuv.
 */
function withVersion(row, selected) {
  const history = row.history ?? [];
  if (history.length < 2) return { ...row, real: row };
  const last = history.length - 1;
  const index = Math.min(Math.max(selected ?? last, 0), last);
  const version = history[index];
  const view = { index, total: history.length, version };
  if (index === last) return { ...row, real: row, view };
  return {
    ...row,
    real: row,
    view,
    amount: version.amount,
    signed_amount: version.signed_amount,
    kind: version.kind,
    group: version.group ?? undefined,
    group_name: version.group_name ?? undefined,
    date: version.date ?? row.date,
    payment_method_name: version.payment_method_name,
    note: version.note ?? undefined,
  };
}

/** To'lovlar tarixi (prod Aa): ustunlar sozlamasi, tahrir tarixi, kvitansiya, chek */
export function PaymentsHistory({ student, onEdit }) {
  const { t } = useTranslation(NS);
  const { data: rows = [], isLoading } = useStudentPayments(student.id);
  const remove = useDeletePayment(student.id);
  const [deleting, setDeleting] = useState(null);
  const [receiptOf, setReceiptOf] = useState(null);
  const [proofOf, setProofOf] = useState(null);
  const [versions, setVersions] = useState({});
  const removed = useSubmit(remove, {
    success: t('payment.toast.deleted'),
    onDone: () => setDeleting(null),
  });

  const columns = useMemo(
    () => [
      { id: 'index', label: '#' },
      { id: 'date', label: t('paymentsTab.columns.date') },
      { id: 'payment_method', label: t('paymentsTab.columns.method') },
      { id: 'amount', label: t('paymentsTab.columns.amount') },
      { id: 'kind', label: t('paymentsTab.columns.type') },
      { id: 'group', label: t('paymentsTab.columns.group') },
      { id: 'note', label: t('paymentsTab.columns.comment') },
      { id: 'proof', label: t('paymentsTab.proof.column') },
      { id: 'received_by_name', label: t('paymentsTab.columns.createdBy') },
      { id: 'actions', label: t('paymentsTab.columns.actions') },
    ],
    [t],
  );
  const settings = useColumnSettings({
    columns,
    initialState: INITIAL_VISIBILITY,
    storageKey: 'student-payments-columns',
  });

  const items = rows.map((row) => withVersion(row, versions[row.id]));
  // Bitta guruh bo'lsa "Guruh" ustuni keraksiz (prod)
  const groupCount = new Set(rows.map((row) => row.group).filter(Boolean)).size;
  const visible = settings
    .orderColumns(columns)
    .filter(
      (column) => settings.visibility[column.id] && (column.id !== 'group' || groupCount > 1),
    );

  const proofPayment = rows.find((row) => row.id === proofOf) ?? null;
  const reasonLabel = (version) => t(`paymentsTab.history.reason.${version.reason}`);
  const actorOf = (version) =>
    version.actor_name ||
    (version.reason === 'original' && version.received_by_name) ||
    t('paymentsTab.history.system');
  const versionTitle = (version) =>
    [
      reasonLabel(version),
      fmtDateTimeDash(version.at) || t('paymentsTab.history.unknownTime'),
      actorOf(version),
    ].join(' · ');

  const noteOf = (row) =>
    [row.refund_reason_name, row.deduction_reason_name, row.note].filter(Boolean).join(' · ');

  const renderNote = (row) => {
    const text = noteOf(row);
    const plain = text ? (
      <span title={text} className="block max-w-36 cursor-help truncate text-text-complementary">
        {text}
      </span>
    ) : (
      <span className="text-secondary">—</span>
    );
    if (!row.view) return plain;
    const { index, total, version } = row.view;
    const last = index === total - 1;
    const nav = (direction) => {
      const label = t(`paymentsTab.history.${direction}`);
      return (
        <button
          type="button"
          disabled={direction === 'prev' ? index === 0 : last}
          onClick={() =>
            setVersions((state) => ({
              ...state,
              [row.id]: index + (direction === 'prev' ? -1 : 1),
            }))
          }
          aria-label={label}
          title={label}
          className="flex h-5 w-4 shrink-0 items-center justify-center rounded-md text-secondary hover:bg-generic hover:text-primary disabled:opacity-25 disabled:hover:bg-transparent"
        >
          {direction === 'prev' ? <ChevronLeft size={12} /> : <ChevronRight size={12} />}
        </button>
      );
    };
    return (
      <div className="flex items-center gap-0.5">
        {nav('prev')}
        {last ? (
          plain
        ) : (
          <span
            title={[versionTitle(version), version.note].filter(Boolean).join('\n\n')}
            className="block max-w-36 cursor-help text-xs leading-tight whitespace-normal text-text-warning"
          >
            {versionTitle(version)}
          </span>
        )}
        {nav('next')}
      </div>
    );
  };

  const renderAuthor = (row) => {
    const real = row.real;
    const receiver = row.received_by_name || null;
    const first = real.history?.[0];
    const createdAt = (first?.reason === 'original' && first.at) || real.created_at;
    let editor = null;
    let editedAt = null;
    if (row.view) {
      if (row.view.version.reason !== 'original') {
        editor = row.view.version.actor_name || t('paymentsTab.history.system');
        editedAt = row.view.version.at;
      }
    } else if (real.updated_by_name) {
      editor = real.updated_by_name;
      editedAt = real.updated_at;
    }
    const otherEditor = editor && editor !== receiver ? editor : null;
    const time = fmtDateTimeDash(editedAt) || t('paymentsTab.history.unknownTime');
    return (
      <div className="flex flex-col leading-tight whitespace-nowrap">
        <span>{receiver || '—'}</span>
        {receiver && createdAt && (
          <span className="text-xs text-secondary tabular-nums">{fmtDateTimeDash(createdAt)}</span>
        )}
        {editor && (
          <div
            className="mt-1 flex flex-col text-text-warning"
            title={[t('paymentsTab.history.changedShort'), editor, fmtDateTimeDash(editedAt)]
              .filter(Boolean)
              .join(' · ')}
          >
            <span className="flex items-center gap-1">
              <Pencil size={11} />
              {otherEditor ? <span>{otherEditor}</span> : <span className="text-xs">{time}</span>}
            </span>
            {otherEditor && <span className="text-xs tabular-nums">{time}</span>}
          </div>
        )}
      </div>
    );
  };

  const cell = (column, row, index) => {
    switch (column.id) {
      case 'index':
        return <span className="text-xs">{index + 1}</span>;
      case 'date':
        return (
          <span className="whitespace-nowrap tabular-nums">
            {row.date ? fmtDateDash(row.date) : '—'}
          </span>
        );
      case 'payment_method':
        return (
          <span className={cn(!row.payment_method_name && 'text-secondary')}>
            {row.payment_method_name ?? '—'}
          </span>
        );
      case 'amount':
        return (
          <span
            className={cn(
              'font-semibold whitespace-nowrap tabular-nums',
              row.kind === 'deduction'
                ? 'text-secondary'
                : row.signed_amount >= 0
                  ? 'text-text-positive'
                  : 'text-text-danger',
            )}
          >
            {row.signed_amount >= 0 ? '+' : '−'}
            {formatNumber(Math.abs(row.signed_amount))}
          </span>
        );
      case 'kind':
        return (
          <Label theme={KIND_THEME[row.kind] ?? 'normal'} dot>
            {t(`paymentsTab.kind.${row.kind}`)}
          </Label>
        );
      case 'group':
        return row.group ? (
          <span className="block max-w-37.5 text-xs break-words whitespace-normal text-text-info">
            {row.group_name || '—'}
          </span>
        ) : (row.kind === 'payment' || row.kind === 'refund') && !row.view ? (
          <Label theme="warning">{t('ungrouped.badge')}</Label>
        ) : (
          <span className="text-xs">—</span>
        );
      case 'note':
        return renderNote(row);
      case 'proof':
        return (
          <ProofCell
            payment={row.real}
            studentId={student.id}
            onOpen={(payment) => setProofOf(payment.id)}
          />
        );
      case 'received_by_name':
        return renderAuthor(row);
      case 'actions':
        return (
          <span className="sh-row-actions flex items-center gap-1">
            <Button
              variant="flat"
              size="s"
              iconOnly
              title={t('paymentsTab.actions.printReceipt')}
              aria-label={t('paymentsTab.actions.printReceipt')}
              onClick={() => setReceiptOf(row.real)}
            >
              <Printer size={15} />
            </Button>
            <Button
              variant="flat"
              size="s"
              iconOnly
              title={t('paymentsTab.actions.edit')}
              aria-label={t('paymentsTab.actions.edit')}
              onClick={() => onEdit(row.real)}
            >
              <Pencil size={15} />
            </Button>
            <Button
              variant="flat"
              size="s"
              iconOnly
              title={t('paymentsTab.actions.delete')}
              aria-label={t('paymentsTab.actions.delete')}
              onClick={() => setDeleting(row.real)}
            >
              <Trash2 size={15} className="text-text-danger" />
            </Button>
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <>
      <div className="mb-2 flex items-center justify-between">
        <h3 className="m-0 text-[15px] leading-5 font-semibold">
          {t('paymentsTab.paymentHistory')}
        </h3>
        <ColumnSettings settings={settings} size="s" />
      </div>
      {isLoading ? (
        <div className="flex justify-center py-8">
          <Spinner />
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 py-16 text-[13px] text-secondary md:text-base">
          {t('paymentsTab.noPayments')}
        </div>
      ) : (
        <div className="thin-scrollbar overflow-x-auto">
          <table className="sh-table">
            <thead>
              <tr>
                {visible.map((column) => (
                  <th key={column.id}>{column.id === 'actions' ? '' : column.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {items.map((row, index) => (
                <tr key={row.id}>
                  {visible.map((column) => (
                    <td key={column.id}>{cell(column, row, index)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {receiptOf && (
        <ReceiptModal student={student} payment={receiptOf} onClose={() => setReceiptOf(null)} />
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
    </>
  );
}
