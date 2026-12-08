import { Pencil, Percent, Plus, Search, Trash2, Wallet } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { AmountInput } from '@/components/students/detail/modals/shared';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { DatePicker } from '@/components/ui/DatePicker';
import { FormField } from '@/components/ui/FormField';
import { FormModal } from '@/components/ui/FormModal';
import { Label } from '@/components/ui/Label';
import { PlainDialog } from '@/components/ui/PlainDialog';
import { Spinner } from '@/components/ui/Spinner';
import { Switch } from '@/components/ui/Switch';
import { TextArea } from '@/components/ui/TextArea';
import { TextInput } from '@/components/ui/TextInput';
import { toast } from '@/components/ui/toast';
import {
  useCreateGroupDiscount,
  useDeleteGroupDiscount,
  useGroupDiscounts,
  useGroupStudents,
  useUpdateGroupDiscount,
} from '@/hooks/useGroupDetail';
import { useToday } from '@/hooks/useToday';
import { getErrorMessage } from '@/services/api';
import { cn } from '@/utils/cn';
import { parseIsoDate, toIsoDate } from '@/utils/date';
import { formatNumber } from '@/utils/number';
import { formatPhone } from '@/utils/phone';

import { fmtDate } from '@/components/students/detail/helpers';

const NS = ['group', 'common'];
const isPercent = (type) => type === 'percentage';
const errorText = (t) => (error) => toast.error(getErrorMessage(error, t('discounts.createError')));

/** Qiymat maydoni: foiz yoki belgilangan narx (+ "Bepul") */
function ValueField({ type, value, onChange }) {
  const { t } = useTranslation(NS);
  if (isPercent(type)) {
    return (
      <FormField label={t('discounts.percentageLabel')}>
        <TextInput
          size="l"
          inputMode="numeric"
          value={value}
          placeholder={t('discounts.percentagePlaceholder')}
          onChange={(event) => onChange(event.target.value.replace(/\D/g, '').slice(0, 3))}
        />
      </FormField>
    );
  }
  return (
    <>
      <FormField label={t('discounts.fixedLabel')}>
        <AmountInput
          value={value === '' ? '' : Number(value)}
          onChange={(next) => onChange(next === '' ? '' : String(next))}
          placeholder={t('discounts.fixedPlaceholder')}
        />
      </FormField>
      <Checkbox
        checked={value === '0'}
        onChange={(on) => onChange(on ? '0' : '')}
        label={<span className="text-[13px]">{t('discounts.freeLabel')}</span>}
      />
    </>
  );
}

