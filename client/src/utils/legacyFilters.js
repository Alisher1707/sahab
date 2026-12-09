/**
 * Eski URL parametrlari (prod: `students?studentStatus=active`, `groups?status=active`)
 * filtr daraxtiga (`f`) o'giriladi — sidebar, dashboard va jadvaldagi havolalar shu ko'rinishda.
 */
const LEGACY = {
  students: {
    map: {
      studentStatus: 'student_state',
      paymentStatus: 'payment_status',
      teacher: 'teacher',
      courseId: 'course',
      groupId: 'group',
      tag_ids: 'tags',
    },
    ranges: {
      age_from: ['age', 0],
      age_to: ['age', 1],
      enrolled_from: ['enrolled_date', 0],
      enrolled_to: ['enrolled_date', 1],
    },
  },
  groups: {
    map: {
      status: 'status',
      teacher_id: 'teacher',
      course_id: 'course',
      room_id: 'room',
      days: 'days',
      tag_ids: 'tags',
    },
    ranges: {
      start_date_from: ['start_date', 0],
      start_date_to: ['start_date', 1],
    },
  },
};

/** Sahifaning eski parametrlari nomlari */
export const legacyKeys = (page) => {
  const config = LEGACY[page];
  return config ? [...Object.keys(config.map), ...Object.keys(config.ranges)] : [];
};

/** URLSearchParams → { rules, consumed } (eski parametrlar bo'lmasa — bo'sh) */
export function readLegacyFilters(searchParams, page) {
  const config = LEGACY[page];
  if (!config) return { rules: [], consumed: [] };
  const rules = [];
  const consumed = [];
  for (const [key, field] of Object.entries(config.map)) {
    const raw = searchParams.get(key);
    if (!raw) continue;
    consumed.push(key);
    const values = raw.split(',').filter(Boolean);
    if (page === 'groups' && key === 'status') {
      const statuses = values.filter((v) => v !== 'two_teachers');
      if (statuses.length) rules.push({ field, op: 'in', value: statuses });
      if (values.includes('two_teachers'))
        rules.push({ field: 'second_teacher', op: 'not_empty', value: null });
      continue;
    }
    rules.push({ field, op: 'in', value: values });
  }
  const ranges = {};
  for (const [key, [field, index]] of Object.entries(config.ranges)) {
    const raw = searchParams.get(key);
    if (!raw) continue;
    consumed.push(key);
    ranges[field] = ranges[field] ?? [null, null];
    ranges[field][index] = raw;
  }
  for (const [field, value] of Object.entries(ranges)) rules.push({ field, op: 'between', value });
  return { rules, consumed };
}
