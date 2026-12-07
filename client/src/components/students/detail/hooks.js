import { useTranslation } from 'react-i18next';

import { toast } from '@/components/ui/toast';
import { getErrorMessage } from '@/services/api';

/** Mutatsiyani ishga tushirib, natijani toast bilan ko'rsatadi va oynani yopadi */
export function useSubmit(mutation, { success, onDone } = {}) {
  const { t } = useTranslation('common');
  return (payload) =>
    mutation.mutate(payload, {
      onSuccess: (data) => {
        toast.success(success || t('success'));
        onDone?.(data);
      },
      onError: (error) => toast.error(getErrorMessage(error, t('error'))),
    });
}

/** Hafta kunlari qisqa nomi: 1 → "Du" */
export function useDayShort() {
  const { t } = useTranslation('student');
  return (day) => t(`customDays.day.${day}`);
}
