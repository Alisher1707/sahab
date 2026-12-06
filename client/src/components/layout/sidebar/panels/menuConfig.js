import {
  Archive,
  Banknote,
  BookOpen,
  Bot,
  Brain,
  CalendarDays,
  ChartColumn,
  ChartLine,
  ChartPie,
  CircleCheck,
  Clock,
  DoorOpen,
  FileSignature,
  FileStack,
  Globe,
  Headset,
  KeyRound,
  Link2,
  MessageSquareText,
  Network,
  Package,
  Phone,
  Plug,
  Receipt,
  ShieldCheck,
  ShoppingCart,
  Smartphone,
  Tag,
  Upload,
  UserCog,
  Users,
  UserSearch,
  UserX,
  Wallet,
} from 'lucide-react';

/**
 * Yon panellar menyusi — prod bilan bir xil tartib, havola va ruxsat nomlari.
 * `permission` — massiv bo'lsa, istalgan biri yetarli. Ruxsatlar ro'yxati bo'lmasa — hammasi ko'rinadi.
 */
export const can = (permissions, permission) => {
  if (!permissions || !permission) return true;
  return Array.isArray(permission)
    ? permission.some((p) => permissions[p])
    : Boolean(permissions[permission]);
};

const allowed = (permissions) => (item) => can(permissions, item.permission);

export const marketingMenu = (t, permissions) =>
  [
    {
      id: 'connect',
      icon: Plug,
      title: t('marketing:pages.connect'),
      hint: t('marketing:hints.connect'),
      link: 'marketing/connect',
      permission: 'marketing_view',
    },
    {
      id: 'campaigns',
      icon: ChartColumn,
      title: t('marketing:pages.campaigns'),
      hint: t('marketing:hints.campaigns'),
      link: 'marketing/campaigns',
      permission: 'marketing_campaigns_view',
    },
    {
      id: 'posts',
      icon: CalendarDays,
      title: t('marketing:pages.posts'),
      hint: t('marketing:hints.posts'),
      link: 'marketing/posts',
      permission: 'marketing_posts_manage',
    },
    {
      id: 'reports',
      icon: ChartPie,
      title: t('marketing:pages.reports'),
      hint: t('marketing:hints.reports'),
      link: 'marketing/reports',
      permission: 'marketing_reports_view',
    },
    {
      id: 'links',
      icon: Link2,
      title: t('marketing:pages.links'),
      hint: t('marketing:hints.links'),
      link: 'marketing/links',
      permission: 'marketing_view',
    },
  ].filter(allowed(permissions));

/** HR: ikki guruh, orasida ajratgich */
export const hrMenu = (t, permissions) =>
  [
    [
      {
        id: 'org-chart',
        icon: Network,
        title: t('common:hr.orgChart'),
        link: 'hr/org-chart',
        permission: 'staff_org_chart_view',
      },
      {
        id: 'recruiting',
        icon: UserSearch,
        title: t('common:hr.recruiting'),
        link: 'hr/recruiting',
        permission: 'recruiting_view',
        badgeKey: 'recruiting',
      },
      {
        id: 'recruiting-report',
        icon: ChartColumn,
        title: t('common:hr.recruitingReport'),
        link: 'hr/recruiting/report',
        permission: 'recruiting_report_view',
      },
      {
        id: 'onboarding',
        icon: CircleCheck,
        title: t('common:hr.onboarding'),
        link: 'hr/onboarding',
        permission: 'onboarding_view',
        badgeKey: 'onboarding',
      },
      {
        id: 'davomat',
        icon: Clock,
        title: t('common:hr.davomat'),
        link: 'hr/davomat',
        permission: 'davomat_view',
      },
    ],
    [
      {
        id: 'teachers',
        icon: UserCog,
        title: t('common:sidebar.menu.teachers'),
        link: 'teachers',
        permission: 'teachers_view',
      },
      {
        id: 'staff',
        icon: Users,
        title: t('common:sidebar.menu.staff'),
        link: 'staff',
        permission: 'staff_view',
      },
    ],
  ]
    .map((group) => group.filter(allowed(permissions)))
    .filter((group) => group.length > 0);

