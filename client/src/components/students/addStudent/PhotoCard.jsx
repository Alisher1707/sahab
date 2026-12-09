import { Download, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';
import { useMediaUpload } from '@/hooks/useMediaUpload';

import { FormCard } from './FormCard';

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
const MAX_BYTES = 5 * 1024 * 1024;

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

/**
 * "Talaba rasmi" (prod): fayl tanlanishi bilan tekshiriladi (JPG/PNG/GIF/WEBP, 5 MB gacha),
 * darhol `/media/upload/` ga yuklanadi va forma qiymati — rasm URL'i. `value` — URL | null.
 */
export function PhotoCard({ value, onChange }) {
  const { t } = useTranslation(['student', 'translation']);
  const inputRef = useRef(null);
  const upload = useMediaUpload();
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState('');

  const pickFile = (file) => {
    if (!file) return;
    setError('');
    if (!IMAGE_TYPES.includes(file.type)) {
      setError(t('translation:photoUpload.invalidType'));
      return;
    }
    if (file.size > MAX_BYTES) {
      setError(t('translation:photoUpload.tooLarge'));
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => setPreview(reader.result);
    reader.readAsDataURL(file);
    upload.mutate(file, {
      onSuccess: (url) => onChange(url),
      onError: () => {
        setPreview(null);
        setError(t('translation:photoUpload.uploadFailed'));
      },
    });
  };

  const remove = () => {
    setPreview(null);
    setError('');
    onChange(null);
  };

  const src = preview ?? value;

  return (
    <FormCard>
      <div className="flex items-center gap-4">
        {src ? (
          <img src={src} alt="" className="size-20 rounded-full object-cover" />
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
                pickFile(event.target.files?.[0]);
                event.target.value = '';
              }}
            />
            <Button
              size="m"
              startIcon={<Download size={16} aria-hidden="true" />}
              loading={upload.isPending}
              onClick={() => inputRef.current?.click()}
            >
              {t('modify.form.upload')}
            </Button>
            {src && (
              <Button
                size="m"
                startIcon={<Trash2 size={16} aria-hidden="true" />}
                onClick={remove}
                className="text-danger"
              >
                {t('modify.form.delete')}
              </Button>
            )}
          </div>
        </div>
      </div>
      {error && (
        <span role="alert" className="text-[12px] leading-4 text-danger">
          {error}
        </span>
      )}
    </FormCard>
  );
}
