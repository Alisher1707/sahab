import { CalendarClock, Info, Plus, UsersRound } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { FormCard } from '@/components/students/addStudent/FormCard';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DatePicker } from '@/components/ui/DatePicker';
import { FormField } from '@/components/ui/FormField';
import { FormModal } from '@/components/ui/FormModal';
import { Select } from '@/components/ui/Select';
import { Spinner } from '@/components/ui/Spinner';
import { Switch } from '@/components/ui/Switch';
import { TextInput } from '@/components/ui/TextInput';
import { toast } from '@/components/ui/toast';
import { useBranchId } from '@/hooks/useBranchId';
import {
  useCourses,
  useCreateCourse,
  useCreateGroup,
  useCreateRoom,
  useCreateTeacher,
  useGroup,
  useGroupTags,
  useRooms,
  useTeachers,
  useUpdateGroup,
} from '@/hooks/useGroupDetail';
import { getErrorMessage } from '@/services/api';
import { groupDetailService } from '@/services/groupDetail.service';
import { parseIsoDate, toIsoDate } from '@/utils/date';
import { formatNumber } from '@/utils/number';

const NS = ['group', 'common'];
const DAYS = [
  [1, 'monday'],
  [2, 'tuesday'],
  [3, 'wednesday'],
  [4, 'thursday'],
  [5, 'friday'],
  [6, 'saturday'],
  [7, 'sunday'],
];

/** "1745" → "17:45" */
function maskTime(value) {
  const digits = value.replace(/\D/g, '').slice(0, 4);
  return digits.length > 2 ? `${digits.slice(0, 2)}:${digits.slice(2)}` : digits;
}
const validTime = (value) => /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

function TimeInput({ value, onChange, invalid }) {
  return (
    <TextInput
      size="l"
      inputMode="numeric"
      placeholder="00:00"
      value={value}
      invalid={invalid}
      onChange={(event) => onChange(maskTime(event.target.value))}
    />
  );
}

/** Ro'yxatdan tanlash + ro'yxatda yo'q bo'lsa shu yerda tezkor qo'shish (prod create) */
function SelectWithCreate({
  value,
  onChange,
  options,
  placeholder,
  invalid,
  addLabel,
  renderForm,
}) {
  const [adding, setAdding] = useState(false);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        <Select
          value={value}
          onChange={onChange}
          options={options}
          placeholder={placeholder}
          invalid={invalid}
        />
        <Button
          iconOnly
          size="l"
          title={addLabel}
          aria-label={addLabel}
          onClick={() => setAdding((v) => !v)}
        >
          <Plus size={16} />
        </Button>
      </div>
      {adding &&
        renderForm({
          onCreated: (item) => {
            onChange(item.id);
            setAdding(false);
          },
        })}
    </div>
  );
}

/** Tezkor qo'shish formasi: bir nechta maydon + Saqlash */
function QuickForm({ fields, mutation, toPayload, onCreated }) {
  const { t } = useTranslation('common');
  const [values, setValues] = useState(() => Object.fromEntries(fields.map((f) => [f.key, ''])));
  const ready = fields.every((f) => !f.required || String(values[f.key]).trim());
  const submit = () =>
    mutation.mutate(toPayload(values), {
      onSuccess: (item) => onCreated(item),
      onError: (error) => toast.error(getErrorMessage(error, t('error'))),
    });
  return (
    <div className="flex flex-col gap-2 rounded-xl bg-generic p-3">
      <div className="grid gap-2 sm:grid-cols-2">
        {fields.map((field) => (
          <TextInput
            key={field.key}
            size="l"
            placeholder={field.label}
            inputMode={field.numeric ? 'numeric' : undefined}
            value={values[field.key]}
            onChange={(event) =>
              setValues((state) => ({
                ...state,
                [field.key]: field.numeric
                  ? event.target.value.replace(/\D/g, '')
                  : event.target.value,
              }))
            }
          />
        ))}
      </div>
      <Button
        variant="action"
        size="m"
        className="w-fit"
        disabled={!ready}
        loading={mutation.isPending}
        onClick={submit}
      >
        {t('save')}
      </Button>
    </div>
  );
}

/** Ochiladigan qism: sarlavha + Switch, yoqilsa ichi ko'rinadi (prod bg-base-generic karta) */
function Collapsible({ title, open, onToggle, children }) {
  return (
    <div className="overflow-hidden rounded-lg bg-generic">
      <div className="flex items-center justify-between px-3 py-2">
        <span className="text-[13px] font-medium">{title}</span>
        <Switch checked={open} onChange={onToggle} aria-label={title} />
      </div>
      {open && (
        <div className="flex flex-col gap-3 border-t border-line px-3 pt-3 pb-3">{children}</div>
      )}
    </div>
  );
}

