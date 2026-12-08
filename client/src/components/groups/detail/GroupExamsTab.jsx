import { CalendarDays, GraduationCap, Pencil, Plus, Trash2, UsersRound } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DatePicker } from '@/components/ui/DatePicker';
import { FormField } from '@/components/ui/FormField';
import { FormModal } from '@/components/ui/FormModal';
import { Label } from '@/components/ui/Label';
import { Spinner } from '@/components/ui/Spinner';
import { TextArea } from '@/components/ui/TextArea';
import { TextInput } from '@/components/ui/TextInput';
import { toast } from '@/components/ui/toast';
import {
  useDeleteExam,
  useExamResults,
  useGroupExams,
  useSaveExam,
  useSubmitExamResults,
} from '@/hooks/useGroupDetail';
import { useToday } from '@/hooks/useToday';
import { getErrorMessage } from '@/services/api';
import { cn } from '@/utils/cn';
import { parseIsoDate, toIsoDate } from '@/utils/date';

import { fmtDate } from '@/components/students/detail/helpers';

const NS = ['group', 'common', 'translation'];
const STATUS_THEME = {
  completed: 'success',
  in_progress: 'info',
  canceled: 'danger',
  scheduled: 'warning',
};
const digits = (value) => value.replace(/[^\d.]/g, '');

