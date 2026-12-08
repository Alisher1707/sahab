import {
  BookOpen,
  Building2,
  CalendarClock,
  Clock,
  Mail,
  Pencil,
  Trash2,
  UserPlus,
  UserRound,
  UsersRound,
  Wallet,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';

import { PageHead } from '@/components/layout/PageHead';
import { Button } from '@/components/ui/Button';
import { Label } from '@/components/ui/Label';
import { StatCard, StatGrid } from '@/components/ui/StatCard';
import { BRANCH_PAGES, branchPath } from '@/config/routes';
import { useBranchId } from '@/hooks/useBranchId';
import { useToday } from '@/hooks/useToday';
import { formatDateDot } from '@/utils/date';
import { formatNumber } from '@/utils/number';

/** Guruh holati → yorliq rangi (prod cr) */
const GROUP_STATUS_THEME = {
  active: 'success',
  inactive: 'normal',
  finished: 'info',
  frozen: 'info',
  transferred: 'danger',
  archived: 'warning',
};

const WEEKDAY_KEYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

/** Keyingi dars (prod ir): 14 kun ichida, bugungi dars boshlangan bo'lsa — keyingisi */
function nextLesson(group, now) {
  if (group.status !== 'active') return null;
  const schedules = group.day_schedules ?? [];
  const days = (schedules.length ? schedules.map((d) => Number(d.day)) : (group.days ?? [])).filter(
    (d) => d >= 1 && d <= 7,
  );
  if (!days.length) return null;
  const timeOf = (day) =>
    (schedules.find((s) => Number(s.day) === day)?.start_time ?? group.start_time ?? '').slice(
      0,
      5,
    );
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const start = group.start_date ? new Date(`${group.start_date}T00:00:00`) : null;
  const end = group.end_date ? new Date(`${group.end_date}T00:00:00`) : null;
  const from = start && start > today ? start : today;
  for (let i = 0; i < 14; i += 1) {
    const date = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i);
    if (end && date > end) return null;
    const weekday = date.getDay() === 0 ? 7 : date.getDay();
    if (!days.includes(weekday)) continue;
    const time = timeOf(weekday);
    if (date.getTime() === today.getTime() && time) {
      const [h, m] = time.split(':').map(Number);
      if (now.getHours() * 60 + now.getMinutes() >= h * 60 + m) continue;
    }
    return { date, time };
  }
  return null;
}

/** Guruh sahifasi sarlavhasi va ko'rsatkichlar (prod dr) */
export function GroupHeader({ group, studentsCount, onAddStudent, onSms, onEdit, onArchive }) {
  const { t } = useTranslation(['group', 'common']);
  const navigate = useNavigate();
  const branchId = useBranchId();
  const now = useToday();
  const stats = group.statistics;
  const price = group.custom_price ?? group.price;
  const progress =
    group.number_of_total_lessons > 0
      ? (group.current_lesson_number / group.number_of_total_lessons) * 100
      : undefined;
  const next = nextLesson(group, now);
  const lessonsDone =
    group.number_of_total_lessons > 0
      ? t('detail.sidebar.lessonsDoneOf', {
          count: group.current_lesson_number,
          total: group.number_of_total_lessons,
        })
      : group.current_lesson_number > 0
        ? t('detail.sidebar.lessonsDone', { count: group.current_lesson_number })
        : undefined;
  const linkClass = 'transition-colors hover:text-text-brand';

  return (
    <>
      <PageHead
        onBack={() => navigate(-1)}
        backLabel={t('common:back')}
        icon={UsersRound}
        title={group.name}
        tags={
          <Label theme={GROUP_STATUS_THEME[group.status] ?? 'normal'} size="s" dot>
            {t(`list.status.${group.status}`)}
          </Label>
        }
        subtitle={
          <>
            {group.course_name && (
              <span className="inline-flex items-center gap-1.5">
                <BookOpen size={13} />
                {group.course ? (
                  <Link
                    className={linkClass}
                    to={branchPath(branchId, `${BRANCH_PAGES.course}/${group.course}`)}
                  >
                    {group.course_name}
                  </Link>
                ) : (
                  group.course_name
                )}
              </span>
            )}
            {group.teacher_name && (
              <span className="inline-flex items-center gap-1.5">
                · <UserRound size={13} />
                <Link
                  className={linkClass}
                  to={branchPath(branchId, `${BRANCH_PAGES.teacher}/${group.teacher}`)}
                >
                  {group.teacher_name}
                </Link>
              </span>
            )}
            {group.branch_name && (
              <span className="inline-flex items-center gap-1.5">
                · <Building2 size={13} />
                {group.branch_name}
              </span>
            )}
          </>
        }
        actions={
          <>
            <Button size="m" onClick={onAddStudent}>
              <UserPlus size={16} />
              {t('detail.header.addStudent')}
            </Button>
            <Button size="m" onClick={onSms} disabled={!studentsCount}>
              <Mail size={16} />
              {t('detail.header.sms')}
            </Button>
            <Button size="m" onClick={onEdit}>
              <Pencil size={16} />
              {t('detail.header.edit')}
            </Button>
            {group.status !== 'archived' && (
              <Button
                size="m"
                iconOnly
                variant="outlined-danger"
                title={t('detail.header.delete')}
                aria-label={t('detail.header.delete')}
                onClick={onArchive}
              >
                <Trash2 size={16} />
              </Button>
            )}
          </>
        }
      />
      <StatGrid columns={4}>
        <StatCard
          icon={UsersRound}
          tone="info"
          label={t('detail.tabs.students')}
          value={stats?.active_students_count ?? group.students_count}
          unit={t('detail.sidebar.studentsUnit')}
          footer={
            stats
              ? `${t('detail.sidebar.total')}: ${stats.students_count} · ${t('detail.sidebar.frozen')}: ${stats.frozen_students_count}`
              : undefined
          }
        />
        <StatCard
          icon={Wallet}
          tone="positive"
          label={t('detail.sidebar.price')}
          value={formatNumber(price ?? 0)}
          unit={t('detail.sidebar.perMonth')}
          footer={
            group.custom_price != null ? (
              <span className="line-through">{formatNumber(group.course_price ?? 0)} UZS</span>
            ) : undefined
          }
        />
        <StatCard
          icon={Clock}
          tone="utility"
          label={t('detail.sidebar.lessonTime')}
          value={`${group.start_time ?? ''}${group.end_time ? `–${group.end_time}` : ''}`}
          footer={[group.days_display?.join(', '), group.room_name].filter(Boolean).join(' · ')}
        />
        <StatCard
          icon={CalendarClock}
          tone="warning"
          label={t('detail.sidebar.nextLesson')}
          value={next ? formatDateDot(next.date) : '—'}
          footer={
            next
              ? [t(`modify.schedule.${WEEKDAY_KEYS[next.date.getDay()]}`), next.time]
                  .filter(Boolean)
                  .join(', ')
              : (lessonsDone ?? t('detail.sidebar.noNextLesson'))
          }
          meter={progress}
        />
      </StatGrid>
    </>
  );
}
