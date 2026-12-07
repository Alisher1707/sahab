import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';
import { DatePicker } from '@/components/ui/DatePicker';
import { FormModal } from '@/components/ui/FormModal';
import { Notice } from '@/components/ui/Notice';
import { Select } from '@/components/ui/Select';
import { TextArea } from '@/components/ui/TextArea';
import { TextInput } from '@/components/ui/TextInput';
import {
  useCreateDebt,
  useCreateDeduction,
  useCreatePayment,
  usePaymentMethods,
  useStudentPayments,
  useStudentSearch,
  useTransferToGroup,
  useTransferToStudent,
  useUpdatePayment,
} from '@/hooks/useStudentDetail';
import { useToday } from '@/hooks/useToday';
import { cn } from '@/utils/cn';
import { parseIsoDate, toIsoDate } from '@/utils/date';
import { formatNumber } from '@/utils/number';
import { formatPhone } from '@/utils/phone';

import { fmtDate, groupOptions, signedMoney } from '../helpers';
import { useSubmit } from '../hooks';
import { AmountInput, FormField, ModalFooter, ReasonSelect } from './shared';

const NS = ['student', 'common'];

/** Bitta faol guruh bo'lsa — u oldindan tanlanadi */
const defaultGroup = (student) => {
  const options = (student.groups_data ?? []).filter((m) => m.is_active);
  return options.length === 1 ? options[0].group : null;
};

const groupBalance = (student, groupId) =>
  (student.groups_data ?? []).find((m) => m.group === groupId)?.balance ?? null;

function GroupBalanceHint({ student, group }) {
  const { t } = useTranslation(NS);
  const balance = groupBalance(student, group);
  if (balance === null) return null;
  return (
    <span className="mt-1 text-xs text-secondary">
      {t('payment.groupBalanceHint')}:{' '}
      <b className={cn(balance < 0 ? 'text-text-danger' : balance > 0 && 'text-text-positive')}>
        {signedMoney(balance)} UZS
      </b>
    </span>
  );
}

/** To'lov qabul qilish yoki mavjud to'lovni tahrirlash (prod Ac / editPayment) */
export function PaymentModal({ student, payment, onClose }) {
  const { t } = useTranslation(NS);
  const formId = useId();
  const today = useToday();
  const { data: methods = [] } = usePaymentMethods();
  const create = useCreatePayment(student.id);
  const update = useUpdatePayment(student.id);
  const editing = Boolean(payment);
  const groups = groupOptions(student.groups_data ?? [], t);

  const [group, setGroup] = useState(editing ? payment.group : defaultGroup(student));
  const [method, setMethod] = useState(editing ? payment.payment_method : null);
  const [amount, setAmount] = useState(editing ? payment.amount : '');
  const [date, setDate] = useState(editing ? parseIsoDate(payment.date) : today);
  const [note, setNote] = useState(editing ? (payment.note ?? '') : '');
  const [errors, setErrors] = useState({});

  const done = useSubmit(editing ? update : create, {
    success: t(editing ? 'payment.toast.updated' : 'payment.toast.created'),
    onDone: onClose,
  });

  const debt = groupBalance(student, group) ?? student.balance ?? 0;

  const submit = (event) => {
    event.preventDefault();
    const next = {
      group: groups.length && !group ? 'payment.validation.groupRequired' : null,
      method: !method ? 'payment.validation.methodRequired' : null,
      amount: !amount ? 'payment.validation.amountRequired' : null,
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    const payload = {
      amount,
      group: group || null,
      payment_method: method,
      date: date ? toIsoDate(date) : undefined,
      note: note.trim() || null,
    };
    done(editing ? { paymentId: payment.id, ...payload } : { kind: 'payment', ...payload });
  };

  return (
    <FormModal
      onClose={onClose}
      title={t(editing ? 'paymentsTab.editPayment' : 'payment.title')}
      footer={
        <ModalFooter
          form={formId}
          onCancel={onClose}
          loading={create.isPending || update.isPending}
          submitText={t(editing ? 'paymentsTab.savePayment' : 'payment.process')}
        />
      }
    >
      <form id={formId} noValidate onSubmit={submit} className="flex flex-col gap-4">
        {groups.length > 0 && (
          <FormField label={t('payment.selectGroup')} error={errors.group && t(errors.group)}>
            <Select
              value={group}
              onChange={setGroup}
              options={groups}
              placeholder={t('payment.chooseGroup')}
              invalid={Boolean(errors.group)}
            />
            <GroupBalanceHint student={student} group={group} />
          </FormField>
        )}
        <FormField label={t('payment.paymentMethod')} error={errors.method && t(errors.method)}>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {methods.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setMethod(item.id)}
                aria-pressed={method === item.id}
                className={cn(
                  'h-9 truncate rounded-xl border px-3 text-[13px] transition-colors',
                  method === item.id
                    ? 'border-brand bg-selection font-[550] text-text-brand'
                    : 'border-ctl-line bg-ctl text-primary hover:border-line-hover',
                  errors.method && method !== item.id && 'border-danger',
                )}
              >
                {item.name}
              </button>
            ))}
          </div>
        </FormField>
        <FormField label={t('payment.amount')} error={errors.amount && t(errors.amount)}>
          <div className="flex gap-2">
            <AmountInput
              value={amount}
              onChange={setAmount}
              placeholder={t('payment.enterAmount')}
              invalid={Boolean(errors.amount)}
            />
            {!editing && debt < 0 && (
              <Button
                size="l"
                onClick={() => setAmount(Math.abs(debt))}
                title={t('payment.fullAmount')}
              >
                {t('payment.full')}
              </Button>
            )}
          </div>
        </FormField>
        <FormField label={t('payment.paymentDate')}>
          <DatePicker value={date} onChange={setDate} />
        </FormField>
        <FormField label={t('payment.note')}>
          <TextArea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder={t('payment.addNote')}
          />
        </FormField>
      </form>
    </FormModal>
  );
}

