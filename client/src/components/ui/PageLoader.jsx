import { createPortal } from 'react-dom';

/**
 * Butun ekranni qoplovchi yuklanish oynasi (masalan, filial almashtirilayotganda).
 * Uchta ko'k ustun navbatma-navbat cho'ziladi.
 */
export function PageLoader({ label }) {
  return createPortal(
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/60 backdrop-blur-[1px]"
    >
      <span className="sr-only">{label}</span>
      <span className="flex h-6 items-center gap-1" aria-hidden="true">
        {[0, 1, 2].map((index) => (
          <span
            key={index}
            className="sh-loader-bar h-full w-1.5 rounded-sm bg-brand"
            style={{ animationDelay: `${index * 0.15}s` }}
          />
        ))}
      </span>
    </div>,
    document.body,
  );
}
