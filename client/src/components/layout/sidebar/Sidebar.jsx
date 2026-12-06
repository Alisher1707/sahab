import {
  Bell,
  BookOpen,
  ChartColumnIncreasing,
  CircleDollarSign,
  Clock,
  Ellipsis,
  Filter,
  Folders,
  GraduationCap,
  Megaphone,
  MessageCircleWarning,
  Search,
  Settings,
  UserPlus,
  Users,
} from 'lucide-react';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router';

import { DropdownMenu } from '@/components/ui/DropdownMenu';
import { BRANCH_PAGES, branchPath } from '@/config/routes';
import { useOrganization, useProfile } from '@/hooks/useAccount';
import { useBranchId } from '@/hooks/useBranchId';
import { useNotificationSummary } from '@/hooks/useNotifications';
import { cn } from '@/utils/cn';
import { storage } from '@/utils/storage';

import { useHelpMode } from '../helpMode';
import { AddStudentModal } from '@/components/students/addStudent/AddStudentModal';

import { BranchPicker } from './BranchPicker';
import { MenuPanel } from './panels/MenuPanel';
import { NotificationsPanel } from './panels/NotificationsPanel';
import { SearchPanel } from './SearchPanel';
import { SidePanel } from './SidePanel';
import { SidebarItem } from './SidebarItem';

const ICON = { size: 18, 'aria-hidden': true };
const COMPACT_KEY = 'sidebar-compact';
const PANEL_WIDTHS = { search: 300, notifications: 360 };

