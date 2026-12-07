import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ReasonSelect } from '@/components/students/detail/modals/shared';
import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { PlainDialog } from '@/components/ui/PlainDialog';
import { TextArea } from '@/components/ui/TextArea';
import { toast } from '@/components/ui/toast';
import { useArchiveStudents } from '@/hooks/useStudents';
import { getErrorMessage } from '@/services/api';

/** Tanlangan o'quvchilarni arxivlash — sabab majburiy, izoh ixtiyoriy (prod BulkArchiveModal) */
export function BulkArchiveModal({ ids, onClose, onDone }) {
  const { t } = useTranslation(['common', 'student']);
  const archive = useArchiveStudents();
  const [reason, setReason] = useState(null);
  const [comment, setComment] = useState('');

  const submit = () => {
    if (!reason) return;
    archive.mutate(
      { ids, reasonId: reason, comment: comment.trim() },
      {
        onSuccess: (data) => {
          toast.success(data?.message ?? t('success'));
          onDone?.();
          onClose();
        },
        onError: (error) => toast.error(getErrorMessage(error, t('error'))),
      },
    );
  };

  return (
    <PlainDialog
      onClose={onClose}
      title={t('batchActions.archiveTitle')}
      subtitle={t('batchActions.archiveConfirm', { count: ids.length })}
      footer={
        <>
          <Button size="l" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button
            variant="outlined-danger"
            size="l"
            loading={archive.isPending}
            disabled={!reason}
            onClick={submit}
          >
            {t('batchActions.archive')}
          </Button>
        </>
      }
    >
      <FormField label={`${t('archiveReason.title')} *`}>
        <ReasonSelect
          kind="archive"
          value={reason}
          onChange={setReason}
          placeholder={t('archiveReason.title')}
        />
      </FormField>
      <TextArea
        rows={3}
        value={comment}
        placeholder={t('templates.descriptionPlaceholder')}
        onChange={(event) => setComment(event.target.value)}
      />
    </PlainDialog>
  );
}