/** Moliya: "Moliya hisoboti" oldidan ajratgich */
export const financeMenu = (t, permissions) =>
  [
    {
      id: 'all-payments',
      icon: Banknote,
      title: t('common:finance.tabs.allPayments'),
      link: 'finance/all-payments',
      permission: 'student_payments_view',
    },
    {
      id: 'expenses',
      icon: Wallet,
      title: t('common:finance.tabs.expenses'),
      link: 'finance/expenses',
      permission: 'expenses_view',
    },
    {
      id: 'debtors',
      icon: UserX,
      title: t('common:finance.tabs.debtors'),
      link: 'finance/debtors',
      permission: 'debtors_board_view',
      badgeKey: 'debtors',
    },
    {
      id: 'salary',
      icon: Banknote,
      title: t('common:finance.tabs.salary'),
      link: 'finance/salary',
      permission: 'payroll_view',
    },
    {
      id: 'my-funds',
      icon: Wallet,
      title: t('common:finance.tabs.myFunds'),
      link: 'finance/my-funds',
      permission: 'my_fund_view',
    },
    {
      id: 'finance-report',
      icon: ChartLine,
      title: t('common:reports.finance.title'),
      link: 'reports/finance',
      permission: 'finance_report_view',
      separated: true,
    },
  ].filter(allowed(permissions));

export const booksMenu = (t, permissions) =>
  [
    {
      id: 'books-sell',
      icon: ShoppingCart,
      title: t('books:pages.sell'),
      link: 'books/sell',
      permission: 'books_sell',
    },
    {
      id: 'books-sales',
      icon: Wallet,
      title: t('books:pages.sales'),
      link: 'books/sales',
      permission: 'books_sales_view',
    },
    {
      id: 'books-inventory',
      icon: Package,
      title: t('books:pages.inventory'),
      link: 'books/inventory',
      permission: ['books_stock_view', 'books_catalog_view', 'books_arrivals_view'],
    },
    {
      id: 'books-expenses',
      icon: Receipt,
      title: t('books:pages.expenses'),
      link: 'books/expenses',
      permission: 'books_expenses_view',
    },
    {
      id: 'books-finance',
      icon: ChartLine,
      title: t('books:pages.finance'),
      link: 'books/finance',
      permission: 'books_finance_view',
    },
  ].filter(allowed(permissions));

/** Sotuv bo'limidagi hisobotlar */
export const salesReportsMenu = (t, permissions) =>
  [
    {
      id: 'sales-report',
      icon: ChartColumn,
      title: t('common:reports.sales.title'),
      link: 'reports/sales',
      permission: 'sales_report_view',
    },
    {
      id: 'calls-report',
      icon: Phone,
      title: t('common:reports.calls.title'),
      link: 'reports/calls',
      permission: 'reports_calls_view',
    },
    {
      id: 'call-quality-report',
      icon: Headset,
      title: t('common:reports.callQuality.title'),
      link: 'reports/call-quality',
      permission: 'call_quality_view',
    },
  ].filter(allowed(permissions));

