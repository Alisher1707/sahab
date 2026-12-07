import { ChartColumn, Phone } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Chips } from '@/components/ui/Chips';
import { Label } from '@/components/ui/Label';
import { BRANCH_PAGES, branchPath } from '@/config/routes';
import { useBranchId } from '@/hooks/useBranchId';
import { cn } from '@/utils/cn';
import { fmtInt, fmtPct } from '@/utils/oquv';
import { formatPhone } from '@/utils/phone';

/** "LTV | Uşlab qoliş" — O'quv bo'limi sahifalari orasida o'tish (prod `f8`) */
export function OquvTabs({ value }) {
  const { t } = useTranslation('oquv');
  const navigate = useNavigate();
  const branchId = useBranchId();
  const items = [
    { value: 'ltv', label: t('tabs.ltv'), page: BRANCH_PAGES.oquvLtv },
    { value: 'qolish', label: t('tabs.retention'), page: BRANCH_PAGES.oquvRetention },
  ];
  return (
    <Chips
      items={items}
      value={value}
      onChange={(next) => navigate(branchPath(branchId, items.find((i) => i.value === next).page))}
    />
  );
}

/** "kam ma'lumot" belgisi — kichik namuna (prod `_8`) */
export function FewBadge({ n = 15 }) {
  const { t } = useTranslation('oquv');
  return (
    <Label theme="normal" size="xs" className="ms-1.5" title={t('common.fewHint', { n })}>
      {t('common.few')}
    </Label>
  );
}

/** Jadvaldagi summa + chiziqli o'lchagich (prod `v8`) */
export function MeterCell({ value, max, text, tone = 'brand', dim = false }) {
  const width = value && max > 0 ? Math.max(2, Math.round((value / max) * 100)) : 0;
  return (
    <div className={cn('flex items-center justify-end gap-2', dim && 'opacity-60')}>
      <div className={cn('sh-meter hidden w-[88px] shrink-0 md:block', `sh-tone_${tone}`)}>
        <i style={{ width: `${width}%` }} />
      </div>
      <span className="min-w-[72px] text-end font-semibold tabular-nums">{text}</span>
    </div>
  );
}

/** Ushlab qolish katakchasi: foiz + "qolgan / jami" (prod `x8`) */
export function RateCell({ cell, meter = true, minSample = 15, lng }) {
  if (!cell || !cell.n) return <span className="text-secondary">—</span>;
  const part = cell.stayed !== undefined ? cell.stayed : (cell.left ?? 0);
  return (
    <div className={cn('flex items-center justify-end gap-2', cell.n < minSample && 'opacity-60')}>
      {meter && (
        <div className="sh-meter hidden w-[64px] shrink-0 md:block">
          <i style={{ width: `${Math.max(0, Math.min(100, cell.pct ?? 0))}%` }} />
        </div>
      )}
      <div className="flex min-w-[64px] flex-col items-end leading-tight">
        <b className="tabular-nums">{fmtPct(cell.pct, lng)}</b>
        <span className="text-[12px] text-secondary tabular-nums">
          {fmtInt(part)} / {fmtInt(cell.n)}
        </span>
      </div>
    </div>
  );
}

/** Ichkariga kirish yo'li: "Barça filiallar › IT Live sayxun filial" (prod `b8`) */
export function Crumbs({ items, onClear }) {
  const { t } = useTranslation('oquv');
  if (items.length < 2) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-[13px]">
      {items.map((item, index) => (
        <span key={item.key} className="flex items-center gap-1.5">
          {index > 0 && <span className="text-secondary">›</span>}
          {item.onClick && index < items.length - 1 ? (
            <button
              type="button"
              className="text-text-brand hover:underline"
              onClick={item.onClick}
            >
              {item.label}
            </button>
          ) : (
            <b>{item.label}</b>
          )}
        </span>
      ))}
      {onClear && (
        <button type="button" className="ms-2 text-secondary hover:underline" onClick={onClear}>
          {t('ltv.crumb.clear')}
        </button>
      )}
    </div>
  );
}

/** Avatar + ism + izoh (prod `PersonCell`) */
export function PersonCell({ name, nameNode, sub }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <Avatar name={name === '—' ? '•' : name} size="m" />
      <div className="flex min-w-0 flex-col leading-tight">
        <b className="truncate text-[13px] font-semibold">{nameNode ?? name}</b>
        {sub && <span className="truncate text-[12px] text-secondary">{sub}</span>}
      </div>
    </div>
  );
}

/** "Qönğiroq" — telefon raqamiga qo'ng'iroq (prod `S8`) */
export function CallButton({ phone, label }) {
  return (
    <Button
      size="s"
      title={formatPhone(phone)}
      onClick={(event) => {
        event.stopPropagation();
        window.location.href = `tel:${phone}`;
      }}
    >
      <Phone size={14} aria-hidden="true" />
      {label}
    </Button>
  );
}

/** Katta bo'sh holat: ikonka qutisi + qalin matn (prod `at` / ListEmpty) */
export function BigEmpty({ text }) {
  return (
    <div className="flex flex-col items-center gap-3 py-12 text-center">
      <span className="flex size-14 items-center justify-center rounded-2xl bg-selection text-text-brand">
        <ChartColumn size={24} aria-hidden="true" />
      </span>
      <b className="text-[15px] font-semibold text-primary">{text}</b>
    </div>
  );
}
