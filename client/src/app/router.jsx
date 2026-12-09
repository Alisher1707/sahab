import { createBrowserRouter, Navigate } from 'react-router';

import { AppLayout } from '@/components/layout/AppLayout';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { ROUTES } from '@/config/routes';

import { redirectToBranch, requireAuth, requireGuest } from './guards';

/** Sahifalar alohida bo'laklarga bo'linib, kerak bo'lganda yuklanadi (lazy). */
const lazyPage = (importer) => async () => ({ Component: (await importer()).default });

export const router = createBrowserRouter([
  {
    path: ROUTES.home,
    loader: redirectToBranch,
  },
  {
    path: ROUTES.auth.root,
    loader: requireGuest,
    element: <AuthLayout />,
    children: [
      { index: true, element: <Navigate to={ROUTES.auth.login} replace /> },
      { path: 'login', lazy: lazyPage(() => import('@/pages/auth/LoginPage')) },
      { path: 'reset-otp', lazy: lazyPage(() => import('@/pages/auth/ResetOtpPage')) },
    ],
  },
  {
    // Filial ichidagi barcha sahifalar: /:branchId/...
    path: '/:branchId',
    loader: requireAuth,
    element: <AppLayout />,
    children: [
      { index: true, lazy: lazyPage(() => import('@/pages/dashboard/DashboardPage')) },
      {
        path: 'notifications',
        lazy: lazyPage(() => import('@/pages/notifications/NotificationsPage')),
      },
      {
        path: 'notifications/settings',
        lazy: lazyPage(() => import('@/pages/notifications/NotificationSettingsPage')),
      },
      { path: 'students', lazy: lazyPage(() => import('@/pages/students/StudentsPage')) },
      {
        path: 'students/:studentId',
        lazy: lazyPage(() => import('@/pages/students/StudentDetailPage')),
      },
      { path: 'groups', lazy: lazyPage(() => import('@/pages/groups/GroupsPage')) },
      {
        path: 'groups/:groupId',
        lazy: lazyPage(() => import('@/pages/groups/GroupDetailPage')),
      },
      {
        path: 'oquv',
        lazy: lazyPage(() => import('@/pages/oquv/OquvLayout')),
        children: [
          { index: true, element: <Navigate to="ltv" replace /> },
          { path: 'ltv', lazy: lazyPage(() => import('@/pages/oquv/LtvPage')) },
          { path: 'qolish', lazy: lazyPage(() => import('@/pages/oquv/RetentionPage')) },
        ],
      },
      { path: 'reports/sales', lazy: lazyPage(() => import('@/pages/sales/SalesReportPage')) },
      {
        path: 'reports/quality',
        lazy: lazyPage(() => import('@/pages/reports/QualityReportPage')),
      },
      {
        path: 'reports/quality/settings',
        lazy: lazyPage(() => import('@/pages/reports/QualitySettingsPage')),
      },
      { path: 'teacher/:teacherId', lazy: lazyPage(() => import('@/pages/people/TeacherPage')) },
      { path: 'staff/:staffId', lazy: lazyPage(() => import('@/pages/people/StaffPage')) },
      { path: 'settings/rooms', lazy: lazyPage(() => import('@/pages/people/RoomsPage')) },
      { path: 'hr/davomat/:tab?', lazy: lazyPage(() => import('@/pages/hr/DavomatPage')) },
      {
        path: 'reports/attendance',
        lazy: lazyPage(() => import('@/pages/reports/AttendanceReportPage')),
      },
      {
        path: 'sales',
        children: [
          { index: true, lazy: lazyPage(() => import('@/pages/sales/SalesIndexPage')) },
          {
            path: 'pipelines/create',
            lazy: lazyPage(() => import('@/pages/sales/SalesIndexPage')),
          },
          {
            path: 'pipelines/:pipelineId',
            lazy: lazyPage(() => import('@/pages/sales/PipelineBoardPage')),
          },
          {
            path: 'pipelines/:pipelineId/edit',
            lazy: lazyPage(() => import('@/pages/sales/PipelineBoardPage')),
          },
          {
            path: 'pipelines/:pipelineId/leads/:leadId',
            lazy: lazyPage(() => import('@/pages/sales/LeadPage')),
          },
          { path: 'social', lazy: lazyPage(() => import('@/pages/sales/SocialBoardPage')) },
          {
            path: 'social/leads/:leadId',
            lazy: lazyPage(() => import('@/pages/sales/LeadPage')),
          },
          { path: 'chats', lazy: lazyPage(() => import('@/pages/sales/ChatsPage')) },
          { path: 'withdrawn', lazy: lazyPage(() => import('@/pages/sales/WithdrawnPage')) },
          { path: 'jadval/:daftarId', lazy: lazyPage(() => import('@/pages/sales/JadvalPage')) },
          {
            path: 'settings-history',
            lazy: lazyPage(() => import('@/pages/sales/SettingsHistoryPage')),
          },
          {
            path: 'lead-sources/:provider?',
            lazy: lazyPage(() => import('@/pages/sales/LeadSourcesPage')),
          },
        ],
      },
      {
        path: 'marketing',
        children: [
          { index: true, element: <Navigate to="connect" replace /> },
          { path: 'connect', lazy: lazyPage(() => import('@/pages/marketing/ConnectPage')) },
          { path: 'campaigns', lazy: lazyPage(() => import('@/pages/marketing/CampaignsPage')) },
          { path: 'posts', lazy: lazyPage(() => import('@/pages/marketing/PostsPage')) },
          { path: 'reports/:tab?', lazy: lazyPage(() => import('@/pages/marketing/ReportsPage')) },
          { path: 'links', lazy: lazyPage(() => import('@/pages/marketing/LinksPage')) },
          // Prod: eski manzil — Ijtimoiy tarmoqlar doskasi Sotuv bo'limiga ko'chgan
          {
            path: 'social/leads?/:leadId?',
            lazy: lazyPage(() => import('@/pages/sales/SocialRedirect')),
          },
        ],
      },
      // Hali qurilmagan bo'limlar — menyu ishlashda davom etadi
      { path: '*', lazy: lazyPage(() => import('@/pages/ComingSoonPage')) },
    ],
  },
  {
    path: '*',
    lazy: lazyPage(() => import('@/pages/NotFoundPage')),
  },
]);