/** Sozlamalar: toifalar bo'yicha */
export const settingsMenu = (t, permissions) =>
  [
    {
      id: 'center',
      category: t('common:sidebar.settings.categories.center'),
      items: [
        {
          id: 'general',
          icon: Globe,
          title: t('common:sidebar.generalSettings.title'),
          link: 'settings/general',
          permission: ['organization_view', 'reports_branches_map_view'],
        },
        {
          id: 'migration',
          icon: Upload,
          title: t('common:sidebar.settings.items.migration'),
          link: 'settings/migration',
          permission: 'organization_view',
        },
        {
          id: 'roles',
          icon: KeyRound,
          title: t('common:sidebar.settings.items.roles'),
          link: 'settings/roles',
          permission: 'roles_view',
        },
        {
          id: 'offers',
          icon: FileSignature,
          title: t('nav.offers'),
          link: 'settings/offers',
          permission: 'organization_view',
        },
      ],
    },
    {
      id: 'education',
      category: t('common:sidebar.settings.categories.education'),
      items: [
        {
          id: 'courses',
          icon: FileSignature,
          title: t('common:sidebar.settings.items.courses'),
          link: 'settings/courses',
          permission: 'courses_view',
        },
        {
          id: 'materials',
          icon: BookOpen,
          title: t('common:sidebar.settings.items.materials'),
          link: 'settings/materials',
          permission: ['materials_view', 'courses_view'],
        },
        {
          id: 'rooms',
          icon: DoorOpen,
          title: t('common:sidebar.settings.items.rooms'),
          link: 'settings/rooms',
          permission: 'rooms_view',
        },
        {
          id: 'organization',
          icon: Clock,
          title: t('common:sidebar.settings.items.organizationSettings'),
          link: 'settings/organization',
          permission: [
            'trial_settings_edit',
            'absence_settings_edit',
            'lesson_alarm_settings_edit',
          ],
        },
      ],
    },
    {
      id: 'finance',
      category: t('common:sidebar.settings.categories.finance'),
      items: [
        {
          id: 'payment-methods',
          icon: Banknote,
          title: t('common:sidebar.settings.items.paymentMethods'),
          link: 'settings/payment-methods',
          permission: 'payment_methods_view',
        },
        {
          id: 'receipt',
          icon: Receipt,
          title: t('common:sidebar.settings.items.receiptSettings'),
          link: 'settings/receipt',
          permission: 'receipt_settings_view',
        },
      ],
    },
    {
      id: 'registry',
      category: t('common:sidebar.settings.categories.registry'),
      items: [
        {
          id: 'templates',
          icon: FileStack,
          title: t('common:sidebar.settings.items.templates'),
          link: 'settings/templates',
          permission: [
            'withdrawal_reasons_view',
            'freezing_reasons_view',
            'attendance_excuse_templates_view',
            'refund_reasons_view',
            'deduction_reasons_view',
            'reports_templates_view',
          ],
        },
        {
          id: 'tags',
          icon: Tag,
          title: t('common:sidebar.settings.items.tags'),
          link: 'settings/tags',
          permission: 'tags_view',
        },
        {
          id: 'archive',
          icon: Archive,
          title: t('common:sidebar.settings.items.archive'),
          link: 'settings/archive',
          permission: 'archive_view',
        },
      ],
    },
    {
      id: 'integrations',
      category: t('common:sidebar.settings.categories.integrations'),
      items: [
        {
          id: 'sms',
          icon: MessageSquareText,
          title: t('common:sidebar.settings.items.smsSettings'),
          link: 'settings/sms-settings',
          permission: 'sms_settings_view',
        },
        {
          id: 'amocrm',
          icon: Plug,
          title: t('common:sidebar.settings.items.amocrm'),
          link: 'settings/amocrm',
          permission: 'organization_view',
        },
        {
          id: 'bitrix24',
          icon: Plug,
          title: t('common:sidebar.settings.items.bitrix24'),
          link: 'settings/bitrix24',
          permission: 'organization_view',
        },
        {
          id: 'onlinepbx',
          icon: Phone,
          title: t('common:sidebar.settings.items.onlinepbx'),
          link: 'settings/onlinepbx',
          permission: ['calls_settings_view', 'calls_pbx_manage'],
        },
        {
          id: 'sahab-mobile',
          icon: Smartphone,
          title: t('common:sidebar.settings.items.sahabMobile'),
          link: 'settings/sahab-mobile',
          permission: ['sms_settings_view', 'calls_settings_view'],
        },
        {
          id: 'telegram-bots',
          icon: Bot,
          title: t('common:sidebar.settings.items.telegramBots'),
          link: 'settings/telegram-bots',
          permission: [
            'firdavs_settings_manage',
            'kassir_settings_view',
            'lead_integrations_manage',
            'davomat_bot_manage',
          ],
        },
        {
          id: 'ai',
          icon: Brain,
          title: t('common:sidebar.settings.items.aiSettings'),
          link: 'settings/ai',
          permission: 'ai_settings_manage',
        },
        {
          id: 'partner-api',
          icon: ShieldCheck,
          title: t('common:sidebar.settings.items.partnerApi'),
          link: 'settings/partner-api',
          permission: 'partner_api_manage',
        },
        {
          id: 'landing-page',
          icon: Globe,
          title: t('common:sidebar.settings.items.landingPage'),
          link: 'settings/landing-page',
          permission: 'landing_page_settings_view',
        },
      ],
    },
  ]
    .map((group) => ({ ...group, items: group.items.filter(allowed(permissions)) }))
    .filter((group) => group.items.length > 0);
