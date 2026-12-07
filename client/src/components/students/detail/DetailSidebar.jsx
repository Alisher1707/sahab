import { CalendarClock, Plus, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { SectionCard } from '@/components/ui/SectionCard';
import { useHideNotePreview } from '@/hooks/useStudentDetail';
import { age } from '@/utils/age';
import { formatPhone } from '@/utils/phone';

import { contactOf, fmtDate } from './helpers';

/** Prod InfoList (sh-info): chapda nom, o'ngda qiymat */
export function InfoList({ items }) {
  return (
    <dl className="sh-info">
      {items.map((item) => (
        <div key={item.key} className="sh-info__row">
          <dt>{item.label}</dt>
          <dd>{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * Talaba sahifasining chap ustuni (prod No): asosiy ma'lumotlar va oxirgi izoh.
 */
export function DetailSidebar({ student, onAddNote }) {
  const { t } = useTranslation(['student', 'common']);
  const hidePreview = useHideNotePreview(student.id);
  const groups = student.groups_data ?? [];
  const single = groups.length === 1 ? groups[0] : null;
  const parentPhone = contactOf(student, 'parent_phone_number');
  const parentName = contactOf(student, 'extra_contact_name');
  const note = student.last_note;
  const years = age(student.birth_date);

  const items = [
    student.phone_number && {
      key: 'phone',
      label: t('detailSidebar.phone'),
      value: (
        <a href={`tel:${student.phone_number}`} className="hover:underline">
          {formatPhone(student.phone_number)}
        </a>
      ),
    },
    parentPhone && {
      key: 'parent',
      label: t('detailSidebar.parentPhone'),
      value: (
        <span className="flex flex-col items-end">
          <a href={`tel:${parentPhone}`} className="hover:underline">
            {formatPhone(parentPhone)}
          </a>
          {parentName && <span className="text-xs font-normal text-secondary">{parentName}</span>}
        </span>
      ),
    },
    student.birth_date && {
      key: 'dob',
      label: t('detailSidebar.birthDate'),
      value: `${fmtDate(student.birth_date)} · ${years} ${t('common:staff.fields.age')}`,
    },
    student.branch_name && {
      key: 'branch',
      label: t('detailSidebar.branch'),
      value: student.branch_name,
    },
    (student.joined_date || student.created_at) && {
      key: 'joined',
      label: t('detailSidebar.joinedDate'),
      value: fmtDate(student.joined_date || student.created_at),
    },
    single?.activated_date && {
      key: 'activated',
      label: t('detailSidebar.activated'),
      value: fmtDate(single.activated_date),
    },
    single && { key: 'group', label: t('detailSidebar.group'), value: single.group_name },
    single?.teacher?.name && {
      key: 'teacher',
      label: t('detailSidebar.teacher'),
      value: single.teacher.name,
    },
  ].filter(Boolean);

  return (
    <SectionCard title={t('detailSidebar.info')}>
      <div className="flex flex-col gap-4">
        <InfoList items={items} />
        <div className="h-px bg-line" />
        <div className="sh-hover-row flex flex-col gap-2.5">
          <div className="flex items-center gap-2">
            <span className="flex-1 text-[14px] leading-5 font-semibold">
              {t('detailSidebar.latestNote')}
            </span>
            <Button
              variant="flat"
              size="s"
              iconOnly
              onClick={onAddNote}
              title={t('detailSidebar.addNote')}
              aria-label={t('detailSidebar.addNote')}
            >
              <Plus size={15} />
            </Button>
            {note?.id && (
              <span className="sh-row-actions">
                <Button
                  variant="flat-danger"
                  size="s"
                  iconOnly
                  loading={hidePreview.isPending}
                  onClick={() => hidePreview.mutate(note.id)}
                  aria-label={t('note.hide')}
                  title={t('note.hide')}
                >
                  <Trash2 size={14} />
                </Button>
              </span>
            )}
          </div>
          {note ? (
            <div className="sh-inset-box flex flex-col gap-2 rounded-[16px] px-3.5 py-3">
              <p className="m-0 text-[13px] leading-[18px] whitespace-pre-wrap">{note.note}</p>
              <div className="flex items-center gap-2">
                <Avatar name={note.author_name || '—'} size="s" />
                <span className="text-xs text-secondary">
                  {note.author_name || '—'}
                  {note.created_at ? ` · ${fmtDate(note.created_at)}` : ''}
                </span>
                {note.reminder_at && (
                  <CalendarClock
                    size={13}
                    className="text-text-warning"
                    aria-label={fmtDate(note.reminder_at)}
                  />
                )}
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-start gap-1.5">
              <span className="text-xs text-secondary">{t('detailSidebar.noNotes')}</span>
              <Button size="s" onClick={onAddNote}>
                <Plus size={13} aria-hidden="true" />
                {t('detailSidebar.addFirstNote')}
              </Button>
            </div>
          )}
        </div>
      </div>
    </SectionCard>
  );
}
