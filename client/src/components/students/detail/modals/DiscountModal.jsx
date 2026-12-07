import { BadgePercent, Tag, Trash2 } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DatePicker } from '@/components/ui/DatePicker';
import { FormModal } from '@/components/ui/FormModal';
import { Select } from '@/components/ui/Select';
import { TextInput } from '@/components/ui/TextInput';
import { TextArea } from '@/components/ui/TextArea';
import { useCreateDiscount, useDeleteDiscount } from '@/hooks/useStudentDetail';
import { useToday } from '@/hooks/useToday';
import { cn } from '@/utils/cn';
import { toIsoDate } from '@/utils/date';
import { formatNumber } from '@/utils/number';

import { fmtDate, isEnded } from '../helpers';
import { useSubmit } from '../hooks';
import { AmountInput, FormField, ModalFooter } from './shared';

const NS = ['student', 'common'];

const TYPES = [
  { value: 'percentage', icon: BadgePercent, title: 'typePercentage', desc: 'typePercentageDesc' },
  { value: 'fixed', icon: Tag, title: 'typeFixed', desc: 'typeFixedDesc' },
];

/** Talabaga guruh narxidan chegirma berish (prod discount) */
export function DiscountModal({ student, onClose }) {
  const { t } = useTranslation(NS);
  const formId = useId();
  const today = useToday();
  const members = (student.groups_data ?? []).filter((m) => !isEnded(m));
  const [groupId, setGroupId] = useState(members.length === 1 ? members[0].group : null);
  const [type, setType] = useState('percentage');
  const [value, setValue] = useState('');
  const [start, setStart] = useState(today);
  const [end, setEnd] = useState(null);
  const [comment, setComment] = useState('');
  const [errors, setErrors] = useState({});
  const [confirmDelete, setConfirmDelete] = useState(false);

  const create = useCreateDiscount(student.id);
  const remove = useDeleteDiscount(student.id);
  const done = useSubmit(create, { success: t('discount.success'), onDone: onClose });
  const removed = useSubmit(remove, {
    success: t('discount.deleteSuccess'),
    onDone: () => setConfirmDelete(false),
  });

  const member = members.find((m) => m.group === groupId);
  const existing = member?.discount;
  const price = member?.price ?? member?.course?.price ?? 0;
  const numeric = Number(value) || 0;
  const final = type === 'percentage' ? Math.round(price * (1 - numeric / 100)) : numeric;
  const discountAmount = Math.max(price - final, 0);

  const submit = (event) => {
    event.preventDefault();
    const next = {
      group: !groupId ? 'discount.validation.groupRequired' : null,
      value:
        value === ''
          ? 'discount.validation.valueRequired'
          : type === 'percentage' && (numeric <= 0 || numeric > 100)
            ? 'discount.validation.valueRange'
            : type === 'fixed' && numeric < 0
              ? 'discount.validation.valueNonNegative'
              : null,
      start: !start ? 'discount.validation.startDateRequired' : null,
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    done({
      group: groupId,
      discount_type: type,
      value: numeric,
      start_date: toIsoDate(start),
      end_date: end ? toIsoDate(end) : null,
      comment: comment.trim() || null,
    });
  };

  return (
    <FormModal
      onClose={onClose}
      title={t('discount.title')}
      footer={
        <ModalFooter
          form={formId}
          onCancel={onClose}
          loading={create.isPending}
          disabled={!members.length}
          submitText={t('discount.apply')}
        />
      }
    >
      {members.length === 0 ? (
        <p className="m-0 py-6 text-center text-[13px] text-secondary">{t('discount.noGroups')}</p>
      ) : (
        <form id={formId} noValidate onSubmit={submit} className="flex flex-col gap-4">
          <FormField label={t('discount.selectGroup')} error={errors.group && t(errors.group)}>
            <Select
              value={groupId}
              onChange={setGroupId}
              invalid={Boolean(errors.group)}
              placeholder={t('discount.selectGroup')}
              options={members.map((m) => ({
                value: m.group,
                label: `${m.group_name} · ${formatNumber(m.price ?? m.course?.price ?? 0)} UZS`,
              }))}
            />
          </FormField>

          {existing && (
            <div className="flex items-start gap-3 rounded-xl bg-tone-warning-bg px-3.5 py-3 text-[13px]">
              <div className="min-w-0 flex-1">
                <div className="font-[550]">{t('discount.existingDiscount')}</div>
                <div className="text-secondary">
                  {existing.discount_type === 'percentage'
                    ? t('discount.discountValuePercent', { value: existing.value })
                    : t('discount.discountValueFixed', { value: formatNumber(existing.value) })}
                  {' · '}
                  {fmtDate(existing.start_date)} —{' '}
                  {existing.end_date ? fmtDate(existing.end_date) : t('discount.unlimited')}
                </div>
              </div>
              <Button
                variant="flat-danger"
                size="s"
                iconOnly
                title={t('discount.deleteTitle')}
                aria-label={t('discount.deleteTitle')}
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 size={14} />
              </Button>
            </div>
          )}

          <div className="flex flex-col gap-2">
            <span className="text-[12.5px] leading-4 font-[550]">
              {t('discount.discountSettings')}
            </span>
            <div className="grid grid-cols-2 gap-2">
              {TYPES.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  aria-pressed={type === item.value}
                  onClick={() => {
                    setType(item.value);
                    setValue('');
                  }}
                  className={cn(
                    'flex flex-col items-start gap-1 rounded-xl border p-3 text-start transition-colors',
                    type === item.value
                      ? 'border-brand bg-selection'
                      : 'border-ctl-line bg-ctl hover:border-line-hover',
                  )}
                >
                  <item.icon
                    size={16}
                    className={type === item.value ? 'text-text-brand' : 'text-secondary'}
                  />
                  <span className="text-[13px] font-[550]">{t(`discount.${item.title}`)}</span>
                  <span className="text-xs text-secondary">{t(`discount.${item.desc}`)}</span>
                </button>
              ))}
            </div>
          </div>

          <FormField
            label={t(type === 'percentage' ? 'discount.percentageLabel' : 'discount.fixedLabel')}
            error={errors.value && t(errors.value)}
          >
            {type === 'percentage' ? (
              <TextInput
                size="l"
                inputMode="numeric"
                value={value}
                invalid={Boolean(errors.value)}
                placeholder={t('discount.percentagePlaceholder')}
                onChange={(event) => setValue(event.target.value.replace(/\D/g, '').slice(0, 3))}
                endContent={<span className="pe-1 text-xs text-hint">%</span>}
              />
            ) : (
              <AmountInput
                value={value}
                onChange={setValue}
                invalid={Boolean(errors.value)}
                placeholder={t('discount.fixedPlaceholder')}
              />
            )}
          </FormField>

          <div className="grid grid-cols-2 gap-3">
            <FormField label={t('discount.startDateLabel')} error={errors.start && t(errors.start)}>
              <DatePicker value={start} onChange={setStart} invalid={Boolean(errors.start)} />
            </FormField>
            <FormField label={t('discount.endDateLabel')}>
              <DatePicker value={end} onChange={setEnd} />
            </FormField>
          </div>

          <FormField label={t('discount.commentLabel')}>
            <TextArea
              rows={2}
              value={comment}
              placeholder={t('discount.commentPlaceholder')}
              onChange={(event) => setComment(event.target.value)}
            />
          </FormField>

          {member && value !== '' && (
            <dl className="sh-info sh-inset-box px-3.5 py-3">
              <div className="sh-info__row">
                <dt>{t('discount.originalPrice')}</dt>
                <dd>{formatNumber(price)} UZS</dd>
              </div>
              <div className="sh-info__row">
                <dt>
                  {t('discount.discountAmount', {
                    percent: price ? Math.round((discountAmount / price) * 100) : 0,
                  })}
                </dt>
                <dd className="!text-text-danger">−{formatNumber(discountAmount)} UZS</dd>
              </div>
              <div className="sh-info__row">
                <dt>{t('discount.finalPrice')}</dt>
                <dd className="!text-text-positive">{formatNumber(Math.max(final, 0))} UZS</dd>
              </div>
            </dl>
          )}
        </form>
      )}

      <ConfirmDialog
        open={confirmDelete}
        danger
        title={t('discount.deleteTitle')}
        confirmText={t('common:delete')}
        loading={remove.isPending}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => removed(existing.id)}
      />
    </FormModal>
  );
}
