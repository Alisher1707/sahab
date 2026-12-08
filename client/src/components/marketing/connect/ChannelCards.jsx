import {
  ChevronDown,
  CircleCheck,
  CircleX,
  ExternalLink,
  Globe,
  Link2,
  Plug,
  RefreshCw,
  Send,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { FormField } from '@/components/ui/FormField';
import { SectionCard } from '@/components/ui/SectionCard';
import { Select } from '@/components/ui/Select';
import { TextInput } from '@/components/ui/TextInput';
import { toast } from '@/components/ui/toast';
import { BRANCH_PAGES, branchPath } from '@/config/routes';
import { useBranchId } from '@/hooks/useBranchId';
import {
  useConnectChannel,
  useDisconnectChannel,
  useYoutubeDisconnect,
  useYoutubeSync,
} from '@/hooks/useMarketing';
import { cn } from '@/utils/cn';
import { formatStamp } from '@/utils/date';
import { formatNumber } from '@/utils/number';

import {
  ConnectNotice,
  FeatureList,
  HealthLine,
  RoundAvatar,
  SectionLabel,
  StatusBadge,
} from './parts';
import { healthTone } from './connectUtils';

const errorText = (error) => error.response?.data?.message ?? error.message;

const YOUTUBE_TERMS = 'https://www.youtube.com/t/terms';
const GOOGLE_PRIVACY = 'http://www.google.com/policies/privacy';
const YOUTUBE_STUDIO = 'https://studio.youtube.com';
const YOUTUBE_HELP = 'https://support.google.com/youtube/answer/9890437';

/* ---------------- Telegram ---------------- */

/** Ulangan kanal: nomi, havolasi, qaysi bot orqali, uzish (prod `wt`) */
function TelegramChannel({ telegram, canManage }) {
  const { t } = useTranslation('marketing-connect');
  const disconnect = useDisconnectChannel();
  const [confirming, setConfirming] = useState(false);
  const channel = telegram.channel;
  const bot = channel.bot;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2.5">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-telegram text-white">
          <Send size={18} />
        </span>
        <div className="min-w-0">
          <span className="block truncate text-[15px] font-semibold">
            {channel.title || channel.username || channel.chat_id}
          </span>
          <span className="block truncate text-[12px] text-secondary">
            {channel.username ? (
              <a
                href={`https://t.me/${channel.username}`}
                target="_blank"
                rel="noreferrer"
                className="text-text-brand hover:underline"
              >
                @{channel.username}
              </a>
            ) : (
              channel.chat_id
            )}
            {bot && ` · ${t('telegram.viaBot', { bot: bot.username || bot.name })}`}
          </span>
        </div>
      </div>
      {!channel.ok && (
        <ConnectNotice tone="danger">
          <span className="block">{t('telegram.channelBroken')}</span>
          {channel.error && (
            <span className="block text-[12px] break-words text-secondary">{channel.error}</span>
          )}
        </ConnectNotice>
      )}
      <HealthLine health={telegram.health} />
      {canManage && (
        <div>
          <Button
            variant="flat-danger"
            size="l"
            loading={disconnect.isPending}
            onClick={() => setConfirming(true)}
          >
            {t('telegram.disconnect')}
          </Button>
        </div>
      )}
      <ConfirmDialog
        open={confirming}
        danger
        title={t('telegram.disconnectTitle')}
        message={t('telegram.disconnectConfirm')}
        confirmText={t('telegram.disconnect')}
        loading={disconnect.isPending}
        onClose={() => setConfirming(false)}
        onConfirm={() =>
          disconnect.mutate(undefined, {
            onSuccess: (response) => {
              setConfirming(false);
              toast.success(response.message);
            },
            onError: (error) => toast.error(errorText(error)),
          })
        }
      />
    </div>
  );
}

