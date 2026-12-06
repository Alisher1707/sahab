import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';
import { MonthPicker } from '@/components/ui/MonthPicker';
import { useToday } from '@/hooks/useToday';
import { addMonths, compareYearMonth, toYearMonth } from '@/utils/date';

/** ‹ Dekabr 2026 › — oldingi/keyingi oy va oy tanlagich. Kelajak oylari tanlanmaydi. */
export function MonthSwitcher({ value, onChange }) {
  const { t } = useTranslation();
  const max = toYearMonth(useToday());
  const isLatest = compareYearMonth(value, max) >= 0;

  return (
    <div className="flex shrink-0 items-center gap-0.5">
      <Button
        variant="flat"
        size="m"
        iconOnly
        aria-label={t('dashboard.prevMonth')}
        onClick={() => onChange(addMonths(value, -1))}
      >
        <ChevronLeft size={16} />
      </Button>
      <MonthPicker value={value} onChange={onChange} max={max} />
      <Button
        variant="flat"
        size="m"
        iconOnly
        aria-label={t('dashboard.nextMonth')}
        disabled={isLatest}
        onClick={() => onChange(addMonths(value, 1))}
      >
        <ChevronRight size={16} />
      </Button>
    </div>
  );
}
