import { ArrowLeft, Copy, Phone, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMatch, useNavigate, useParams } from 'react-router';

import { LostReasonModal } from '@/components/sales/board/BoardModals';
import { LeadActivity } from '@/components/sales/lead/LeadActivity';
import { LeadFields } from '@/components/sales/lead/LeadFields';
import { errorText } from '@/components/sales/salesUtils';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { FormField } from '@/components/ui/FormField';
import { FormModal } from '@/components/ui/FormModal';
import { Select } from '@/components/ui/Select';
import { TextInput } from '@/components/ui/TextInput';
import { toast } from '@/components/ui/toast';
import { BRANCH_PAGES, branchPath } from '@/config/routes';
import { useBranchId } from '@/hooks/useBranchId';
import {
  useDeleteLead,
  useDuplicateLead,
  useLead,
  useMoveLead,
  usePipeline,
  usePipelines,
  useUpdateLead,
} from '@/hooks/useSales';
import { cn } from '@/utils/cn';
import { formatPhone } from '@/utils/phone';

/** Ism — bosilsa tahrirlanadi */
function EditableName({ lead }) {
  const { t } = useTranslation('sales');
  const update = useUpdateLead();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(lead.full_name);
  if (!editing) {
    return (
      <button
        type="button"
        title={t('detail.editName')}
        onClick={() => setEditing(true)}
        className="truncate text-start text-[22px] font-semibold hover:text-text-brand"
      >
        {lead.full_name}
      </button>
    );
  }
  const commit = () => {
    setEditing(false);
    if (name.trim() && name.trim() !== lead.full_name) {
      update.mutate(
        { id: lead.id, full_name: name.trim() },
        { onError: (error) => toast.error(errorText(error)) },
      );
    }
  };
  return (
    <TextInput
      size="l"
      autoFocus
      value={name}
      onChange={(event) => setName(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => event.key === 'Enter' && commit()}
    />
  );
}

/** Nusxa olish: shu mijoz uchun boshqa varonka / ustunda yangi lid */
function DuplicateModal({ lead, onClose, onDone }) {
  const { t } = useTranslation('sales');
  const duplicate = useDuplicateLead();
  const { data: pipelines } = usePipelines();
  const [pipelineId, setPipelineId] = useState(lead.pipeline?.id ?? '');
  const [stage, setStage] = useState('');
  const { data: pipeline } = usePipeline(pipelineId);
  return (
    <FormModal
      size="s"
      title={t('detail.duplicateTitle')}
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="flat" size="l" onClick={onClose}>
            {t('actions.cancel')}
          </Button>
          <Button
            variant="action"
            size="l"
            disabled={!stage}
            loading={duplicate.isPending}
            onClick={() =>
              duplicate
                .mutateAsync({ id: lead.id, stage })
                .then((response) => onDone(response.data))
                .catch((error) => toast.error(errorText(error)))
            }
          >
            {t('detail.duplicateConfirm')}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        <span className="text-[13px] text-secondary">
          {t('detail.duplicateMessage', { name: lead.full_name })}
        </span>
        <FormField label={t('fields.pipeline')}>
          <Select
            size="l"
            value={pipelineId}
            onChange={(value) => {
              setPipelineId(value);
              setStage('');
            }}
            options={(pipelines?.data ?? []).map((item) => ({ value: item.id, label: item.name }))}
          />
        </FormField>
        <FormField label={t('detail.duplicateTarget')}>
          <Select
            size="l"
            value={stage}
            placeholder={t('detail.duplicateNoTarget')}
            onChange={setStage}
            options={(pipeline?.data?.stages ?? [])
              .filter((item) => item.kind === 'open')
              .map((item) => ({ value: item.id, label: item.name }))}
          />
        </FormField>
      </div>
    </FormModal>
  );
}

/** Varonka bosqichlari chizig'i: bosilgan bosqichga lid o'tadi */
function StageBar({ lead, onMove }) {
  const stages = lead.pipeline?.stages ?? [];
  const current = stages.findIndex((stage) => stage.id === lead.stage);
  return (
    <div className="flex thin-scrollbar gap-1 overflow-x-auto">
      {stages.map((stage, index) => {
        const active = stage.id === lead.stage;
        const passed = stage.kind === 'open' && index < current;
        return (
          <button
            key={stage.id}
            type="button"
            onClick={() => !active && onMove(stage)}
            className={cn(
              'flex h-8 min-w-[110px] flex-1 items-center justify-center rounded-lg px-3 text-[12px] font-medium whitespace-nowrap transition-colors',
              active
                ? 'text-white'
                : passed
                  ? 'text-primary'
                  : 'bg-generic text-secondary hover:bg-generic-hover',
            )}
            style={
              active
                ? { backgroundColor: stage.color }
                : passed
                  ? { backgroundColor: `color-mix(in srgb, ${stage.color} 22%, transparent)` }
                  : undefined
            }
          >
            {stage.name}
          </button>
        );
      })}
    </div>
  );
}

/** Sotuv → lid sahifasi (prod `/sales/pipelines/:pipelineId/leads/:leadId`) */
export default function LeadPage() {
  const { t } = useTranslation(['sales', 'translation']);
  const { pipelineId, leadId } = useParams();
  const branchId = useBranchId();
  const navigate = useNavigate();
  const { data, isLoading, isError } = useLead(leadId);
  const move = useMoveLead();
  const remove = useDeleteLead();
  const [lost, setLost] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [duplicating, setDuplicating] = useState(false);
  const lead = data?.data;
  // Ijtimoiy tarmoqlar lidi (`/sales/social/leads/:leadId`) — orqaga shu doskaga qaytadi
  const social = Boolean(useMatch('/:branchId/sales/social/leads/:leadId'));
  const back = () =>
    navigate(
      branchPath(
        branchId,
        social
          ? BRANCH_PAGES.salesSocial
          : `${BRANCH_PAGES.salesPipelines}/${lead?.pipeline?.id ?? pipelineId}`,
      ),
    );

  if (isLoading) return <span className="block h-96 animate-pulse rounded-2xl bg-generic" />;
  if (isError || !lead) {
    return (
      <div className="flex flex-col items-center gap-2 py-24 text-center">
        <span className="text-[17px] font-semibold">{t('detail.notFoundTitle')}</span>
        <span className="max-w-sm text-[13px] text-secondary">{t('detail.notFoundText')}</span>
        <Button size="m" onClick={back}>
          {t('detail.back')}
        </Button>
      </div>
    );
  }

  const moveTo = (stage, reason) =>
    move
      .mutateAsync({ id: lead.id, stage: stage.id, ...(reason ? { reason } : {}) })
      .catch((error) => toast.error(t('board.moveError'), errorText(error)));

  const onMove = (stage) => {
    if (stage.kind === 'lost' && lead.status !== 'lost') setLost(stage);
    else moveTo(stage);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 rounded-2xl bg-glass p-4">
        <div className="flex items-start gap-3">
          <Button size="l" iconOnly aria-label={t('detail.back')} onClick={back}>
            <ArrowLeft size={16} />
          </Button>
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <EditableName key={lead.full_name} lead={lead} />
            <span className="flex flex-wrap items-center gap-2 text-[13px] text-secondary">
              {lead.phone_number && (
                <a
                  href={`tel:${lead.phone_number}`}
                  className="inline-flex items-center gap-1 hover:text-text-brand"
                >
                  <Phone size={13} />
                  {formatPhone(lead.phone_number)}
                </a>
              )}
              {lead.pipeline && (
                <span className="inline-flex items-center gap-1">
                  <span
                    className="size-2 rounded-full"
                    style={{ backgroundColor: lead.pipeline.color }}
                  />
                  {lead.pipeline.name}
                </span>
              )}
            </span>
          </div>
          <Button size="l" onClick={() => setDuplicating(true)}>
            <Copy size={14} />
            {t('detail.duplicate')}
          </Button>
          <Button variant="flat-danger" size="l" onClick={() => setDeleting(true)}>
            <Trash2 size={14} />
            {t('detail.delete')}
          </Button>
        </div>
        <StageBar lead={lead} onMove={onMove} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[360px_minmax(0,1fr)]">
        <div className="h-fit rounded-2xl bg-glass p-4">
          <LeadFields lead={lead} />
        </div>
        <LeadActivity leadId={lead.id} />
      </div>

      {lost && (
        <LostReasonModal
          lead={lead}
          loading={move.isPending}
          onClose={() => setLost(null)}
          onConfirm={(reason) => moveTo(lost, reason).then(() => setLost(null))}
        />
      )}
      {duplicating && (
        <DuplicateModal
          lead={lead}
          onClose={() => setDuplicating(false)}
          onDone={(copy) => {
            setDuplicating(false);
            toast.success(t('translation:salesBoard.leadCreated'));
            navigate(
              branchPath(
                branchId,
                `${BRANCH_PAGES.salesPipelines}/${copy.pipeline}/leads/${copy.id}`,
              ),
            );
          }}
        />
      )}
      <ConfirmDialog
        open={deleting}
        danger
        title={t('detail.deleteTitle')}
        message={t('detail.deleteMessage', { name: lead.full_name })}
        confirmText={t('detail.deleteConfirm')}
        loading={remove.isPending}
        onClose={() => setDeleting(false)}
        onConfirm={() =>
          remove.mutate(lead.id, {
            onSuccess: (response) => {
              toast.success(response.message);
              back();
            },
            onError: (error) => toast.error(errorText(error)),
          })
        }
      />
    </div>
  );
}
