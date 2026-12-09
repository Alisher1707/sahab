import { useTranslation } from 'react-i18next';

import { cn } from '@/utils/cn';

import { STATUS_TONE, TONE_CELL, TONE_DOT } from './davomatUtils';

export function Dot({ tone, className }) {
  return (
    <span className={cn('inline-block size-2 shrink-0 rounded-full', TONE_DOT[tone], className)} />
  );
}

/** Holat yorlig'i: rangli nuqta + matn (kechikkan bo'lsa daqiqasi bilan) */
export function StatusBadge({ status, late = 0 }) {
  const { t } = useTranslation('davomat');
  const tone = late > 0 && status !== 'left' ? 'wr' : (STATUS_TONE[status] ?? 'nm');
  const text = late > 0 && status === 'late' ? t('statusLate', { m: late }) : t(`status.${status}`);
  return (
    <span
      className={cn(
        'inline-flex h-6 items-center gap-1.5 rounded-full px-2 text-[12px] font-medium whitespace-nowrap',
        TONE_CELL[tone],
      )}
    >
      <Dot tone={tone} />
      {text}
    </span>
  );
}

/** Ro'yxatdagi odam: ism va rol */
export function PersonCell({ person }) {
  const { t } = useTranslation(['davomat', 'translation']);
  return (
    <span className="flex min-w-0 flex-col">
      <span className="truncate font-semibold">{person.name}</span>
      <span className="truncate text-[12px] text-secondary">
        {person.kind === 'teacher'
          ? t('today.teacher')
          : t(`translation:davomatPage.roles.${person.role}`, { defaultValue: person.role })}
      </span>
    </span>
  );
}
