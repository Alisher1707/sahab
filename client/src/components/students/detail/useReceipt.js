import { useTranslation } from 'react-i18next';

import { useOrganization } from '@/hooks/useAccount';
import { RECEIPT_DEFAULTS, useReceiptSettings } from '@/hooks/useReceiptSettings';
import { formatNumber } from '@/utils/number';
import { formatPhone } from '@/utils/phone';
import { printReceipt } from '@/utils/printReceipt';

import { fmtDateDash, fmtDateTimeDash } from './helpers';

/**
 * Kvitansiya ma'lumotlari (prod J / qe): sozlamalarda yoqilgan qatorlar, sarlavha (logo, tashkilot,
 * filial, qo'shimcha matn) va chop etish funksiyasi.
 */
export function useReceipt(student) {
  const { t } = useTranslation('student');
  const { data: org } = useOrganization();
  const { data: settings = RECEIPT_DEFAULTS } = useReceiptSettings();

  const label = (key) => t(`paymentsTab.receipt.${key}`);

  const rowsOf = (payment) => {
    const member = (student.groups_data ?? []).find((m) => m.group === payment.group);
    const teacher = member?.teacher?.name;
    const coursePrice = member?.course?.price;
    const signed = payment.signed_amount ?? payment.amount;
    return [
      settings.show_student_name && { label: label('student'), value: student.full_name || '—' },
      settings.show_student_phone && {
        label: label('phone'),
        value: formatPhone(student.phone_number) || '—',
      },
      settings.show_student_balance && {
        label: label('balance'),
        value: `${formatNumber(student.balance ?? 0)} UZS`,
      },
      settings.show_group &&
        payment.group_name && { label: label('group'), value: payment.group_name },
      settings.show_course_price &&
        coursePrice !== undefined && {
          label: label('coursePrice'),
          value: `${formatNumber(coursePrice)} UZS`,
        },
      settings.show_teacher && teacher && { label: label('teacher'), value: teacher },
      settings.show_payment_method && {
        label: label('method'),
        value: payment.payment_method_name ?? '—',
      },
      settings.show_amount && {
        label: label('amount'),
        value: `${signed < 0 ? '−' : '+'}${formatNumber(Math.abs(signed))} UZS`,
        bold: true,
      },
      settings.show_payment_date &&
        payment.date && { label: label('paymentDate'), value: fmtDateDash(payment.date) },
      settings.show_received_by && {
        label: label('staff'),
        value: payment.received_by_name || '—',
      },
      settings.show_created_at &&
        payment.created_at && { label: label('time'), value: fmtDateTimeDash(payment.created_at) },
    ].filter(Boolean);
  };

  const header = {
    logoUrl: settings.show_logo ? org?.logo : '',
    orgName: settings.show_company_name ? (org?.name ?? '') : '',
    branchName: settings.show_branch ? (student.branch_name ?? '') : '',
    optionalText: settings.optional_text ?? '',
  };

  const print = (payment) => printReceipt({ id: payment.id, rows: rowsOf(payment), header });

  return { settings, header, rowsOf, print };
}
