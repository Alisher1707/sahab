/** Marshrut yo'llari — prod bilan bir xil. Komponentlarda qo'lda yozilgan string ishlatilmaydi. */
export const ROUTES = {
  home: '/',
  auth: {
    root: '/auth',
    login: '/auth/login',
    resetOtp: '/auth/reset-otp',
    resetPassword: '/auth/reset-password',
    createBusiness: '/auth/create-business',
  },
};

/** "Barcha filiallar" rejimi: /all/... */
export const ALL_BRANCHES = 'all';

/**
 * Filial ichidagi sahifalar: /:branchId/...
 * Masalan: branchPath(id, 'students') → "/<id>/students"
 */
export const BRANCH_PAGES = {
  dashboard: '',
  marketing: 'marketing',
  marketingConnect: 'marketing/connect',
  marketingCampaigns: 'marketing/campaigns',
  marketingLinks: 'marketing/links',
  marketingPosts: 'marketing/posts',
  marketingReports: 'marketing/reports',
  sales: 'sales',
  /** Varonka doskasi va lid sahifasi: `${BRANCH_PAGES.salesPipelines}/:id/leads/:leadId` */
  salesPipelines: 'sales/pipelines',
  /** Lid manbalari: `${BRANCH_PAGES.salesLeadSources}/:provider` */
  salesLeadSources: 'sales/lead-sources',
  /** Ijtimoiy tarmoqlar doskasi va lidi: `${BRANCH_PAGES.salesSocial}/leads/:leadId` */
  salesSocial: 'sales/social',
  students: 'students',
  groups: 'groups',
  /** Kurs va ustoz sahifalari: `${BRANCH_PAGES.course}/:id` */
  course: 'course',
  teacher: 'teacher',
  /** Xodim sahifasi: `${BRANCH_PAGES.staff}/:id` */
  staff: 'staff',
  rooms: 'settings/rooms',
  oquv: 'oquv',
  oquvLtv: 'oquv/ltv',
  oquvRetention: 'oquv/qolish',
  hr: 'hr/davomat',
  finance: 'finance/all-payments',
  books: 'books',
  settings: 'settings/general',
  notifications: 'notifications',
  notificationSettings: 'notifications/settings',
  tariffs: 'settings/organization',
  qualityReport: 'reports/quality',
  salesReport: 'reports/sales',
  attendanceReport: 'reports/attendance',
  /** HR → Davomat: `${BRANCH_PAGES.hrDavomat}/:tab` */
  hrDavomat: 'hr/davomat',
  debtorsBoard: 'finance/debtors',
  scheduleSettings: 'settings/schedule',
  /** Profil menyusi */
  profile: 'settings/profile',
  mySalary: 'my-salary',
  proposals: 'proposals',
  surveys: 'surveys',
  suggestions: 'settings/suggestions',
};

export function branchPath(branchId, page = '', search = '') {
  const path = page ? `/${branchId}/${page}` : `/${branchId}`;
  return search ? `${path}?${search}` : path;
}
