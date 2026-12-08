import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';
import { DatePicker } from '@/components/ui/DatePicker';
import { FormField } from '@/components/ui/FormField';
import { Notice } from '@/components/ui/Notice';
import { PlainDialog } from '@/components/ui/PlainDialog';
import { RadioGroup } from '@/components/ui/RadioGroup';
import { Select } from '@/components/ui/Select';
import { TextArea } from '@/components/ui/TextArea';
import { TextInput } from '@/components/ui/TextInput';
import { toast } from '@/components/ui/toast';
import { useBranchId } from '@/hooks/useBranchId';
import {
  useAssignSubstitute,
  useCancelLesson,
  useDecideOverlap,
  useDeleteTopic,
  useRescheduleLesson,
  useSaveTopic,
  useTeachers,
} from '@/hooks/useGroupDetail';
import { getErrorMessage } from '@/services/api';
import { toIsoDate } from '@/utils/date';

import { fmtDate } from '@/components/students/detail/helpers';

const NS = ['group', 'common'];
const onError = (t) => (error) => toast.error(getErrorMessage(error, t('attendance.errorSaving')));
const onSuccess = (done) => (data) => {
  if (data?.message) toast.success(data.message);
  done();
};

function Footer({ onClose, submitText, loading, disabled, danger, onSubmit }) {
  const { t } = useTranslation(NS);
  return (
    <>
      <Button size="l" onClick={onClose}>
        {t('common:cancel')}
      </Button>
      <Button
        size="l"
        variant={danger ? 'outlined-danger' : 'action'}
        loading={loading}
        disabled={disabled}
        onClick={onSubmit}
      >
        {submitText}
      </Button>
    </>
  );
}

/** Dars mavzusi (prod topicModal) */
export function TopicDialog({ groupId, date, topic, onClose }) {
  const { t } = useTranslation(NS);
  const [title, setTitle] = useState(topic?.title ?? '');
  const save = useSaveTopic();
  const remove = useDeleteTopic();
  return (
    <PlainDialog
      onClose={onClose}
      title={`${t('attendance.topicModalTitle')} · ${fmtDate(date)}`}
      footer={
        <>
          {topic && (
            <Button
              size="l"
              variant="flat-danger"
              className="me-auto"
              loading={remove.isPending}
              onClick={() => remove.mutate(topic.id, { onSuccess: onClose, onError: onError(t) })}
            >
              {t('attendance.clear')}
            </Button>
          )}
          <Footer
            onClose={onClose}
            submitText={t('common:save')}
            loading={save.isPending}
            disabled={!title.trim()}
            onSubmit={() =>
              save.mutate(
                { id: topic?.id, groupId, date, title: title.trim() },
                { onSuccess: onClose, onError: onError(t) },
              )
            }
          />
        </>
      }
    >
      <TextInput
        size="l"
        autoFocus
        value={title}
        placeholder={t('attendance.topicPlaceholder')}
        onChange={(event) => setTitle(event.target.value)}
      />
    </PlainDialog>
  );
}

/** Dars kunini o'zgartirish (prod reschedule) */
export function RescheduleDialog({ groupId, date, onClose }) {
  const { t } = useTranslation(NS);
  const [next, setNext] = useState(null);
  const reschedule = useRescheduleLesson();
  return (
    <PlainDialog
      onClose={onClose}
      title={t('attendance.rescheduleTitle')}
      subtitle={fmtDate(date)}
      footer={
        <Footer
          onClose={onClose}
          submitText={t('attendance.rescheduleConfirm')}
          loading={reschedule.isPending}
          disabled={!next}
          onSubmit={() =>
            reschedule.mutate(
              { groupId, fromDate: date, toDate: toIsoDate(next) },
              { onSuccess: onSuccess(onClose), onError: onError(t) },
            )
          }
        />
      }
    >
      <FormField label={t('attendance.rescheduleNewDate')}>
        <DatePicker value={next} onChange={setNext} />
      </FormField>
    </PlainDialog>
  );
}

/** Darsni bekor qilish (prod cancelLesson) */
export function CancelLessonDialog({ groupId, date, onClose }) {
  const { t } = useTranslation(NS);
  const [reason, setReason] = useState('');
  const cancel = useCancelLesson();
  return (
    <PlainDialog
      onClose={onClose}
      title={t('attendance.cancelLessonTitle')}
      footer={
        <Footer
          onClose={onClose}
          danger
          submitText={t('attendance.cancelLessonConfirm')}
          loading={cancel.isPending}
          onSubmit={() =>
            cancel.mutate(
              { groupId, date, reason: reason.trim() },
              {
                onSuccess: onSuccess(onClose),
                onError: (error) =>
                  toast.error(getErrorMessage(error, t('attendance.cancelLessonError'))),
              },
            )
          }
        />
      }
    >
      <Notice
        theme="warning"
        message={t('attendance.cancelLessonWarning', { date: fmtDate(date) })}
      />
      <TextArea
        rows={3}
        value={reason}
        placeholder={t('attendance.cancelLessonReason')}
        onChange={(event) => setReason(event.target.value)}
      />
    </PlainDialog>
  );
}

