/**
 * Applies database/schema.sql to DATABASE_URL.  Usage: npm run db:schema
 * WARNING: drops and recreates every CipherHall table.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { connect, databaseDir } from './db-client.js';

const client = await connect();
try {
  const sql = readFileSync(join(databaseDir(), 'schema.sql'), 'utf8');
  await client.query(sql);
  const { rows } = await client.query<{ count: string }>(
    "SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'",
  );
  console.log(`Schema applied: ${rows[0].count} tables in public schema.`);
} finally {
  await client.end();
}