const toNumber = (value) => (value === '' || value === null ? null : Number(value));

function initialValues(group) {
  return {
    name: group?.name ?? '',
    course: group?.course ?? null,
    teacher: group?.teacher ?? null,
    second_teacher: group?.second_teacher ?? null,
    room: group?.room ?? null,
    days: group?.days ?? [],
    start_time: group?.start_time ?? '',
    start_date: group?.start_date ? parseIsoDate(group.start_date) : null,
    custom_price: group?.custom_price ?? '',
    custom_course_duration: group?.custom_course_duration ?? '',
    custom_lesson_duration: group?.custom_lesson_duration ?? '',
    custom_capacity: group?.custom_capacity ?? '',
    tag_ids: (group?.tags ?? []).map((tag) => tag.id),
    day_schedules: group?.day_schedules ?? [],
  };
}

/** Guruh yaratish / tahrirlash (prod GroupModifyForm) */
export function GroupFormModal({ group, onClose, onSaved }) {
  const { t } = useTranslation(NS);
  const formId = useId();
  const branchId = useBranchId();
  const editing = Boolean(group);
  const { data: courses = [] } = useCourses();
  const { data: rooms = [] } = useRooms(branchId);
  const { data: teachers = [] } = useTeachers(branchId);
  const { data: tags = [] } = useGroupTags(branchId);
  const create = useCreateGroup();
  const update = useUpdateGroup(group?.id);
  const createCourse = useCreateCourse();
  const createRoom = useCreateRoom();
  const createTeacher = useCreateTeacher();
  const mutation = editing ? update : create;

  const [values, setValues] = useState(() => initialValues(group));
  const [errors, setErrors] = useState({});
  const [customCourse, setCustomCourse] = useState(
    Boolean(group?.custom_price ?? group?.custom_course_duration ?? group?.custom_lesson_duration),
  );
  const [customRoom, setCustomRoom] = useState(Boolean(group?.custom_capacity));
  const [perDay, setPerDay] = useState((group?.day_schedules?.length ?? 0) > 0);
  const [impact, setImpact] = useState(null);
  const set = (key) => (value) => {
    setValues((state) => ({ ...state, [key]: value }));
    setErrors((state) => ({ ...state, [key]: null }));
  };

  const course = courses.find((c) => c.id === values.course);
  const room = rooms.find((r) => r.id === values.room);
  const teacherOptions = teachers.map((item) => ({ value: item.id, label: item.full_name }));
  const roomOptions = rooms.map((item) => ({ value: item.id, label: item.name }));
  const dayName = (day) => t(`modify.schedule.${DAYS.find(([n]) => n === day)[1]}`);

  const toggleDay = (day) => {
    const next = values.days.includes(day)
      ? values.days.filter((d) => d !== day)
      : [...values.days, day].sort((a, b) => a - b);
    set('days')(next);
    setValues((state) => ({
      ...state,
      day_schedules: next.map(
        (d) =>
          state.day_schedules.find((s) => s.day === d) ?? {
            day: d,
            start_time: state.start_time,
            room: state.room,
          },
      ),
    }));
  };

  const setDaySchedule = (day, key, value) =>
    setValues((state) => ({
      ...state,
      day_schedules: state.day_schedules.map((s) => (s.day === day ? { ...s, [key]: value } : s)),
    }));

  const submit = (event) => {
    event.preventDefault();
    const firstPerDay = values.day_schedules
      .map((s) => s.start_time)
      .filter(Boolean)
      .sort()[0];
    const startTime = perDay ? values.start_time || firstPerDay : values.start_time;
    const next = {
      name: !values.name.trim()
        ? 'modify.validation.nameRequired'
        : values.name.length > 100
          ? 'modify.validation.nameTooLong'
          : null,
      course: !values.course ? 'modify.validation.courseRequired' : null,
      days: !values.days.length ? 'modify.validation.daysRequired' : null,
      start_time: !validTime(startTime ?? '') ? 'modify.validation.startTimeRequired' : null,
      second_teacher:
        values.second_teacher && values.second_teacher === values.teacher
          ? 'modify.validation.secondTeacherSame'
          : null,
      per_day:
        perDay && values.day_schedules.some((s) => !validTime(s.start_time ?? ''))
          ? 'modify.validation.perDayStartTimeRequired'
          : null,
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    const payload = {
      name: values.name.trim(),
      course: values.course,
      teacher: values.teacher || null,
      second_teacher: values.second_teacher || null,
      room: values.room || null,
      days: values.days,
      start_time: startTime,
      start_date: values.start_date ? toIsoDate(values.start_date) : null,
      custom_price: customCourse ? toNumber(values.custom_price) : null,
      custom_course_duration: customCourse ? toNumber(values.custom_course_duration) : null,
      custom_lesson_duration: customCourse ? toNumber(values.custom_lesson_duration) : null,
      custom_capacity: customRoom ? toNumber(values.custom_capacity) : null,
      tag_ids: values.tag_ids,
      day_schedules: perDay
        ? values.day_schedules.map((s) => ({ day: s.day, start_time: s.start_time, room: s.room }))
        : [],
      ...(editing ? {} : { branch: branchId }),
    };
    const removed = editing && group.days.some((day) => !values.days.includes(day));
    if (removed) {
      groupDetailService
        .customDaysImpact(group.id, values.days)
        .then((impact) => {
          if (impact?.count) setImpact({ ...impact, payload });
          else save(payload);
        })
        .catch(() => save(payload));
      return;
    }
    save(payload);
  };

  const save = (payload) =>
    mutation.mutate(payload, {
      onSuccess: (saved) => {
        toast.success(t('common:success'));
        onSaved?.(saved);
        onClose();
      },
      onError: (error) => toast.error(getErrorMessage(error, t('common:error'))),
    });

  const message = (key) => errors[key] && t(errors[key]);

  return (
    <FormModal
      onClose={onClose}
      size="l"
      title={t(editing ? 'modify.actions.update' : 'modify.actions.create')}
      footer={
        <div className="flex justify-end gap-3">
          <Button size="l" onClick={onClose}>
            {t('modify.actions.cancel')}
          </Button>
          <Button
            type="submit"
            form={formId}
            variant="action"
            size="l"
            loading={mutation.isPending}
          >
            {t(editing ? 'modify.actions.update' : 'modify.actions.create')}
          </Button>
        </div>
      }
    >
      <form id={formId} noValidate onSubmit={submit} className="flex flex-col gap-5">
        <FormCard
          icon={<Info size={16} />}
          iconClass="text-text-brand"
          title={t('modify.basicInfo')}
        >
          <FormField label={t('modify.fields.name')} error={message('name')}>
            <TextInput
              size="l"
              value={values.name}
              invalid={Boolean(errors.name)}
              placeholder={t('modify.fields.namePlaceholder')}
              onChange={(event) => set('name')(event.target.value)}
            />
          </FormField>
          <FormField label={t('modify.fields.course')} error={message('course')}>
            <SelectWithCreate
              value={values.course}
              onChange={set('course')}
              options={courses.map((item) => ({ value: item.id, label: item.name }))}
              placeholder={t('modify.fields.coursePlaceholder')}
              invalid={Boolean(errors.course)}
              addLabel={t('modify.addCourse')}
              renderForm={({ onCreated }) => (
                <QuickForm
                  mutation={createCourse}
                  onCreated={onCreated}
                  fields={[
                    { key: 'name', label: t('modify.fields.course'), required: true },
                    {
                      key: 'price',
                      label: t('modify.fields.price'),
                      required: true,
                      numeric: true,
                    },
                    {
                      key: 'course_duration',
                      label: t('modify.courseInfo.duration'),
                      numeric: true,
                    },
                    {
                      key: 'lesson_duration',
                      label: t('modify.courseInfo.lessonDuration'),
                      numeric: true,
                    },
                  ]}
                  toPayload={(v) => ({
                    name: v.name.trim(),
                    price: Number(v.price || 0),
                    course_duration: Number(v.course_duration || 6),
                    lesson_duration: Number(v.lesson_duration || 120),
                  })}
                />
              )}
            />
          </FormField>
          {course && (
            <Collapsible
              title={t('modify.fields.customCourseSettings')}
              open={customCourse}
              onToggle={setCustomCourse}
            >
              <div className="flex flex-col gap-1 text-[13px]">
                <div className="flex items-center justify-between">
                  <span className="text-secondary">{t('modify.courseInfo.duration')}</span>
                  <span>
                    {course.course_duration} {t('modify.courseInfo.months')}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-secondary">{t('modify.courseInfo.lessonDuration')}</span>
                  <span>
                    {course.lesson_duration} {t('modify.courseInfo.minutes')}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-secondary">{t('modify.fields.price')}</span>
                  <span>{formatNumber(course.price)} UZS</span>
                </div>
              </div>
              <FormField label={t('modify.fields.customPrice')}>
                <TextInput
                  size="l"
                  inputMode="numeric"
                  value={values.custom_price === '' ? '' : formatNumber(values.custom_price)}
                  placeholder={`${t('modify.fields.customPricePlaceholder')} (${formatNumber(course.price)} UZS)`}
                  onChange={(event) => {
                    const digits = event.target.value.replace(/\D/g, '');
                    set('custom_price')(digits ? Number(digits) : '');
                  }}
                />
              </FormField>
              <div className="grid grid-cols-2 gap-3">
                <FormField label={t('modify.fields.customCourseDuration')}>
                  <TextInput
                    size="l"
                    inputMode="numeric"
                    value={values.custom_course_duration}
                    placeholder={`${t('modify.fields.customCourseDurationPlaceholder')} (${course.course_duration} ${t('modify.courseInfo.months')})`}
                    onChange={(event) =>
                      set('custom_course_duration')(event.target.value.replace(/\D/g, ''))
                    }
                  />
                </FormField>
                <FormField label={t('modify.fields.customLessonDuration')}>
                  <TextInput
                    size="l"
                    inputMode="numeric"
                    value={values.custom_lesson_duration}
                    placeholder={`${t('modify.fields.customLessonDurationPlaceholder')} (${course.lesson_duration} ${t('modify.courseInfo.minutes')})`}
                    onChange={(event) =>
                      set('custom_lesson_duration')(event.target.value.replace(/\D/g, ''))
                    }
                  />
                </FormField>
              </div>
            </Collapsible>
          )}
          <FormField label={t('modify.fields.tags')}>
            <Select
              multiple
              value={values.tag_ids}
              onChange={set('tag_ids')}
              options={tags.map((tag) => ({ value: tag.id, label: tag.name }))}
              placeholder={t('modify.fields.tagsPlaceholder')}
            />
          </FormField>
        </FormCard>

        <FormCard
          icon={<UsersRound size={16} />}
          iconClass="text-text-info"
          title={t('modify.assignment')}
        >
          {[
            ['teacher', 'teacherPlaceholder'],
            ['second_teacher', 'secondTeacherPlaceholder'],
          ].map(([key, placeholder]) => (
            <FormField
              key={key}
              label={t(key === 'teacher' ? 'modify.fields.teacher' : 'modify.fields.secondTeacher')}
              error={message(key)}
            >
              <SelectWithCreate
                value={values[key]}
                onChange={set(key)}
                options={teacherOptions}
                placeholder={t(`modify.fields.${placeholder}`)}
                invalid={Boolean(errors[key])}
                addLabel={t('modify.addTeacher')}
                renderForm={({ onCreated }) => (
                  <QuickForm
                    mutation={createTeacher}
                    onCreated={onCreated}
                    fields={[
                      { key: 'full_name', label: t('modify.fields.teacher'), required: true },
                      { key: 'phone_number', label: '+998', numeric: true },
                    ]}
                    toPayload={(v) => ({
                      full_name: v.full_name.trim(),
                      phone_number: v.phone_number ? `+998${v.phone_number.slice(-9)}` : null,
                      branch: branchId,
                    })}
                  />
                )}
              />
            </FormField>
          ))}
          <FormField label={t('modify.fields.room')}>
            <SelectWithCreate
              value={values.room}
              onChange={set('room')}
              options={roomOptions}
              placeholder={t('modify.fields.roomPlaceholder')}
              addLabel={t('modify.addRoom')}
              renderForm={({ onCreated }) => (
                <QuickForm
                  mutation={createRoom}
                  onCreated={onCreated}
                  fields={[
                    { key: 'name', label: t('modify.fields.room'), required: true },
                    { key: 'capacity', label: t('modify.fields.customCapacity'), numeric: true },
                  ]}
                  toPayload={(v) => ({
                    name: v.name.trim(),
                    capacity: Number(v.capacity || 0),
                    branch: branchId,
                  })}
                />
              )}
            />
          </FormField>
          {values.room && (
            <Collapsible
              title={t('modify.fields.customRoomSettings')}
              open={customRoom}
              onToggle={setCustomRoom}
            >
              <FormField label={t('modify.fields.customCapacity')}>
                <TextInput
                  size="l"
                  inputMode="numeric"
                  value={values.custom_capacity}
                  placeholder={
                    room?.capacity
                      ? `${t('modify.fields.customCapacityPlaceholder')} (${room.capacity})`
                      : t('modify.fields.customCapacityPlaceholder')
                  }
                  onChange={(event) =>
                    set('custom_capacity')(event.target.value.replace(/\D/g, ''))
                  }
                />
              </FormField>
            </Collapsible>
          )}
        </FormCard>

        <FormCard
          icon={<CalendarClock size={16} />}
          iconClass="text-text-warning"
          title={t('modify.schedule.title')}
        >
          <FormField label={t('modify.fields.days')} error={message('days')}>
            <div className="grid grid-cols-2 gap-2">
              {DAYS.map(([day, key]) => (
                <Checkbox
                  key={day}
                  checked={values.days.includes(day)}
                  onChange={() => toggleDay(day)}
                  label={<span className="text-[13px]">{t(`modify.schedule.${key}`)}</span>}
                />
              ))}
            </div>
          </FormField>
          {values.days.length > 0 && (
            <Collapsible
              title={t('modify.perDaySchedule.title')}
              open={perDay}
              onToggle={setPerDay}
            >
              {values.day_schedules.map((schedule) => (
                <div key={schedule.day} className="flex flex-col gap-1">
                  <span className="text-[13px] font-medium">{dayName(schedule.day)}</span>
                  <div className="grid grid-cols-[110px_minmax(0,1fr)] gap-2">
                    <TimeInput
                      value={schedule.start_time ?? ''}
                      invalid={Boolean(errors.per_day) && !validTime(schedule.start_time ?? '')}
                      onChange={(value) => setDaySchedule(schedule.day, 'start_time', value)}
                    />
                    <Select
                      value={schedule.room}
                      onChange={(value) => setDaySchedule(schedule.day, 'room', value)}
                      options={roomOptions}
                      placeholder={t('modify.perDaySchedule.room')}
                    />
                  </div>
                </div>
              ))}
              {errors.per_day && (
                <span className="text-xs text-text-danger">{t(errors.per_day)}</span>
              )}
            </Collapsible>
          )}
          <div className="grid grid-cols-2 gap-4">
            {!perDay && (
              <FormField label={t('modify.fields.startTime')} error={message('start_time')}>
                <TimeInput
                  value={values.start_time}
                  invalid={Boolean(errors.start_time)}
                  onChange={set('start_time')}
                />
              </FormField>
            )}
            <FormField label={t('modify.fields.startDate')}>
              <DatePicker value={values.start_date} onChange={set('start_date')} />
            </FormField>
          </div>
          {values.days.length > 0 && (perDay || validTime(values.start_time)) && (
            <div className="rounded-lg bg-generic p-3 text-[13px] text-secondary">
              {t('modify.schedule.title')}: {values.days.map(dayName).join(', ')}
              {!perDay && ` · ${t('modify.schedule.at')} ${values.start_time}`}
            </div>
          )}
        </FormCard>
      </form>
      <ConfirmDialog
        open={Boolean(impact)}
        title={t('modify.customDaysImpact.title', { count: impact?.count ?? 0 })}
        message={
          <span className="flex flex-col gap-2">
            <span>{t('modify.customDaysImpact.message')}</span>
            <span className="flex max-h-[40vh] flex-col gap-1.5 overflow-y-auto">
              {impact?.students.map((student) => (
                <span key={student.student_id} className="flex flex-wrap items-baseline gap-x-2">
                  <b className="text-primary">{student.student_name}</b>
                  <span>
                    {student.old_days.map(dayName).join(', ')} →{' '}
                    {student.cleared
                      ? t('modify.customDaysImpact.allDays')
                      : student.new_days.map(dayName).join(', ')}
                  </span>
                </span>
              ))}
            </span>
          </span>
        }
        confirmText={t('modify.customDaysImpact.confirm')}
        loading={mutation.isPending}
        onClose={() => setImpact(null)}
        onConfirm={() => {
          const payload = impact.payload;
          setImpact(null);
          save(payload);
        }}
      />
    </FormModal>
  );
}

/** Tahrirlash: guruh to'liq ma'lumoti yuklangach forma ochiladi */
export function EditGroupModal({ groupId, onClose }) {
  const { data: group, isLoading } = useGroup(groupId);
  if (isLoading || !group) {
    return (
      <FormModal onClose={onClose} size="l" title="…">
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
      </FormModal>
    );
  }
  return <GroupFormModal group={group} onClose={onClose} />;
}