/** Kanalni ulash formasi: bot tanlanadi va kanal manzili kiritiladi (prod `Nt`) */
function TelegramChannelForm({ telegram }) {
  const { t } = useTranslation('marketing-connect');
  const connect = useConnectChannel();
  const [bot, setBot] = useState(telegram.bots[0]?.id ?? '');
  const [chat, setChat] = useState('');
  const submit = () => {
    const value = chat.trim();
    if (!bot || !value) return;
    connect.mutate(
      { bot, chat: value },
      {
        onSuccess: () => setChat(''),
        onError: (error) => toast.error(errorText(error)),
      },
    );
  };

  return (
    <div className="flex flex-col gap-2">
      {telegram.bots.length > 1 && (
        <FormField label={t('telegram.botLabel')}>
          <Select
            size="m"
            value={bot}
            onChange={setBot}
            options={telegram.bots.map((item) => ({
              value: item.id,
              label: item.username ? `${item.name} · @${item.username}` : item.name,
            }))}
          />
        </FormField>
      )}
      <FormField label={t('telegram.chatLabel')}>
        <TextInput
          size="m"
          value={chat}
          placeholder={t('telegram.chatPlaceholder')}
          autoComplete="off"
          onChange={(event) => setChat(event.target.value)}
          onKeyDown={(event) => event.key === 'Enter' && submit()}
        />
      </FormField>
      <span className="text-[12px] text-hint">{t('telegram.adminHint')}</span>
      <div>
        <Button
          variant="action"
          size="l"
          loading={connect.isPending}
          disabled={!bot || !chat.trim()}
          onClick={submit}
        >
          {t('telegram.connect')}
        </Button>
      </div>
    </div>
  );
}

