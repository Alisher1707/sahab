import { Info } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { cn } from '@/utils/cn';
import { formatNumber } from '@/utils/number';

const dmy = (iso) =>
  iso ? `${iso.slice(8, 10)}-${iso.slice(5, 7)}-${iso.slice(0, 4)}` : undefined;

/**
 * Faollashtirishda qancha yechilishi (prod ActivationChargeNote):
 * note = { has_charges, lessons, amount, charge_on }, students — ommaviy bo'lsa soni.
 */
export function ActivationChargeNote({ note, loading = false, students, className }) {
  const { t } = useTranslation('common');
  if (!note && !loading) return null;
  const date = dmy(note?.charge_on);
  const params = {
    students,
    lessons: note?.lessons,
    amount: formatNumber(note?.amount ?? 0),
    date,
  };
  const text = !note
    ? t('activationNote.loading')
    : !note.has_charges
      ? t('activationNote.noCharge')
      : students !== undefined
        ? t(date ? 'activationNote.bulkOn' : 'activationNote.bulk', params)
        : t(date ? 'activationNote.chargeOn' : 'activationNote.charge', params);

  return (
    <div
      className={cn(
        'flex items-start gap-2 rounded-lg bg-inset px-3 py-2 transition-opacity',
        loading && 'opacity-60',
        className,
      )}
    >
      <Info size={16} className="mt-0.5 shrink-0 text-secondary" aria-hidden="true" />
      <span
        className={cn(
          'min-w-0 text-[13px] leading-[18px]',
          note?.has_charges ? 'text-primary' : 'text-secondary',
        )}
      >
        {text}
      </span>
    </div>
  );
}
