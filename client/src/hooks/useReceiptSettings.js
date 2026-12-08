import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { receiptSettingsService } from '@/services/receiptSettings.service';

/** Prod standart qiymatlari — sozlamalar yuklanmaguncha shular ishlatiladi */
export const RECEIPT_DEFAULTS = {
  auto_print: true,
  show_logo: true,
  optional_image: null,
  optional_text: '',
  show_company_name: true,
  show_branch: true,
  show_student_name: true,
  show_student_phone: true,
  show_student_balance: true,
  show_group: true,
  show_course_price: true,
  show_teacher: true,
  show_payment_method: true,
  show_amount: true,
  show_payment_date: true,
  show_received_by: true,
  show_created_at: true,
};

const KEY = ['receipt-settings'];

export const useReceiptSettings = () =>
  useQuery({
    queryKey: KEY,
    queryFn: receiptSettingsService.get,
    staleTime: 5 * 60_000,
    placeholderData: RECEIPT_DEFAULTS,
  });

export function useUpdateReceiptSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: receiptSettingsService.update,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
}
