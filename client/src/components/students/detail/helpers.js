import { formatDateDash, formatDateDot, parseIsoDate } from '@/utils/date';
import { formatNumber } from '@/utils/number';

/** Prod sana ko'rinishi: "07.12.2026" */
export const fmtDate = (value) => (value ? formatDateDot(parseIsoDate(value)) : '—');

/** To'lovlar jadvali va kvitansiyadagi ko'rinish (prod DD-MM-YYYY): "07-12-2026" */
export const fmtDateDash = (value) =>
  value ? formatDateDash(parseIsoDate(value.slice(0, 10))) : '';

/** "07-12-2026 14:40" (prod DD-MM-YYYY HH:mm) */
export function fmtDateTimeDash(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${formatDateDash(date)} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** "07.12.2026 14:40" */
export function fmtDateTime(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${formatDateDot(date)} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Ishorali summa: "+50 000", "−300 000", "0" */
export const signedMoney = (value) =>
  `${value > 0 ? '+' : value < 0 ? '−' : ''}${formatNumber(Math.abs(value ?? 0))}`;

/** Guruhdagi holat → Label rangi (prod Wr) */
export const MEMBER_THEME = {
  studying: 'success',
  trial: 'warning',
  frozen: 'info',
  left: 'danger',
  completed: 'normal',
  transferred: 'normal',
};

/** To'lov turi → Label rangi (prod Qr) */
export const KIND_THEME = {
  payment: 'success',
  charge: 'warning',
  deduction: 'utility',
  debt: 'danger',
  refund: 'danger',
  transfer: 'info',
};

const ENDED = new Set(['left', 'completed', 'transferred']);
export const isEnded = (member) => ENDED.has(member.status);

/** Muzlatish bilan chiqib ketgan (prod: status=left, exit_reason_key=frozen) */
export const isFrozenExit = (member) =>
  member.status === 'left' && member.exit_reason_key === 'frozen';

/** Talabaning umumiy holati (sarlavhadagi yorliq, prod ho) */
export function overallStatus(student) {
  const states = (student.groups_data ?? []).map((m) => (isFrozenExit(m) ? 'frozen' : m.status));
  if (states.includes('studying')) return { key: 'active', theme: 'success' };
  if (states.includes('trial')) return { key: 'trial', theme: 'warning' };
  if (states.includes('frozen')) return { key: 'frozen', theme: 'info' };
  if (states.length) return { key: 'left', theme: 'danger' };
  return { key: 'noGroup', theme: 'normal' };
}

/** Hech qaysi guruhda o'qimayotgan (prod To: sahifa foni qizg'ish) */
export const hasOnlyEndedGroups = (student) => {
  const groups = student.groups_data ?? [];
  return (
    groups.length > 0 && !groups.some((m) => ['studying', 'trial', 'frozen'].includes(m.status))
  );
};

export const contactOf = (student, type) =>
  student.contacts?.find((c) => c.contact_type === type)?.contact_value ?? null;

/** Modal'lardagi guruh variantlari (holati qavs ichida, prod yr) */
export function groupOptions(groups, t, { activeOnly = false } = {}) {
  return groups
    .filter((m) => !activeOnly || !isEnded(m))
    .map((m) => ({
      value: m.group,
      label:
        m.status === 'studying'
          ? m.group_name
          : `${m.group_name} (${t(`student:groupsTab.statuses.${m.status}`)})`,
    }));
}
