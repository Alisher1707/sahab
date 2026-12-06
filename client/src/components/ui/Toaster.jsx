import { CircleAlert, CircleCheck, Info, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

import { cn } from '@/utils/cn';

import { subscribeToasts } from './toast';

const DURATION_MS = 4000;

const ICONS = {
  success: { icon: CircleCheck, tone: 'text-positive' },
  danger: { icon: CircleAlert, tone: 'text-danger' },
  info: { icon: Info, tone: 'text-text-info' },
};

/** Xabarlar ko'rinadigan joy (o'ng pastki burchak). AppProviders ichida bir marta qo'yiladi. */
export function Toaster() {
  const [items, setItems] = useState([]);

  useEffect(
    () =>
      subscribeToasts((item) => {
        setItems((current) => [...current, item]);
        setTimeout(() => {
          setItems((current) => current.filter((t) => t.id !== item.id));
        }, DURATION_MS);
      }),
    [],
  );

  const dismiss = (id) => setItems((current) => current.filter((t) => t.id !== id));

  return createPortal(
    <div
      aria-live="polite"
      className="pointer-events-none fixed end-4 bottom-4 z-[3000] flex w-[340px] max-w-[calc(100vw-2rem)] flex-col gap-2"
    >
      {items.map((item) => {
        const { icon: Icon, tone } = ICONS[item.type];
        return (
          <div
            key={item.id}
            role="status"
            className="pointer-events-auto flex items-start gap-2.5 rounded-2xl border border-line bg-float p-3 text-primary shadow-xl"
          >
            <Icon size={18} className={cn('mt-px shrink-0', tone)} aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <div className="text-[13px] leading-[18px] font-semibold">{item.title}</div>
              {item.description && (
                <div className="text-[13px] leading-[18px] text-secondary">{item.description}</div>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismiss(item.id)}
              className="shrink-0 text-secondary hover:text-primary"
              aria-label="×"
            >
              <X size={14} />
            </button>
          </div>
        );
      })}
    </div>,
    document.body,
  );
}
