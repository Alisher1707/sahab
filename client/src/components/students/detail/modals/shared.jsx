import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { Select } from '@/components/ui/Select';
import { TextInput } from '@/components/ui/TextInput';
import { toast } from '@/components/ui/toast';
import { useCreateReason, useReasons } from '@/hooks/useStudentDetail';
import { getErrorMessage } from '@/services/api';
import { formatNumber } from '@/utils/number';

export { FormField };

/** "1 500 000" ko'rinishidagi summa maydoni. value — son yoki '' */
export function AmountInput({ value, onChange, invalid, placeholder, id, autoFocus }) {
  return (
    <TextInput
      id={id}
      size="l"
      inputMode="numeric"
      autoComplete="off"
      autoFocus={autoFocus}
      placeholder={placeholder}
      invalid={invalid}
      value={value === '' || value === null || value === undefined ? '' : formatNumber(value)}
      onChange={(event) => {
        const digits = event.target.value.replace(/\D/g, '').slice(0, 12);
        onChange(digits ? Number(digits) : '');
      }}
      endContent={<span className="pe-1 text-xs text-hint">UZS</span>}
    />
  );
}

/**
 * Sabab tanlash (qaytarish, ayirish, muzlatish, chiqarish, arxiv) — ro'yxatda yo'q bo'lsa
 * shu yerning o'zida yangisini qo'shish mumkin (prod'dagi kabi).
 */
export function ReasonSelect({ kind, value, onChange, invalid, placeholder }) {
  const { t } = useTranslation('common');
  const { data: reasons = [] } = useReasons(kind);
  const create = useCreateReason(kind);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');

  const submit = () => {
    if (!name.trim()) return;
    create.mutate(name.trim(), {
      onSuccess: (reason) => {
        onChange(reason.id);
        setName('');
        setAdding(false);
      },
      onError: (error) => toast.error(getErrorMessage(error, t('error'))),
    });
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        <Select
          value={value}
          onChange={onChange}
          invalid={invalid}
          placeholder={placeholder}
          options={reasons.map((reason) => ({ value: reason.id, label: reason.name }))}
        />
        <Button
          iconOnly
          size="l"
          onClick={() => setAdding((v) => !v)}
          aria-label={t('create')}
          title={t('create')}
        >
          <Plus size={16} />
        </Button>
      </div>
      {adding && (
        <div className="flex gap-2">
          <TextInput
            size="l"
            autoFocus
            value={name}
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                submit();
              }
            }}
          />
          <Button variant="action" size="l" loading={create.isPending} onClick={submit}>
            {t('save')}
          </Button>
        </div>
      )}
    </div>
  );
}

/** Pastki tugmalar: Bekor qilish + asosiy amal */
export function ModalFooter({ onCancel, submitText, loading, danger, disabled, form }) {
  const { t } = useTranslation('common');
  return (
    <div className="flex justify-end gap-3">
      <Button size="l" onClick={onCancel}>
        {t('cancel')}
      </Button>
      <Button
        type="submit"
        form={form}
        size="l"
        variant={danger ? 'danger' : 'action'}
        loading={loading}
        disabled={disabled}
      >
        {submitText}
      </Button>
    </div>
  );
}
