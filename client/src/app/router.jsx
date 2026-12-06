import { createBrowserRouter, Navigate } from 'react-router';

import { AuthLayout } from '@/components/layout/AuthLayout';
import { ROUTES } from '@/config/routes';

import { requireAuth, requireGuest } from './guards';

/** Sahifalar alohida bo'laklarga bo'linib, kerak bo'lganda yuklanadi (lazy). */
const lazyPage = (importer) => async () => ({ Component: (await importer()).default });

export const router = createBrowserRouter([
  {
    path: ROUTES.home,
    loader: requireAuth,
    // Vaqtinchalik bosh sahifa — dashboard qurilganda almashtiriladi
    lazy: lazyPage(() => import('@/pages/HomePage')),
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
    path: '*',
    lazy: lazyPage(() => import('@/pages/NotFoundPage')),
  },
]);
