import { useTranslation } from 'react-i18next';

import { ConfirmDialog } from './ConfirmDialog';

/** "Saqlanmagan o'zgarishlar" tasdig'i (prod modalGuard) — `useCloseGuard().dialogProps` bilan */
export function CloseGuardDialog({ open, onConfirm, onClose }) {
  const { t } = useTranslation('common');
  return (
    <ConfirmDialog
      open={open}
      title={t('modalGuard.title')}
      message={t('modalGuard.message')}
      confirmText={t('modalGuard.confirm')}
      cancelText={t('modalGuard.cancel')}
      danger
      onConfirm={onConfirm}
      onClose={onClose}
    />
  );
}
