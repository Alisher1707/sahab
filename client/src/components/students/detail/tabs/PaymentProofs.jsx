import {
  Download,
  ExternalLink,
  FileText,
  Paperclip,
  Plus,
  ReceiptText,
  Trash2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Label } from '@/components/ui/Label';
import { PlainDialog } from '@/components/ui/PlainDialog';
import { Spinner } from '@/components/ui/Spinner';
import { toast } from '@/components/ui/toast';
import { useDeleteProof, useUploadProof } from '@/hooks/useStudentDetail';
import { getErrorMessage } from '@/services/api';
import { studentDetailService } from '@/services/studentDetail.service';
import { cn } from '@/utils/cn';
import { formatNumber } from '@/utils/number';

import { fmtDate, fmtDateTime } from '../helpers';

/** Rasm yoki PDF, 10 MB gacha (server ham shuni tekshiradi) */
const ACCEPT = 'image/jpeg,image/png,image/webp,image/heic,application/pdf';
const MAX_BYTES = 10 * 1024 * 1024;

/** Tekshiruv natijasi → rang (prod qs) */
const VERDICT_THEME = {
  match: 'success',
  unchecked: 'normal',
  amount_mismatch: 'warning',
  old_date: 'warning',
  duplicate: 'danger',
  unreadable: 'danger',
  failed: 'danger',
  not_receipt: 'danger',
};
const ICON_COLOR = {
  success: 'text-text-positive',
  warning: 'text-text-warning',
  danger: 'text-text-danger',
  normal: 'text-secondary',
};
/** Bir nechta chek bo'lsa — eng "yomon" natija rangi (prod Gs) */
function proofsTone(proofs) {
  const themes = proofs.map((proof) => VERDICT_THEME[proof.verdict] ?? 'normal');
  return ['danger', 'warning', 'success'].find((theme) => themes.includes(theme)) ?? 'normal';
}

/** Chek yuklash: fayl tanlash + tekshiruv + mutatsiya */
function useProofUpload(studentId, paymentId) {
  const { t } = useTranslation('student');
  const upload = useUploadProof(studentId);
  const inputRef = useRef(null);
  const onChange = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > MAX_BYTES) {
      toast.error(t('paymentsTab.proof.uploadFailed'));
      return;
    }
    upload.mutate(
      { paymentId, file },
      {
        onSuccess: () => toast.success(t('paymentsTab.proof.uploaded')),
        onError: (error) =>
          toast.error(getErrorMessage(error, t('paymentsTab.proof.uploadFailed'))),
      },
    );
  };
  const input = (
    <input ref={inputRef} type="file" accept={ACCEPT} className="hidden" onChange={onChange} />
  );
  return { input, pick: () => inputRef.current?.click(), loading: upload.isPending };
}

/** Jadval katagi: chek bor bo'lsa — ikonka (bosilsa ko'rish), yo'q bo'lsa — biriktirish */
export function ProofCell({ payment, studentId, onOpen }) {
  const { t } = useTranslation('student');
  const { input, pick, loading } = useProofUpload(studentId, payment.id);
  const proofs = payment.proofs ?? [];

  if (proofs.length) {
    return (
      <Button
        variant="flat"
        size="s"
        onClick={() => onOpen(payment)}
        title={t('paymentsTab.proof.open')}
        aria-label={t('paymentsTab.proof.open')}
      >
        <ReceiptText size={16} className={ICON_COLOR[proofsTone(proofs)]} />
        {proofs.length > 1 && <span className="text-[11px] tabular-nums">{proofs.length}</span>}
      </Button>
    );
  }
  if (!payment.can_attach_proof) return <span className="text-hint">—</span>;
  return (
    <>
      {input}
      <Button
        variant="flat"
        size="s"
        iconOnly
        loading={loading}
        onClick={pick}
        title={t('paymentsTab.proof.attach')}
        aria-label={t('paymentsTab.proof.attach')}
        className="text-secondary"
      >
        <Paperclip size={15} />
      </Button>
    </>
  );
}

