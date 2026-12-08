import { env } from '@/config/env';
import { ALL_BRANCHES } from '@/config/routes';
import { api } from '@/services/api';
import { mockLists } from '@/services/mockLists';
import { archiveItems, setGroupStatus } from '@/services/mockRoster';

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const branchParams = (branchId) =>
  branchId && branchId !== ALL_BRANCHES ? { branch: branchId } : {};

/** API'dagi guruh → jadval qatori */
const toRow = (g) => ({
  id: g.id,
  name: g.name,
  course: g.course_name ?? g.course,
  teacher: g.teacher_name ?? g.teacher,
  teacherPhoto: g.teacher_photo ?? null,
  days: g.days ?? [],
  daysDisplay: g.days_display,
  startTime: g.start_time ?? g.time,
  endTime: g.end_time ?? g.endTime,
  room: g.room_name ?? g.room,
  branch: g.branch_name,
  activeCount: g.active_students_count ?? 0,
  trialCount: g.trial_students_count ?? 0,
  frozenCount: g.frozen_students_count ?? 0,
  status: g.status,
  startDate: g.start_date ?? g.startDate,
  endDate: g.end_date ?? g.endDate ?? null,
  price: g.custom_price ?? g.price ?? g.course_price ?? null,
  tags: g.tags ?? [],
});

export const groupsService = {
  async list(branchId, { search, f, page, pageSize }) {
    if (env.isMock('groups')) {
      await delay(250);
      const { items, count } = mockLists.list('groups', branchId, { search, f, page, pageSize });
      return { items: items.map(toRow), count };
    }
    const { data } = await api.get('/management/groups/', {
      params: {
        ...branchParams(branchId),
        ...(search ? { search } : {}),
        ...(f ? { f } : {}),
        page,
        page_size: pageSize,
      },
    });
    return { items: (data.results?.data ?? []).map(toRow), count: data.count ?? 0 };
  },

  async archive(ids) {
    if (env.isMock('groups')) {
      await delay(300);
      archiveItems('groups', ids);
      return { archived: ids.length };
    }
    const { data } = await api.post('/management/groups/bulk-archive/', { ids });
    return data;
  },

  /** Guruhni yakunlash (qaytarib bo'lmaydi) */
  async complete(id) {
    if (env.isMock('groups')) {
      await delay(300);
      setGroupStatus(id, 'completed');
      return { id };
    }
    const { data } = await api.post(`/management/groups/${id}/finish/`);
    return data;
  },
};
