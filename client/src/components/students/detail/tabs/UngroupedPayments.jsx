import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { FormField } from '@/components/ui/FormField';
import { Label } from '@/components/ui/Label';
import { Notice } from '@/components/ui/Notice';
import { PlainDialog } from '@/components/ui/PlainDialog';
import { Select } from '@/components/ui/Select';
import { Spinner } from '@/components/ui/Spinner';
import { toast } from '@/components/ui/toast';
import { useAttachPayments, useUngroupedPayments } from '@/hooks/useStudentDetail';
import { getErrorMessage } from '@/services/api';
import { formatNumber } from '@/utils/number';

import { fmtDate, signedMoney } from '../helpers';

const money = (value) => `${signedMoney(value)} UZS`;

/** Guruhsiz to'lovlarni guruhga biriktirish oynasi */
export function AttachPaymentsModal({ student, defaultGroupId, onClose }) {
  const { t } = useTranslation(['student', 'common']);
  const { data, isLoading, isError } = useUngroupedPayments(student.id);
  const attach = useAttachPayments(student.id);
  const [group, setGroup] = useState(defaultGroupId ?? null);
  const [selected, setSelected] = useState(null);
  const payments = data?.payments ?? [];
  const groups = data?.groups ?? [];
  const ids = selected ?? payments.map((payment) => payment.id);

  const toggle = (id, on) =>
    setSelected(on ? [...new Set([...ids, id])] : ids.filter((value) => value !== id));

  const submit = () => {
    if (!group || !ids.length) return;
    attach.mutate(
      { group, paymentIds: ids },
      {
        onSuccess: (result) => {
          toast.success(result?.message ?? t('common:success'));
          onClose();
        },
        onError: (error) => toast.error(getErrorMessage(error, t('common:error'))),
      },
    );
  };

  return (
    <PlainDialog
      onClose={onClose}
      width="w-[520px]"
      title={t('ungrouped.title')}
      subtitle={t('ungrouped.descriptionNamed', { name: student.full_name })}
      footer={
        <>
          <Button size="l" onClick={onClose}>
            {t('ungrouped.later')}
          </Button>
          <Button
            variant="action"
            size="l"
            loading={attach.isPending}
            disabled={!group || !ids.length}
            onClick={submit}
          >
            {t('ungrouped.attach')}
          </Button>
        </>
      }
    >
      {isLoading ? (
        <div className="flex justify-center py-6">
          <Spinner />
        </div>
      ) : isError ? (
        <p className="m-0 text-[13px] text-text-danger">{t('ungrouped.loadError')}</p>
      ) : (
        <>
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {payments.map((payment) => (
              <li
                key={payment.id}
                className="flex items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-row-hover"
              >
                <Checkbox
                  checked={ids.includes(payment.id)}
                  onChange={(on) => toggle(payment.id, on)}
                  label={
                    <span className="flex items-center gap-2 text-[13px]">
                      <Label theme={payment.kind === 'refund' ? 'danger' : 'success'} size="xs">
                        {t(`ungrouped.kind.${payment.kind === 'refund' ? 'refund' : 'payment'}`)}
                      </Label>
                      <span className="text-secondary">{fmtDate(payment.date)}</span>
                      {payment.payment_method_name && (
                        <span className="text-secondary">· {payment.payment_method_name}</span>
                      )}
                    </span>
                  }
                />
                <span className="ms-auto text-[13px] font-semibold tabular-nums">
                  {money(payment.signed_amount)}
                </span>
              </li>
            ))}
          </ul>
          {groups.length ? (
            <FormField label={t('ungrouped.group')}>
              <Select
                value={group}
                onChange={setGroup}
                placeholder={t('ungrouped.chooseGroup')}
                options={groups.map((item) => ({ value: item.id, label: item.name }))}
              />
              <span className="mt-1 text-xs text-secondary">{t('ungrouped.toGroupBalance')}</span>
            </FormField>
          ) : (
            <p className="m-0 text-[13px] text-text-warning">{t('ungrouped.noOpenGroup')}</p>
          )}
          <p className="m-0 text-xs text-secondary">{t('ungrouped.laterHint')}</p>
        </>
      )}
    </PlainDialog>
  );
}

/** Talaba sahifasidagi ogohlantirish: guruhsiz to'lovlar bor (prod pr) */
export function UngroupedPaymentsAlert({ student }) {
  const { t } = useTranslation('student');
  const { data } = useUngroupedPayments(student.id);
  const [open, setOpen] = useState(false);
  if (!data || data.count === 0) return null;
  const inGroup = data.groups.length > 0;
  const amount = `${data.total < 0 ? '−' : ''}${formatNumber(Math.abs(data.total))} UZS`;

  return (
    <>
      <Notice
        theme={inGroup ? 'warning' : 'info'}
        title={t('ungrouped.alertTitle', { n: data.count, amount })}
        message={t(inGroup ? 'ungrouped.alertInGroup' : 'ungrouped.alertNoGroup')}
        actions={
          inGroup ? (
            <Button size="m" onClick={() => setOpen(true)}>
              {t('ungrouped.attachToGroup')}
            </Button>
          ) : undefined
        }
      />
      {open && (
        <AttachPaymentsModal
          student={student}
          defaultGroupId={data.groups[0]?.id}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
