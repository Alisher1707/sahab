import { cn } from '@/utils/cn';

/**
 * Harakatlanuvchi bulutlar. Rasmlar tema bo'yicha CSS o'zgaruvchilardan olinadi
 * (--cs-puff, --cs-back, --cs-front), uslublar: styles/cloud-scene.css
 */
export function CloudScene({ variant = 'desktop' }) {
  const isDesktop = variant === 'desktop';

  return (
    <div aria-hidden="true" className={cn('cloud-scene', `cloud-scene--${variant}`)}>
      <span className="cloud-scene__puff cloud-scene__puff--b cloud-scene__puff--flip" />
      <span className="cloud-scene__puff cloud-scene__puff--a" />
      {isDesktop && (
        <>
          <div className="cloud-scene__row cloud-scene__row--back">
            <span />
          </div>
          <div className="cloud-scene__row cloud-scene__row--front">
            <span />
          </div>
        </>
      )}
    </div>
  );
}
