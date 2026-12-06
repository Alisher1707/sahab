import { env } from '@/config/env';
import { api } from '@/services/api';

/**
 * Xarita havolasi yoki koordinatadan nuqta topish.
 * Qo'llab-quvvatlanadi: "41.31, 69.24", Google (@lat,lng yoki ?q=lat,lng),
 * Yandex (ll=lng,lat / pt=lng,lat), 2GIS (m=lng,lat).
 */
export function parseMapPoint(input) {
  const text = decodeURIComponent(input.trim());
  const pair = (a, b) => {
    const lat = Number(a);
    const lng = Number(b);
    return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
  };

  const plain = /^(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)$/.exec(text);
  if (plain) return pair(plain[1], plain[2]);

  const google =
    /@(-?\d+\.\d+),(-?\d+\.\d+)/.exec(text) ?? /[?&]q=(-?\d+\.\d+),(-?\d+\.\d+)/.exec(text);
  if (google) return pair(google[1], google[2]);

  // Yandex va 2GIS: avval uzunlik, keyin kenglik
  const lngFirst = /[?&](?:ll|pt|m)=(-?\d+\.\d+)(?:,|%2C)(-?\d+\.\d+)/.exec(text);
  if (lngFirst) return pair(lngFirst[2], lngFirst[1]);

  return null;
}

export const geoService = {
  /** Topilgan nuqtalar ro'yxati: [{ title, lat, lng }] */
  async resolve(input) {
    if (env.useMocks) {
      const point = parseMapPoint(input);
      return point ? [{ title: `${point.lat}, ${point.lng}`, ...point }] : [];
    }
    const { data } = await api.post('/accounts/branches/resolve-map/', { url: input });
    return data;
  },
};
