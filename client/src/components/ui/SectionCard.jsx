import { cn } from '@/utils/cn';

/**
 * Prod `SectionCard` (sh-card): sarlavha (+ son), izoh, o'ngda amallar, sarlavha ostida
 * tablar va tana. `flush` — tana chetlarsiz (ichida jadval bo'lganda).
 */
export function SectionCard({
  title,
  count,
  subtitle,
  icon: Icon,
  tone = 'brand',
  actions,
  tabs,
  flush = false,
  grow = false,
  className,
  bodyClassName,
  children,
}) {
  return (
    <section className={cn('sh-card', grow && 'sh-card_grow', className)}>
      {(title || actions) && (
        <div className="sh-card__head">
          {Icon && (
            <span className={cn('sh-icon-box sh-icon-box_l', `sh-tone_${tone}`)}>
              <Icon size={17} aria-hidden="true" />
            </span>
          )}
          <div className="sh-card__titles">
            {title && (
              <div className="sh-card__title">
                {title}
                {count !== undefined && count !== null && (
                  <span className="sh-card__count">{count}</span>
                )}
              </div>
            )}
            {subtitle && <div className="sh-card__sub">{subtitle}</div>}
          </div>
          {actions && <div className="sh-card__actions">{actions}</div>}
        </div>
      )}
      {tabs && <div className="sh-card__tabs">{tabs}</div>}
      <div className={cn(flush ? 'sh-card__flush' : 'sh-card__body', bodyClassName)}>
        {children}
      </div>
    </section>
  );
}
