import { zodResolver } from '@hookform/resolvers/zod';
import { FolderPlus, Info, LockKeyhole, UserPen, X } from 'lucide-react';
import { Suspense, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';
import { CloseGuardDialog } from '@/components/ui/CloseGuardDialog';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DatePicker } from '@/components/ui/DatePicker';
import { Modal } from '@/components/ui/Modal';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { PhoneInput } from '@/components/ui/PhoneInput';
import { RadioGroup } from '@/components/ui/RadioGroup';
import { Select } from '@/components/ui/Select';
import { TextInput } from '@/components/ui/TextInput';
import { Spinner } from '@/components/ui/Spinner';
import { toast } from '@/components/ui/toast';
import { useBranchId } from '@/hooks/useBranchId';
import { useCloseGuard } from '@/hooks/useCloseGuard';
import { useEditStudent, useRestoreStudent } from '@/hooks/useStudentDetail';
import { useCreateStudent, useTags } from '@/hooks/useStudents';
import { useToday } from '@/hooks/useToday';
import { getErrorKey, getErrorMessage } from '@/services/api';

import { AddFieldMenu, ExtraFieldsCard } from './ExtraFields';
import { Field, FormCard } from './FormCard';
import { GroupAssignCard } from './GroupAssignCard';
import { LeadEntryPopover } from './LeadEntryPopover';
import { PhotoCard } from './PhotoCard';
import { addStudentSchema, defaultValues, filledExtras, fromStudent, toPayload } from './schema';
import { fmtDate } from '../detail/helpers';

const NAMESPACES = ['student', 'common', 'sales', 'group'];

