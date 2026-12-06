import { Suspense } from 'react';
import { useTranslation } from 'react-i18next';

import { Spinner } from '@/components/ui/Spinner';
import { useProfile } from '@/hooks/useAccount';

import { LinksPanel } from './LinksPanel';
import { booksMenu, financeMenu, hrMenu, marketingMenu, settingsMenu } from './menuConfig';
import { SalesPanel } from './SalesPanel';

const NAMESPACES = ['translation', 'common', 'marketing', 'books', 'sales', 'lead-chat'];

/** Mock: HR bandlaridagi nishonlar (prod'da "Ishga olish" yonida 8) */
const MOCK_BADGES = { recruiting: 8 };

function MenuPanelContent({ name, onNavigate }) {
  const { t } = useTranslation(NAMESPACES);
  const { data: profile } = useProfile();
  const permissions = profile?.permissions;

  if (name === 'sales') return <SalesPanel onNavigate={onNavigate} />;

  const groups = {
    marketing: () => [{ id: 'marketing', items: marketingMenu(t, permissions) }],
    hr: () => hrMenu(t, permissions).map((items, i) => ({ id: `hr-${i}`, items })),
    finance: () => [{ id: 'finance', items: financeMenu(t, permissions) }],
    books: () => [{ id: 'books', items: booksMenu(t, permissions) }],
    settings: () =>
      settingsMenu(t, permissions).map((group) => ({
        id: group.id,
        title: group.category,
        items: group.items,
      })),
  }[name]?.();

  if (!groups) return null;
  return <LinksPanel groups={groups} onNavigate={onNavigate} badges={MOCK_BADGES} />;
}

/** Bo'lim paneli (prod tarjimalari yuklanguncha kichik yuklanish belgisi). */
export function MenuPanel(props) {
  return (
    <Suspense
      fallback={
        <div className="flex h-24 w-[236px] items-center justify-center text-secondary">
          <Spinner />
        </div>
      }
    >
      <MenuPanelContent {...props} />
    </Suspense>
  );
}
