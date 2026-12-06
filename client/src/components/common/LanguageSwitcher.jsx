import { ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';
import { DropdownMenu } from '@/components/ui/DropdownMenu';
import { getLanguage, LANGUAGES } from '@/i18n/languages';

const Flag = ({ src }) => <img src={src} alt="" className="size-5 object-contain" />;

export function LanguageSwitcher() {
  const { t, i18n } = useTranslation();
  const current = getLanguage(i18n.resolvedLanguage);

  const items = LANGUAGES.map((language) => ({
    key: language.code,
    label: language.label,
    icon: <Flag src={language.flag} />,
    active: language.code === current.code,
    onSelect: () => i18n.changeLanguage(language.code),
  }));

  return (
    <DropdownMenu
      items={items}
      renderTrigger={({ toggle, triggerProps }) => (
        <Button aria-label={t('header.language')} onClick={toggle} {...triggerProps}>
          <span className="flex h-full items-center gap-2 text-secondary">
            <img src={current.flag} alt={current.label} className="size-5 object-contain" />
            <ChevronDown size={16} aria-hidden="true" />
          </span>
        </Button>
      )}
    />
  );
}
