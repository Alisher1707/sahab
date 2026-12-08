export const NETWORKS = ['instagram', 'facebook', 'telegram', 'youtube'];
export const NETWORK_NAMES = {
  instagram: 'Instagram',
  facebook: 'Facebook',
  telegram: 'Telegram',
  youtube: 'YouTube',
};

/** Holat → badge rangi va kalendar chizig'i rangi (prod `ws`, `an`) */
export const STATUS_TONE = {
  draft: 'neutral',
  scheduled: 'info',
  publishing: 'brand',
  processing: 'brand',
  published: 'success',
  partial: 'warning',
  failed: 'danger',
};
export const STATUS_BAR = {
  draft: 'bg-line-hover',
  scheduled: 'bg-text-info',
  publishing: 'bg-text-brand',
  processing: 'bg-text-brand',
  published: 'bg-text-positive',
  partial: 'bg-text-warning',
  failed: 'bg-text-danger',
};

export const EDITABLE = ['draft', 'scheduled', 'failed'];
export const KINDS = ['post', 'carousel', 'reel', 'story'];
export const GOALS = ['new_group', 'offer', 'results', 'brand', 'holiday', 'other'];

/** Post kalendarda qaysi sanada turadi */
export const postDate = (post) =>
  new Date(post.scheduled_at || post.published_at || post.created_at);

export const monthKey = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

export const dayKey = (date) => `${monthKey(date)}-${String(date.getDate()).padStart(2, '0')}`;

export const pad2 = (n) => String(n).padStart(2, '0');
export const timeOf = (date) => `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;

/** "2026-12" → 1-sanadan boshlanadigan Date */
export const parseMonth = (value) => {
  const [y, m] = value.split('-').map(Number);
  return new Date(y, m - 1, 1);
};

/** Kalendar to'ri: dushanbadan boshlanadigan to'liq haftalar */
export function monthGrid(month) {
  const first = parseMonth(month);
  const start = new Date(first);
  start.setDate(1 - ((first.getDay() + 6) % 7));
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0);
  const days = [];
  for (let d = new Date(start); d <= last || days.length % 7; d.setDate(d.getDate() + 1)) {
    days.push(new Date(d));
  }
  return days;
}

/** `datetime-local` qiymati ↔ ISO */
export const toLocalInput = (date) =>
  `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}T${pad2(date.getHours())}:${pad2(date.getMinutes())}`;

export const errorText = (error) => error?.response?.data?.message ?? error?.message;
