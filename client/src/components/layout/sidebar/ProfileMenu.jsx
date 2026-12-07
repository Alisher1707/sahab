import {
  Bell,
  BellOff,
  ChartNoAxesColumnIncreasing,
  ChevronRight,
  CreditCard,
  Download,
  Lightbulb,
  LogIn,
  MessageCircle,
  Monitor,
  Moon,
  PanelLeft,
  Sun,
  User,
} from 'lucide-react';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { queryClient } from '@/app/queryClient';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Popover } from '@/components/ui/Popover';
import { toast } from '@/components/ui/toast';
import { BRANCH_PAGES, branchPath, ROUTES } from '@/config/routes';
import { useBranchId } from '@/hooks/useBranchId';
import { useInstallPrompt } from '@/hooks/useInstallPrompt';
import { useNotificationPermission } from '@/hooks/useNotificationPermission';
import { useTheme } from '@/hooks/useTheme';
import { LANGUAGES } from '@/i18n/languages';
import { authService } from '@/services/auth.service';
import { cn } from '@/utils/cn';

import { SidebarItem } from './SidebarItem';

const ICON = { size: 16, 'aria-hidden': true };
const ROW = 'flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-start transition-colors';
const THEMES = [
  { value: 'light', icon: Sun },
  { value: 'dark', icon: Moon },
  { value: 'system', icon: Monitor },
];

/** Rol belgisi (prod `navigation__profile-role`) */
export function RoleBadge({ label, className }) {
  if (!label) return null;
  return (
    <span
      title={label}
      className={cn(
        'block max-w-full truncate rounded-full bg-tone-misc-bg px-[5px] text-[9px] leading-[13px] font-semibold tracking-[0.2px] text-tone-misc-fg',
        className,
      )}
    >
      {label}
    </span>
  );
}

/** Soni bo'lsa — qizil nishon, bo'lmasa — hover'da o'q (prod `gd`) */
function RowEnd({ count = 0, arrow = true }) {
  if (count > 0) {
    return (
      <span className="shrink-0 rounded-full bg-text-danger px-1.5 text-[11px] leading-[18px] font-semibold text-white">
        {count > 99 ? '99+' : count}
      </span>
    );
  }
  if (!arrow) return null;
  return (
    <ChevronRight
      size={14}
      aria-hidden="true"
      className="shrink-0 text-hint opacity-0 transition-opacity group-hover:opacity-100"
    />
  );
}

function MenuRow({ icon: Icon, label, count, arrow, onClick }) {
  return (
    <button type="button" onClick={onClick} className={cn(ROW, 'group hover:bg-generic')}>
      <Icon {...ICON} className="shrink-0 text-secondary" />
      <span className="min-w-0 flex-1 truncate text-[13px] leading-[18px]">{label}</span>
      <RowEnd count={count} arrow={arrow} />
    </button>
  );
}

/** "Mavzu" / "Interfeys tili" qatori: chapda nomi, o'ngda tugmalar guruhi (prod `Nv`) */
function ChoiceRow({ label, children }) {
  return (
    <div className="flex items-center justify-between gap-3 px-2.5 py-1.5">
      <span className="min-w-0 truncate text-[13px] leading-[18px] text-secondary">{label}</span>
      <div className="flex shrink-0 gap-0.5 rounded-[10px] bg-generic p-0.5">{children}</div>
    </div>
  );
}

function ChoiceButton({ label, active, onClick, children }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'flex h-7 w-8 items-center justify-center rounded-lg transition-colors',
        active
          ? 'bg-selection text-text-brand'
          : 'text-secondary hover:bg-generic-hover hover:text-primary',
      )}
    >
      {children}
    </button>
  );
}

