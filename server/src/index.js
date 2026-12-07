import { env } from '#src/config/env.js';
import { pool } from '#src/db/pool.js';
import { startBillingScheduler } from '#src/modules/billing/billing.js';

import { createApp } from './app.js';

const server = createApp().listen(env.port, () => {
  console.log(`Sahab API: http://localhost:${env.port}/api/v1`);
});

// Oylik yechuvlar va rejalashtirilgan chiqishlar (har soatda, takrorlanmaydi)
const billingTimer = startBillingScheduler();

const shutdown = () => {
  clearInterval(billingTimer);
  server.close(() => pool.end().then(() => process.exit(0)));
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
