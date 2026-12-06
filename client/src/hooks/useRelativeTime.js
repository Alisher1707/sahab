import { useTranslation } from 'react-i18next';

/** Nisbiy vaqt: "29 daq", "11 soat", "kecha", "3 kun" (notification namespace) */
export function useRelativeTime() {
  const { t } = useTranslation('notification');
  return (iso) => {
    const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
    if (minutes < 1) return t('time.now');
    if (minutes < 60) return t('time.minutes', { count: minutes });
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return t('time.hours', { count: hours });
    const days = Math.floor(hours / 24);
    return days === 1 ? t('time.yesterday') : t('time.days', { count: days });
  };
}
