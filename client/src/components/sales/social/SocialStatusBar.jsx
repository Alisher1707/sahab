import {
  ChevronDown,
  Download,
  MessageCircleMore,
  MessagesSquare,
  Plug,
  Power,
  Settings,
  Sparkles,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { FacebookIcon, InstagramIcon, TelegramIcon } from '@/components/marketing/BrandIcons';
import { Button } from '@/components/ui/Button';
import { Popover } from '@/components/ui/Popover';
import { Switch } from '@/components/ui/Switch';
import { toast } from '@/components/ui/toast';
import { BRANCH_PAGES, branchPath } from '@/config/routes';
import { useBranchId } from '@/hooks/useBranchId';
import { useUpdateSocialSettings } from '@/hooks/useSales';
import { cn } from '@/utils/cn';

import { errorText, shortDate } from '../salesUtils';
import { SOCIAL_CHANNELS } from './socialUtils';

/** Kanal belgisi (rangli — ulangan bo'lsa) */
export function ChannelIcon({ channel, colored = true, size = 14 }) {
  const className = colored ? undefined : 'text-secondary';
  if (channel === 'instagram') return <InstagramIcon size={size} className={className} />;
  if (channel === 'messenger')
    return <FacebookIcon size={size} className={className} brand={colored} />;
  return <TelegramIcon size={size} className={className} />;
}

/** AI holati ranglari (prod `Ss`) */
const STATE_TONE = {
  working: { dot: 'bg-positive', pill: 'border-[var(--sh-tone-success-fg)] bg-tone-success-bg' },
  stopped: { dot: 'bg-warning', pill: 'border-[var(--sh-tone-warning-fg)] bg-tone-warning-bg' },
  off_hours: { dot: 'bg-[var(--sh-text-info)]', pill: 'border-line bg-tone-info-bg' },
  no_channel: { dot: 'bg-warning', pill: 'border-[var(--sh-tone-warning-fg)] bg-tone-warning-bg' },
  no_permission: {
    dot: 'bg-warning',
    pill: 'border-[var(--sh-tone-warning-fg)] bg-tone-warning-bg',
  },
  channels_off: {
    dot: 'bg-warning',
    pill: 'border-[var(--sh-tone-warning-fg)] bg-tone-warning-bg',
  },
  no_key: { dot: 'bg-danger', pill: 'border-[var(--sh-tone-danger-fg)] bg-tone-danger-bg' },
};

/** Prod "outlined" Alert: chegara, ikonka, matn va o'ngda tugma */
export function OutlinedAlert({ theme = 'info', title, message, action }) {
  return (
    <div
      className={cn(
        'flex w-full flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border px-4 py-3 text-[13px] leading-[18px]',
        theme === 'warning'
          ? 'border-[var(--sh-tone-warning-fg)] bg-tone-warning-bg'
          : theme === 'danger'
            ? 'border-[var(--sh-tone-danger-fg)] bg-tone-danger-bg'
            : 'border-line bg-[var(--sh-base-bg)]',
      )}
    >
      <span
        className={cn(
          'flex size-5 shrink-0 items-center justify-center rounded-full text-[12px] font-bold',
          theme === 'warning' ? 'text-text-warning' : 'text-text-info',
        )}
      >
        ⓘ
      </span>
      <div className="flex min-w-0 grow flex-col gap-0.5">
        {title && <span className="font-semibold">{title}</span>}
        {message && <span className="text-primary">{message}</span>}
      </div>
      {action}
    </div>
  );
}

function useToggleAi() {
  const update = useUpdateSocialSettings();
  return {
    pending: update.isPending,
    toggle: (enabled) =>
      update.mutate({ enabled }, { onError: (error) => toast.error(errorText(error)) }),
  };
}

const Fact = ({ label, value }) => (
  <div className="flex items-baseline justify-between gap-4">
    <span className="shrink-0 text-[13px] text-secondary">{label}</span>
    <span className="min-w-0 text-end text-[13px] tabular-nums">{value}</span>
  </div>
);

/** AI holati "pilyulasi" (prod `Ps`): bosilsa tafsilotlar, yonida yoqish/o'chirish */
function AiStatusPill({ summary, canToggle, onSettings }) {
  const { t } = useTranslation('marketing-social');
  const branchId = useBranchId();
  const { toggle, pending } = useToggleAi();
  const [open, setOpen] = useState(false);
  const { ai } = summary;
  const state = ai.state;
  const tone = STATE_TONE[state] ?? STATE_TONE.no_channel;
  const running = state !== 'stopped';
  const hint = t(state === 'working' ? `ai.hint.working_${summary.mode}` : `ai.hint.${state}`);
  const when = (value, fallback) => (value ? shortDate(value) : fallback);
  const connectLink = branchPath(branchId, BRANCH_PAGES.marketingConnect);

  const action =
    state === 'no_key' ? (
      <Link to={branchPath(branchId, 'settings/ai')} onClick={() => setOpen(false)}>
        <Button size="m" fullWidth>
          {t('ai.action.key')}
        </Button>
      </Link>
    ) : state === 'no_channel' || state === 'no_permission' ? (
      <Link to={connectLink} onClick={() => setOpen(false)}>
        <Button size="m" fullWidth>
          <Plug size={14} />
          {state === 'no_channel' ? t('status.connect') : t('ai.action.connection')}
        </Button>
      </Link>
    ) : state === 'channels_off' && onSettings ? (
      <Button
        size="m"
        fullWidth
        onClick={() => {
          setOpen(false);
          onSettings();
        }}
      >
        {t('status.openSettings')}
      </Button>
    ) : null;

  return (
    <div
      className={cn(
        'inline-flex h-8 items-center gap-2 rounded-full border ps-1 pe-2.5 transition-colors',
        tone.pill,
      )}
      data-state={state}
    >
      <Popover
        open={open}
        onOpenChange={setOpen}
        placement="bottom-start"
        className="w-[340px] max-w-[92vw] rounded-xl bg-float shadow-[var(--sh-float-shadow)]"
        trigger={
          <button
            type="button"
            aria-label={t('ai.detailsLabel')}
            onClick={() => setOpen((value) => !value)}
            className="inline-flex h-7 min-w-0 items-center gap-2 rounded-full ps-2 pe-1 text-start outline-none"
          >
            <span className="relative inline-flex size-2.5 shrink-0">
              {state === 'working' && (
                <span
                  className={cn(
                    'absolute inset-0 rounded-full opacity-60 motion-safe:animate-ping',
                    tone.dot,
                  )}
                />
              )}
              <span className={cn('relative size-2.5 rounded-full', tone.dot)} />
            </span>
            <span className="text-[13px] font-semibold whitespace-nowrap">
              {t(`ai.state.${state}`)}
            </span>
            {running && (
              <span
                className={cn(
                  'rounded-md px-1.5 text-[12px] leading-5',
                  summary.mode === 'auto'
                    ? 'bg-tone-success-bg text-text-positive'
                    : 'bg-tone-info-bg text-text-info',
                )}
              >
                {t(`mode.${summary.mode}`)}
              </span>
            )}
            <ChevronDown size={12} className="shrink-0 text-secondary" />
          </button>
        }
      >
        <div className="flex flex-col gap-3 px-4 py-3.5">
          <div className="flex items-start gap-2.5">
            <span className={cn('mt-1.5 size-2.5 shrink-0 rounded-full', tone.dot)} />
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="text-[14px] font-semibold">{t(`ai.state.${state}`)}</span>
              <span className="text-[13px] text-secondary">{hint}</span>
            </div>
          </div>
          <div className="flex flex-col gap-1.5 border-t border-line pt-3">
            <Fact
              label={t('ai.fact.lastIncoming')}
              value={when(ai.last_incoming_at, t('ai.fact.noIncoming'))}
            />
            <Fact
              label={t('ai.fact.lastReply')}
              value={when(ai.last_reply_at, t('ai.fact.noReply'))}
            />
            <Fact
              label={t('ai.fact.today')}
              value={
                ai.replies_today
                  ? t('ai.fact.todayValue', { count: ai.replies_today, sent: ai.sent_today })
                  : t('ai.fact.todayNone')
              }
            />
            {ai.changed_by && ai.changed_at && (
              <Fact
                label={summary.enabled ? t('ai.fact.startedBy') : t('ai.fact.stoppedBy')}
                value={`${ai.changed_by.name || '—'} · ${shortDate(ai.changed_at)}`}
              />
            )}
          </div>
          {action}
          {canToggle ? (
            <Button
              variant={running ? 'outlined-danger' : 'action'}
              size="m"
              fullWidth
              loading={pending}
              onClick={() => {
                setOpen(false);
                toggle(!running);
              }}
            >
              <Power size={14} />
              {t(running ? 'ai.stop' : 'ai.start')}
            </Button>
          ) : (
            <span className="text-[12px] text-hint">{t('ai.noPermission')}</span>
          )}
        </div>
      </Popover>
      {canToggle && (
        <Switch
          checked={running}
          disabled={pending}
          onChange={(value) => toggle(value)}
          title={t(running ? 'ai.stop' : 'ai.start')}
          aria-label={t(running ? 'ai.stop' : 'ai.start')}
        />
      )}
    </div>
  );
}

const Counter = ({ value, tone }) => (
  <span
    className={cn(
      'ms-0.5 inline-flex min-w-5 items-center justify-center rounded-full px-1.5 text-[12px] leading-5 font-semibold',
      value ? tone : 'bg-generic text-secondary',
    )}
  >
    {value > 99 ? '99+' : value}
  </span>
);

/**
 * Doska sarlavhasi ostidagi qator (prod `Hs`): kanallar, AI holati, aniqlik va tugmalar —
 * o'qilmagan xabarlar, tasdiq kutayotgan javoblar, eski yozishmalar, izoh avtomati, sozlamalar.
 */
export function SocialStatusBar({
  summary,
  canToggle = true,
  unreadActive,
  onUnread,
  onPending,
  onSettings,
  onComments,
  onBackfill,
}) {
  const { t } = useTranslation('marketing-social');
  const branchId = useBranchId();
  const ready = summary.readiness;
  const unread = summary.unread ?? 0;
  const remaining = Math.max(0, ready.min_total - ready.total);
  const readyHint = ready.ready
    ? null
    : remaining > 0
      ? t('status.remaining', { n: remaining })
      : t('status.needRate', { rate: ready.min_rate });

  return (
    <div className="flex w-full flex-wrap items-center gap-x-3 gap-y-1.5">
      <div className="flex flex-wrap items-center gap-1.5">
        {SOCIAL_CHANNELS.map((channel) => {
          const connected = summary.channels[channel];
          const info = summary.channel_info?.[channel];
          const noPermission = connected && info?.messaging === 'no_permission';
          const name = connected && info?.name ? info.name : '';
          const more = info?.more ? ` +${info.more}` : '';
          return (
            <span
              key={channel}
              className={cn(
                'inline-flex min-h-7 items-center gap-1.5 rounded-full border px-2.5 text-[13px] leading-none',
                name && 'rounded-2xl py-1',
                !connected && 'border-dashed border-line text-secondary',
                connected && !noPermission && 'border-line bg-[var(--sh-base-bg)]',
                noPermission && 'border-[var(--sh-tone-warning-fg)] bg-tone-warning-bg',
              )}
            >
              <ChannelIcon channel={channel} colored={connected} />
              <span className="flex min-w-0 flex-col gap-0.5">
                <span>{t(`channels.${channel}`)}</span>
                {name &&
                  (info?.url ? (
                    <a
                      href={info.url}
                      target="_blank"
                      rel="noreferrer"
                      title={t('status.openAccount')}
                      className="max-w-[170px] truncate text-[11.5px] text-secondary hover:text-text-brand"
                    >
                      {name}
                      {more}
                    </a>
                  ) : (
                    <span className="max-w-[170px] truncate text-[11.5px] text-secondary">
                      {name}
                      {more}
                    </span>
                  ))}
              </span>
              {connected ? (
                <span
                  title={t(noPermission ? 'status.noMessaging' : 'status.connected')}
                  className={cn(
                    'size-1.5 shrink-0 rounded-full',
                    noPermission ? 'bg-warning' : 'bg-positive',
                  )}
                />
              ) : (
                <Link
                  to={branchPath(branchId, BRANCH_PAGES.marketingConnect)}
                  className="font-medium text-text-brand hover:underline"
                >
                  {t('status.connect')}
                </Link>
              )}
            </span>
          );
        })}
      </div>
      <span className="h-4 w-px bg-[var(--sh-line)] max-md:hidden" />
      <AiStatusPill summary={summary} canToggle={canToggle} onSettings={onSettings} />
      <span
        className="inline-flex cursor-default items-center gap-1.5"
        title={t('status.accuracyHint', { min_total: ready.min_total, min_rate: ready.min_rate })}
      >
        <Sparkles size={13} className="text-secondary" />
        <span className="text-[13px]">
          {t('status.accuracy', {
            value: summary.accuracy === null ? '—' : `${summary.accuracy}%`,
          })}
        </span>
        <span className="text-[12px] text-secondary">
          {t('status.verdicts', { total: ready.total, min: ready.min_total })}
        </span>
        {ready.ready ? (
          <span className="rounded-md bg-tone-success-bg px-1.5 text-[12px] leading-5 text-text-positive">
            {t('status.ready')}
          </span>
        ) : (
          <span className="text-[12px] text-hint max-sm:hidden">· {readyHint}</span>
        )}
      </span>
      <div className="ms-auto flex items-center gap-1.5">
        <Button
          size="m"
          variant={unreadActive ? 'selected' : unread ? 'outlined-danger' : 'outlined'}
          title={t(unreadActive ? 'status.unreadClear' : 'status.unreadHint')}
          onClick={onUnread}
        >
          <MessageCircleMore size={15} />
          {t('status.unread')}
          <Counter value={unread} tone="bg-danger text-white" />
        </Button>
        <Button size="m" onClick={onPending}>
          {t('status.pending')}
          <Counter value={summary.pending_replies} tone="bg-brand text-white" />
        </Button>
        {onBackfill && (
          <Button size="m" title={t('backfill.title')} onClick={onBackfill}>
            <Download size={15} />
            <span className="max-lg:hidden">{t('backfill.button')}</span>
          </Button>
        )}
        {onComments && (
          <Button size="m" title={t('comments.title')} onClick={onComments}>
            <MessagesSquare size={15} />
            <span className="max-lg:hidden">{t('comments.button')}</span>
          </Button>
        )}
        {onSettings && (
          <Button
            size="m"
            iconOnly
            title={t('settings.title')}
            aria-label={t('settings.title')}
            onClick={onSettings}
          >
            <Settings size={15} />
          </Button>
        )}
      </div>
    </div>
  );
}

/** Holatga qarab doska ustidagi ogohlantirish (prod `Ts`) */
export function SocialStateAlert({ summary, canToggle = true, onSettings }) {
  const { t } = useTranslation('marketing-social');
  const branchId = useBranchId();
  const { toggle, pending } = useToggleAi();
  const { ai } = summary;
  const connect = (label) => (
    <Link to={branchPath(branchId, BRANCH_PAGES.marketingConnect)}>
      <Button size="s">{label}</Button>
    </Link>
  );
  if (ai.state === 'stopped') {
    const by =
      ai.changed_by && ai.changed_at
        ? t('ai.alert.stoppedBy', {
            name: ai.changed_by.name || '—',
            date: shortDate(ai.changed_at),
          })
        : '';
    return (
      <OutlinedAlert
        theme="warning"
        title={t('ai.state.stopped')}
        message={[t('ai.hint.stopped'), by].filter(Boolean).join(' ')}
        action={
          canToggle && (
            <Button variant="action" size="s" loading={pending} onClick={() => toggle(true)}>
              <Power size={14} />
              {t('ai.start')}
            </Button>
          )
        }
      />
    );
  }
  if (ai.state === 'no_channel')
    return (
      <OutlinedAlert
        theme="info"
        message={t('status.noChannel')}
        action={connect(t('status.connect'))}
      />
    );
  if (ai.state === 'no_permission')
    return (
      <OutlinedAlert
        theme="warning"
        title={t('ai.alert.noPermissionTitle')}
        message={t('ai.hint.no_permission')}
        action={connect(t('ai.action.connection'))}
      />
    );
  if (ai.state === 'no_key')
    return (
      <OutlinedAlert
        theme="warning"
        message={t('ai.hint.no_key')}
        action={
          <Link to={branchPath(branchId, 'settings/ai')}>
            <Button size="s">{t('ai.action.key')}</Button>
          </Link>
        }
      />
    );
  if (ai.state === 'channels_off')
    return (
      <OutlinedAlert
        theme="warning"
        message={t('ai.hint.channels_off')}
        action={
          onSettings && (
            <Button size="s" onClick={onSettings}>
              {t('status.openSettings')}
            </Button>
          )
        }
      />
    );
  return null;
}
