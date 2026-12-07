import { CalendarCheck, Receipt, Users, Wallet } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { StatCard, StatGrid } from '@/components/ui/StatCard';
import { useStudentAttendance, useStudentPayments } from '@/hooks/useStudentDetail';
import { useToday } from '@/hooks/useToday';
import { monthName } from '@/utils/date';
import { formatNumber } from '@/utils/number';

import { fmtDate } from './helpers';
import { SplitButton } from './SplitButton';

/**
 * Talaba sahifasidagi ko'rsatkichlar (prod So): joriy balans (+ "To'lash"), faol guruhlar,
 * qatnashish (asosiy guruhning oxirgi oyi bo'yicha foiz), oxirgi to'lov.
 */
export function DetailStats({ student, financeItems, onPayment }) {
  const { t, i18n } = useTranslation('student');
  const today = useToday();
  const { data: payments } = useStudentPayments(student.id, 'payment');
  const balance = student.balance ?? 0;
  const groups = student.groups_data ?? [];
  const active = groups.filter((m) => m.is_active);
  const main = active[0] ?? groups[0];
  // API sana va kiritilgan vaqt bo'yicha kamayish tartibida qaytaradi
  const lastPayment = payments?.[0];
  const { data: attendance } = useStudentAttendance(student.id, main?.group, null);
  const summary = attendance?.summary;
  const attended = (summary?.present ?? 0) + (summary?.late ?? 0);
  const marked = attended + (summary?.absent ?? 0) + (summary?.excused ?? 0);
  const percent = marked > 0 ? Math.round((attended / marked) * 100) : null;
  const month = attendance?.month;
  const thisMonth = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;

  return (
    <StatGrid columns={4}>
      <StatCard
        icon={Wallet}
        tone={balance < 0 ? 'danger' : balance > 0 ? 'positive' : 'neutral'}
        label={t('detailSidebar.currentBalance')}
        value={`${balance > 0 ? '+' : balance < 0 ? '−' : ''}${formatNumber(Math.abs(balance))}`}
        unit="UZS"
        colorValue={balance !== 0}
        footer={
          student.old_debt > 0 ? (
            <span>
              {t('detailSidebar.oldDebt')}:{' '}
              <b className="text-text-danger">{formatNumber(student.old_debt)} UZS</b>
            </span>
          ) : undefined
        }
      >
        <div className="mt-2 flex">
          <SplitButton
            variant="action"
            size="s"
            iconSize={14}
            label={t('detailSidebar.pay')}
            icon={Wallet}
            onClick={onPayment}
            items={financeItems}
          />
        </div>
      </StatCard>

      <StatCard
        icon={Users}
        tone="info"
        label={t('detailContent.tabs.groups')}
        value={active.length}
        unit={t('detailSidebar.activeGroupsUnit')}
        footer={
          main ? [main.group_name, main.teacher?.name].filter(Boolean).join(' · ') : undefined
        }
      />

      <StatCard
        icon={CalendarCheck}
        tone="warning"
        label={t('detailSidebar.attendance')}
        value={percent === null ? '—' : `${percent}%`}
        unit={
          percent === null || !month
            ? undefined
            : month === thisMonth
              ? t('detailSidebar.thisMonth')
              : monthName(Number(month.slice(5, 7)) - 1, i18n.language)
        }
        meter={percent ?? 0}
        meterTone={
          percent === null
            ? undefined
            : percent >= 80
              ? 'positive'
              : percent >= 50
                ? 'warning'
                : 'danger'
        }
        footer={
          marked > 0
            ? t('detailSidebar.attendanceFooter', { attended, total: marked })
            : t('detailSidebar.attendanceNone')
        }
      />

      <StatCard
        icon={Receipt}
        tone="positive"
        label={t('detailSidebar.lastPayment')}
        value={lastPayment ? `+${formatNumber(lastPayment.amount)}` : '—'}
        unit={lastPayment ? 'UZS' : undefined}
        footer={
          lastPayment
            ? [fmtDate(lastPayment.date), lastPayment.payment_method_name]
                .filter(Boolean)
                .join(' · ')
            : t('detailSidebar.noPayments')
        }
      />
    </StatGrid>
  );
}
