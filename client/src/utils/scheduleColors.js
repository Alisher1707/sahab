/**
 * Jadval kartasining ranglari (prod colorMap): guruh rangidan fon, chap chiziq,
 * nishon va matn rangi hisoblanadi. Ranglar server sozlamasidan keladi (ma'lumot).
 */

const FALLBACK = {
  cardBg: 'rgba(107,114,128,0.10)',
  borderLeft: '#6b7280',
  badgeBg: '#6b7280',
  badgeText: '#ffffff',
  textColor: '#6b7280',
};
const NEUTRAL = '#6b7280';

const parseHex = (hex) => {
  const value = hex.replace(/^#/, '');
  return /^[0-9a-fA-F]{6}$/.test(value)
    ? [0, 2, 4].map((i) => parseInt(value.slice(i, i + 2), 16))
    : null;
};

const luminance = (rgb) =>
  rgb
    .map((c) => {
      const v = c / 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    })
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);

const hex = (rgb, map) =>
  `#${rgb.map((c) => Math.round(map(c)).toString(16).padStart(2, '0')).join('')}`;

export function cardColors(color, dark = false) {
  const rgb = parseHex(color);
  if (!rgb) return FALLBACK;
  const lum = luminance(rgb);
  const light = lum > 0.6;
  const black = lum < 0.05;
  let text = color;
  let border = color;
  if (light) {
    text = hex(rgb, (c) => c * 0.45);
    border = hex(rgb, (c) => c * 0.6);
  } else if (black && dark) {
    text = '#ffffff';
    border = hex(rgb, (c) => Math.min(255, c + 100));
  }
  return {
    cardBg: `rgba(${rgb.join(',')},${light ? 0.18 : 0.1})`,
    borderLeft: border,
    badgeBg: color,
    badgeText: lum > 0.35 ? '#111827' : '#ffffff',
    textColor: text,
  };
}

/** Bandlik foiziga mos chegara rangi */
export function thresholdColor(thresholds, percent) {
  if (!thresholds.length) return NEUTRAL;
  if (percent === null) return thresholds[0]?.color ?? NEUTRAL;
  return (
    thresholds.find((t) => percent <= t.max_percent)?.color ??
    thresholds[thresholds.length - 1]?.color ??
    NEUTRAL
  );
}

/** Faol o'quvchilar soni (sinovdagilarsiz) */
export const activeCount = (group) =>
  group.active_students_count ??
  Math.max(group.students_count - (group.trial_students_count ?? 0), 0);
