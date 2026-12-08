import { Check, ChevronDown, ChevronUp, Plug, RefreshCw, X } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { FacebookIcon, InstagramIcon } from '@/components/marketing/BrandIcons';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { SectionCard } from '@/components/ui/SectionCard';
import { Switch } from '@/components/ui/Switch';
import { toast } from '@/components/ui/toast';
import { useMetaDisconnect, useMetaSync, useToggleAdAccount } from '@/hooks/useMarketing';
import { formatStamp } from '@/utils/date';
import { formatNumber } from '@/utils/number';

import {
  ConnectNotice,
  FacebookConnectButton,
  FeatureList,
  HealthLine,
  RoundAvatar,
  SectionLabel,
  StatusBadge,
} from './parts';
import { healthTone } from './connectUtils';

const errorText = (error) => error.response?.data?.message ?? error.message;
const isInstagramScope = (scope) => scope.startsWith('instagram_');

/** Instagram imkoniyatlari va ular uchun kerakli Meta ruxsatlari (prod `rt`) */
const IG_FEATURES = [
  { key: 'leads', scopes: ['leads_retrieval'], webhook: true },
  {
    key: 'direct',
    scopes: ['instagram_basic', 'instagram_manage_messages', 'pages_messaging'],
    webhook: true,
  },
  { key: 'comments', scopes: ['instagram_basic', 'instagram_manage_comments'], webhook: true },
  { key: 'publish', scopes: ['instagram_basic', 'instagram_content_publish'], webhook: false },
  { key: 'insights', scopes: ['instagram_basic', 'instagram_manage_insights'], webhook: false },
];

/** Instagram rangli doira belgisi */
function InstagramBadge({ size = 16, iconSize = 11, className }) {
  return (
    <span
      className={`flex items-center justify-center rounded-full text-white ${className ?? ''}`}
      style={{ width: size, height: size, background: 'var(--sh-instagram-gradient)' }}
    >
      <InstagramIcon size={iconSize} />
    </span>
  );
}

const missingScopes = (meta, filter) =>
  (meta.scopes_declined ?? meta.scopes_missing ?? []).filter(filter);

/** Sinxronlash / qayta ulash / uzish tugmalari */
function useMetaActions() {
  const { t } = useTranslation('marketing-connect');
  const sync = useMetaSync();
  const runSync = () =>
    sync.mutate(undefined, {
      onSuccess: (response) => toast.success(response.message),
      onError: (error) => toast.error(errorText(error)),
    });
  const syncButton = (
    <Button variant="outlined" size="l" loading={sync.isPending} onClick={runSync}>
      <RefreshCw size={14} />
      {t('meta.sync')}
    </Button>
  );
  return { syncButton };
}

function ReconnectButton({ size = 'l', loading, onClick }) {
  const { t } = useTranslation('marketing-connect');
  return (
    <Button variant="outlined" size={size} loading={loading} onClick={onClick}>
      <Plug size={14} />
      {t('meta.reconnect')}
    </Button>
  );
}

/* ---------------- Facebook (Meta) ---------------- */

/** Ulanmagan holat: imkoniyatlar ro'yxati va "Facebook bilan ulash" */
function MetaHero({ canManage, onConnect, connecting }) {
  const { t } = useTranslation('marketing-connect');
  return (
    <div className="flex flex-col items-center gap-4 py-2 text-center">
      <FacebookIcon brand size={52} />
      <p className="m-0 max-w-sm text-[13px] text-secondary">{t('meta.hero')}</p>
      <FeatureList items={['page', 'ads', 'forms']} prefix="meta.what" dotClassName="bg-facebook" />
      {canManage ? (
        <FacebookConnectButton loading={connecting} onClick={onConnect} />
      ) : (
        <span className="text-[12px] text-hint">{t('noManage')}</span>
      )}
      <span className="max-w-sm text-[12px] text-hint">{t('meta.heroHint')}</span>
    </div>
  );
}

