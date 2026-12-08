import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { SendSmsModal } from '@/components/students/detail/modals/MiscModals';
import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { FormModal } from '@/components/ui/FormModal';
import { PlainDialog } from '@/components/ui/PlainDialog';
import { Select } from '@/components/ui/Select';
import { Spinner } from '@/components/ui/Spinner';
import { toast } from '@/components/ui/toast';
import {
  useCourses,
  useGroupStudents,
  useGroupTags,
  useRooms,
  useTeachers,
} from '@/hooks/useGroupDetail';
import { useBulkUpdateGroups } from '@/hooks/useGroups';
import { getErrorMessage } from '@/services/api';

/** Tanlangan guruhlarni tahrirlash (prod batch edit): ustoz, kurs, xona, teglar */
export function BulkEditGroupsModal({ ids, branchId, onClose, onDone }) {
  const { t } = useTranslation(['common', 'group']);
  const { data: teachers = [] } = useTeachers(branchId);
  const { data: courses = [] } = useCourses();
  const { data: rooms = [] } = useRooms(branchId);
  const { data: tags = [] } = useGroupTags(branchId);
  const update = useBulkUpdateGroups();
  const [values, setValues] = useState({
    teacher_id: null,
    course_id: null,
    room_id: null,
    tag_ids_add: [],
    tag_ids_remove: [],
  });
  const set = (key) => (value) => setValues((state) => ({ ...state, [key]: value }));
  const filled =
    values.teacher_id ||
    values.course_id ||
    values.room_id ||
    values.tag_ids_add.length ||
    values.tag_ids_remove.length;
  const tagOptions = tags.map((tag) => ({ value: tag.id, label: tag.name, dot: tag.color }));

  const submit = () =>
    update.mutate(
      {
        ids,
        ...Object.fromEntries(
          Object.entries(values).filter(([, value]) =>
            Array.isArray(value) ? value.length : value,
          ),
        ),
      },
      {
        onSuccess: (data) => {
          toast.success(data?.message ?? t('success'));
          onDone?.();
          onClose();
        },
        onError: (error) => toast.error(getErrorMessage(error, t('error'))),
      },
    );

  return (
    <PlainDialog
      onClose={onClose}
      width="w-[460px]"
      title={t('batchActions.editTitle')}
      subtitle={t('batchActions.editHint', { count: ids.length })}
      footer={
        <>
          <Button size="l" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button
            variant="action"
            size="l"
            loading={update.isPending}
            disabled={!filled}
            onClick={submit}
          >
            {t('save')}
          </Button>
        </>
      }
    >
      <FormField label={t('group:list.columns.teacher')}>
        <Select
          value={values.teacher_id}
          onChange={set('teacher_id')}
          placeholder={t('group:list.columns.teacher')}
          options={teachers.map((item) => ({ value: item.id, label: item.full_name }))}
        />
      </FormField>
      <FormField label={t('group:list.columns.course')}>
        <Select
          value={values.course_id}
          onChange={set('course_id')}
          placeholder={t('group:list.columns.course')}
          options={courses.map((item) => ({ value: item.id, label: item.name }))}
        />
      </FormField>
      <FormField label={t('group:list.columns.room')}>
        <Select
          value={values.room_id}
          onChange={set('room_id')}
          placeholder={t('group:list.columns.room')}
          options={rooms.map((item) => ({ value: item.id, label: item.name }))}
        />
      </FormField>
      <FormField label={t('batchActions.tagsAdd')}>
        <Select
          multiple
          value={values.tag_ids_add}
          onChange={set('tag_ids_add')}
          placeholder={t('batchActions.tagsAdd')}
          options={tagOptions}
        />
      </FormField>
      <FormField label={t('batchActions.tagsRemove')}>
        <Select
          multiple
          value={values.tag_ids_remove}
          onChange={set('tag_ids_remove')}
          placeholder={t('batchActions.tagsRemove')}
          options={tagOptions}
        />
      </FormField>
    </PlainDialog>
  );
}

/** Guruh o'quvchilariga SMS (prod `groups/:id/sms`): faol va sinovdagi o'quvchilar */
export function GroupSmsModal({ groupId, onClose }) {
  const { data, isLoading } = useGroupStudents(groupId);
  if (isLoading) {
    return (
      <FormModal onClose={onClose} title="SMS">
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
      </FormModal>
    );
  }
  const ids = (data?.students ?? [])
    .filter((s) => ['trial', 'studying'].includes(s.status) && !s.is_archived)
    .map((s) => s.id);
  return <SendSmsModal studentIds={ids} onClose={onClose} />;
}
