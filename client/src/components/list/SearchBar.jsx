import { Funnel, Search, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { cn } from '@/utils/cn';

/**
 * Prod `sh-searchbar`: qidiruv maydoni va o'ng tomonda filtr tugmasi (faol shartlar soni bilan).
 * `barRef` — filtr paneli shu blok ostida ochiladi. `ai` — prod doskadagi "so'z bilan filtr" belgisi.
 */
export function SearchBar({
  value,
  onChange,
  placeholder,
  filterCount = 0,
  filterOpen = false,
  onFilterClick,
  barRef,
  ai = false,
  className,
}) {
  const { t } = useTranslation('filters');
  return (
    <div ref={barRef} className={cn('sh-searchbar w-full md:w-[360px]', className)}>
      <label className="flex h-[34px] min-w-0 flex-1 items-center">
        <Search size={15} className="ms-2.5 me-0.5 shrink-0 text-secondary" aria-hidden="true" />
        {ai && (
          <Sparkles size={13} className="ms-0.5 shrink-0 text-text-utility" aria-hidden="true" />
        )}
        <input
          type="search"
          data-search-input="true"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          className="h-full min-w-0 flex-1 bg-transparent ps-1.5 pe-2 text-[13px] text-primary outline-none placeholder:text-hint [&::-webkit-search-cancel-button]:hidden"
        />
      </label>
      {onFilterClick && (
        <button
          type="button"
          title={t('bar.filter')}
          aria-label={t('bar.filter')}
          aria-expanded={filterOpen}
          onClick={onFilterClick}
          className={cn(
            'ms-0.5 me-1 inline-flex h-[26px] shrink-0 items-center gap-1 border-s border-line px-2 transition-colors hover:text-primary',
            filterCount > 0 || filterOpen ? 'text-text-brand' : 'text-secondary',
          )}
        >
          <Funnel size={16} aria-hidden="true" />
          {filterCount > 0 && (
            <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-brand px-1 text-[10.5px] font-[650] text-white">
              {filterCount}
            </span>
          )}
        </button>
      )}
    </div>
  );
}
