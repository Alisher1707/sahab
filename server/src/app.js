import cors from 'cors';
import express from 'express';

import { env } from '#src/config/env.js';
import { errorHandler, notFoundHandler } from '#src/middleware/error.js';
import { language } from '#src/middleware/language.js';
import { accountRouter } from '#src/modules/account/account.routes.js';
import { attendanceRouter } from '#src/modules/attendance/attendance.routes.js';
import {
  lessonActionsRouter,
  lessonTopicsRouter,
  substitutionsRouter,
} from '#src/modules/attendance/lessonActions.routes.js';
import { authRouter } from '#src/modules/auth/auth.routes.js';
import { dashboardRouter, financeChartRouter } from '#src/modules/dashboard/dashboard.routes.js';
import { filtersRouter } from '#src/modules/filters/filters.routes.js';
import { groupsRouter } from '#src/modules/groups/groups.routes.js';
import { campaignsRouter } from '#src/modules/marketing/campaigns.routes.js';
import { metaCallbackRouter } from '#src/modules/marketing/metaOAuth.js';
import { connectRouter } from '#src/modules/marketing/connect.routes.js';
import { MEDIA_FOLDERS, postsRouter } from '#src/modules/marketing/posts.routes.js';
import { IMAGES_DIR, mediaRouter } from '#src/modules/media/media.routes.js';
import { reportsRouter } from '#src/modules/marketing/reports.routes.js';
import { rulesRouter } from '#src/modules/marketing/rules.routes.js';
import { linksRouter } from '#src/modules/marketing/links.routes.js';
import { shortLinkRouter } from '#src/modules/marketing/shortLink.routes.js';
import { integrationsRouter } from '#src/modules/sales/integrations.routes.js';
import { leadsRouter } from '#src/modules/sales/leads.routes.js';
import { pipelinesRouter } from '#src/modules/sales/pipelines.routes.js';
import { salesReportRouter } from '#src/modules/sales/salesReport.routes.js';
import { salesRouter } from '#src/modules/sales/sales.routes.js';
import { socialRouter } from '#src/modules/sales/social.routes.js';
import { attendanceReportRouter } from '#src/modules/attendance/attendanceReport.routes.js';
import { davomatRouter } from '#src/modules/hr/davomat.routes.js';
import { peopleRouter } from '#src/modules/hr/people.routes.js';
import { qualityRouter } from '#src/modules/quality/quality.routes.js';
import { scheduleRouter } from '#src/modules/groups/schedule.routes.js';
import { settingsHistoryRouter } from '#src/modules/sales/settingsHistory.routes.js';
import { withdrawnRouter } from '#src/modules/sales/withdrawn.routes.js';
import {
  publicFormsRouter,
  publicSubmitRouter,
  webFormsRouter,
} from '#src/modules/sales/webForms.routes.js';
import {
  paymentProofsRouter,
  studentFinanceRouter,
} from '#src/modules/finance/studentFinance.routes.js';
import { studentLtvRouter } from '#src/modules/oquv/studentLtv.routes.js';
import { referenceRouter } from '#src/modules/reference/reference.routes.js';
import { discountsRouter } from '#src/modules/finance/discounts.routes.js';
import { examsRouter } from '#src/modules/exams/exams.routes.js';
import { searchRouter } from '#src/modules/search/search.routes.js';
import { receiptSettingsRouter } from '#src/modules/settings/receiptSettings.routes.js';
import { studentDetailRouter } from '#src/modules/students/studentDetail.routes.js';
import { studentTasksRouter } from '#src/modules/students/tasks.routes.js';
import { studentsRouter } from '#src/modules/students/students.routes.js';
import { tagsRouter } from '#src/modules/tags/tags.routes.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', true);
  app.use(language);
  // Sayt formalari: istalgan saytdan ochiladi va yuboriladi — umumiy CORS'dan oldin
  app.use('/api/v1/public/forms', publicSubmitRouter);
  app.use(publicFormsRouter);
  app.use(cors({ origin: env.clientOrigin, credentials: true }));
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
  app.use(shortLinkRouter);
  // Post media va brend logosi — ochiq (tarmoqlar rasmni URL orqali yuklab oladi)
  for (const { folder, dir } of MEDIA_FOLDERS) {
    app.use(`/media/${folder}`, express.static(dir, { maxAge: '7d' }));
  }
  // Yuklangan rasmlar (talaba rasmi) — ochiq
  app.use('/media/images', express.static(IMAGES_DIR, { maxAge: '7d' }));

  const api = express.Router();
  api.use('/media', mediaRouter);
  api.use('/accounts', authRouter);
  api.use('/accounts', accountRouter);
  api.use('/management/students/tasks', studentTasksRouter);
  api.use('/management/students', studentsRouter);
  api.use('/management/students', studentDetailRouter);
  api.use('/finance/students/:studentId', studentFinanceRouter);
  api.use('/finance/payment-proofs', paymentProofsRouter);
  api.use('/finance/discounts', discountsRouter);
  api.use('/management/groups', groupsRouter);
  api.use('/management/attendance', lessonActionsRouter);
  api.use('/management/attendance', attendanceRouter);
  api.use('/management/reports', attendanceReportRouter);
  api.use('/davomat', davomatRouter);
  api.use('/management', peopleRouter);
  api.use('/quality', qualityRouter);
  api.use('/finance/payments', financeChartRouter);
  api.use('/management', scheduleRouter);
  api.use('/management/lesson-topics', lessonTopicsRouter);
  api.use('/management/substitutions', substitutionsRouter);
  api.use('/management/exams', examsRouter);
  api.use('/management/tags', tagsRouter);
  api.use('/management/filters', filtersRouter);
  api.use('/management/dashboard', dashboardRouter);
  api.use('/management/receipt-settings', receiptSettingsRouter);
  api.use('/management/global-search', searchRouter);
  api.use('/sales', salesRouter);
  api.use('/sales', integrationsRouter);
  api.use('/sales', pipelinesRouter);
  api.use('/sales', leadsRouter);
  api.use('/sales', webFormsRouter);
  api.use('/sales', settingsHistoryRouter);
  api.use('/sales', salesReportRouter);
  api.use('/management/withdrawn-students', withdrawnRouter);
  api.use('/marketing', socialRouter);
  api.use('/marketing/links', linksRouter);
  // OAuth qaytishi avtorizatsiyasiz — boshqa marketing routerlaridan oldin
  api.use('/marketing', metaCallbackRouter);
  api.use('/marketing', campaignsRouter);
  api.use('/marketing', connectRouter);
  api.use('/marketing', postsRouter);
  api.use('/marketing', reportsRouter);
  api.use('/marketing', rulesRouter);
  api.use('/oquv/students', studentLtvRouter);
  api.use(referenceRouter);
  app.use('/api/v1', api);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
