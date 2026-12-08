import { CircleCheck, Info, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { FacebookIcon } from '@/components/marketing/BrandIcons';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { cn } from '@/utils/cn';
import { formatStamp } from '@/utils/date';

/** Karta sarlavhasidagi holat belgisi (nuqtali badge) */
export function StatusBadge({ tone, children }) {
  return (
    <Badge tone={tone} dot>
      {children}
    </Badge>
  );
}

const NOTICE = {
  danger: { box: 'bg-tone-danger-bg', icon: TriangleAlert, color: 'text-text-danger' },
  warning: { box: 'bg-tone-warning-bg', icon: TriangleAlert, color: 'text-text-warning' },
  info: { box: 'bg-tone-info-bg', icon: Info, color: 'text-text-info' },
};

/** Kichik ogohlantirish bloki (prod `parts` N): ikonka, matn, o'ngda ixtiyoriy amal */
export function ConnectNotice({ tone = 'info', action, children }) {
  const { box, icon: Icon, color } = NOTICE[tone] ?? NOTICE.info;
  return (
    <div className={cn('flex items-start gap-2 rounded-xl px-3 py-2', box)}>
      <Icon size={14} className={cn('mt-0.5 shrink-0', color)} aria-hidden="true" />
      <div className="min-w-0 flex-1 text-[13px] leading-[18px]">{children}</div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

/** Ulanish holati: muammo bo'lsa ogohlantirish, aks holda "Ishlayapti" va oxirgi hodisa vaqti */
export function HealthLine({ health, events = false, quietWhenOk = false }) {
  const { t } = useTranslation('marketing-connect');
  if (!health) return null;
  const broken = health.status !== 'ok';
  if (!broken && quietWhenOk) return null;
  return (
    <div className="flex flex-col gap-1.5">
      {broken && (
        <ConnectNotice tone={health.status === 'error' ? 'danger' : 'warning'}>
          <span className="block font-medium">{t(`health.${health.status}`)}</span>
          {health.detail && (
            <span className="block text-[12px] break-words text-secondary">{health.detail}</span>
          )}
        </ConnectNotice>
      )}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12px]">
        {!broken && (
          <span className="inline-flex items-center gap-1 text-secondary">
            <CircleCheck size={12} className="text-text-positive" aria-hidden="true" />
            {t('health.ok')}
          </span>
        )}
        {events && (
          <span className="text-hint">
            {health.last_event_at
              ? t('health.lastEvent', { date: formatStamp(health.last_event_at, true) })
              : t('health.noEvents')}
          </span>
        )}
      </div>
    </div>
  );
}

/** Bo'lim ichidagi kichik sarlavha (KATTA harf + son) */
export function SectionLabel({ count, children }) {
  return (
    <span className="block pt-1 text-[12px] tracking-wide text-secondary uppercase">
      {children}
      {count !== undefined && <span className="ms-1 text-hint">{count}</span>}
    </span>
  );
}

/** Doira avatar: rasm yuklanmasa — ismning birinchi harfi */
export function RoundAvatar({ src, name, size = 32 }) {
  const [failed, setFailed] = useState(null);
  if (src && src !== failed) {
    return (
      <img
        src={src}
        alt=""
        onError={() => setFailed(src)}
        className="shrink-0 rounded-full object-cover"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-full bg-generic text-secondary"
      style={{ width: size, height: size, fontSize: size * 0.4 }}
    >
      {(name || '?').trim().charAt(0).toUpperCase()}
    </span>
  );
}

/** "Facebook bilan ulash" — Facebook rangidagi katta tugma */
export function FacebookConnectButton({ loading, onClick }) {
  const { t } = useTranslation('marketing-connect');
  return (
    <Button
      variant="action"
      size="xl"
      fullWidth
      loading={loading}
      onClick={onClick}
      className="bg-facebook hover:bg-facebook-hover"
    >
      <span className="inline-flex items-center gap-2 whitespace-nowrap">
        <span className="flex size-[18px] items-center justify-center rounded-full bg-white text-facebook">
          <FacebookIcon size={14} />
        </span>
        {t('meta.connect')}
      </span>
    </Button>
  );
}

/** Ulanish imkoniyatlari ro'yxati (rangli nuqta + qalin sarlavha — izoh) */
export function FeatureList({ items, prefix, dotClassName }) {
  const { t } = useTranslation('marketing-connect');
  return (
    <ul className="m-0 flex w-full list-none flex-col gap-1.5 p-0 text-start">
      {items.map((key) => (
        <li key={key} className="flex items-start gap-2 text-[13px] leading-[18px]">
          <span className={cn('mt-[7px] size-1.5 shrink-0 rounded-full', dotClassName)} />
          <span>
            <b className="font-medium">{t(`${prefix}.${key}.title`)}</b>
            <span className="text-secondary"> — {t(`${prefix}.${key}.text`)}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
