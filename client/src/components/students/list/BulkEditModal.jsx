import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { PlainDialog } from '@/components/ui/PlainDialog';
import { Select } from '@/components/ui/Select';
import { toast } from '@/components/ui/toast';
import {
  useAssignGroups,
  useBulkUpdateStudents,
  useEnrollStudents,
  useTags,
} from '@/hooks/useStudents';
import { getErrorMessage } from '@/services/api';

/**
 * Tanlanganlarni tahrirlash (prod batchActions.editTitle): guruhga qo'shish, teg qo'shish /
 * olib tashlash, yangi parol. Faqat to'ldirilgan maydonlar o'zgaradi.
 */
export function BulkEditModal({ ids, branchId, onClose, onDone }) {
  const { t } = useTranslation(['common', 'student']);
  const { data: groups = [] } = useAssignGroups(branchId, '', true);
  const { data: tags = [] } = useTags(branchId);
  const enroll = useEnrollStudents();
  const update = useBulkUpdateStudents();
  const [groupIds, setGroupIds] = useState([]);
  const [tagsAdd, setTagsAdd] = useState([]);
  const [tagsRemove, setTagsRemove] = useState([]);
  const [password, setPassword] = useState('');

  const filled = groupIds.length || tagsAdd.length || tagsRemove.length || password.trim();
  const tagOptions = tags.map((tag) => ({ value: tag.id, label: tag.name, dot: tag.color }));
  const fail = (error) => toast.error(getErrorMessage(error, t('error')));

  const submit = async () => {
    try {
      if (groupIds.length) {
        const result = await enroll.mutateAsync({ studentIds: ids, groupIds });
        toast.success(result?.message ?? t('success'));
      }
      if (tagsAdd.length || tagsRemove.length || password.trim()) {
        const result = await update.mutateAsync({
          ids,
          tag_ids_add: tagsAdd,
          tag_ids_remove: tagsRemove,
          ...(password.trim() ? { password: password.trim() } : {}),
        });
        toast.success(result?.message ?? t('success'));
      }
      onDone?.();
      onClose();
    } catch (error) {
      fail(error);
    }
  };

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
            loading={enroll.isPending || update.isPending}
            disabled={!filled}
            onClick={submit}
          >
            {t('save')}
          </Button>
        </>
      }
    >
      <FormField label={t('student:studentsList.columns.groups')}>
        <Select
          multiple
          value={groupIds}
          onChange={setGroupIds}
          placeholder={t('student:studentsList.columns.groups')}
          options={groups.map((g) => ({
            value: g.id,
            label: [g.name, g.teacher].filter(Boolean).join(' · '),
          }))}
        />
      </FormField>
      <FormField label={t('batchActions.tagsAdd')}>
        <Select
          multiple
          value={tagsAdd}
          onChange={setTagsAdd}
          placeholder={t('batchActions.tagsAdd')}
          options={tagOptions}
        />
      </FormField>
      <FormField label={t('batchActions.tagsRemove')}>
        <Select
          multiple
          value={tagsRemove}
          onChange={setTagsRemove}
          placeholder={t('batchActions.tagsRemove')}
          options={tagOptions}
        />
      </FormField>
      <FormField label={t('batchActions.newPassword')}>
        <PasswordInput
          size="l"
          value={password}
          autoComplete="new-password"
          onChange={(event) => setPassword(event.target.value)}
        />
      </FormField>
    </PlainDialog>
  );
}
