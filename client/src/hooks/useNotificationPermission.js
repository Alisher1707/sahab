import { useCallback, useEffect, useState } from 'react';

const supported = () => typeof window !== 'undefined' && 'Notification' in window;

/** Brauzer bildirishnomalari ruxsati: 'default' | 'granted' | 'denied' | 'unsupported' */
const readPermission = () => (supported() ? Notification.permission : 'unsupported');

/**
 * Kompyuter bildirishnomalari ruxsati (prod: profil menyusidagi "Kompyuter bildirishnomalari").
 * Brauzer sozlamasida o'zgarsa ham holat yangilanadi.
 */
export function useNotificationPermission() {
  const [permission, setPermission] = useState(readPermission);

  useEffect(() => {
    let status = null;
    let cancelled = false;
    const handleChange = () => setPermission(readPermission());
    navigator.permissions
      ?.query({ name: 'notifications' })
      .then((result) => {
        if (cancelled) return;
        status = result;
        status.addEventListener('change', handleChange);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      status?.removeEventListener('change', handleChange);
    };
  }, []);

  const request = useCallback(async () => {
    if (!supported()) return;
    try {
      setPermission(await Notification.requestPermission());
    } catch {
      setPermission(readPermission());
    }
  }, []);

  return { permission, request };
}
