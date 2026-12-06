import { env } from '@/config/env';
import { toUzAlphabet } from '@/i18n/uzAlphabet';
import { api } from '@/services/api';
import { storage } from '@/utils/storage';

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const KEY = 'mock_notifications';

const hoursAgo = (h) => new Date(Date.now() - h * 3600 * 1000).toISOString();
/** "06.12.2026 12:28" */
const stamp = (h) => {
  const d = new Date(Date.now() - h * 3600 * 1000);
  return `${d.toLocaleDateString('ru-RU')} ${d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}`;
};

/** Mock: prod namunasidagi turlar (ismlar o'ylab topilgan) */
const seed = () => [
  {
    id: 'n1',
    event: 'leads_drop',
    level: 'warning',
    title: 'Lidlar soni tushdi',
    body: "Kecha 0 lid; o'tgan haftada kuniga o'rtacha 7.3.",
    created_at: hoursAgo(0.5),
    is_read: false,
    link: 'reports/sales',
  },
  ...[
    ['Aliyev Sardor', "Nomzod bilan bog'lanish", 11],
    ['Karimova Nilufar', "Nomzod bilan bog'lanish", 11],
    ['Rashidov Anvar', "Qarz bo'yicha qo'ng'iroq qilish", 11.2],
    ['Tursunova Madina', "Qarz bo'yicha qo'ng'iroq qilish", 11.3],
    ['Valiyev Bekzod', "Qarz bo'yicha qo'ng'iroq qilish", 30],
    ['Nazarova Dilnoza', "Nomzod bilan bog'lanish", 52],
  ].map(([name, task, h], i) => ({
    id: `n-r${i}`,
    event: 'lead_task_due',
    level: 'warning',
    title: `Eslatma vaqti o'tdi: ${name}`,
    body: `Qo'ng'iroq · ${stamp(h)} — ${task}`,
    created_at: hoursAgo(h),
    is_read: i > 3,
    link: 'sales',
  })),
];

const read = () =>
  storage.getJSON(KEY) ??
  seed().map((n) => ({ ...n, title: toUzAlphabet(n.title), body: toUzAlphabet(n.body) }));
const write = (list) => storage.setJSON(KEY, list);

export const notificationsService = {
  /** { results, next } — `unread: true` faqat o'qilmaganlar */
  async list({ unread } = {}) {
    if (env.useMocks) {
      await delay(200);
      const list = read().sort((a, b) => b.created_at.localeCompare(a.created_at));
      return { results: unread ? list.filter((n) => !n.is_read) : list, next: null };
    }
    const { data } = await api.get('/notifications/events/', {
      params: unread ? { is_read: false } : {},
    });
    return data;
  },

  async summary() {
    if (env.useMocks) return { unread: read().filter((n) => !n.is_read).length };
    const { data } = await api.get('/notifications/summary/');
    return data;
  },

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
};
