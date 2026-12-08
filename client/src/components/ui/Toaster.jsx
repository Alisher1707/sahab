import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

import { cn } from '@/utils/cn';

import { Button } from './Button';
import { subscribeToasts } from './toast';

/** Gravity Toaster: standart vaqt 5 soniya */
const DURATION_MS = 5000;

/** Tema → fon (konteyner ustidagi qatlam) va ikonka rangi, prod `g-toast_theme_*` kabi */
const THEMES = {
  success: { layer: 'bg-[var(--sh-toast-success-bg)]', tone: 'text-[var(--sh-toast-success)]' },
  danger: { layer: 'bg-[var(--sh-toast-danger-bg)]', tone: 'text-[var(--sh-toast-danger)]' },
  warning: { layer: 'bg-[var(--sh-toast-warning-bg)]', tone: 'text-[var(--sh-toast-warning)]' },
  info: { layer: 'bg-[var(--sh-toast-info-bg)]', tone: 'text-[var(--sh-toast-info)]' },
};

/** To'ldirilgan ikonkalar (Gravity *Fill): shakl — tema rangida, belgi — fon rangida */
function ToastIcon({ type }) {
  const cut = { stroke: 'var(--sh-modal-body)', strokeWidth: 1.6, strokeLinecap: 'round' };
  const triangle = (
    <>
      <path
        d="M6.7 2.3a1.5 1.5 0 0 1 2.6 0l5.5 9.6a1.5 1.5 0 0 1-1.3 2.25H2.5a1.5 1.5 0 0 1-1.3-2.25z"
        fill="currentColor"
      />
      <path d="M8 6v3" {...cut} />
      <circle cx="8" cy="11.6" r="0.9" fill="var(--sh-modal-body)" />
    </>
  );
  const shapes = {
    danger: triangle,
    warning: triangle,
    success: (
      <>
        <circle cx="8" cy="8" r="7" fill="currentColor" />
        <path d="m5.2 8.2 1.9 1.9 3.7-3.9" {...cut} strokeLinejoin="round" fill="none" />
      </>
    ),
    info: (
      <>
        <circle cx="8" cy="8" r="7" fill="currentColor" />
        <path d="M8 7.4v3.8" {...cut} />
        <circle cx="8" cy="5" r="0.9" fill="var(--sh-modal-body)" />
      </>
    ),
  };
  return (
    <svg width="20" height="20" viewBox="0 0 16 16" aria-hidden="true">
      {shapes[type]}
    </svg>
  );
}

/** Xabarlar ko'rinadigan joy (o'ng pastki burchak). AppProviders ichida bir marta qo'yiladi. */
export function Toaster() {
  const [items, setItems] = useState([]);

  useEffect(
    () =>
      subscribeToasts((item) => {
        setItems((current) => [...current, item]);
        setTimeout(() => {
          setItems((current) => current.filter((t) => t.id !== item.id));
        }, item.duration ?? DURATION_MS);
      }),
    [],
  );

  const dismiss = (id) => setItems((current) => current.filter((t) => t.id !== id));

  return createPortal(
    <div
      aria-live="polite"
      className="pointer-events-none fixed end-2.5 bottom-0 z-[3000] flex w-[312px] max-w-[calc(100vw-20px)] flex-col items-end"
    >
      {items.map((item) => {
        const { layer, tone } = THEMES[item.type] ?? THEMES.info;
        return (
          <div
            key={item.id}
            role={item.type === 'danger' ? 'alert' : 'status'}
            className="pointer-events-auto relative z-0 mb-2.5 flex w-full animate-[toast-in_0.3s_ease-out] overflow-hidden rounded-lg bg-[var(--sh-modal-body)] p-4 text-[15px] leading-5 text-primary shadow-[var(--sh-toast-shadow)]"
          >
            <span className={cn('pointer-events-none absolute inset-0 -z-10', layer)} />
            <span className={cn('shrink-0 pe-2 pt-0.5', tone)}>
              <ToastIcon type={item.type} />
            </span>
            <div className="flex min-w-0 flex-1 flex-col">
              <div className="pe-8 text-[17px] leading-6 font-semibold">{item.title}</div>
              {item.description && <div className="mt-1 text-secondary">{item.description}</div>}
              {item.action && (
                <div className="mt-3 flex">
                  <Button size="m" onClick={item.action.onClick}>
                    {item.action.label}
                  </Button>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismiss(item.id)}
              className="absolute end-4 top-4 flex size-6 items-center justify-center rounded-md text-secondary transition-colors hover:bg-hover hover:text-primary"
              aria-label="×"
            >
              <X size={16} />
            </button>
          </div>
        );
      })}
    </div>,
    document.body,
  );
}
