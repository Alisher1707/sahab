import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Select } from '@/components/ui/Select';
import { TextArea } from '@/components/ui/TextArea';
import { TextInput } from '@/components/ui/TextInput';
import { toast } from '@/components/ui/toast';
import { useBranches } from '@/hooks/useAccount';
import { useCourses } from '@/hooks/useGroupDetail';
import {
  useLeadSources,
  useResponsibleOptions,
  useSalesTags,
  useUpdateLead,
} from '@/hooks/useSales';
import { formatDateDot } from '@/utils/date';

import { errorText, money } from '../salesUtils';

function Row({ label, children }) {
  return (
    <div className="grid grid-cols-[120px_minmax(0,1fr)] items-center gap-2 py-1.5">
      <span className="text-[12px] text-secondary">{label}</span>
      <div className="min-w-0 text-[13px]">{children}</div>
    </div>
  );
}

/** Matn / raqam maydoni: fokusdan chiqqanda yoki Enter bosilganda saqlanadi */
function InlineInput({ value, onSave, type = 'text', placeholder }) {
  const [draft, setDraft] = useState(value ?? '');
  const commit = () => {
    if (String(draft) !== String(value ?? '')) onSave(draft);
  };
  return (
    <TextInput
      size="m"
      type={type}
      value={draft}
      placeholder={placeholder}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
    />
  );
}

/** Lid anketasi: mas'ul, manba, kurs, filial, byudjet, teglar, izoh va kelib chiqishi */
export function LeadFields({ lead }) {
  const { t } = useTranslation(['sales', 'translation', 'marketing-connect']);
  const update = useUpdateLead();
  const { data: staff } = useResponsibleOptions();
  const { data: sources } = useLeadSources();
  const { data: tags } = useSalesTags();
  const { data: courses } = useCourses();
  const { data: branches } = useBranches();
  const save = (changes) =>
    update.mutate(
      { id: lead.id, ...changes },
      { onError: (error) => toast.error(errorText(error)) },
    );
  const none = t('translation:salesBoard.empty');
  const channel = lead.attribution?.channel;

  return (
    <div className="flex flex-col divide-y divide-line">
      <Row label={t('fields.responsible')}>
        <Select
          size="m"
          value={lead.responsible?.id ?? ''}
          placeholder={t('fields.responsiblePlaceholder')}
          onChange={(value) => save({ responsible: value || null })}
          options={(staff?.data ?? []).map((item) => ({ value: item.id, label: item.name }))}
        />
      </Row>
      <Row label={t('leadForm.source')}>
        <Select
          size="m"
          value={lead.source?.id ?? ''}
          placeholder={t('leadForm.sourcePlaceholder')}
          onChange={(value) => save({ source: value || null })}
          options={(sources?.data ?? []).map((item) => ({ value: item.id, label: item.name }))}
        />
      </Row>
      <Row label={t('fields.course')}>
        <Select
          size="m"
          value={lead.course?.id ?? ''}
          placeholder={t('fields.coursePlaceholder')}
          onChange={(value) => save({ course: value || null })}
          options={(courses ?? []).map((item) => ({ value: item.id, label: item.name }))}
        />
      </Row>
      <Row label={t('fields.branch')}>
        <Select
          size="m"
          value={lead.branch?.id ?? ''}
          placeholder={t('fields.branchPlaceholder')}
          onChange={(value) => save({ branch: value || null })}
          options={(branches ?? []).map((item) => ({ value: item.id, label: item.name }))}
        />
      </Row>
      <Row label={t('translation:salesBoard.budget')}>
        <InlineInput
          key={lead.budget ?? ''}
          type="number"
          value={lead.budget ?? ''}
          onSave={(value) => save({ budget: value === '' ? null : Number(value) })}
        />
      </Row>
      <Row label={t('leadForm.tags')}>
        <Select
          size="m"
          multiple
          value={lead.tags.map((tag) => tag.id)}
          placeholder={t('leadForm.tagsPlaceholder')}
          onChange={(value) => save({ tags: value })}
          options={(tags?.data ?? []).map((item) => ({ value: item.id, label: item.name }))}
        />
      </Row>
      <Row label={t('translation:salesBoard.comment')}>
        <CommentField
          key={lead.comment}
          value={lead.comment}
          onSave={(comment) => save({ comment })}
        />
      </Row>
      <div className="flex flex-col gap-1 py-2 text-[12px]">
        <span className="font-semibold text-secondary">
          {t('translation:salesBoard.attribution')}
        </span>
        <span>
          {t('translation:salesBoard.channel')}:{' '}
          {channel ? t(`marketing-connect:channels.${channel}`, { defaultValue: channel }) : none}
        </span>
        {lead.attribution?.campaign && (
          <span>
            {t('translation:salesBoard.campaign')}: {lead.attribution.campaign}
          </span>
        )}
        {lead.attribution?.link && (
          <span>
            {t('translation:salesBoard.link')}: {lead.attribution.link}
          </span>
        )}
        {lead.lost_reason && (
          <span className="text-text-danger">
            {t('translation:salesBoard.lostReason')}: {lead.lost_reason}
          </span>
        )}
        {lead.paid_amount > 0 && (
          <span className="text-text-positive">{money(lead.paid_amount)}</span>
        )}
        <span className="text-hint">
          {t('fields.createdAt', { date: formatDateDot(new Date(lead.created_at)) })}
          {lead.created_by_name && ` · ${lead.created_by_name}`}
        </span>
      </div>
    </div>
  );
}

function CommentField({ value, onSave }) {
  const [draft, setDraft] = useState(value ?? '');
  return (
    <TextArea
      rows={2}
      value={draft}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => draft !== (value ?? '') && onSave(draft)}
    />
  );
}
