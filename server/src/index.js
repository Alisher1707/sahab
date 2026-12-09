import { env } from '#src/config/env.js';
import { pool } from '#src/db/pool.js';
import { startBillingScheduler } from '#src/modules/billing/billing.js';
import { startPostScheduler } from '#src/modules/marketing/publisher.js';
import { startRulesScheduler } from '#src/modules/marketing/rules.routes.js';
import { startQualityScheduler } from '#src/modules/quality/quality.engine.js';

import { createApp } from './app.js';

const server = createApp().listen(env.port, () => {
  console.log(`Sahab API: http://localhost:${env.port}/api/v1`);
});

// Oylik yechuvlar va rejalashtirilgan chiqishlar (har soatda, takrorlanmaydi)
const billingTimer = startBillingScheduler();
// Rejalashtirilgan marketing postlari (har daqiqada)
const postsTimer = startPostScheduler();
// Marketing qoidalari (har soatda)
const rulesTimer = startRulesScheduler();
// Sifat nazoratchi qoidalari (har soatda)
const qualityTimer = startQualityScheduler();

const shutdown = () => {
  clearInterval(billingTimer);
  clearInterval(postsTimer);
  clearInterval(rulesTimer);
  clearInterval(qualityTimer);
  server.close(() => pool.end().then(() => process.exit(0)));
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