/** Kompyuter bildirishnomalari: holatiga qarab "Yoqish" / "Yoqilgan" / "Bloklangan" */
function DesktopNotificationsRow() {
  const { t } = useTranslation('common');
  const { permission, request } = useNotificationPermission();
  if (permission === 'unsupported') return null;

  const canRequest = permission === 'default';
  const status = {
    granted: { text: 'appInstall.notificationsOn', color: 'text-text-positive' },
    denied: { text: 'appInstall.notificationsBlocked', color: 'text-text-danger' },
    default: { text: 'appInstall.notificationsOff', color: 'text-text-brand' },
  }[permission];
  const Icon = permission === 'granted' ? Bell : BellOff;

  return (
    <button
      type="button"
      aria-disabled={!canRequest}
      title={t(
        permission === 'denied'
          ? 'appInstall.notificationsBlockedHint'
          : 'appInstall.notificationsHint',
      )}
      onClick={() => canRequest && request()}
      className={cn(ROW, canRequest ? 'hover:bg-generic' : 'cursor-default')}
    >
      <Icon {...ICON} className="mt-0.5 shrink-0 self-start text-secondary" />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-[13px] leading-[18px]">{t('appInstall.notifications')}</span>
        <span className={cn('text-[11px] leading-4', status.color)}>{t(status.text)}</span>
      </span>
    </button>
  );
}

/** Chiqishni tasdiqlash oynasi (prod: 400px, "Bekor qilish" + qizil chegarali "Chiqish") */
function LogoutDialog({ open, onClose }) {
  const { t } = useTranslation('common');
  const navigate = useNavigate();

  const logout = () => {
    authService.logout();
    queryClient.clear();
    navigate(ROUTES.auth.login, { replace: true });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      labelledBy="logout-title"
      className="w-[400px] max-w-[calc(100vw-32px)] rounded-2xl bg-[var(--sh-base-bg)] p-6"
    >
      <div className="flex flex-col gap-2">
        <h2 id="logout-title" className="m-0 text-[20px] leading-6 font-semibold">
          {t('sidebar.logoutConfirm.title')}
        </h2>
        <p className="m-0 text-[13px] leading-[18px] text-secondary">
          {t('sidebar.logoutConfirm.subtitle')}
        </p>
      </div>
      <div className="mt-4 flex items-center justify-end gap-4">
        <Button variant="normal" size="l" onClick={onClose}>
          {t('cancel')}
        </Button>
        <Button variant="outlined-danger" size="l" onClick={logout}>
          {t('sidebar.logout')}
        </Button>
      </div>
    </Modal>
  );
}

/**
 * Sidebar pastidagi profil bandi va u bosilganda o'ng tomonda ochiladigan menyu
 * (prod: profil, shaxsiy sahifalar, mavzu, til, ilova, bildirishnomalar, chiqish).
 */
