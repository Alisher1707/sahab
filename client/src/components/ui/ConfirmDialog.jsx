import { useTranslation } from 'react-i18next';

import { Button } from './Button';
import { Modal } from './Modal';

/** Tasdiqlash oynasi: sarlavha, xabar, "Bekor qilish" (cancelText) va tasdiqlash tugmasi. */
export function ConfirmDialog({
  open,
  title,
  message,
  confirmText,
  cancelText,
  danger = false,
  loading = false,
  onConfirm,
  onClose,
}) {
  const { t } = useTranslation('common');

  return (
    <Modal
      open={open}
      onClose={onClose}
      labelledBy="confirm-title"
      className="w-[400px] max-w-[calc(100vw-32px)] p-5"
    >
      <h2 id="confirm-title" className="m-0 text-[17px] leading-6 font-semibold">
        {title}
      </h2>
      {message && <p className="mt-2 mb-0 text-[13px] leading-[18px] text-secondary">{message}</p>}
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="flat" size="l" className="text-primary" onClick={onClose}>
          {cancelText ?? t('cancel')}
        </Button>
        <Button
          variant="selected"
          size="l"
          loading={loading}
          className={danger ? 'bg-danger hover:bg-danger/90' : undefined}
          onClick={onConfirm}
        >
          {confirmText ?? t('confirmYes')}
        </Button>
      </div>
    </Modal>
  );
}
