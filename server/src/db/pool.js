import pg from 'pg';

import { env } from '#src/config/env.js';

// BIGINT (pul summalari) va NUMERIC — JS soni sifatida (summalar Number.MAX_SAFE_INTEGER dan kichik)
pg.types.setTypeParser(pg.types.builtins.INT8, Number);
pg.types.setTypeParser(pg.types.builtins.NUMERIC, Number);
// DATE — "YYYY-MM-DD" satri (vaqt zonasi siljishisiz)
pg.types.setTypeParser(pg.types.builtins.DATE, (value) => value);
// TIMESTAMPTZ — markaz vaqt zonasidagi ISO satr: "2026-12-06T10:00:00+05:00"
const isoTimestamp = (value) => value.replace(' ', 'T').replace(/([+-]\d{2})$/, '$1:00');
pg.types.setTypeParser(pg.types.builtins.TIMESTAMPTZ, isoTimestamp);

export const pool = new pg.Pool({
  connectionString: env.databaseUrl,
  max: 10,
  options: `-c timezone=${env.timezone}`,
});

/** Oddiy so'rov: qatorlar massivi */
export async function query(text, params) {
  const result = await pool.query(text, params);
  return result.rows;
}

/** Bitta qator yoki null */
export async function queryOne(text, params) {
  const rows = await query(text, params);
  return rows[0] ?? null;
}

/** Tranzaksiya: callback'ga client beriladi, xato bo'lsa ROLLBACK */
export async function transaction(callback) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
