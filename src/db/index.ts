import { Pool } from 'pg';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import * as schema from './schema.ts';

type Database = NodePgDatabase<typeof schema>;

const globalForDb = globalThis as unknown as {
  __loboPgPool?: Pool;
  __loboDb?: Database;
};

export function hasSqlConfig(): boolean {
  return Boolean(
    process.env.SQL_HOST &&
      process.env.SQL_USER &&
      process.env.SQL_PASSWORD &&
      process.env.SQL_DB_NAME
  );
}

function getPool(): Pool {
  if (!globalForDb.__loboPgPool) {
    const useSsl = process.env.SQL_SSL === 'true';
    globalForDb.__loboPgPool = new Pool({
      host: process.env.SQL_HOST,
      port: Number(process.env.SQL_PORT || 5432),
      user: process.env.SQL_USER,
      password: process.env.SQL_PASSWORD,
      database: process.env.SQL_DB_NAME,
      ssl: useSsl ? { rejectUnauthorized: false } : false,
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 15_000,
    });
    globalForDb.__loboPgPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return globalForDb.__loboPgPool;
}

export function getDb(): Database {
  if (!globalForDb.__loboDb) {
    globalForDb.__loboDb = drizzle(getPool(), { schema });
  }
  return globalForDb.__loboDb;
}
