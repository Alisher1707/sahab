import { env } from '#src/config/env.js';
import { pool } from '#src/db/pool.js';

import { createApp } from './app.js';

const server = createApp().listen(env.port, () => {
  console.log(`Sahab API: http://localhost:${env.port}/api/v1`);
});

const shutdown = () => server.close(() => pool.end().then(() => process.exit(0)));
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
