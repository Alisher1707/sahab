import { useLocation } from 'react-router';

import { PanelDivider, PanelItem, PanelSection } from './PanelParts';

/**
 * Oddiy havolalar paneli (Marketing, HR, Moliya, Kitoblar, Sozlamalar).
 * `groups`: [{ title?, items: [{ id, icon, title, hint?, link, separated?, badgeKey? }] }]
 * Sarlavhasiz guruhlar ajratgich bilan bo'linadi.
 */
export function LinksPanel({ groups, onNavigate, badges = {} }) {
  const location = useLocation();

  return (
    <div className="h-full w-[236px] thin-scrollbar overflow-y-auto pb-3">
      {groups.map((group, groupIndex) => {
        const items = group.items.map((item, index) => (
          <div key={item.id}>
            {item.separated && index > 0 && <PanelDivider />}
            <PanelItem
              icon={item.icon}
              label={item.title}
              hint={item.hint}
              badge={item.badgeKey ? badges[item.badgeKey] : undefined}
              active={location.pathname.includes(`/${item.link}`)}
              onClick={() => onNavigate(item.link)}
            />
          </div>
        ));

        if (group.title) {
          return (
            <PanelSection key={group.id ?? groupIndex} title={group.title} first={groupIndex === 0}>
              {items}
            </PanelSection>
          );
        }
        return (
          <div key={group.id ?? groupIndex} className={groupIndex === 0 ? 'pt-2' : undefined}>
            {groupIndex > 0 && <PanelDivider />}
            {items}
          </div>
        );
      })}
    </div>
  );
}