/**
 * Ustoz bir vaqtda ikki guruhda (prod overlap): qaysi guruhda hisoblanishini tanlash.
 * info: { teacher, date, group, others[] }
 */
export function OverlapDialog({ info, loading, onDecide, onClose, onChooseAnother }) {
  const { t } = useTranslation(NS);
  const [decision, setDecision] = useState(info.decision ?? 'here');
  const others = info.others.join(', ');
  const hint = {
    here: t('attendance.overlap.hintHere', { group: info.group, others }),
    other: t('attendance.overlap.hintOther', { group: info.group, others }),
    both: t('attendance.overlap.hintBoth'),
  }[decision];
  return (
    <PlainDialog
      onClose={onClose}
      title={t('attendance.overlap.title')}
      footer={
        <>
          {onChooseAnother && (
            <Button size="l" variant="flat" className="me-auto" onClick={onChooseAnother}>
              {t('attendance.overlap.chooseAnother')}
            </Button>
          )}
          <Footer
            onClose={onClose}
            submitText={t('attendance.substituteConfirm')}
            loading={loading}
            onSubmit={() => onDecide(decision)}
          />
        </>
      }
    >
      <p className="m-0 text-[13px]">
        {t('attendance.overlap.intro', { teacher: info.teacher, date: fmtDate(info.date) })}
      </p>
      <p className="m-0 text-[13px] font-semibold">{t('attendance.overlap.question')}</p>
      <RadioGroup
        className="flex-col gap-2"
        value={decision}
        onChange={setDecision}
        options={[
          { value: 'here', label: t('attendance.overlap.optionGroup', { group: info.group }) },
          { value: 'other', label: t('attendance.overlap.optionGroup', { group: others }) },
          { value: 'both', label: t('attendance.overlap.optionBoth') },
        ]}
      />
      <span className="text-xs text-secondary">{hint}</span>
    </PlainDialog>
  );
}

/** Darsni boshqa ustozga berish (prod substitute) */
export function SubstituteDialog({ group, date, onClose }) {
  const { t } = useTranslation(NS);
  const branchId = useBranchId();
  const { data: teachers = [] } = useTeachers(branchId);
  const [teacher, setTeacher] = useState(null);
  const [reason, setReason] = useState('');
  const [overlap, setOverlap] = useState(null);
  const assign = useAssignSubstitute();

  const submit = (overlapDecision) =>
    assign.mutate(
      {
        groupId: group.id,
        teacherId: teacher,
        dates: [date],
        reason: reason.trim(),
        overlapDecision,
      },
      {
        onSuccess: onSuccess(onClose),
        onError: (error) => {
          const errors = error?.response?.data?.errors;
          if (error?.response?.status === 409 && errors?.code === 'teacher_overlap') {
            setOverlap(errors);
            return;
          }
          onError(t)(error);
        },
      },
    );

  if (overlap) {
    return (
      <OverlapDialog
        info={overlap}
        loading={assign.isPending}
        onDecide={submit}
        onClose={onClose}
        onChooseAnother={() => setOverlap(null)}
      />
    );
  }

  return (
    <PlainDialog
      onClose={onClose}
      title={t('attendance.substituteModalTitle')}
      subtitle={fmtDate(date)}
      footer={
        <Footer
          onClose={onClose}
          submitText={t('attendance.substituteConfirm')}
          loading={assign.isPending}
          disabled={!teacher}
          onSubmit={() => submit(undefined)}
        />
      }
    >
      <FormField label={t('attendance.substituteSelectTeacher')}>
        <Select
          value={teacher}
          onChange={setTeacher}
          placeholder={t('attendance.substituteSelectTeacher')}
          options={teachers
            .filter((item) => item.id !== group.teacher)
            .map((item) => ({ value: item.id, label: item.full_name }))}
        />
      </FormField>
      <TextArea
        rows={2}
        value={reason}
        placeholder={t('attendance.substituteReasonPlaceholder')}
        onChange={(event) => setReason(event.target.value)}
      />
    </PlainDialog>
  );
}

/** Mavjud o'rinbosar uchun qarorni o'zgartirish */
export function OverlapDecisionDialog({ substitution, info, onClose }) {
  const decide = useDecideOverlap();
  const { t } = useTranslation(NS);
  return (
    <OverlapDialog
      info={info}
      loading={decide.isPending}
      onClose={onClose}
      onDecide={(decision) =>
        decide.mutate(
          { id: substitution.id, decision },
          { onSuccess: onSuccess(onClose), onError: onError(t) },
        )
      }
    />
  );
}