/** Chek faylini token bilan yuklab, vaqtinchalik URL qiladi */
function useProofUrl(id) {
  const [state, setState] = useState({ url: null, failed: false, loading: true });
  useEffect(() => {
    let url = null;
    let cancelled = false;
    studentDetailService
      .proofFile(id)
      .then((blob) => {
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setState({ url, failed: false, loading: false });
      })
      .catch(() => !cancelled && setState({ url: null, failed: true, loading: false }));
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [id]);
  return state;
}

function ProofPreview({ proof }) {
  const { t } = useTranslation('student');
  const { url, failed, loading } = useProofUrl(proof.id);
  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Spinner />
      </div>
    );
  }
  if (failed || !url) {
    return (
      <div className="flex h-40 items-center justify-center text-[13px] text-text-danger">
        {t('paymentsTab.proof.loadFailed')}
      </div>
    );
  }
  const extension = proof.is_pdf ? 'pdf' : (proof.file_name?.split('.').pop() ?? 'jpg');
  return (
    <div className="flex flex-col gap-2">
      {proof.is_pdf ? (
        <div className="flex h-40 flex-col items-center justify-center gap-2 rounded-xl bg-generic text-secondary">
          <FileText size={32} />
          <span className="text-[13px]">{t('paymentsTab.proof.pdf')}</span>
        </div>
      ) : (
        <a href={url} target="_blank" rel="noreferrer">
          <img
            src={url}
            alt={t('paymentsTab.proof.title')}
            className="mx-auto max-h-[60vh] w-auto max-w-full rounded-xl object-contain"
          />
        </a>
      )}
      <div className="flex flex-wrap gap-2">
        <Button href={url} target="_blank" rel="noreferrer" size="s">
          <ExternalLink size={14} />
          {t('paymentsTab.proof.openNew')}
        </Button>
        <Button
          href={url}
          download={`chek-${proof.id.slice(0, 8)}.${extension}`}
          size="s"
          variant="flat"
        >
          <Download size={14} />
          {t('paymentsTab.proof.download')}
        </Button>
      </div>
    </div>
  );
}

/** To'lov cheklari oynasi (prod fr): ko'rish, yana qo'shish, o'chirish */
export function ProofModal({ payment, studentId, onClose }) {
  const { t } = useTranslation(['student', 'common']);
  const proofs = payment.proofs ?? [];
  const [activeId, setActiveId] = useState(proofs[0]?.id ?? null);
  const [deleting, setDeleting] = useState(null);
  const proof = proofs.find((item) => item.id === activeId) ?? proofs[0] ?? null;
  const { input, pick, loading } = useProofUpload(studentId, payment.id);
  const remove = useDeleteProof(studentId);

  const confirmDelete = () =>
    remove.mutate(deleting.id, {
      onSuccess: () => {
        toast.success(t('paymentsTab.proof.deleted'));
        setDeleting(null);
        if (proofs.length <= 1) onClose();
      },
      onError: (error) => toast.error(getErrorMessage(error, t('common:error'))),
    });

  return (
    <PlainDialog
      onClose={onClose}
      width="w-[640px]"
      title={t('paymentsTab.proof.title')}
      footer={
        <div className="flex w-full flex-wrap justify-between gap-2">
          {payment.can_attach_proof ? (
            <>
              {input}
              <Button size="l" loading={loading} onClick={pick}>
                <Plus size={14} />
                {proofs.length ? t('paymentsTab.proof.attachMore') : t('paymentsTab.proof.attach')}
              </Button>
            </>
          ) : (
            <span />
          )}
          {proof?.can_delete && (
            <Button variant="flat-danger" size="l" onClick={() => setDeleting(proof)}>
              <Trash2 size={14} />
              {t('paymentsTab.proof.delete')}
            </Button>
          )}
        </div>
      }
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-[15px] font-semibold">
          {formatNumber(payment.amount)} UZS
          {payment.payment_method_name ? ` · ${payment.payment_method_name}` : ''}
        </span>
        <span className="text-xs text-secondary">{fmtDate(payment.date)}</span>
      </div>

      {proofs.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {proofs.map((item, index) => (
            <Button
              key={item.id}
              size="s"
              variant={item.id === proof?.id ? 'outlined-action' : 'outlined'}
              onClick={() => setActiveId(item.id)}
            >
              {index + 1}
            </Button>
          ))}
        </div>
      )}

      {proof && (
        <>
          <ProofPreview key={proof.id} proof={proof} />
          <div className="flex flex-col gap-1.5 rounded-xl bg-inset p-3">
            <div className="flex flex-wrap items-center gap-2">
              <Label theme={VERDICT_THEME[proof.verdict] ?? 'normal'} size="xs">
                {t(`paymentsTab.proof.verdict.${proof.verdict}`)}
              </Label>
              <span className={cn('text-xs text-secondary')}>
                {proof.source === 'kassir'
                  ? t('paymentsTab.proof.sourceKassir')
                  : t('paymentsTab.proof.sourceManual')}
                {proof.uploaded_by_name
                  ? ` · ${t('paymentsTab.proof.by', { name: proof.uploaded_by_name })}`
                  : ''}
                {proof.created_at ? ` · ${fmtDateTime(proof.created_at)}` : ''}
              </span>
            </div>
            {(proof.shared_count ?? 1) > 1 && (
              <span className="text-xs text-secondary">
                {t('paymentsTab.proof.shared', { count: proof.shared_count })}
              </span>
            )}
          </div>
        </>
      )}

      <ConfirmDialog
        open={Boolean(deleting)}
        danger
        title={t('paymentsTab.proof.delete')}
        message={t('paymentsTab.proof.deleteConfirm')}
        confirmText={t('common:delete')}
        loading={remove.isPending}
        onClose={() => setDeleting(null)}
        onConfirm={confirmDelete}
      />
    </PlainDialog>
  );
}