/** Telegram kartasi: lid botlari va post joylanadigan kanal (prod `_t`) */
export function TelegramCard({ telegram, canManage }) {
  const { t } = useTranslation('marketing-connect');
  const navigate = useNavigate();
  const branchId = useBranchId();
  const channel = telegram.channel;

  let badge;
  if (!channel) badge = <StatusBadge tone="neutral">{t('status.notConnected')}</StatusBadge>;
  else if (!channel.ok) badge = <StatusBadge tone="danger">{t('status.error')}</StatusBadge>;
  else
    badge = (
      <StatusBadge tone={healthTone(telegram.health)}>
        {t(`status.${telegram.health.status}`)}
      </StatusBadge>
    );

  let channelBody;
  if (channel) channelBody = <TelegramChannel telegram={telegram} canManage={canManage} />;
  else if (canManage && telegram.bots.length > 0)
    channelBody = <TelegramChannelForm telegram={telegram} />;
  else
    channelBody = (
      <span className="text-[12px] text-secondary">
        {t(canManage ? 'telegram.channelNeedsBot' : 'telegram.channelEmpty')}
      </span>
    );

  return (
    <SectionCard
      title={t('telegram.title')}
      subtitle={t('telegram.subtitle')}
      actions={badge}
      className="h-full"
    >
      <div className="flex flex-col gap-3">
        <SectionLabel count={telegram.bots.length}>{t('telegram.bots')}</SectionLabel>
        {telegram.bots.length === 0 ? (
          <div className="flex flex-col items-start gap-2">
            <span className="text-[12px] text-secondary">{t('telegram.botsEmpty')}</span>
            <Button
              variant="outlined"
              size="s"
              onClick={() =>
                navigate(branchPath(branchId, `${BRANCH_PAGES.salesLeadSources}/telegram`))
              }
            >
              {t('telegram.addBot')}
            </Button>
          </div>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
            {telegram.bots.map((bot) => (
              <li key={bot.id} className="flex items-center gap-2">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-telegram/12 text-telegram">
                  <Send size={14} />
                </span>
                <div className="min-w-0">
                  <span className="block truncate text-[13px] font-medium">{bot.name}</span>
                  {bot.username && (
                    <span className="block truncate text-[12px] text-secondary">
                      @{bot.username}
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
        <SectionLabel>{t('telegram.channel')}</SectionLabel>
        {channelBody}
      </div>
    </SectionCard>
  );
}

/* ---------------- Sayt ---------------- */

/** Sayt va landing: ariza formalari soni (prod `Ct`) */
export function WebsiteCard({ website }) {
  const { t } = useTranslation('marketing-connect');
  const navigate = useNavigate();
  const branchId = useBranchId();
  const forms = website.forms_count;

  return (
    <SectionCard
      title={t('website.title')}
      subtitle={t('website.subtitle')}
      actions={
        forms > 0 ? (
          <StatusBadge tone={healthTone(website.health)}>
            {t('website.forms', { n: forms })}
          </StatusBadge>
        ) : (
          <StatusBadge tone="neutral">{t('status.notConnected')}</StatusBadge>
        )
      }
      className="h-full"
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-website/12 text-website">
            <Globe size={18} />
          </span>
          <div className="min-w-0">
            <span className="block text-[15px] font-semibold">
              {forms > 0 ? t('website.forms', { n: forms }) : t('website.empty')}
            </span>
            <span className="block text-[12px] text-secondary">{t('website.hint')}</span>
          </div>
        </div>
        {forms > 0 && <HealthLine health={website.health} />}
        <div>
          <Button
            variant="outlined"
            size="l"
            onClick={() =>
              navigate(branchPath(branchId, `${BRANCH_PAGES.salesLeadSources}/website`))
            }
          >
            {forms > 0 ? t('website.open') : t('website.add')}
          </Button>
        </div>
      </div>
    </SectionCard>
  );
}

/* ---------------- YouTube ---------------- */

/** YouTube logotipi (qizil to'rtburchak, oq uchburchak) */
export function YoutubeLogo({ size = 24, className }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <rect x="1" y="4.5" width="22" height="15" rx="4.5" fill="var(--sh-youtube)" />
      <path d="M10 8.6v6.8l5.8-3.4z" fill="#fff" />
    </svg>
  );
}

function GuideItem({ ok, extra, children }) {
  const Icon = ok ? CircleCheck : CircleX;
  return (
    <li className="flex items-start gap-2">
      <Icon
        size={14}
        className={cn('mt-[3px] shrink-0', ok ? 'text-text-positive' : 'text-text-danger')}
      />
      <div className="flex min-w-0 flex-col items-start gap-1 text-[13px] leading-[18px]">
        {children}
        {extra}
      </div>
    </li>
  );
}

function ExternalA({ href, secondary, children }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className={cn(
        'inline-flex items-center gap-1 text-[13px] hover:underline',
        secondary ? 'text-secondary' : 'text-text-brand',
      )}
    >
      {children}
      <ExternalLink size={12} />
    </a>
  );
}

/** YouTube Studio'da "Kengaytirilgan funksiyalar"ni yoqish qadamlari */
function StudioSteps() {
  const { t } = useTranslation('marketing-connect');
  return (
    <div className="flex flex-col gap-2">
      <ol className="m-0 flex list-decimal flex-col gap-1 ps-5 text-[13px] leading-[18px]">
        {['open', 'phone', 'advanced', 'check'].map((key) => (
          <li key={key}>{t(`youtube.guide.steps.${key}`)}</li>
        ))}
      </ol>
      <span className="text-[12px] text-secondary">{t('youtube.guide.stepsNote')}</span>
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        <ExternalA href={YOUTUBE_STUDIO}>{t('youtube.guide.openStudio')}</ExternalA>
        <ExternalA href={YOUTUBE_HELP} secondary>
          {t('youtube.guide.help')}
        </ExternalA>
      </div>
    </div>
  );
}

/** "YouTube'dan lid qachon keladi" — yig'iladigan qo'llanma (prod `YouTubeLeadsGuide`) */
export function YoutubeLeadsGuide({ defaultOpen = false, className, onMakeLink }) {
  const { t } = useTranslation('marketing-connect');
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className={cn('rounded-xl border border-line', className)}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center gap-2 px-3 py-2 text-start"
      >
        <YoutubeLogo size={16} className="shrink-0" />
        <span className="min-w-0 flex-1 text-[13px] font-semibold">{t('youtube.guide.title')}</span>
        <ChevronDown
          size={14}
          className={cn('shrink-0 text-secondary transition-transform', open && 'rotate-180')}
        />
      </button>
      {open && (
        <div className="flex flex-col gap-3 px-3 pb-3">
          <div className="flex flex-col gap-1.5">
            <span className="text-[12px] tracking-wide text-secondary uppercase">
              {t('youtube.guide.comesTitle')}
            </span>
            <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
              {['descLink', 'replyLink'].map((key) => (
                <GuideItem
                  key={key}
                  ok
                  extra={
                    key === 'descLink' &&
                    onMakeLink && (
                      <Button variant="flat-action" size="s" onClick={onMakeLink}>
                        <Link2 size={14} />
                        {t('youtube.makeLink')}
                      </Button>
                    )
                  }
                >
                  {t(`youtube.guide.comes.${key}`)}
                </GuideItem>
              ))}
            </ul>
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-[12px] tracking-wide text-secondary uppercase">
              {t('youtube.guide.notComesTitle')}
            </span>
            <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
              {['noClick', 'noStart', 'shorts', 'advanced', 'noBot', 'noRule'].map((key) => (
                <GuideItem key={key} ok={false}>
                  {t(`youtube.guide.notComes.${key}`)}
                </GuideItem>
              ))}
            </ul>
          </div>
          <div className="flex flex-col gap-1.5 rounded-lg bg-tone-warning-bg px-3 py-2.5">
            <span className="text-[13px] font-semibold">{t('youtube.guide.studioTitle')}</span>
            <span className="text-[13px] text-secondary">{t('youtube.guide.studioIntro')}</span>
            <StudioSteps />
          </div>
        </div>
      )}
    </div>
  );
}

function YoutubeTerms({ className }) {
  const { t } = useTranslation('marketing-connect');
  return (
    <span className={cn('block text-[12px] text-hint', className)}>
      {t('youtube.terms.text')}{' '}
      <a
        href={YOUTUBE_TERMS}
        target="_blank"
        rel="noreferrer"
        className="text-secondary hover:underline"
      >
        {t('youtube.terms.youtube')}
      </a>
      {' · '}
      <a
        href={GOOGLE_PRIVACY}
        target="_blank"
        rel="noreferrer"
        className="text-secondary hover:underline"
      >
        {t('youtube.terms.google')}
      </a>
    </span>
  );
}

function YoutubeConnectButton({ onConnect, connecting, label, size = 'xl' }) {
  return (
    <Button
      variant="action"
      size={size}
      fullWidth={size === 'xl'}
      loading={connecting}
      onClick={onConnect}
      className="bg-youtube hover:bg-youtube-hover"
    >
      <span className="inline-flex items-center gap-2 whitespace-nowrap">
        <Plug size={size === 'xl' ? 18 : 14} />
        {label}
      </span>
    </Button>
  );
}

function ReconnectButton({ loading, onClick }) {
  const { t } = useTranslation('marketing-connect');
  return (
    <Button variant="outlined" size="s" loading={loading} onClick={onClick}>
      <Plug size={14} />
      {t('meta.reconnect')}
    </Button>
  );
}

/** Ulangan kanal qatori: ko'rsatkichlar, ogohlantirishlar va amallar (prod `Lt`) */
function YoutubeChannel({ channel, canManage, onConnect, connecting }) {
  const { t } = useTranslation('marketing-connect');
  const sync = useYoutubeSync();
  const disconnect = useYoutubeDisconnect();
  const [confirming, setConfirming] = useState(false);
  const stats = [
    channel.subscribers === null
      ? t('youtube.subscribersHidden')
      : t('youtube.subscribers', { n: formatNumber(channel.subscribers) }),
    t('youtube.views', { n: formatNumber(channel.views) }),
    t('youtube.videos', { n: formatNumber(channel.video_count) }),
  ].join(' · ');
  const missing = channel.missing_scopes ?? [];

  return (
    <li className="flex flex-col gap-2 py-2.5">
      <div className="flex items-start gap-3">
        <div className="relative shrink-0">
          <RoundAvatar src={channel.thumbnail_url} name={channel.title} size={40} />
          <YoutubeLogo
            size={16}
            className="absolute -end-1 -bottom-0.5 rounded bg-[var(--sh-float)]"
          />
        </div>
        <div className="min-w-0 flex-1">
          <a
            href={channel.url}
            target="_blank"
            rel="noreferrer"
            className="block truncate text-[15px] font-semibold text-primary hover:underline"
          >
            {channel.title}
          </a>
          {channel.handle && (
            <span className="block truncate text-[12px] text-secondary">{channel.handle}</span>
          )}
          <span className="block text-[12px] text-secondary">{stats}</span>
          <span className="block text-[12px] text-hint">
            {t('meta.connectedAt', { date: formatStamp(channel.connected_at) })}
            {channel.connected_by_name && ` · ${channel.connected_by_name}`}
            {channel.last_synced_at &&
              ` · ${t('youtube.synced', { date: formatStamp(channel.last_synced_at, true) })}`}
          </span>
        </div>
      </div>
      {!channel.needs_reconnect && missing.length > 0 && (
        <ConnectNotice
          tone="warning"
          action={canManage && <ReconnectButton loading={connecting} onClick={onConnect} />}
        >
          <span className="text-text-warning">
            {t('youtube.missingScopes', {
              list: missing.map((scope) => t(`youtube.scope.${scope}`)).join(', '),
            })}
          </span>
        </ConnectNotice>
      )}
      {channel.needs_reconnect && (
        <ConnectNotice
          tone="warning"
          action={canManage && <ReconnectButton loading={connecting} onClick={onConnect} />}
        >
          <span className="block text-text-warning">{t('youtube.needsReconnect')}</span>
          {channel.last_error && (
            <span className="block text-[12px] break-words text-secondary">
              {channel.last_error}
            </span>
          )}
        </ConnectNotice>
      )}
      {canManage && (
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outlined"
            size="s"
            loading={sync.isPending}
            onClick={() =>
              sync.mutate(channel.id, {
                onSuccess: (response) => toast.success(response.message),
                onError: (error) => toast.error(errorText(error)),
              })
            }
          >
            <RefreshCw size={14} />
            {t('youtube.sync')}
          </Button>
          <Button
            variant="flat-danger"
            size="s"
            loading={disconnect.isPending}
            onClick={() => setConfirming(true)}
          >
            {t('youtube.disconnect')}
          </Button>
        </div>
      )}
      <ConfirmDialog
        open={confirming}
        danger
        title={t('youtube.disconnectTitle')}
        message={t('youtube.disconnectConfirm', { name: channel.title })}
        confirmText={t('youtube.disconnect')}
        loading={disconnect.isPending}
        onClose={() => setConfirming(false)}
        onConfirm={() =>
          disconnect.mutate(channel.id, {
            onSuccess: (response) => {
              setConfirming(false);
              toast.success(response.message);
            },
            onError: (error) => toast.error(errorText(error)),
          })
        }
      />
    </li>
  );
}

/** YouTube kartasi (prod `zt`) */
export function YoutubeCard({ youtube, canManage, onConnect, connecting }) {
  const { t } = useTranslation('marketing-connect');
  const navigate = useNavigate();
  const branchId = useBranchId();
  const connected = youtube.channels.length > 0;
  const stale = youtube.channels.some((channel) => channel.needs_reconnect);
  const health = youtube.health ?? { status: 'ok' };

  let badge;
  if (!connected) badge = <StatusBadge tone="neutral">{t('status.notConnected')}</StatusBadge>;
  else if (stale) badge = <StatusBadge tone="warning">{t('status.reconnect')}</StatusBadge>;
  else badge = <StatusBadge tone={healthTone(health)}>{t(`status.${health.status}`)}</StatusBadge>;

  let body;
  if (connected) {
    body = (
      <div className="flex flex-col gap-3">
        <SectionLabel count={youtube.channels.length}>{t('youtube.channels')}</SectionLabel>
        <ul className="m-0 flex list-none flex-col divide-y divide-line p-0">
          {youtube.channels.map((channel) => (
            <YoutubeChannel
              key={channel.id}
              channel={channel}
              canManage={canManage}
              onConnect={onConnect}
              connecting={connecting}
            />
          ))}
        </ul>
        <HealthLine health={health} quietWhenOk />
        <YoutubeLeadsGuide
          onMakeLink={() => navigate(branchPath(branchId, BRANCH_PAGES.marketingLinks))}
        />
        {canManage && (
          <div>
            <Button variant="outlined" size="l" loading={connecting} onClick={onConnect}>
              <Plug size={14} />
              {t('youtube.addChannel')}
            </Button>
          </div>
        )}
        <YoutubeTerms />
      </div>
    );
  } else if (youtube.configured) {
    body = (
      <div className="flex flex-col items-center gap-4 py-2 text-center">
        <YoutubeLogo size={52} />
        <p className="m-0 max-w-sm text-[13px] text-secondary">{t('youtube.hero')}</p>
        <FeatureList
          items={['channel', 'videos', 'comments', 'publish', 'leads']}
          prefix="youtube.what"
          dotClassName="bg-youtube"
        />
        {canManage ? (
          <YoutubeConnectButton
            onConnect={onConnect}
            connecting={connecting}
            label={t('youtube.connect')}
          />
        ) : (
          <span className="text-[12px] text-hint">{t('noManage')}</span>
        )}
        <span className="max-w-sm text-[12px] text-hint">{t('youtube.heroHint')}</span>
        <YoutubeLeadsGuide className="w-full text-start" />
        <YoutubeTerms className="max-w-sm" />
      </div>
    );
  } else {
    body = <ConnectNotice tone="info">{t('youtube.notConfigured')}</ConnectNotice>;
  }

  return (
    <SectionCard
      title={t('youtube.title')}
      subtitle={t('youtube.subtitle')}
      actions={badge}
      className="h-full"
    >
      {body}
    </SectionCard>
  );
}
