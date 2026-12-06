import { Download, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';

import { FormCard } from './FormCard';

/** Rasm bo'lmaganda ko'rsatiladigan kulrang siluet (prod'dagi user-avatar kabi). */
function AvatarPlaceholder() {
  return (
    <svg viewBox="0 0 80 80" className="size-20 opacity-40" aria-hidden="true">
      <circle cx="40" cy="40" r="38.5" fill="none" stroke="currentColor" strokeWidth="3" />
      <circle cx="40" cy="31" r="13" fill="currentColor" />
      <path d="M15 66c4-12 14-18 25-18s21 6 25 18" fill="currentColor" />
    </svg>
  );
}

/** "Talaba rasmi": yuklash, ko'rish va o'chirish. `value` — File | null. */
export function PhotoCard({ value, onChange }) {
  const { t } = useTranslation('student');
  const inputRef = useRef(null);
  const previewUrl = useMemo(() => (value ? URL.createObjectURL(value) : null), [value]);

  useEffect(() => () => previewUrl && URL.revokeObjectURL(previewUrl), [previewUrl]);

  return (
    <FormCard>
      <div className="flex items-center gap-4">
        {previewUrl ? (
          <img src={previewUrl} alt="" className="size-20 rounded-full object-cover" />
        ) : (
          <AvatarPlaceholder />
        )}
        <div className="flex flex-col gap-2">
          <span className="text-[15px] leading-5">{t('modify.form.photo')}</span>
          <div className="flex gap-2">
            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(event) => {
                onChange(event.target.files?.[0] ?? null);
                event.target.value = '';
              }}
            />
            <Button
              size="m"
              startIcon={<Download size={16} aria-hidden="true" />}
              onClick={() => inputRef.current?.click()}
            >
              {t('modify.form.upload')}
            </Button>
            {value && (
              <Button
                size="m"
                startIcon={<Trash2 size={16} aria-hidden="true" />}
                onClick={() => onChange(null)}
                className="text-danger"
              >
                {t('modify.form.delete')}
              </Button>
            )}
          </div>
        </div>
      </div>
    </FormCard>
  );
}
