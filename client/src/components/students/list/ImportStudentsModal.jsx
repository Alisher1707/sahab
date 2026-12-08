import { CircleCheck, Download, FileUp, Upload, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';
import { PlainDialog } from '@/components/ui/PlainDialog';
import { toast } from '@/components/ui/toast';
import { useImportStudents } from '@/hooks/useStudents';
import { getErrorMessage } from '@/services/api';
import { studentsService } from '@/services/students.service';
import { cn } from '@/utils/cn';
import { downloadBlob } from '@/utils/exportCsv';

/**
 * Exceldan o'quvchilarni import qilish (prod ExcelImportModal): fayl, shablon, natija.
 * Guruh sahifasidan: `mutation` (guruhga import) va `fetchTemplate` (guruh shabloni) beriladi.
 */
export function ImportStudentsModal({ branchId, onClose, mutation, fetchTemplate, title }) {
  const { t } = useTranslation(['group', 'student', 'common']);
  const inputRef = useRef(null);
  const studentsImporter = useImportStudents();
  const importer = mutation ?? studentsImporter;
  const [file, setFile] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [result, setResult] = useState(null);
  const [downloading, setDownloading] = useState(false);
  const busy = importer.isPending;

  const pick = (candidate) => {
    if (candidate?.name?.toLowerCase().endsWith('.xlsx')) setFile(candidate);
  };

  const close = () => {
    if (!busy) onClose();
  };

  const downloadTemplate = async () => {
    setDownloading(true);
    try {
      downloadBlob(
        'students_import_template.xlsx',
        await (fetchTemplate ?? studentsService.downloadImportTemplate)(),
      );
    } catch {
      toast.error(t('student:excel.downloadTemplateError'));
    } finally {
      setDownloading(false);
    }
  };

  const submit = () =>
    importer.mutate(
      { file, branchId },
      {
        onSuccess: (data) => {
          setResult(data);
          if (data.message) toast.success(data.message);
        },
        onError: (error) => toast.error(getErrorMessage(error, t('student:excel.importError'))),
      },
    );

  const reset = () => {
    setFile(null);
    setResult(null);
  };

  const footer = result ? (
    <>
      <Button size="l" onClick={reset}>
        {t('detail.importModal.importAnother')}
      </Button>
      <Button variant="action" size="l" onClick={onClose}>
        {t('detail.importResult.close')}
      </Button>
    </>
  ) : (
    <>
      <Button size="l" disabled={busy} onClick={close}>
        {t('detail.importModal.cancel')}
      </Button>
      <Button variant="action" size="l" loading={busy} disabled={!file} onClick={submit}>
        <Upload size={16} aria-hidden="true" />
        {t('detail.importModal.import')}
      </Button>
    </>
  );

  return (
    <PlainDialog
      onClose={close}
      dismissible={!busy}
      width="w-[520px]"
      title={title ?? t('student:excel.import')}
      headerEnd={
        !busy && (
          <Button variant="flat" size="s" iconOnly aria-label={t('common:close')} onClick={close}>
            <X size={16} />
          </Button>
        )
      }
      footer={footer}
    >
      {result ? (
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-2 rounded-xl bg-inset p-4 text-[13px]">
            <div className="flex items-center gap-2">
              <CircleCheck size={16} className="text-text-positive" aria-hidden="true" />
              {t('detail.importResult.created')}: <strong>{result.created}</strong>
            </div>
            <div className="flex items-center gap-2 text-secondary">
              <span className="size-4" />
              {t('translation:studentsImport.skipped')}: <strong>{result.skipped}</strong>
            </div>
          </div>
          {result.errors?.length > 0 && (
            <div className="flex flex-col gap-2">
              <span className="text-[13px] font-semibold text-text-danger">
                {t('detail.importResult.errors')} ({result.errors.length})
              </span>
              <div className="flex max-h-44 thin-scrollbar flex-col gap-1 overflow-y-auto">
                {result.errors.map((item) => (
                  <div key={item.row} className="flex gap-2 rounded-lg bg-inset p-2 text-xs">
                    <span className="text-secondary">
                      {t('detail.importResult.row')} {item.row}:
                    </span>
                    <span className="text-text-danger">{item.error}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <>
          <div
            role="button"
            tabIndex={0}
            onClick={() => inputRef.current?.click()}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') inputRef.current?.click();
            }}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={(event) => {
              event.preventDefault();
              setDragging(false);
            }}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              pick(event.dataTransfer.files?.[0]);
            }}
            className={cn(
              'flex cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed p-8 transition-colors select-none',
              dragging
                ? 'border-brand bg-selection'
                : 'border-line hover:border-brand hover:bg-hover',
            )}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".xlsx"
              className="hidden"
              onChange={(event) => {
                pick(event.target.files?.[0]);
                event.target.value = '';
              }}
            />
            <span
              className={cn(
                'rounded-full p-3',
                dragging ? 'bg-brand text-white' : 'bg-inset text-primary',
              )}
            >
              <FileUp size={24} aria-hidden="true" />
            </span>
            <span className="flex flex-col items-center gap-1 text-center">
              <span className="text-[13px]">
                {t(dragging ? 'detail.importModal.dropzoneActive' : 'detail.importModal.dropzone')}
              </span>
              <span className="text-xs text-secondary">{t('detail.importModal.onlyXlsx')}</span>
            </span>
          </div>
          {file && (
            <div className="flex items-center gap-3 rounded-xl bg-inset px-4 py-3 text-[13px]">
              <CircleCheck size={16} className="shrink-0 text-text-positive" aria-hidden="true" />
              <span className="flex-1 truncate">{file.name}</span>
              <Button
                variant="flat"
                size="s"
                iconOnly
                aria-label={t('common:delete')}
                onClick={() => setFile(null)}
              >
                <X size={14} />
              </Button>
            </div>
          )}
          <div className="flex items-center justify-between gap-3 rounded-xl bg-inset p-4 text-[13px]">
            <span>{t('detail.importModal.downloadTemplateNote')}</span>
            <Button size="m" className="shrink-0" loading={downloading} onClick={downloadTemplate}>
              <Download size={14} aria-hidden="true" />
              {t('detail.importModal.downloadTemplate')}
            </Button>
          </div>
        </>
      )}
    </PlainDialog>
  );
}
