import { Download } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';
import { useInstallPrompt } from '@/hooks/useInstallPrompt';
import { cn } from '@/utils/cn';

export function InstallAppButton({ className }) {
  const { t } = useTranslation();
  const { install } = useInstallPrompt();

  return (
    <Button
      title={t('header.installAppHint')}
      startIcon={<Download size={16} aria-hidden="true" />}
      onClick={install}
      className={cn('max-sm:hidden', className)}
    >
      {t('header.installApp')}
    </Button>
  );
}