/** Imtihon yaratish / tahrirlash (prod GroupCreateExam) */
function ExamFormModal({ groupId, exam, onClose }) {
  const { t } = useTranslation(NS);
  const save = useSaveExam();
  const [name, setName] = useState(exam?.name ?? '');
  const [date, setDate] = useState(exam?.date ? parseIsoDate(exam.date) : null);
  const [maxScore, setMaxScore] = useState(String(exam?.max_score ?? 100));
  const [passScore, setPassScore] = useState(String(exam?.passing_score ?? 60));
  const [description, setDescription] = useState(exam?.description ?? '');
  const [error, setError] = useState(null);
  const percent =
    Number(maxScore) > 0 ? Math.round((Number(passScore) / Number(maxScore)) * 100) : 0;

  const submit = () => {
    const issue =
      !name.trim() || !date || !Number(maxScore) || Number(passScore) > Number(maxScore);
    setError(issue);
    if (issue) return;
    save.mutate(
      {
        id: exam?.id,
        ...(exam ? {} : { group: groupId }),
        name: name.trim(),
        date: toIsoDate(date),
        max_score: Number(maxScore),
        passing_score: Number(passScore),
        description: description.trim() || null,
      },
      {
        onSuccess: () => {
          toast.success(t('common:success'));
          onClose();
        },
        onError: (err) => toast.error(getErrorMessage(err, t('common:error'))),
      },
    );
  };

  return (
    <FormModal
      onClose={onClose}
      title={exam ? t('translation:groupDetail.editExam') : t('createExam.title')}
      footer={
        <div className="flex justify-end gap-3">
          <Button size="l" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button variant="action" size="l" loading={save.isPending} onClick={submit}>
            {exam ? t('common.save') : t('createExam.createExam')}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <span className="text-[15px] font-semibold">{t('createExam.mainInformation')}</span>
        <FormField label={t('createExam.examName')}>
          <TextInput
            size="l"
            value={name}
            invalid={error && !name.trim()}
            placeholder={t('createExam.examNamePlaceholder')}
            onChange={(event) => setName(event.target.value)}
          />
        </FormField>
        <FormField label={t('createExam.examDate')}>
          <DatePicker value={date} onChange={setDate} invalid={error && !date} />
        </FormField>
        <span className="text-[15px] font-semibold">{t('createExam.scoring')}</span>
        <div className="grid grid-cols-2 gap-3">
          <FormField label={t('createExam.maximumScore')}>
            <TextInput
              size="l"
              inputMode="decimal"
              value={maxScore}
              onChange={(event) => setMaxScore(digits(event.target.value))}
            />
          </FormField>
          <FormField label={t('createExam.passScore')}>
            <TextInput
              size="l"
              inputMode="decimal"
              value={passScore}
              invalid={error && Number(passScore) > Number(maxScore)}
              onChange={(event) => setPassScore(digits(event.target.value))}
            />
          </FormField>
        </div>
        <span className="text-xs text-secondary">
          {t('createExam.passingPercentage', { percent })}
        </span>
        <span className="text-[15px] font-semibold">{t('createExam.additionalInformation')}</span>
        <FormField label={t('createExam.examDescription')}>
          <TextArea
            rows={3}
            value={description}
            placeholder={t('createExam.examDescriptionPlaceholder')}
            onChange={(event) => setDescription(event.target.value)}
          />
        </FormField>
      </div>
    </FormModal>
  );
}

/** Imtihon natijalari (prod GroupExamDetail): qatnashdi, ball, o'tdi */
function ExamResultsModal({ exam, onClose }) {
  const { t } = useTranslation(NS);
  const { data: rows = [], isLoading } = useExamResults(exam.id);
  const submit = useSubmitExamResults();
  const save = useSaveExam();
  const [scores, setScores] = useState({});
  const [attended, setAttended] = useState({});
  const scoreOf = (row) => scores[row.student_id] ?? (row.score === null ? '' : String(row.score));
  const attendedOf = (row) => attended[row.student_id] ?? row.attended;
  const filled = rows.filter((row) => attendedOf(row) && scoreOf(row) !== '').length;

  const results = () =>
    rows.map((row) => ({
      student_id: row.student_id,
      attended: attendedOf(row),
      score: attendedOf(row) && scoreOf(row) !== '' ? Number(scoreOf(row)) : null,
    }));
  const onError = (key) => (error) => toast.error(getErrorMessage(error, t(key)));

  return (
    <FormModal
      onClose={onClose}
      size="l"
      title={exam.name}
      footer={
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex-1 text-xs text-secondary">
            {t('exams.filledCount', { count: filled, total: rows.length })}
          </span>
          {exam.status !== 'completed' && (
            <Button
              size="l"
              loading={save.isPending}
              onClick={() =>
                save.mutate(
                  { id: exam.id, status: 'completed' },
                  {
                    onSuccess: () => toast.success(t('exams.markedCompleted')),
                    onError: onError('exams.completeError'),
                  },
                )
              }
            >
              {t('exams.markCompleted')}
            </Button>
          )}
          <Button
            variant="action"
            size="l"
            loading={submit.isPending}
            onClick={() =>
              submit.mutate(
                { id: exam.id, results: results() },
                {
                  onSuccess: () => {
                    toast.success(t('exams.resultsSaved'));
                    onClose();
                  },
                  onError: onError('exams.resultsError'),
                },
              )
            }
          >
            {t('common.save')}
          </Button>
        </div>
      }
    >
      <div className="mb-3 flex flex-wrap gap-4 text-[13px]">
        <span>
          <span className="text-secondary">{t('exams.passScore')}: </span>
          <b>{exam.passing_score}</b>
          <span className="text-secondary"> / {exam.max_score}</span>
        </span>
        <span>
          <span className="text-secondary">{t('exams.averageScore')}: </span>
          <b>{exam.average_score ?? '—'}</b>
        </span>
        <span>
          <span className="text-secondary">{t('exams.participated')}: </span>
          <b>
            {exam.exam_participants_count}/{exam.participants_count}
          </b>
        </span>
      </div>
      {isLoading ? (
        <div className="flex justify-center py-8">
          <Spinner />
        </div>
      ) : (
        <table className="sh-table w-full">
          <thead>
            <tr>
              <th>{t('attendance.student')}</th>
              <th className="w-24 text-center">{t('exams.attended')}</th>
              <th className="w-32">
                {t('exams.score')} / {exam.max_score}
              </th>
              <th className="w-20 text-center">{t('exams.passed')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const on = attendedOf(row);
              const score = scoreOf(row);
              const passed = on && score !== '' ? Number(score) >= exam.passing_score : null;
              return (
                <tr key={row.student_id}>
                  <td>
                    <span className="flex items-center gap-2">
                      <Avatar name={row.full_name} src={row.photo} size="s" />
                      {row.full_name}
                    </span>
                  </td>
                  <td className="text-center">
                    <Checkbox
                      checked={on}
                      onChange={(value) =>
                        setAttended((state) => ({ ...state, [row.student_id]: value }))
                      }
                    />
                  </td>
                  <td>
                    <TextInput
                      size="m"
                      inputMode="decimal"
                      disabled={!on}
                      value={score}
                      invalid={score !== '' && Number(score) > exam.max_score}
                      onChange={(event) =>
                        setScores((state) => ({
                          ...state,
                          [row.student_id]: digits(event.target.value),
                        }))
                      }
                    />
                  </td>
                  <td className="text-center">
                    {passed === null ? (
                      <span className="text-secondary">—</span>
                    ) : (
                      <Label theme={passed ? 'success' : 'danger'}>{passed ? '✓' : '✕'}</Label>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </FormModal>
  );
}

/** "Imtihonlar" tabi (prod xo) */
export function GroupExamsTab({ groupId }) {
  const { t } = useTranslation(NS);
  const today = useToday();
  const todayIso = toIsoDate(today);
  const { data: exams = [], isLoading } = useGroupExams(groupId);
  const remove = useDeleteExam();
  const [form, setForm] = useState(null);
  const [results, setResults] = useState(null);
  const [deleting, setDeleting] = useState(null);

  return (
    <div className="flex flex-col">
      <div className="mb-4 flex flex-row items-center justify-between sm:mb-6">
        <span className="text-[15px] font-semibold">{t('detail.tabs.exams')}</span>
        <Button variant="action" size="m" onClick={() => setForm({})}>
          <Plus size={14} />
          {t('exams.newExam')}
        </Button>
      </div>
      {isLoading ? (
        <div className="flex justify-center py-8">
          <Spinner />
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {exams.map((exam) => {
            const future = exam.date > todayIso;
            const progress =
              exam.participants_count > 0
                ? Math.round((exam.exam_participants_count / exam.participants_count) * 100)
                : 0;
            return (
              <div key={exam.id} className="rounded-xl bg-inset p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <span className="text-[13px] font-semibold">{exam.name}</span>
                      <Label theme={STATUS_THEME[exam.status] ?? 'warning'}>
                        {t(`exams.status.${exam.status}`)}
                      </Label>
                    </div>
                    <div className="mb-2 flex flex-wrap items-center gap-4 text-xs text-secondary">
                      <span className="flex items-center gap-1">
                        <CalendarDays size={13} />
                        {fmtDate(exam.date)}
                      </span>
                      <span className="flex items-center gap-1">
                        <GraduationCap size={13} />
                        {exam.max_score}
                      </span>
                    </div>
                    <div className="mb-2 flex flex-wrap items-center gap-4 text-xs">
                      <span>
                        <span className="text-secondary">{t('exams.passScore')}: </span>
                        <span className="font-medium">{exam.passing_score}</span>
                      </span>
                      {exam.average_score !== null && (
                        <span>
                          <span className="text-secondary">{t('exams.averageScore')}: </span>
                          <span className="font-medium">{exam.average_score}</span>
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 text-xs text-secondary">
                      <span className="flex items-center gap-1">
                        <UsersRound size={13} />
                        {exam.exam_participants_count}/{exam.participants_count}
                      </span>
                      {exam.participants_count > 0 && (
                        <span className="sh-meter sh-tone_positive w-20">
                          <i style={{ width: `${progress}%` }} />
                        </span>
                      )}
                    </div>
                    {exam.description && (
                      <p className="m-0 mt-2 text-xs text-secondary">{exam.description}</p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      variant="flat"
                      size="s"
                      iconOnly
                      disabled={future}
                      title={future ? t('exams.resultNotAvailableYet') : t('exams.results')}
                      aria-label={t('exams.results')}
                      onClick={() => setResults(exam)}
                    >
                      <UsersRound size={16} />
                    </Button>
                    <Button
                      variant="flat"
                      size="s"
                      iconOnly
                      title={t('translation:groupDetail.editExam')}
                      aria-label={t('translation:groupDetail.editExam')}
                      onClick={() => setForm({ exam })}
                    >
                      <Pencil size={16} />
                    </Button>
                    <Button
                      variant="flat-danger"
                      size="s"
                      iconOnly
                      title={t('translation:groupDetail.deleteExam')}
                      aria-label={t('translation:groupDetail.deleteExam')}
                      onClick={() => setDeleting(exam)}
                    >
                      <Trash2 size={16} />
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
          {exams.length === 0 && (
            <div className={cn('py-8 text-center text-[13px] text-secondary')}>
              {t('exams.noExams')}
            </div>
          )}
        </div>
      )}
      {form && <ExamFormModal groupId={groupId} exam={form.exam} onClose={() => setForm(null)} />}
      {results && <ExamResultsModal exam={results} onClose={() => setResults(null)} />}
      <ConfirmDialog
        open={Boolean(deleting)}
        danger
        title={t('translation:groupDetail.deleteExam')}
        message={t('translation:groupDetail.deleteExamConfirm')}
        confirmText={t('notes.delete')}
        loading={remove.isPending}
        onClose={() => setDeleting(null)}
        onConfirm={() =>
          remove.mutate(deleting.id, {
            onSuccess: () => setDeleting(null),
            onError: (error) => toast.error(getErrorMessage(error, t('common:error'))),
          })
        }
      />
    </div>
  );
}
