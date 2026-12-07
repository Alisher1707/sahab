import { CalendarCheck, Receipt, Users, Wallet } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { StatCard, StatGrid } from '@/components/ui/StatCard';
import { useStudentPayments } from '@/hooks/useStudentDetail';
import { formatNumber } from '@/utils/number';

import { fmtDate } from './helpers';
import { SplitButton } from './SplitButton';

/**
 * Talaba sahifasidagi ko'rsatkichlar (prod So): joriy balans (+ "To'lash"), faol guruhlar,
 * qatnashish (davomat moduli ulanmagan — "hali belgilanmagan"), oxirgi to'lov.
 */
export function DetailStats({ student, financeItems, onPayment }) {
  const { t } = useTranslation('student');
  const { data: payments } = useStudentPayments(student.id, 'payment');
  const balance = student.balance ?? 0;
  const groups = student.groups_data ?? [];
  const active = groups.filter((m) => m.is_active);
  const main = active[0] ?? groups[0];
  // API sana va kiritilgan vaqt bo'yicha kamayish tartibida qaytaradi
  const lastPayment = payments?.[0];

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
        value="—"
        meter={0}
        footer={t('detailSidebar.attendanceNone')}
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
