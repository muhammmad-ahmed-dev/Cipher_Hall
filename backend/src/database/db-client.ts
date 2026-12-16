import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import pg from 'pg';

/** Shared connection helper for the schema and seed scripts (outside Nest DI). */
export function loadEnv() {
  const envFile = resolve(process.cwd(), '.env');
  if (existsSync(envFile)) process.loadEnvFile(envFile);
}

export function sslOption(): false | { rejectUnauthorized: boolean } {
  // Supabase requires TLS; a local Postgres usually has it off.
  return process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : false;
}

export async function connect(): Promise<pg.Client> {
  loadEnv();
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set (copy .env.example to .env)');
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: sslOption() });
  await client.connect();
  return client;
}

/** Path to the repository's /database folder (schema.sql, seed-data/). */
export function databaseDir(): string {
  return process.env.DATABASE_DIR ?? resolve(process.cwd(), '..', 'database');
}