/** Reklama kabinetlari: faqat yoqilganlari, qolganlari "Yana N ta" ostida (prod `kt`) */
function AdAccounts({ accounts, canToggle }) {
  const { t } = useTranslation('marketing-connect');
  const toggle = useToggleAdAccount();
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState([]);
  const active = accounts.filter((account) => account.is_active);
  const hidden = accounts.length - active.length;
  // Ochilganda avval yoqilganlar turadi — o'chirib-yoqishda ro'yxat sakramaydi
  const list = open
    ? [...accounts].sort((a, b) => Number(pinned.includes(b.id)) - Number(pinned.includes(a.id)))
    : active;

  const switchAccount = (account, value) =>
    toggle.mutate(
      { id: account.id, is_active: value },
      { onError: (error) => toast.error(errorText(error)) },
    );

  return (
    <>
      {list.length > 0 && (
        <ul className="m-0 flex list-none flex-col divide-y divide-line p-0">
          {list.map((account) => (
            <li key={account.id} className="flex flex-col gap-1 py-2">
              <div className="flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium">{account.name}</span>
                  <span className="block truncate text-[12px] text-hint">
                    {account.ad_account_id}
                    {account.currency && ` · ${account.currency}`}
                    {account.last_synced_at &&
                      ` · ${t('meta.syncedAt', { date: formatStamp(account.last_synced_at, true) })}`}
                  </span>
                </div>
                <Switch
                  checked={account.is_active}
                  disabled={!canToggle || toggle.isPending}
                  onChange={(value) => switchAccount(account, value)}
                  title={account.is_active ? t('meta.adActive') : t('meta.adInactive')}
                  aria-label={account.name}
                />
              </div>
              {!account.spend_read_ok && (
                <span className="text-[12px] text-text-warning">{t('meta.spendNoAccess')}</span>
              )}
              {account.last_error && (
                <span className="text-[12px] break-words text-text-danger">
                  {account.last_error}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {(open || hidden > 0) && (
        <Button
          variant="flat"
          size="s"
          fullWidth
          aria-expanded={open}
          onClick={() => {
            setPinned(active.map((account) => account.id));
            setOpen((value) => !value);
          }}
        >
          {open
            ? t('meta.adAccountsLess')
            : active.length > 0
              ? t('meta.adAccountsMore', { n: hidden })
              : t('meta.adAccountsShowAll', { n: hidden })}
          {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </Button>
      )}
    </>
  );
}

/** Ulangan Meta hisobi: sahifalar, kabinetlar va amallar (prod `yt`) */
function MetaConnected({ meta, canManage, onConnect, connecting }) {
  const { t } = useTranslation('marketing-connect');
  const { syncButton } = useMetaActions();
  const disconnect = useMetaDisconnect();
  const [confirming, setConfirming] = useState(false);
  const account = meta.account;
  const canToggle = canManage && Boolean(meta.can_toggle_ad_accounts);
  const missing = missingScopes(meta, (scope) => !isInstagramScope(scope));
  const unavailable = (meta.scopes_unavailable ?? []).filter((scope) => !isInstagramScope(scope));
  const needsReconnect = account.needs_reconnect || missing.length > 0;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <div className="relative shrink-0">
          <RoundAvatar src={account.picture_url} name={account.name} size={40} />
          <span className="absolute -end-0.5 -bottom-0.5 rounded-full ring-2 ring-[var(--sh-float)]">
            <FacebookIcon brand size={16} />
          </span>
        </div>
        <div className="min-w-0">
          <span className="block truncate text-[15px] font-semibold">{account.name}</span>
          <span className="block text-[12px] text-secondary">
            {t('meta.connectedAt', { date: formatStamp(account.connected_at) })}
            {account.token_expires_at &&
              ` · ${t('meta.tokenExpires', { date: formatStamp(account.token_expires_at) })}`}
          </span>
        </div>
      </div>

      {needsReconnect && (
        <ConnectNotice
          tone="warning"
          action={
            canManage && <ReconnectButton size="s" loading={connecting} onClick={onConnect} />
          }
        >
          <span className="block break-words text-text-warning">
            {missing.length > 0
              ? t('meta.scopesMissing', { scopes: missing.join(', ') })
              : t('meta.needsReconnect')}
          </span>
          {account.last_error && (
            <span className="block text-[12px] break-words text-secondary">
              {account.last_error}
            </span>
          )}
        </ConnectNotice>
      )}
      {unavailable.length > 0 && (
        <ConnectNotice tone="info">
          <span className="block break-words">
            {t('meta.scopesUnavailable', { scopes: unavailable.join(', ') })}
          </span>
          <span className="block text-[12px] text-secondary">
            {t('meta.scopesUnavailableHint')}
          </span>
        </ConnectNotice>
      )}

      <HealthLine health={meta.health} events />

      <SectionLabel count={meta.pages.length}>{t('meta.pages')}</SectionLabel>
      {meta.pages.length === 0 ? (
        <span className="text-[12px] text-secondary">{t('meta.pagesEmpty')}</span>
      ) : (
        <ul className="m-0 flex list-none flex-col divide-y divide-line p-0">
          {meta.pages.map((page) => (
            <li key={page.id} className="flex items-start gap-2.5 py-2">
              <RoundAvatar src={page.picture_url} name={page.name} size={32} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="truncate text-[13px] font-medium">{page.name}</span>
                  <StatusBadge tone={page.subscribed ? 'success' : 'warning'}>
                    {page.subscribed ? t('meta.subscribed') : t('meta.notSubscribed')}
                  </StatusBadge>
                </div>
                {page.last_error && (
                  <span className="block text-[12px] break-words text-text-danger">
                    {page.last_error}
                  </span>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <SectionLabel count={meta.ad_accounts.length}>{t('meta.adAccounts')}</SectionLabel>
      {meta.ad_accounts.length === 0 ? (
        <span className="text-[12px] text-secondary">{t('meta.adAccountsEmpty')}</span>
      ) : (
        <>
          <span className="text-[12px] text-secondary">
            {canToggle
              ? t('meta.adAccountsHint')
              : account.connected_by_name
                ? t('meta.adAccountsOwnerOnly', { name: account.connected_by_name })
                : t('meta.adAccountsOwnerOnlyNoName')}
          </span>
          <AdAccounts accounts={meta.ad_accounts} canToggle={canToggle} />
        </>
      )}

      {canManage && (
        <div className="flex flex-wrap gap-2 pt-1">
          {syncButton}
          {!needsReconnect && <ReconnectButton loading={connecting} onClick={onConnect} />}
          <Button
            variant="flat-danger"
            size="l"
            loading={disconnect.isPending}
            onClick={() => setConfirming(true)}
          >
            {t('meta.disconnect')}
          </Button>
        </div>
      )}

      <ConfirmDialog
        open={confirming}
        danger
        title={t('meta.disconnectTitle')}
        message={t('meta.disconnectConfirm')}
        confirmText={t('meta.disconnect')}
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

/** Facebook (Meta) kartasi (prod `vt`) */
export function MetaCard({ meta, canManage, onConnect, connecting }) {
  const { t } = useTranslation('marketing-connect');
  let badge;
  if (!meta.connected) {
    badge = <StatusBadge tone="neutral">{t('status.notConnected')}</StatusBadge>;
  } else if (meta.account?.needs_reconnect) {
    badge = <StatusBadge tone="warning">{t('status.reconnect')}</StatusBadge>;
  } else {
    badge = (
      <StatusBadge tone={healthTone(meta.health)}>{t(`status.${meta.health.status}`)}</StatusBadge>
    );
  }

  let body;
  if (meta.connected && meta.account) {
    body = (
      <MetaConnected
        meta={meta}
        canManage={canManage}
        onConnect={onConnect}
        connecting={connecting}
      />
    );
  } else if (meta.configured) {
    body = <MetaHero canManage={canManage} onConnect={onConnect} connecting={connecting} />;
  } else {
    body = <ConnectNotice tone="info">{t('meta.notConfigured')}</ConnectNotice>;
  }

  return (
    <SectionCard
      title={t('meta.title')}
      subtitle={t('meta.subtitle')}
      actions={badge}
      className="h-full"
    >
      {body}
    </SectionCard>
  );
}

/* ---------------- Instagram ---------------- */

/** Instagram imkoniyatlari: har biri ishlaydimi yoki nima yetishmaydi (prod `ut`) */
function InstagramFeatures({ meta, page }) {
  const { t } = useTranslation('marketing-connect');
  return (
    <div className="mt-1.5 flex flex-wrap gap-1">
      {IG_FEATURES.map(({ key, scopes, webhook }) => {
        const lacking = scopes.filter((scope) => meta.scopes_missing.includes(scope));
        let reason = '';
        if (meta.account?.needs_reconnect) reason = t('meta.needsReconnect');
        else if (lacking.length > 0)
          reason = t('meta.igFeatureNoScope', { scopes: lacking.join(', ') });
        else if (webhook && !page.subscribed) reason = t('meta.igFeatureNoWebhook');
        return (
          <span key={key} title={reason || t('meta.igFeatureOn')}>
            <Badge tone={reason ? 'neutral' : 'success'}>
              {reason ? <X size={10} /> : <Check size={10} />}
              {t(`meta.igFeature.${key}`)}
            </Badge>
          </span>
        );
      })}
    </div>
  );
}

function InstagramAccount({ meta, page, ig }) {
  const { t } = useTranslation('marketing-connect');
  return (
    <div className="flex items-start gap-2.5">
      <div className="relative shrink-0">
        <RoundAvatar src={ig.picture_url} name={ig.username} size={40} />
        <InstagramBadge className="absolute -end-0.5 -bottom-0.5 ring-2 ring-[var(--sh-float)]" />
      </div>
      <div className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-semibold">
          <bdi>@{ig.username}</bdi>
        </span>
        <span className="block text-[12px] text-secondary">
          {ig.followers != null && `${t('meta.followers', { n: formatNumber(ig.followers) })} · `}
          {t('meta.igViaPage', { page: page.name })}
        </span>
        {!meta.scopes_unknown && <InstagramFeatures meta={meta} page={page} />}
      </div>
    </div>
  );
}

/** Sahifaga Instagram bog'lanmagan yoki ruxsat yo'q (prod `pt`) */
function InstagramMissing({ meta, page }) {
  const { t } = useTranslation('marketing-connect');
  const noPermission = meta.scopes_missing.includes('instagram_basic');
  let text = t('meta.noInstagram');
  if (noPermission) {
    text = meta.scopes_unavailable?.includes('instagram_basic')
      ? t('meta.igNoPermissionApp')
      : t('meta.igNoPermission');
  }
  return (
    <>
      {meta.pages.length > 1 && <span className="block text-[12px] font-medium">{page.name}</span>}
      <span className={`text-[12px] ${noPermission ? 'text-text-warning' : 'text-hint'}`}>
        {text}
      </span>
    </>
  );
}

function InstagramConnected({ meta, canManage, onConnect, connecting }) {
  const { t } = useTranslation('marketing-connect');
  const { syncButton } = useMetaActions();
  const missing = missingScopes(meta, isInstagramScope);
  const unavailable = (meta.scopes_unavailable ?? []).filter(isInstagramScope);
  const needsReconnect = meta.account.needs_reconnect || missing.length > 0;

  return (
    <div className="flex flex-col gap-3">
      {needsReconnect && (
        <ConnectNotice
          tone="warning"
          action={
            canManage && <ReconnectButton size="s" loading={connecting} onClick={onConnect} />
          }
        >
          <span className="block break-words text-text-warning">
            {missing.length > 0
              ? t('meta.scopesMissing', { scopes: missing.join(', ') })
              : t('meta.needsReconnect')}
          </span>
        </ConnectNotice>
      )}
      {unavailable.length > 0 && (
        <ConnectNotice tone="info">
          <span className="block break-words">
            {t('meta.scopesUnavailable', { scopes: unavailable.join(', ') })}
          </span>
          <span className="block text-[12px] text-secondary">
            {t('instagram.scopesUnavailableHint')}
          </span>
        </ConnectNotice>
      )}
      {meta.pages.length === 0 ? (
        <span className="text-[12px] text-secondary">{t('meta.pagesEmpty')}</span>
      ) : (
        <ul className="m-0 flex list-none flex-col divide-y divide-line p-0">
          {meta.pages.map((page) => (
            <li key={page.id} className="py-2">
              {page.ig ? (
                <InstagramAccount meta={meta} page={page} ig={page.ig} />
              ) : (
                <InstagramMissing meta={meta} page={page} />
              )}
            </li>
          ))}
        </ul>
      )}
      {canManage && (
        <div className="flex flex-wrap gap-2 pt-1">
          {syncButton}
          {!needsReconnect && <ReconnectButton loading={connecting} onClick={onConnect} />}
        </div>
      )}
    </div>
  );
}

/** Instagram kartasi — Facebook sahifasi orqali ulanadi (prod `dt`) */
export function InstagramCard({ meta, canManage, onConnect, connecting }) {
  const { t } = useTranslation('marketing-connect');
  const hasInstagram = meta.pages.some((page) => page.ig);
  let badge;
  if (meta.account?.needs_reconnect) {
    badge = <StatusBadge tone="warning">{t('status.reconnect')}</StatusBadge>;
  } else if (meta.connected && hasInstagram) {
    badge = <StatusBadge tone="success">{t('status.ok')}</StatusBadge>;
  } else {
    badge = <StatusBadge tone="neutral">{t('status.notConnected')}</StatusBadge>;
  }

  let body;
  if (meta.connected && meta.account) {
    body = (
      <InstagramConnected
        meta={meta}
        canManage={canManage}
        onConnect={onConnect}
        connecting={connecting}
      />
    );
  } else if (meta.configured) {
    body = (
      <div className="flex flex-col items-center gap-4 py-2 text-center">
        <InstagramBadge size={52} iconSize={30} />
        <p className="m-0 max-w-sm text-[13px] text-secondary">{t('instagram.hero')}</p>
        {canManage ? (
          <FacebookConnectButton loading={connecting} onClick={onConnect} />
        ) : (
          <span className="text-[12px] text-hint">{t('noManage')}</span>
        )}
      </div>
    );
  } else {
    body = <ConnectNotice tone="info">{t('meta.notConfigured')}</ConnectNotice>;
  }

  return (
    <SectionCard title={t('instagram.title')} subtitle={t('instagram.subtitle')} actions={badge}>
      {body}
    </SectionCard>
  );
}