/** To'lovni qaytarish (prod paymentReturn) */
export function RefundModal({ student, onClose }) {
  const { t } = useTranslation(NS);
  const formId = useId();
  const today = useToday();
  const { data: methods = [] } = usePaymentMethods();
  const create = useCreatePayment(student.id);
  const groups = groupOptions(student.groups_data ?? [], t);
  const [group, setGroup] = useState(defaultGroup(student));
  const [method, setMethod] = useState(null);
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState(null);
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState({});
  const done = useSubmit(create, { success: t('payment.toast.returned'), onDone: onClose });

  const submit = (event) => {
    event.preventDefault();
    const next = {
      group: groups.length && !group ? 'payment.validation.groupRequired' : null,
      method: !method ? 'payment.validation.methodRequired' : null,
      amount: !amount ? 'payment.validation.amountRequired' : null,
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    done({
      kind: 'refund',
      amount,
      group: group || null,
      payment_method: method,
      refund_reason: reason,
      date: toIsoDate(today),
      note: note.trim() || null,
    });
  };

  return (
    <FormModal
      onClose={onClose}
      title={t('paymentReturn.title')}
      footer={
        <ModalFooter
          form={formId}
          onCancel={onClose}
          danger
          loading={create.isPending}
          submitText={t('paymentReturn.process')}
        />
      }
    >
      <form id={formId} noValidate onSubmit={submit} className="flex flex-col gap-4">
        <Notice theme="warning" message={t('paymentReturn.warning')} />
        <FormField label={t('paymentReturn.studentLabel')}>
          <TextInput size="l" value={student.full_name} readOnly />
        </FormField>
        {groups.length > 0 && (
          <FormField label={t('paymentReturn.selectGroup')} error={errors.group && t(errors.group)}>
            <Select
              value={group}
              onChange={setGroup}
              options={groups}
              placeholder={t('paymentReturn.chooseGroup')}
              invalid={Boolean(errors.group)}
            />
            <GroupBalanceHint student={student} group={group} />
          </FormField>
        )}
        <FormField label={t('payment.paymentMethod')} error={errors.method && t(errors.method)}>
          <Select
            value={method}
            onChange={setMethod}
            options={methods.map((m) => ({ value: m.id, label: m.name }))}
            placeholder={t('payment.paymentMethod')}
            invalid={Boolean(errors.method)}
          />
        </FormField>
        <FormField label={t('paymentReturn.amount')} error={errors.amount && t(errors.amount)}>
          <AmountInput
            value={amount}
            onChange={setAmount}
            placeholder={t('paymentReturn.enterAmount')}
            invalid={Boolean(errors.amount)}
          />
        </FormField>
        <FormField label={t('paymentReturn.refundReason')}>
          <ReasonSelect
            kind="refund"
            value={reason}
            onChange={setReason}
            placeholder={t('paymentReturn.refundReasonPlaceholder')}
          />
        </FormField>
        <FormField label={t('paymentReturn.reason')}>
          <TextArea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder={t('paymentReturn.reasonPlaceholder')}
          />
        </FormField>
      </form>
    </FormModal>
  );
}

/** Qo'lda qarz yozish (prod debt) */
export function DebtModal({ student, onClose }) {
  const { t } = useTranslation(NS);
  const formId = useId();
  const today = useToday();
  const create = useCreateDebt(student.id);
  const groups = groupOptions(student.groups_data ?? [], t);
  const [group, setGroup] = useState(defaultGroup(student));
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(today);
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState({});
  const done = useSubmit(create, { onDone: onClose });

  const submit = (event) => {
    event.preventDefault();
    const next = {
      amount: !amount ? 'payment.validation.amountRequired' : null,
      note: !note.trim() ? 'debt.validation.noteRequired' : null,
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    done({
      amount,
      group: group || null,
      date: date ? toIsoDate(date) : undefined,
      note: note.trim(),
    });
  };

  return (
    <FormModal
      onClose={onClose}
      title={t('debt.title')}
      footer={
        <ModalFooter
          form={formId}
          onCancel={onClose}
          danger
          loading={create.isPending}
          submitText={t('debt.submit')}
        />
      }
    >
      <form id={formId} noValidate onSubmit={submit} className="flex flex-col gap-4">
        {groups.length > 0 && (
          <FormField label={t('payment.selectGroup')}>
            <Select
              value={group}
              onChange={setGroup}
              options={groups}
              placeholder={t('payment.chooseGroup')}
            />
          </FormField>
        )}
        <FormField label={t('payment.amount')} error={errors.amount && t(errors.amount)}>
          <AmountInput
            value={amount}
            onChange={setAmount}
            placeholder={t('payment.enterAmount')}
            invalid={Boolean(errors.amount)}
          />
        </FormField>
        <FormField label={t('debt.entryDate')}>
          <DatePicker value={date} onChange={setDate} />
        </FormField>
        <FormField label={t('debt.note')} error={errors.note && t(errors.note)}>
          <TextArea
            value={note}
            invalid={Boolean(errors.note)}
            onChange={(event) => setNote(event.target.value)}
            placeholder={t('debt.notePlaceholder')}
          />
        </FormField>
      </form>
    </FormModal>
  );
}

/** Oylik to'lovdan ayirib berish (prod deduction) */
export function DeductionModal({ student, onClose }) {
  const { t } = useTranslation(NS);
  const formId = useId();
  const create = useCreateDeduction(student.id);
  const groups = groupOptions(student.groups_data ?? [], t);
  const [group, setGroup] = useState(defaultGroup(student));
  const [reason, setReason] = useState(null);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState({});
  const done = useSubmit(create, { success: t('deduction.successMessage'), onDone: onClose });

  const submit = (event) => {
    event.preventDefault();
    const next = {
      reason: !reason ? 'deduction.validation.reasonRequired' : null,
      amount: !amount ? 'payment.validation.amountRequired' : null,
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    done({ amount, group: group || null, deduction_reason: reason, note: note.trim() || null });
  };

  return (
    <FormModal
      onClose={onClose}
      title={t('deduction.title')}
      footer={
        <ModalFooter
          form={formId}
          onCancel={onClose}
          loading={create.isPending}
          submitText={t('deduction.submit')}
        />
      }
    >
      <form id={formId} noValidate onSubmit={submit} className="flex flex-col gap-4">
        <p className="m-0 text-[13px] leading-[18px] text-secondary">
          {t('deduction.description')}
        </p>
        {groups.length > 0 && (
          <FormField label={t('payment.selectGroup')}>
            <Select
              value={group}
              onChange={setGroup}
              options={groups}
              placeholder={t('payment.chooseGroup')}
            />
          </FormField>
        )}
        <FormField label={t('deduction.reasonLabel')} error={errors.reason && t(errors.reason)}>
          <ReasonSelect
            kind="deduction"
            value={reason}
            onChange={setReason}
            invalid={Boolean(errors.reason)}
            placeholder={t('deduction.reasonPlaceholder')}
          />
        </FormField>
        <FormField label={t('deduction.amountLabel')} error={errors.amount && t(errors.amount)}>
          <AmountInput
            value={amount}
            onChange={setAmount}
            placeholder={t('deduction.amountPlaceholder')}
            invalid={Boolean(errors.amount)}
          />
        </FormField>
        <FormField label={t('deduction.noteLabel')}>
          <TextArea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder={t('deduction.notePlaceholder')}
          />
        </FormField>
      </form>
    </FormModal>
  );
}

/** To'lovni (yoki bir qismini) boshqa guruhga o'tkazish (prod transferToGroup) */
export function TransferToGroupModal({ student, onClose }) {
  const { t } = useTranslation(NS);
  const formId = useId();
  const { data: payments = [] } = useStudentPayments(student.id, 'payment');
  const transfer = useTransferToGroup(student.id);
  const [paymentId, setPaymentId] = useState(null);
  const [toGroup, setToGroup] = useState(null);
  const [amount, setAmount] = useState('');
  const [errors, setErrors] = useState({});
  const done = useSubmit(transfer, { onDone: onClose });

  const payment = payments.find((p) => p.id === paymentId);
  const targets = groupOptions(student.groups_data ?? [], t).filter(
    (option) => option.value !== payment?.group,
  );

  const submit = (event) => {
    event.preventDefault();
    const next = {
      payment: !paymentId ? 'transferToGroup.validation.paymentRequired' : null,
      group: !toGroup ? 'payment.validation.groupRequired' : null,
      amount: !amount
        ? 'payment.validation.amountRequired'
        : payment && amount > payment.amount
          ? 'transferToGroup.validation.exceedsPayment'
          : null,
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    done({ paymentId, to_group: toGroup, amount });
  };

  return (
    <FormModal
      onClose={onClose}
      title={t('transferToGroup.title')}
      footer={
        <ModalFooter
          form={formId}
          onCancel={onClose}
          loading={transfer.isPending}
          submitText={t('transferToGroup.submit')}
        />
      }
    >
      <form id={formId} noValidate onSubmit={submit} className="flex flex-col gap-4">
        <p className="m-0 text-[13px] leading-[18px] text-secondary">{t('transferToGroup.hint')}</p>
        <FormField label={t('transferToGroup.payment')} error={errors.payment && t(errors.payment)}>
          <Select
            value={paymentId}
            onChange={(id) => {
              setPaymentId(id);
              setAmount(payments.find((p) => p.id === id)?.amount ?? '');
            }}
            invalid={Boolean(errors.payment)}
            placeholder={t('transferToGroup.choosePayment')}
            emptyText={t('transferToGroup.noPayments')}
            options={payments.map((p) => ({
              value: p.id,
              label: `${fmtDate(p.date)} · ${formatNumber(p.amount)} UZS${p.group_name ? ` · ${p.group_name}` : ''}`,
            }))}
          />
          {payment && (
            <span className="mt-1 text-xs text-secondary">
              {t('transferToGroup.paymentInfo', {
                amount: formatNumber(payment.amount),
                group: payment.group_name || '—',
              })}
            </span>
          )}
        </FormField>
        <FormField label={t('transferToGroup.toGroup')} error={errors.group && t(errors.group)}>
          <Select
            value={toGroup}
            onChange={setToGroup}
            options={targets}
            invalid={Boolean(errors.group)}
            placeholder={t('payment.chooseGroup')}
          />
        </FormField>
        <FormField label={t('transferToGroup.amount')} error={errors.amount && t(errors.amount)}>
          <AmountInput
            value={amount}
            onChange={setAmount}
            placeholder={t('transferToGroup.enterAmount')}
            invalid={Boolean(errors.amount)}
          />
        </FormField>
      </form>
    </FormModal>
  );
}

/** Balansdan boshqa talabaga pul o'tkazish (prod transferToStudent) */
export function TransferToStudentModal({ student, onClose }) {
  const { t } = useTranslation(NS);
  const formId = useId();
  const transfer = useTransferToStudent(student.id);
  const [search, setSearch] = useState('');
  const [target, setTarget] = useState(null);
  const [fromGroup, setFromGroup] = useState(defaultGroup(student));
  const [toGroup, setToGroup] = useState(null);
  const [amount, setAmount] = useState('');
  const [errors, setErrors] = useState({});
  const { data: found = [], isFetching } = useStudentSearch(
    search.trim(),
    search.trim().length >= 2,
  );
  const done = useSubmit(transfer, { onDone: onClose });

  const noGroup = { value: '', label: t('transferToStudent.noGroup') };
  const fromOptions = [noGroup, ...groupOptions(student.groups_data ?? [], t)];
  const toOptions = target ? [noGroup, ...groupOptions(target.groups_data ?? [], t)] : [noGroup];

  const submit = (event) => {
    event.preventDefault();
    const next = {
      target: !target ? 'transferToStudent.validation.toStudentRequired' : null,
      amount: !amount ? 'payment.validation.amountRequired' : null,
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    done({
      to_student: target.id,
      from_group: fromGroup || null,
      to_group: toGroup || null,
      amount,
    });
  };

  return (
    <FormModal
      onClose={onClose}
      title={t('transferToStudent.title')}
      footer={
        <ModalFooter
          form={formId}
          onCancel={onClose}
          loading={transfer.isPending}
          submitText={t('transferToStudent.submit')}
        />
      }
    >
      <form id={formId} noValidate onSubmit={submit} className="flex flex-col gap-4">
        <FormField
          label={t('transferToStudent.toStudent')}
          error={errors.target && t(errors.target)}
        >
          {target ? (
            <div className="sh-inset-box flex items-center gap-2 px-3 py-2">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-[550]">{target.full_name}</span>
                <span className="text-xs text-secondary">{formatPhone(target.phone_number)}</span>
              </span>
              <Button
                size="s"
                variant="flat"
                onClick={() => {
                  setTarget(null);
                  setToGroup(null);
                }}
              >
                {t('common:edit')}
              </Button>
            </div>
          ) : (
            <div className="flex flex-col gap-1">
              <TextInput
                size="l"
                autoFocus
                value={search}
                invalid={Boolean(errors.target)}
                placeholder={t('transferToStudent.searchStudent')}
                onChange={(event) => setSearch(event.target.value)}
              />
              {search.trim().length >= 2 && (
                <ul className="m-0 max-h-56 thin-scrollbar overflow-auto rounded-xl border border-line p-1">
                  {found
                    .filter((item) => item.id !== student.id)
                    .map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => setTarget(item)}
                          className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-start text-[13px] hover:bg-hover"
                        >
                          <span className="truncate">{item.full_name}</span>
                          <span className="shrink-0 text-xs text-secondary">
                            {formatPhone(item.phone_number)}
                          </span>
                        </button>
                      </li>
                    ))}
                  {!isFetching && found.length === 0 && (
                    <li className="px-2.5 py-1.5 text-[13px] text-hint">—</li>
                  )}
                </ul>
              )}
            </div>
          )}
        </FormField>
        <FormField label={t('transferToStudent.fromGroup')}>
          <Select value={fromGroup ?? ''} onChange={setFromGroup} options={fromOptions} />
          <GroupBalanceHint student={student} group={fromGroup} />
        </FormField>
        <FormField label={t('transferToStudent.toGroup')}>
          <Select value={toGroup ?? ''} onChange={setToGroup} options={toOptions} />
        </FormField>
        <FormField label={t('transferToStudent.amount')} error={errors.amount && t(errors.amount)}>
          <AmountInput
            value={amount}
            onChange={setAmount}
            placeholder={t('transferToStudent.enterAmount')}
            invalid={Boolean(errors.amount)}
          />
        </FormField>
      </form>
    </FormModal>
  );
}
