import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';

/**
 * URL so'rov parametrlari holati (prod `nuqs` kabi): `defaults` — kalitlar va standart
 * qiymatlar. Standart qiymatga teng yoki bo'sh qiymat URL'dan olib tashlanadi.
 * set({ cut: 'ustoz' }) — faqat berilgan kalitlarni o'zgartiradi (tarixni almashtiradi).
 * `defaults` modul darajasidagi o'zgarmas obyekt bo'lishi kerak (har renderda yangisi emas).
 */
export function useUrlParams(defaults) {
  const [searchParams, setSearchParams] = useSearchParams();

  const values = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(defaults).map(([key, fallback]) => [key, searchParams.get(key) ?? fallback]),
      ),
    [searchParams, defaults],
  );

  const set = useCallback(
    (patch) =>
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current);
          Object.entries(patch).forEach(([key, value]) => {
            if (value === undefined || value === null || value === '' || value === defaults[key]) {
              next.delete(key);
            } else {
              next.set(key, value);
            }
          });
          return next;
        },
        { replace: true },
      ),
    [setSearchParams, defaults],
  );

  return [values, set];
}
