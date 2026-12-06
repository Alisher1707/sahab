import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router';

import { cn } from '@/utils/cn';

import { useHelpMode } from '../helpMode';
import { HelpBadge } from './HelpBadge';
import { SidebarHelpPopup } from './SidebarHelpPopup';

/**
 * Menyu bandi (40px): chapda 56px ikonka joyi, o'ngda nomi.
 * `to` bo'lsa — havola, bo'lmasa — tugma. Yordam rejimida o'ng chetda "i" chiqadi.
 */
export function SidebarItem({
  icon,
  title,
  to,
  end,
  onClick,
  active,
  compact,
  helpKey,
  openHelpKey,
  onHelpOpen,
  adornment,
  ariaExpanded,
  height = 'h-10',
  className,
}) {
  const { t } = useTranslation('help');
  const { enabled: helpMode } = useHelpMode();
  const showHelp = helpMode && helpKey && !compact;
  const helpOpen = showHelp && openHelpKey === helpKey;

  const content = (isActive) => (
    <>
      <span className="flex h-full w-14 shrink-0 items-center justify-center">{icon}</span>
      {!compact && (
        <span className="flex min-w-0 flex-1 items-center gap-1 pe-3">
          <span className="min-w-0 truncate">{title}</span>
          {adornment}
        </span>
      )}
      {(isActive || active) && (
        <span className="pointer-events-none absolute inset-0 -z-10 bg-[var(--sh-aside-decor)]" />
      )}
    </>
  );

  const itemClass = cn(
    'relative isolate flex w-full items-center text-start text-[13px] leading-[18px] text-primary transition-colors hover:bg-hover',
    height,
    showHelp && 'pe-9',
    className,
  );

  return (
    <div className="relative">
      {to ? (
        <NavLink to={to} end={end} className={itemClass}>
          {({ isActive }) => content(isActive)}
        </NavLink>
      ) : (
        <button
          type="button"
          onClick={onClick}
          aria-haspopup={ariaExpanded === undefined ? undefined : 'menu'}
          aria-expanded={ariaExpanded}
          className={itemClass}
        >
          {content(false)}
        </button>
      )}

      {showHelp && (
        <HelpBadge
          data-help-badge
          active={helpOpen}
          aria-label={t(`${helpKey}.title`)}
          className="absolute end-[38px] top-1/2 -translate-y-1/2"
          onClick={() => onHelpOpen(helpOpen ? null : helpKey)}
        />
      )}

      {helpOpen && <SidebarHelpPopup helpKey={helpKey} onClose={() => onHelpOpen(null)} />}
    </div>
  );
}