/** Oyna ichki qismi — prod tarjimalari yuklangandan keyin chiziladi. */
function AddStudentForm({ onClose, onRequestClose, student }) {
  const { t } = useTranslation(NAMESPACES);
  const branchId = useBranchId();
  const today = useToday();
  const editing = Boolean(student);
  const { data: tags = [] } = useTags(branchId);
  const create = useCreateStudent();
  const edit = useEditStudent(student?.id);
  const mutation = editing ? edit : create;
  // Shu telefon bilan arxivdagi o'quvchi bor (409) — yangisini ochish o'rniga tiklash taklif qilinadi
  const [archived, setArchived] = useState(null);
  const restore = useRestoreStudent(archived?.student_id);
  const [initial] = useState(() => (editing ? fromStudent(student) : defaultValues(today)));

  const [extras, setExtras] = useState(() => (editing ? filledExtras(initial) : []));
  const [showGroups, setShowGroups] = useState(false);
  const [showAccount, setShowAccount] = useState(false);

  const {
    control,
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(addStudentSchema),
    defaultValues: initial,
  });

  const message = (error) => error && t(error.message);

  const onSubmit = handleSubmit((values) => {
    const { groups, password, ...fields } = toPayload(values);
    mutation.mutate(editing ? fields : { ...fields, groups, password, branch: branchId }, {
      onSuccess: () => {
        toast.success(t('common:success'));
        onClose();
      },
      onError: (error) => {
        const found =
          error?.response?.status === 409 ? error.response.data?.data?.archived_student : null;
        if (found) setArchived(found);
        else toast.error(getErrorMessage(error, t(getErrorKey(error))));
      },
    });
  });

  const archivedDetails = archived
    ? [
        archived.archived_at &&
          `${t('modify.archivedConfirm.archivedAt')}: ${fmtDate(archived.archived_at.slice(0, 10))}`,
        archived.archive_reason_name &&
          `${t('modify.archivedConfirm.reason')}: ${archived.archive_reason_name}`,
        archived.comment && `${t('modify.archivedConfirm.comment')}: ${archived.comment}`,
      ].filter(Boolean)
    : [];

  const restoreArchived = () =>
    restore.mutate(undefined, {
      onSuccess: () => {
        toast.success(t('common:success'));
        setArchived(null);
        onClose();
      },
      onError: (error) => toast.error(getErrorMessage(error, t('common:error'))),
    });

  return (
    <>
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[var(--sh-modal-line)] px-4 py-3 md:px-6 md:py-4">
        <div className="flex min-w-0 items-center gap-2">
          <h2 id="add-student-title" className="m-0 truncate text-[20px] leading-6 font-semibold">
            {t(editing ? 'student:modify.editTitle' : 'student:modify.createTitle')}
          </h2>
          {!editing && <LeadEntryPopover />}
        </div>
        <button
          type="button"
          onClick={onRequestClose}
          aria-label={t('common:close')}
          className="flex size-7 shrink-0 items-center justify-center rounded-[10px] bg-ctl-hover text-primary transition-colors hover:bg-[var(--sh-line-hover)]"
        >
          <X size={16} />
        </button>
      </div>

      <div className="min-h-0 flex-1 thin-scrollbar overflow-auto p-4 md:px-6 md:py-5">
        <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
          <Controller
            name="photo"
            control={control}
            render={({ field }) => <PhotoCard value={field.value} onChange={field.onChange} />}
          />

          <FormCard
            icon={<Info size={16} aria-hidden="true" />}
            iconClass="text-text-brand"
            title={t('student:modify.form.mainInfo')}
          >
            <Field
              label={t('student:modify.form.fullName')}
              htmlFor="student-full-name"
              error={message(errors.fullName)}
            >
              <TextInput
                id="student-full-name"
                size="l"
                startIcon={<UserPen size={16} />}
                invalid={Boolean(errors.fullName)}
                autoComplete="off"
                {...register('fullName')}
              />
            </Field>

            <Field
              label={t('student:modify.form.phone')}
              htmlFor="student-phone"
              error={message(errors.phone)}
            >
              <Controller
                name="phone"
                control={control}
                render={({ field }) => (
                  <PhoneInput
                    id="student-phone"
                    size="l"
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    invalid={Boolean(errors.phone)}
                  />
                )}
              />
            </Field>

            <div className="flex flex-col gap-2">
              <span className="text-[13px] leading-[18px]">{t('student:modify.form.gender')}</span>
              <Controller
                name="gender"
                control={control}
                render={({ field }) => (
                  <RadioGroup
                    ariaLabel={t('student:modify.form.gender')}
                    value={field.value}
                    onChange={field.onChange}
                    invalid={Boolean(errors.gender)}
                    options={[
                      { value: 'male', label: t('student:modify.form.male') },
                      { value: 'female', label: t('student:modify.form.female') },
                    ]}
                  />
                )}
              />
              {errors.gender && (
                <span role="alert" className="text-[12px] leading-4 text-danger">
                  {message(errors.gender)}
                </span>
              )}
            </div>

            <Field label={t('student:modify.form.joinedDate')} error={message(errors.joinedDate)}>
              <Controller
                name="joinedDate"
                control={control}
                render={({ field }) => (
                  <DatePicker
                    value={field.value}
                    onChange={field.onChange}
                    invalid={Boolean(errors.joinedDate)}
                    ariaLabel={t('student:modify.form.joinedDate')}
                  />
                )}
              />
            </Field>
          </FormCard>

          <ExtraFieldsCard
            visible={extras}
            control={control}
            register={register}
            errors={errors.extras}
            onRemove={(key) => setExtras((list) => list.filter((k) => k !== key))}
          />

          <FormCard>
            <Field label={t('student:modify.form.tags')}>
              <Controller
                name="tags"
                control={control}
                render={({ field }) => (
                  <Select
                    multiple
                    value={field.value}
                    onChange={field.onChange}
                    placeholder={t('student:modify.form.tagsPlaceholder')}
                    ariaLabel={t('student:modify.form.tags')}
                    options={tags.map((tag) => ({
                      value: tag.id,
                      label: tag.name,
                      dot: tag.color,
                    }))}
                  />
                )}
              />
            </Field>
          </FormCard>

          {showGroups && (
            <Controller
              name="groups"
              control={control}
              render={({ field }) => (
                <GroupAssignCard
                  value={field.value}
                  onChange={field.onChange}
                  errors={errors.groups}
                  onRemove={() => {
                    setShowGroups(false);
                    setValue('groups', []);
                  }}
                />
              )}
            />
          )}

          {showAccount && (
            <FormCard
              icon={<LockKeyhole size={16} aria-hidden="true" />}
              iconClass="text-amber-500"
              title={t('student:modify.form.accountSettings')}
              onRemove={() => {
                setShowAccount(false);
                setValue('password', '');
              }}
              removeLabel={t('common:close')}
            >
              <Field label={t('student:modify.form.password')} htmlFor="student-password">
                <PasswordInput
                  id="student-password"
                  size="l"
                  autoComplete="new-password"
                  {...register('password')}
                />
              </Field>
            </FormCard>
          )}

          {editing && (
            <p className="m-0 text-xs leading-4 text-secondary">
              {t('student:modify.form.groupsOnPage')}
            </p>
          )}

          <div className="flex flex-nowrap gap-1.5">
            {!editing && !showGroups && (
              <Button
                size="l"
                className="flex-auto"
                startIcon={<FolderPlus size={16} aria-hidden="true" />}
                onClick={() => setShowGroups(true)}
              >
                {t('student:modify.form.addToGroups')}
              </Button>
            )}
            {!editing && !showAccount && (
              <Button
                size="l"
                className="flex-auto"
                startIcon={<LockKeyhole size={16} aria-hidden="true" />}
                onClick={() => setShowAccount(true)}
              >
                {t('student:modify.form.setPassword')}
              </Button>
            )}
            <AddFieldMenu
              visible={extras}
              onAdd={(key) => setExtras((list) => [...list, key])}
              className="flex-auto"
            />
          </div>

          <div className="sticky bottom-0">
            <Button type="submit" variant="action" size="l" fullWidth loading={mutation.isPending}>
              {t('student:modify.form.saveStudent')}
            </Button>
          </div>
        </form>
      </div>
      <ConfirmDialog
        open={Boolean(archived)}
        title={t('modify.archivedConfirm.title')}
        message={
          <span className="whitespace-pre-line">
            {[
              t('modify.archivedConfirm.message', { name: archived?.full_name }),
              archivedDetails.join('\n'),
            ]
              .filter(Boolean)
              .join('\n\n')}
          </span>
        }
        confirmText={t('modify.archivedConfirm.confirm')}
        loading={restore.isPending}
        onConfirm={restoreArchived}
        onClose={() => setArchived(null)}
      />
    </>
  );
}

/** "Talaba qo'shish" oynasi (menyudagi tugmadan ochiladi). */
export function AddStudentModal({ open, onClose, student }) {
  return open ? <AddStudentDialog onClose={onClose} student={student} /> : null;
}

function AddStudentDialog({ onClose, student }) {
  const guard = useCloseGuard(onClose);
  return (
    <Modal
      open
      onClose={guard.requestClose}
      labelledBy="add-student-title"
      className="flex max-h-[calc(100dvh-56px)] w-[480px] max-w-[calc(100vw-32px)] flex-col overflow-hidden bg-[var(--sh-modal-body)] shadow-[0_24px_60px_-18px_rgba(15,23,42,0.35)]"
    >
      {/* Prod tarjimalari (student, common, sales, group) yuklanguncha */}
      <Suspense
        fallback={
          <div className="flex h-40 items-center justify-center text-secondary">
            <Spinner />
          </div>
        }
      >
        <div className="contents" {...guard.trackProps}>
          <AddStudentForm onClose={onClose} onRequestClose={guard.requestClose} student={student} />
        </div>
      </Suspense>
      <CloseGuardDialog {...guard.dialogProps} />
    </Modal>
  );
}