export function ProfileMenu({ profile, helpProps, onNavigate }) {
  const { t, i18n } = useTranslation('common');
  const { t: tSurveys } = useTranslation('surveys');
  const { t: tApp } = useTranslation();
  const navigate = useNavigate();
  const branchId = useBranchId();
  const { preference, setTheme } = useTheme();
  const { canInstall, install } = useInstallPrompt();
  const [open, setOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const closeLogout = useCallback(() => setLogoutOpen(false), []);

  const name = [profile?.firstName, profile?.lastName].filter(Boolean).join(' ');
  const role = profile?.role ? tApp(`roles.${profile.role}`) : '';
  const language = i18n.resolvedLanguage;

  const go = (page) => {
    setOpen(false);
    onNavigate?.();
    navigate(branchPath(branchId, page));
  };
  const notYet = () => {
    setOpen(false);
    toast.info(tApp('lists.notYet'));
  };

  return (
    <>
      <Popover
        open={open}
        onOpenChange={setOpen}
        placement="right-end"
        arrow
        className="rounded-2xl border border-line bg-float shadow-none"
        trigger={
          <SidebarItem
            {...helpProps}
            helpKey="profile"
            height="h-11"
            active={open}
            ariaExpanded={open}
            onClick={() => setOpen((value) => !value)}
            icon={<Avatar name={name || '?'} src={profile?.avatar} size="m" />}
            title={
              <span className="flex min-w-0 flex-col items-start gap-0.5">
                <span className="max-w-full truncate leading-4">{name}</span>
                <RoleBadge label={role} />
              </span>
            }
          />
        }
      >
        <div className="w-[292px] p-1.5">
          <div className="flex items-center gap-3 px-2.5 py-2">
            <Avatar name={name || '?'} src={profile?.avatar} size="l" />
            <div className="min-w-0 flex-1">
              <span className="block truncate text-[15px] leading-5 font-semibold">{name}</span>
              <RoleBadge label={role} className="mt-1 inline-block" />
            </div>
          </div>
          <hr className="my-1.5 border-0 border-t border-line" />

          <MenuRow
            icon={User}
            label={t('sidebar.mobile.profile')}
            onClick={() => go(BRANCH_PAGES.profile)}
          />
          <MenuRow
            icon={CreditCard}
            label={t('sidebar.menu.mySalary')}
            onClick={() => go(BRANCH_PAGES.mySalary)}
          />
          <MenuRow
            icon={Lightbulb}
            label={t('proposals.menu')}
            onClick={() => go(BRANCH_PAGES.proposals)}
          />
          <MenuRow
            icon={ChartNoAxesColumnIncreasing}
            label={tSurveys('menu')}
            onClick={() => go(BRANCH_PAGES.surveys)}
          />
          <hr className="my-1.5 border-0 border-t border-line" />

          <ChoiceRow label={t('sidebar.generalSettings.appearance.theme')}>
            {THEMES.map(({ value, icon: Icon }) => (
              <ChoiceButton
                key={value}
                label={t(`sidebar.generalSettings.appearance.${value}`)}
                active={preference === value}
                onClick={() => setTheme(value)}
              >
                <Icon {...ICON} />
              </ChoiceButton>
            ))}
          </ChoiceRow>
          <ChoiceRow label={t('sidebar.generalSettings.appearance.interfaceLanguage')}>
            {LANGUAGES.map((item) => {
              const active = item.code === language;
              return (
                <ChoiceButton
                  key={item.code}
                  label={item.label}
                  active={active}
                  onClick={() => i18n.changeLanguage(item.code)}
                >
                  <img
                    src={item.flag}
                    alt=""
                    className={cn(
                      'h-[13px] w-[18px] rounded-[2px] object-cover transition-opacity',
                      !active && 'opacity-70',
                    )}
                  />
                </ChoiceButton>
              );
            })}
          </ChoiceRow>
          <MenuRow icon={PanelLeft} label={t('sidebar.layout.menuItem')} onClick={notYet} />
          {canInstall && (
            <button
              type="button"
              title={t('appInstall.installHint')}
              onClick={() => {
                setOpen(false);
                install();
              }}
              className={cn(ROW, 'hover:bg-generic')}
            >
              <Download {...ICON} className="shrink-0 text-secondary" />
              <span className="min-w-0 flex-1 truncate text-[13px] leading-[18px]">
                {t('appInstall.install')}
              </span>
            </button>
          )}
          <DesktopNotificationsRow />
          <hr className="my-1.5 border-0 border-t border-line" />

          <MenuRow
            icon={MessageCircle}
            label={t('suggestions.menu')}
            count={0}
            arrow={false}
            onClick={() => go(BRANCH_PAGES.suggestions)}
          />
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              setLogoutOpen(true);
            }}
            className={cn(ROW, 'text-text-danger hover:bg-tone-danger-bg')}
          >
            <LogIn {...ICON} className="shrink-0" />
            <span className="text-[13px] leading-[18px]">{t('sidebar.logout')}</span>
          </button>
        </div>
      </Popover>

      <LogoutDialog open={logoutOpen} onClose={closeLogout} />
    </>
  );
}
