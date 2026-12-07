import { cn } from '@/utils/cn';

/**
 * Prod `StatCard` (sh-stat): ikonka qutisi + nom, katta qiymat (+ birlik), ixtiyoriy
 * o'lchagich, qatorlar va pastki izoh. `tone` — ikonka va (colorValue bo'lsa) qiymat rangi.
 */
export function StatCard({
  icon: Icon,
  tone = 'brand',
  label,
  value,
  unit,
  colorValue = false,
  action,
  rows,
  meter,
  meterTone,
  footer,
  onClick,
  className,
  children,
}) {
  const clickable = Boolean(onClick);
  return (
    <div
      className={cn('sh-stat', `sh-tone_${tone}`, clickable && 'sh-stat_click', className)}
      {...(clickable && {
        role: 'button',
        tabIndex: 0,
        onClick,
        onKeyDown: (event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            onClick();
          }
        },
      })}
    >
      <div className="sh-stat__head">
        <span className="sh-icon-box">{Icon && <Icon size={17} aria-hidden="true" />}</span>
        <span className="sh-stat__label">{label}</span>
        {action && <span className="sh-stat__action">{action}</span>}
      </div>
      <div className={cn('sh-stat__value', colorValue && 'sh-stat__value_tone')}>
        <span className="sh-stat__num">{value}</span>
        {unit && <small>{unit}</small>}
      </div>
      {meter !== undefined && (
        <div className={cn('sh-meter', meterTone && `sh-tone_${meterTone}`)}>
          <i style={{ width: `${Math.max(0, Math.min(100, meter))}%` }} />
        </div>
      )}
      {rows?.length > 0 && (
        <div className="sh-stat__rows">
          {rows.map((row, index) => (
            <div key={row.key ?? index} className="sh-stat__row">
              <span>{row.label}</span>
              <b>{row.value}</b>
            </div>
          ))}
        </div>
      )}
      {footer && <div className="sh-stat__footer">{footer}</div>}
      {children}
    </div>
  );
}

/** Ko'rsatkichlar to'ri: `columns` — keng ekrandagi ustunlar soni */
export function StatGrid({ columns = 4, className, children }) {
  return (
    <div className={cn('sh-stat-grid', className)} style={{ '--sh-cols': columns }}>
      {children}
    </div>
  );
}