export function Sidebar() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const branchId = useBranchId();
  const { enabled: helpMode, toggle: toggleHelpMode } = useHelpMode();

  const { data: organization } = useOrganization();
  const { data: profile } = useProfile();
  const { data: notificationSummary } = useNotificationSummary();
  const unreadNotifications = notificationSummary?.unread ?? profile?.unreadNotifications ?? 0;

  const [compact, setCompact] = useState(() => storage.get(COMPACT_KEY) === 'true');
  const [openHelpKey, setOpenHelpKey] = useState(null);
  /**
   * Menyu yonidagi ochiq panel: 'search' | 'marketing' | 'sales' | 'hr' | 'finance' | 'books' | 'settings' | 'notifications'.
   * Sahifa o'zgarsa panel o'zi yopiladi (holat yo'lga bog'langan).
   */
  const [panelState, setPanelState] = useState({ name: null, path: location.pathname });
  const panel = panelState.path === location.pathname ? panelState.name : null;
  const setPanel = useCallback(
    (update) =>
      setPanelState((current) => {
        const currentName = current.path === location.pathname ? current.name : null;
        const name = typeof update === 'function' ? update(currentName) : update;
        return { name, path: location.pathname };
      }),
    [location.pathname],
  );
  const closePanel = useCallback(() => setPanel(null), [setPanel]);
  const [addStudentOpen, setAddStudentOpen] = useState(false);
  const closeAddStudent = useCallback(() => setAddStudentOpen(false), []);
  const togglePanel = (name) => setPanel((current) => (current === name ? null : name));

  const link = (page, search) => branchPath(branchId, page, search);
  const helpProps = { compact, openHelpKey, onHelpOpen: setOpenHelpKey };

  /** Joriy sahifa qaysi bo'limga tegishli (prod qoidalari bilan bir xil) */
  const inSection = (name) => {
    const path = location.pathname;
    if (/\/reports\/finance(\/|$)/.test(path)) return name === 'finance';
    if (/\/reports\/(sales|calls|call-quality)(\/|$)/.test(path)) return name === 'sales';
    const map = {
      books: path.includes('/books'),
      marketing: path.includes('/marketing'),
      sales: path.includes('/sales'),
      settings: path.includes('/settings'),
      finance: path.includes('/finance/'),
      hr: /\/(hr|teachers|staff)(\/|$)/.test(path),
    };
    return Boolean(map[name]);
  };
  const openPage = (page) => navigate(branchPath(branchId, page));

  const toggleCompact = () => {
    setCompact((value) => {
      storage.set(COMPACT_KEY, String(!value));
      return !value;
    });
  };

  const initials = [profile?.firstName, profile?.lastName]
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

  return (
    <>
      <aside
        className={cn(
          'sticky top-0 z-30 flex h-screen shrink-0 flex-col border-e border-aside-line bg-aside backdrop-blur-[18px] backdrop-saturate-[1.2] transition-[width] duration-200',
          compact ? 'w-14' : 'w-[236px]',
        )}
        style={{
          backgroundImage: 'linear-gradient(var(--sh-aside-decor) 110px, transparent 294px)',
        }}
      >
        {/* Yuqori qism: markaz logotipi, filial, qidiruv, talaba qo'shish */}
        <div className="relative shrink-0 pt-2 pb-[22px] after:absolute after:inset-x-0 after:bottom-0 after:h-px after:bg-aside-line">
          <button
            type="button"
            onClick={() => navigate(link(BRANCH_PAGES.dashboard))}
            className="flex h-10 w-full items-center text-text-brand"
          >
            <span className="flex h-full w-14 shrink-0 items-center justify-center">
              {organization?.logo ? (
                <img src={organization.logo} alt="" className="h-[38px] w-[38px] object-contain" />
              ) : (
                <span className="flex size-7 items-center justify-center rounded-lg bg-selection text-[13px] font-bold">
                  {organization?.name?.charAt(0)}
                </span>
              )}
            </span>
            {!compact && (
              <span className="truncate pe-3 text-[18px] leading-[18px]">{organization?.name}</span>
            )}
          </button>

          <BranchPicker compact={compact} helpProps={helpProps} />
          <SidebarItem
            {...helpProps}
            helpKey="search"
            icon={<Search {...ICON} />}
            title={t('nav.search')}
            active={panel === 'search'}
            onClick={() => togglePanel('search')}
          />
          <SidebarItem
            {...helpProps}
            helpKey="addStudent"
            icon={<UserPlus {...ICON} />}
            title={t('nav.addStudent')}
            onClick={() => {
              closePanel();
              setAddStudentOpen(true);
            }}
          />
        </div>

        {/* Asosiy menyu (band bosilsa ochiq panel yopiladi) */}
        <nav className="min-h-0 flex-1" aria-label={t('nav.main')}>
          <SidebarItem
            {...helpProps}
            helpKey="marketing"
            icon={<Megaphone {...ICON} />}
            title={t('nav.marketing')}
            active={panel === 'marketing' || (!panel && inSection('marketing'))}
            onClick={() => togglePanel('marketing')}
          />
          <SidebarItem
            {...helpProps}
            helpKey="sales"
            icon={<Filter {...ICON} />}
            title={t('nav.sales')}
            active={panel === 'sales' || (!panel && inSection('sales'))}
            onClick={() => togglePanel('sales')}
          />
          <SidebarItem
            {...helpProps}
            helpKey="students"
            icon={<GraduationCap {...ICON} />}
            title={t('nav.students')}
            to={link(BRANCH_PAGES.students)}
          />
          <SidebarItem
            {...helpProps}
            helpKey="groups"
            icon={<Folders {...ICON} />}
            title={t('nav.groups')}
            to={link(BRANCH_PAGES.groups)}
          />
          <SidebarItem
            {...helpProps}
            icon={<ChartColumnIncreasing {...ICON} />}
            title={t('nav.oquv')}
            to={link(BRANCH_PAGES.oquv)}
          />
          <SidebarItem
            {...helpProps}
            helpKey="hr"
            icon={<Users {...ICON} />}
            title={t('nav.hr')}
            active={panel === 'hr' || (!panel && inSection('hr'))}
            onClick={() => togglePanel('hr')}
          />
          <SidebarItem
            {...helpProps}
            helpKey="finance"
            icon={<CircleDollarSign {...ICON} />}
            title={t('nav.finance')}
            active={panel === 'finance' || (!panel && inSection('finance'))}
            onClick={() => togglePanel('finance')}
          />
          <DropdownMenu
            align="start"
            className="start-[calc(100%-8px)] top-0"
            items={[
              {
                key: 'books',
                label: t('nav.books'),
                icon: <BookOpen size={16} aria-hidden="true" />,
                onSelect: () => setPanel('books'),
              },
              {
                key: 'settings',
                label: t('nav.settings'),
                icon: <Settings size={16} aria-hidden="true" />,
                onSelect: () => setPanel('settings'),
              },
            ]}
            renderTrigger={({ toggle, triggerProps }) => (
              <button
                type="button"
                onClick={toggle}
                {...triggerProps}
                title={compact ? t('nav.more') : undefined}
                className="relative flex h-10 w-full items-center text-start text-[13px] text-primary transition-colors hover:bg-hover"
              >
                <span className="flex h-full w-14 shrink-0 items-center justify-center">
                  <Ellipsis {...ICON} />
                </span>
                {!compact && <span className="truncate">{t('nav.more')}</span>}
              </button>
            )}
          />
        </nav>

        {/* Pastki qism */}
        <div className="shrink-0">
          {!compact && organization?.workStart && (
            <div className="flex items-center gap-1.5 px-4 py-2 text-secondary">
              <Clock size={12} aria-hidden="true" />
              <span className="text-[11px] leading-4 tabular-nums">
                {organization.workStart} – {organization.workEnd}
              </span>
            </div>
          )}
          <hr className="m-0 h-px border-0 bg-aside-line" />

          <SidebarItem
            {...helpProps}
            icon={<MessageCircleWarning {...ICON} />}
            title={t('nav.help')}
            active={helpMode}
            onClick={toggleHelpMode}
          />
          <SidebarItem
            {...helpProps}
            helpKey="notifications"
            icon={
              <span className="relative">
                <Bell {...ICON} />
                {unreadNotifications > 0 && (
                  <span className="pointer-events-none absolute -end-3 -top-2.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border border-[var(--sh-badge-ring)] bg-[#e8476d] px-[5px] text-[10px] leading-none font-bold text-white">
                    {unreadNotifications > 99 ? '99+' : unreadNotifications}
                  </span>
                )}
              </span>
            }
            title={t('nav.notifications')}
            active={
              panel === 'notifications' || (!panel && location.pathname.includes('/notifications'))
            }
            onClick={() => togglePanel('notifications')}
          />
          <SidebarItem
            {...helpProps}
            helpKey="profile"
            height="h-11"
            icon={
              <span className="flex size-8 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--sh-brand)_13%,transparent)] text-[13px] font-semibold text-text-brand">
                {initials}
              </span>
            }
            title={
              <span className="flex flex-col">
                <span className="truncate leading-4">
                  {[profile?.firstName, profile?.lastName].filter(Boolean).join(' ')}
                </span>
                {profile?.role && (
                  <span className="mt-0.5 self-start rounded-full bg-[rgba(96,128,156,0.2)] px-[5px] text-[9px] leading-[13px] font-semibold text-[rgb(128,153,176)]">
                    {t(`roles.${profile.role}`)}
                  </span>
                )}
              </span>
            }
          />

          <button
            type="button"
            onClick={toggleCompact}
            aria-label={compact ? t('nav.expand') : t('nav.collapse')}
            className="mt-2 flex h-[21px] w-full items-center justify-center border-t border-aside-line text-secondary transition-colors hover:text-primary"
          >
            <svg
              width="10"
              height="10"
              viewBox="0 0 10 10"
              aria-hidden="true"
              className={cn('transition-transform', compact && 'rotate-180')}
            >
              <path d="M7.5 1.5v7L2 5z" fill="currentColor" />
            </svg>
          </button>
        </div>
      </aside>

      <SidePanel
        open={panel !== null}
        onClose={closePanel}
        offset={compact ? 56 : 236}
        width={PANEL_WIDTHS[panel] ?? 236}
        label={panel === 'search' ? t('search.title') : panel && t(`nav.${panel}`)}
      >
        {panel === 'search' ? (
          <SearchPanel onClose={closePanel} />
        ) : panel === 'notifications' ? (
          <NotificationsPanel onNavigate={openPage} />
        ) : (
          <MenuPanel key={panel} name={panel} onNavigate={openPage} />
        )}
      </SidePanel>

      <AddStudentModal open={addStudentOpen} onClose={closeAddStudent} />
    </>
  );
}
