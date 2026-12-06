import { env } from '@/config/env';
import { toUzAlphabet } from '@/i18n/uzAlphabet';
import { api } from '@/services/api';
import { buildPreferences, NOTIFICATION_CATEGORIES } from '@/services/notificationsCatalog';
import { storage } from '@/utils/storage';

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const KEY = 'mock_notifications';
const PREFS_KEY = 'mock_notification_prefs';
export const NOTIFICATIONS_PAGE_SIZE = 20;

const hoursAgo = (h) => new Date(Date.now() - h * 3600 * 1000).toISOString();
/** "06.12.2026 12:28" */
const stamp = (h) => {
  const d = new Date(Date.now() - h * 3600 * 1000);
  return `${d.toLocaleDateString('ru-RU')} ${d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}`;
};

const NAMES = [
  'Aliyev Sardor',
  'Karimova Nilufar',
  'Rashidov Anvar',
  'Tursunova Madina',
  'Valiyev Bekzod',
  'Nazarova Dilnoza',
  'Yusupov Jasur',
  'Qodirova Malika',
  'Ergashev Sherzod',
  'Mirzayeva Gulnoza',
  'Hasanov Otabek',
  'Ismoilova Zarina',
];
const TASKS = ["Nomzod bilan bog'lanish", "Qarz bo'yicha qo'ng'iroq qilish"];

/** Mock: prod namunasidagi turlar (ismlar o'ylab topilgan) */
const seed = () => [
  {
    id: 'n1',
    event: 'leads_drop',
    category: 'system',
    level: 'warning',
    title: 'Lidlar soni tushdi',
    body: "Kecha 0 lid; o'tgan haftada kuniga o'rtacha 7.3.",
    created_at: hoursAgo(0.6),
    is_read: false,
    link: 'reports/sales',
  },
  {
    id: 'n2',
    event: 'payment_received',
    category: 'finance',
    level: 'success',
    title: "To'lov qabul qilindi: Yusupov Jasur",
    body: "450 000 so'm · Naqd · Frontend 12",
    created_at: hoursAgo(3),
    is_read: true,
    link: 'finance/payments',
  },
  {
    id: 'n3',
    event: 'student_created',
    category: 'students',
    level: 'info',
    title: "Yangi o'quvchi qo'shildi: Qodirova Malika",
    body: '+998 90 123 45 67',
    created_at: hoursAgo(5),
    is_read: true,
    link: 'students',
  },
  ...Array.from({ length: 26 }, (_, i) => {
    const h = 11 + i * 4.5;
    const name = NAMES[i % NAMES.length];
    return {
      id: `n-r${i}`,
      event: 'lead_task_due',
      category: 'students',
      level: 'warning',
      title: `Eslatma vaqti o'tdi: ${name}`,
      body: `Qo'ng'iroq · ${stamp(h)} — ${TASKS[i % 2]}`,
      created_at: hoursAgo(h),
      is_read: i > 5,
      link: 'sales',
    };
  }),
  {
    id: 'n4',
    event: 'group_created',
    category: 'education',
    level: 'info',
    title: 'Yangi guruh ochildi: Python 3',
    body: 'Du, Cho, Ju · 14:00 – 16:00',
    created_at: hoursAgo(30),
    is_read: true,
    link: 'groups',
  },
  {
    id: 'n5',
    event: 'announcement',
    category: 'system',
    level: 'info',
    title: "E'lon",
    body: "Ertaga soat 10:00 da umumiy yig'ilish bo'ladi.",
    created_at: hoursAgo(60),
    is_read: true,
    link: null,
  },
];

const read = () =>
  storage.getJSON(KEY) ??
  seed().map((n) => ({ ...n, title: toUzAlphabet(n.title), body: toUzAlphabet(n.body) }));
const write = (list) => storage.setJSON(KEY, list);

const matches = (n, { is_read, category, search }) =>
  (is_read === undefined || n.is_read === is_read) &&
  (!category || n.category === category) &&
  (!search || `${n.title} ${n.body}`.toLowerCase().includes(search.toLowerCase()));

export const notificationsService = {
  /**
   * Sahifalangan ro'yxat: `{ results, count, next }`.
   * `params`: { page, page_size, is_read, category, search }
   */
  async list({ page = 1, page_size = NOTIFICATIONS_PAGE_SIZE, ...filters } = {}) {
    if (env.useMocks) {
      await delay(200);
      const list = read()
        .filter((n) => matches(n, filters))
        .sort((a, b) => b.created_at.localeCompare(a.created_at));
      const start = (page - 1) * page_size;
      return {
        results: list.slice(start, start + page_size),
        count: list.length,
        next: start + page_size < list.length ? page + 1 : null,
      };
    }
    const { data } = await api.get('/notifications/', {
      params: { page, page_size, ...filters },
    });
    return { results: data.results?.data ?? [], count: data.count ?? 0, next: data.next };
  },

  /** `{ unread, total }` */
  async summary() {
    if (env.useMocks) {
      const list = read();
      return { unread: list.filter((n) => !n.is_read).length, total: list.length };
    }
    const { data } = await api.get('/notifications/summary/');
    return data.data;
  },

  /** Bo'limlar ro'yxati: `{ categories: [{ code, label }] }` */
  async events() {
    if (env.useMocks) return { categories: NOTIFICATION_CATEGORIES.map((code) => ({ code })) };
    const { data } = await api.get('/notifications/events/');
    return data.data;
  },

  /** `ids` — ro'yxat yoki 'all' */
  async markRead(ids) {
    if (env.useMocks) {
      write(read().map((n) => (ids === 'all' || ids.includes(n.id) ? { ...n, is_read: true } : n)));
      return null;
    }
    await api.post('/notifications/mark-read/', ids === 'all' ? { all: true } : { ids });
    return null;
  },

  async remove(id) {
    if (env.useMocks) {
      write(read().filter((n) => n.id !== id));
      return null;
    }
    await api.delete(`/notifications/${id}/`);
    return null;
  },

  /** O'qilganlarni tozalash (`all: true` — barchasini) */
  async clear(all = false) {
    if (env.useMocks) {
      write(all ? [] : read().filter((n) => !n.is_read));
      return null;
    }
    await api.post('/notifications/clear/', { all });
    return null;
  },

  /** `{ categories, preferences: [{ event, category, label, locked, in_app }] }` */
  async preferences() {
    if (env.useMocks) {
      await delay(250);
      return {
        categories: NOTIFICATION_CATEGORIES.map((code) => ({ code })),
        preferences: buildPreferences(storage.getJSON(PREFS_KEY) ?? []),
      };
    }
    const { data } = await api.get('/notifications/preferences/');
    return data.data;
  },

  /** `changes`: [{ event, in_app }] */
  async savePreferences(changes) {
    if (env.useMocks) {
      await delay(200);
      const disabled = new Set(storage.getJSON(PREFS_KEY) ?? []);
      changes.forEach(({ event, in_app }) =>
        in_app ? disabled.delete(event) : disabled.add(event),
      );
      storage.setJSON(PREFS_KEY, [...disabled]);
      return null;
    }
    const { data } = await api.put('/notifications/preferences/', { preferences: changes });
    return data.data;
  },
};
