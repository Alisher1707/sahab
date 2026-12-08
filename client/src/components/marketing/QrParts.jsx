import { Check, Copy, Download, QrCode } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { toast } from '@/components/ui/toast';
import { useBlobUrl } from '@/hooks/useMarketing';
import { downloadBlob } from '@/services/marketing.service';
import { cn } from '@/utils/cn';

import { copyText } from './linkUtils';

/** Nusxa olish tugmasi (prod marketing `C`): bosilgach 1.5 soniya ✓ ko'rinadi */
export function CopyButton({ text, label, copiedText, size = 's', variant = 'flat' }) {
  const { t } = useTranslation('marketing');
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return undefined;
    const timer = window.setTimeout(() => setCopied(false), 1500);
    return () => window.clearTimeout(timer);
  }, [copied]);

  return (
    <Button
      variant={variant}
      size={size}
      iconOnly={!label}
      disabled={!text}
      title={label ? undefined : t('links.copy')}
      aria-label={label ?? t('links.copy')}
      onClick={async (event) => {
        event.stopPropagation();
        await copyText(text);
        setCopied(true);
        toast.success(copiedText ?? t('links.copied'));
      }}
    >
      {copied ? <Check size={14} /> : <Copy size={14} />}
      {label}
    </Button>
  );
}

/** Jadvaldagi kichik QR rasm (bosilsa — kattalashtirish) */
export function QrThumb({ src, size = 40, alt = '', onClick, className }) {
  const { url, isLoading, isError } = useBlobUrl(src, { size: 160 });
  const box = { width: size, height: size };
  const content = isLoading ? (
    <span className="block animate-pulse rounded-md bg-generic" style={box} />
  ) : url && !isError ? (
    <img
      src={url}
      alt={alt}
      width={size}
      height={size}
      className="rounded-md bg-white p-0.5"
      style={box}
    />
  ) : (
    <span className="flex items-center justify-center rounded-md bg-generic text-hint" style={box}>
      <QrCode size={Math.round(size / 2)} />
    </span>
  );
  if (!onClick) return <span className={className}>{content}</span>;
  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
      className={cn(
        'inline-flex cursor-zoom-in rounded-md transition-shadow hover:ring-2 hover:ring-line-brand',
        className,
      )}
    >
      {content}
    </button>
  );
}

/** QR oynasi: katta rasm, PNG (1024 px) va A4 PDF yuklab olish */
export function QrPreviewModal({ open, onClose, title, subtitle, pngUrl, pdfUrl, fileName }) {
  const { t } = useTranslation('marketing');
  const { url, isLoading } = useBlobUrl(open ? pngUrl : null, { size: 512 });
  const [busy, setBusy] = useState(null);

  const download = async (kind) => {
    setBusy(kind);
    try {
      if (kind === 'png') await downloadBlob(pngUrl, `${fileName}.png`, { size: 1024 });
      else await downloadBlob(pdfUrl, `${fileName}.pdf`);
    } catch {
      toast.error(t('links.downloadError'));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} size="s" caption={title}>
      <div className="flex flex-col items-center gap-3 pb-4">
        {subtitle && (
          <span className="self-start text-[13px] break-all text-secondary">{subtitle}</span>
        )}
        <div className="flex size-[280px] max-w-full items-center justify-center rounded-xl bg-white p-3">
          {isLoading || !url ? (
            <span className="size-full animate-pulse rounded-lg bg-generic" />
          ) : (
            <img src={url} alt={title} className="size-full object-contain" />
          )}
        </div>
        <span className="text-center text-[12px] text-hint">{t('links.qrHint')}</span>
        <div className="flex w-full flex-wrap justify-center gap-2">
          <Button
            variant="action"
            size="m"
            loading={busy === 'png'}
            onClick={() => download('png')}
          >
            <Download size={14} />
            {t('links.downloadPng')}
          </Button>
          {pdfUrl && (
            <Button
              variant="outlined"
              size="m"
              loading={busy === 'pdf'}
              onClick={() => download('pdf')}
            >
              <Download size={14} />
              {t('links.downloadPdf')}
            </Button>
          )}
        </div>
      </div>
    </Dialog>
  );
}
