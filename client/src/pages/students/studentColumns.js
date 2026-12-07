/** Talabalar jadvali ustunlari (prod `vt`) — "Ustunlar" popoverida shu tartibda */
export const STUDENT_COLUMNS = [
  { id: 'index', labelKey: 'studentsList.columns.index' },
  { id: 'student', labelKey: 'studentsList.columns.student', required: true },
  { id: 'phone', labelKey: 'studentsList.columns.phone' },
  { id: 'groups', labelKey: 'studentsList.columns.groups', required: true },
  { id: 'balance', labelKey: 'studentsList.columns.balance' },
  { id: 'address', labelKey: 'studentsList.columns.address' },
  { id: 'telegram', labelKey: 'studentsList.columns.telegram' },
  { id: 'comment', labelKey: 'studentsList.columns.comment' },
  { id: 'passport', labelKey: 'studentsList.columns.passport' },
  { id: 'birthDate', labelKey: 'studentsList.columns.birthDate' },
  { id: 'gender', labelKey: 'studentsList.columns.gender' },
  { id: 'parentPhone', labelKey: 'studentsList.columns.parentPhone' },
  { id: 'createdAt', labelKey: 'studentsList.columns.createdAt' },
  { id: 'educationalInstitution', labelKey: 'studentsList.columns.educationalInstitution' },
  { id: 'tags', labelKey: 'studentsList.columns.tags' },
  { id: 'contract', labelKey: 'studentsList.columns.contract' },
];

/** Standart ko'rinish (prod `jt`) */
export const STUDENT_COLUMNS_DEFAULT = {
  index: true,
  student: true,
  groups: true,
  balance: true,
  phone: true,
  address: false,
  telegram: false,
  comment: true,
  passport: false,
  birthDate: false,
  gender: false,
  parentPhone: false,
  createdAt: false,
  educationalInstitution: false,
  tags: false,
  contract: false,
};

const STATUS = {
  studying: ['studentsList.status.active', 'positive'],
  frozen: ['studentsList.status.frozen', 'info'],
  transferred: ['studentsList.status.transferred', 'normal'],
  trial: ['studentsList.status.trial', 'warning'],
  no_group: ['studentsList.status.noGroup', 'danger'],
  trial_expired: ['studentsList.status.trialExpired', 'danger'],
  active_group_left: ['studentsList.status.leftActiveGroup', 'warning'],
  left: ['studentsList.status.left', 'danger'],
  completed: ['studentsList.status.completed', 'normal'],
  added_this_month: ['studentsList.status.addedThisMonth', 'positive'],
};

/** Guruhdagi holat → { label, theme } (prod `zn`) */
export function studentStatusMeta(status, t) {
  const [key, theme] = STATUS[status] ?? [null, 'danger'];
  return { label: key ? t(`student:${key}`) : status, theme };
}