/** Individual chegirma qo'shish (prod GroupAddDiscount) */
function AddDiscountModal({ group, onClose }) {
  const { t } = useTranslation(NS);
  const today = useToday();
  const { data } = useGroupStudents(group.id);
  const create = useCreateGroupDiscount();
  const [search, setSearch] = useState('');
  const [student, setStudent] = useState(null);
  const [type, setType] = useState('percentage');
  const [value, setValue] = useState('');
  const [start, setStart] = useState(today);
  const [end, setEnd] = useState(null);
  const [comment, setComment] = useState('');
  const [error, setError] = useState(null);
  const price = group.custom_price ?? group.price ?? 0;
  const needle = search.trim().toLowerCase();
  const students = (data?.students ?? []).filter(
    (s) => !needle || s.full_name.toLowerCase().includes(needle) || s.phone_number.includes(needle),
  );
  const finalPrice = isPercent(type)
    ? Math.round(price - (price * Number(value || 0)) / 100)
    : value === ''
      ? price
      : Number(value);

  const submit = () => {
    const issue = !student
      ? 'discounts.validation.studentRequired'
      : value === ''
        ? 'discounts.validation.valueRequired'
        : isPercent(type) && (Number(value) <= 0 || Number(value) > 100)
          ? 'discounts.validation.valueRange'
          : !start
            ? 'discounts.validation.startDateRequired'
            : null;
    setError(issue);
    if (issue) return;
    create.mutate(
      {
        student,
        group: group.id,
        discount_type: type,
        value: Number(value),
        start_date: toIsoDate(start),
        end_date: end ? toIsoDate(end) : null,
        comment: comment.trim() || null,
      },
      {
        onSuccess: () => {
          toast.success(t('discounts.createSuccess'));
          onClose();
        },
        onError: errorText(t),
      },
    );
  };

  return (
    <FormModal
      onClose={onClose}
      size="l"
      title={t('discounts.addIndividual')}
      footer={
        <div className="flex justify-end gap-3">
          <Button size="l" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button variant="action" size="l" loading={create.isPending} onClick={submit}>
            {t('discounts.addDiscount')}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <FormField label={t('discounts.studentSelection')}>
          <TextInput
            size="l"
            value={search}
            startIcon={<Search size={15} />}
            placeholder={t('discounts.searchPlaceholder')}
            onChange={(event) => setSearch(event.target.value)}
          />
        </FormField>
        <ul className="m-0 flex max-h-56 thin-scrollbar flex-col gap-1.5 overflow-auto p-0">
          {students.length === 0 && (
            <li className="py-3 text-center text-[13px] text-secondary">
              {t('discounts.noStudents')}
            </li>
          )}
          {students.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => setStudent(s.id)}
                className={cn(
                  'flex w-full items-center gap-3 rounded-xl border px-3 py-2 text-start transition-colors',
                  student === s.id
                    ? 'border-brand bg-selection'
                    : 'border-ctl-line bg-ctl hover:border-line-hover',
                )}
              >
                <Avatar name={s.full_name} src={s.photo} size="s" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-[550]">{s.full_name}</span>
                  <span className="block truncate text-xs text-secondary">
                    {formatPhone(s.phone_number)}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>

        <span className="text-[15px] font-semibold">{t('discounts.settings')}</span>
        <div className="grid gap-2 sm:grid-cols-2">
          {[
            [
              'percentage',
              Percent,
              'discounts.types.percentage',
              'discounts.types.percentageDescription',
            ],
            [
              'fixed_per_month',
              Wallet,
              'discounts.types.fixed_per_month',
              'discounts.types.fixedPerMonthDescription',
            ],
          ].map(([value, Icon, title, description]) => (
            <button
              key={value}
              type="button"
              aria-pressed={type === value}
              onClick={() => {
                setType(value);
                setValue('');
              }}
              className={cn(
                'flex items-center gap-2 rounded-xl border p-3 text-start transition-colors',
                type === value
                  ? 'border-brand bg-selection'
                  : 'border-ctl-line bg-ctl hover:border-line-hover',
              )}
            >
              <Icon size={16} className="shrink-0" />
              <span className="flex flex-col">
                <span className="text-[13px] font-[550]">{t(title)}</span>
                <span className="text-xs text-secondary">{t(description)}</span>
              </span>
            </button>
          ))}
        </div>
        <ValueField type={type} value={value} onChange={setValue} />
        <div className="grid grid-cols-2 gap-3">
          <FormField label={t('discounts.startDateLabel')}>
            <DatePicker value={start} onChange={setStart} />
          </FormField>
          <FormField label={t('discounts.endDateLabel')}>
            <DatePicker value={end} onChange={setEnd} />
          </FormField>
        </div>
        <FormField label={t('discounts.commentLabel')}>
          <TextArea
            rows={2}
            value={comment}
            placeholder={t('discounts.commentPlaceholder')}
            onChange={(event) => setComment(event.target.value)}
          />
        </FormField>
        {price > 0 && (
          <div className="flex flex-col gap-1 rounded-xl bg-inset p-3 text-[13px]">
            <span className="font-semibold">{t('discounts.priceCalculation')}</span>
            <div className="flex justify-between">
              <span className="text-secondary">{t('discounts.originalPrice')}</span>
              <span>{formatNumber(price)} UZS</span>
            </div>
            <div className="flex justify-between">
              <span className="text-secondary">{t('discounts.finalPrice')}</span>
              <span className="font-semibold text-text-positive">
                {formatNumber(Math.max(finalPrice, 0))} UZS
              </span>
            </div>
          </div>
        )}
        {error && <span className="text-[13px] text-text-danger">{t(error)}</span>}
      </div>
    </FormModal>
  );
}

/** Chegirmani tahrirlash (prod editTitle) */
function EditDiscountModal({ discount, onClose }) {
  const { t } = useTranslation(NS);
  const update = useUpdateGroupDiscount();
  const [value, setValue] = useState(String(discount.value));
  const [start, setStart] = useState(
    discount.start_date ? parseIsoDate(discount.start_date) : null,
  );
  const [end, setEnd] = useState(discount.end_date ? parseIsoDate(discount.end_date) : null);
  const [comment, setComment] = useState(discount.comment ?? '');
  return (
    <PlainDialog
      onClose={onClose}
      width="w-[460px]"
      title={t('discounts.editTitle')}
      subtitle={`${discount.student_name} — ${t(`discounts.types.${discount.discount_type}`)}`}
      footer={
        <>
          <Button size="l" onClick={onClose} disabled={update.isPending}>
            {t('common.cancel')}
          </Button>
          <Button
            variant="action"
            size="l"
            loading={update.isPending}
            disabled={value === ''}
            onClick={() =>
              update.mutate(
                {
                  id: discount.id,
                  value: Number(value),
                  ...(start ? { start_date: toIsoDate(start) } : {}),
                  end_date: end ? toIsoDate(end) : null,
                  comment: comment.trim() || null,
                },
                { onSuccess: onClose, onError: errorText(t) },
              )
            }
          >
            {t('common.save')}
          </Button>
        </>
      }
    >
      <ValueField type={discount.discount_type} value={value} onChange={setValue} />
      <FormField label={t('discounts.startDateLabel')}>
        <DatePicker value={start} onChange={setStart} />
      </FormField>
      <FormField label={t('discounts.endDateLabel')}>
        <DatePicker value={end} onChange={setEnd} />
      </FormField>
      <FormField label={t('discounts.commentLabel')}>
        <TextArea
          rows={2}
          value={comment}
          placeholder={t('discounts.commentPlaceholder')}
          onChange={(event) => setComment(event.target.value)}
        />
      </FormField>
    </PlainDialog>
  );
}

/** O'chirishni tasdiqlash: joriy oy chegirmasiz qayta hisoblansinmi */
function DeleteDiscountDialog({ discount, onClose }) {
  const { t } = useTranslation(NS);
  const remove = useDeleteGroupDiscount();
  const [recalculate, setRecalculate] = useState(true);
  return (
    <PlainDialog
      onClose={onClose}
      title={t('discounts.deleteTitle')}
      subtitle={discount.student_name}
      footer={
        <>
          <Button size="l" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            variant="outlined-danger"
            size="l"
            loading={remove.isPending}
            onClick={() =>
              remove.mutate(
                { id: discount.id, recalculate },
                { onSuccess: onClose, onError: errorText(t) },
              )
            }
          >
            {t('notes.delete')}
          </Button>
        </>
      }
    >
      {!discount.membership_closed && (
        <Checkbox
          checked={recalculate}
          onChange={setRecalculate}
          label={<span className="text-[13px]">{t('discounts.recalculateOnDeleteMonth')}</span>}
        />
      )}
    </PlainDialog>
  );
}

/** "Chegirmalar" tabi (prod mo) */
export function GroupDiscountsTab({ group }) {
  const { t } = useTranslation(NS);
  const { data: discounts = [], isLoading } = useGroupDiscounts(group.id);
  const update = useUpdateGroupDiscount();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);

  return (
    <div className="flex flex-col">
      <div className="mb-4 flex flex-row items-center justify-between sm:mb-6">
        <span className="text-[15px] font-semibold">{t('detail.tabs.discounts')}</span>
        <Button variant="action" size="m" onClick={() => setAdding(true)}>
          <Plus size={14} />
          {t('discounts.newDiscount')}
        </Button>
      </div>
      {isLoading ? (
        <div className="flex justify-center py-8">
          <Spinner />
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {discounts.map((discount) => (
            <div key={discount.id} className="rounded-xl bg-inset p-4">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <span className="text-[13px] font-medium">{discount.student_name}</span>
                    <Label theme={isPercent(discount.discount_type) ? 'info' : 'utility'}>
                      {isPercent(discount.discount_type)
                        ? t('discounts.discountPercent', { percent: discount.value })
                        : Number(discount.value) === 0
                          ? t('discounts.free')
                          : `${formatNumber(discount.value)} UZS`}
                    </Label>
                    <Label theme={discount.is_active ? 'success' : 'normal'}>
                      {t(discount.is_active ? 'discounts.active' : 'discounts.inactive')}
                    </Label>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-secondary">
                    {discount.start_date && (
                      <span>
                        {fmtDate(discount.start_date)}
                        {discount.end_date ? ` → ${fmtDate(discount.end_date)}` : ''}
                      </span>
                    )}
                    {discount.created_by_name && <span>{discount.created_by_name}</span>}
                  </div>
                  {discount.comment && (
                    <p className="m-0 mt-1 text-xs break-words whitespace-pre-wrap text-secondary">
                      {discount.comment}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Switch
                    checked={discount.is_active}
                    disabled={update.isPending}
                    aria-label={t('discounts.active')}
                    onChange={() =>
                      update.mutate(
                        { id: discount.id, is_active: !discount.is_active },
                        { onError: errorText(t) },
                      )
                    }
                  />
                  <Button
                    variant="flat"
                    size="s"
                    iconOnly
                    title={t('discounts.editTitle')}
                    aria-label={t('discounts.editTitle')}
                    onClick={() => setEditing(discount)}
                  >
                    <Pencil size={16} />
                  </Button>
                  <Button
                    variant="flat-danger"
                    size="s"
                    iconOnly
                    title={t('discounts.deleteTitle')}
                    aria-label={t('discounts.deleteTitle')}
                    onClick={() => setDeleting(discount)}
                  >
                    <Trash2 size={16} />
                  </Button>
                </div>
              </div>
            </div>
          ))}
          {discounts.length === 0 && (
            <div className="py-8 text-center text-[13px] text-secondary">
              {t('discounts.noDiscounts')}
            </div>
          )}
        </div>
      )}
      {adding && <AddDiscountModal group={group} onClose={() => setAdding(false)} />}
      {editing && <EditDiscountModal discount={editing} onClose={() => setEditing(null)} />}
      {deleting && <DeleteDiscountDialog discount={deleting} onClose={() => setDeleting(null)} />}
    </div>
  );
}
