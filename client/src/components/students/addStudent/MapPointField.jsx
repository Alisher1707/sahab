import { Search, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { TextInput } from '@/components/ui/TextInput';
import { geoService } from '@/services/geo.service';

/**
 * "Xaritadagi joyi": havola yoki koordinata yoziladi, qidiruv nuqtalarni topadi,
 * "Saqlash" tanlangan nuqtani formaga yozadi. `value` — { lat, lng } | null.
 */
export function MapPointField({ value, onChange }) {
  const { t } = useTranslation('common');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);

  const search = async () => {
    if (!query.trim()) return;
    setLoading(true);
    try {
      setResults(await geoService.resolve(query));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-1">
        <TextInput
          size="l"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              search();
            }
          }}
          placeholder={t('geo.point.placeholder')}
          className="flex-1"
        />
        <Button
          variant={query.trim() ? 'selected' : 'outlined'}
          size="m"
          iconOnly
          aria-label={t('geo.point.placeholder')}
          onClick={search}
        >
          {loading ? <Spinner className="size-3.5" /> : <Search size={14} />}
        </Button>
      </div>

      {results?.length === 0 && (
        <span className="text-[12px] text-secondary">{t('geo.point.notFound')}</span>
      )}

      {results?.map((place) => (
        <div
          key={`${place.lat},${place.lng}`}
          className="flex items-center justify-between gap-2 rounded-xl border border-brand bg-selection px-2 py-1.5"
        >
          <div className="min-w-0">
            <div className="truncate text-[13px] leading-[18px] text-primary">{place.title}</div>
            <div className="text-[11px] leading-4 text-secondary tabular-nums">
              {place.lat}, {place.lng}
            </div>
          </div>
          <Button
            variant="selected"
            size="s"
            onClick={() => onChange({ lat: place.lat, lng: place.lng })}
          >
            {t('geo.point.save')}
          </Button>
        </div>
      ))}

      {value && (
        <div className="flex items-center gap-3 text-[12px]">
          <span className="text-secondary tabular-nums">
            {value.lat}, {value.lng}
          </span>
          <button
            type="button"
            onClick={() => onChange(null)}
            className="flex items-center gap-1 font-semibold text-danger hover:underline"
          >
            <Trash2 size={13} aria-hidden="true" />
            {t('geo.point.clear')}
          </button>
        </div>
      )}

      <span className="text-[12px] leading-4 text-secondary">{t('geo.point.hint')}</span>
    </div>
  );
}
