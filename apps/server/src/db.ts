import { mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export type Row = Record<string, unknown>;
export type Sql = <T = Row>(text: string, params?: unknown[]) => Promise<T[]>;
export type Db = { local: boolean; sql: Sql; tx: <T>(work: (sql: Sql) => Promise<T>) => Promise<T>; exec: (text: string) => Promise<void>; close: () => Promise<void> };

const DIR = fileURLToPath(new URL('../migrations/', import.meta.url));

/** Postgres when an address is given. Otherwise the same Postgres engine inside this process, kept in `folder` or in memory. */
export async function openDb(url: string | null, folder: string | null): Promise<Db> {
  const db = url ? await remote(url) : await local(folder);
  if (db.local) await db.exec(readFileSync(`${DIR}local_auth.sql`, 'utf8'));
  await db.exec('create schema if not exists private; create table if not exists private.migrations (name text primary key, at timestamptz not null default now())');
  const done = new Set((await db.sql<{ name: string }>('select name from private.migrations')).map((r) => r.name));
  for (const name of readdirSync(DIR).filter((f) => /^\d+_.*\.sql$/.test(f)).sort())
    if (!done.has(name)) await db.exec(`begin; ${readFileSync(DIR + name, 'utf8')}; insert into private.migrations (name) values ('${name}'); commit;`);
  return db;
}

async function local(folder: string | null): Promise<Db> {
  const { PGlite } = await import('@electric-sql/pglite');
  if (folder) mkdirSync(folder, { recursive: true });
  const pg = folder ? new PGlite(folder) : new PGlite();
  await pg.waitReady;
  return {
    local: true,
    sql: async <T>(q: string, p?: unknown[]) => (await pg.query<T>(q, p)).rows,
    tx: (work) => pg.transaction((t) => work(async <T>(q: string, p?: unknown[]) => (await t.query<T>(q, p)).rows)),
    exec: async (q) => { await pg.exec(q); },
    close: () => pg.close(),
  };
}

async function remote(url: string): Promise<Db> {
  const { default: pg } = await import('pg');
  const pool = new pg.Pool({ connectionString: url, max: 8 });
  pool.on('error', () => console.error('a database connection was lost'));
  return {
    local: false,
    sql: async <T>(q: string, p?: unknown[]) => (await pool.query(q, p)).rows as T[],
    tx: async (work) => {
      const c = await pool.connect();
      try {
        await c.query('begin');
        const out = await work(async <T>(q: string, p?: unknown[]) => (await c.query(q, p)).rows as T[]);
        await c.query('commit');
        return out;
      } catch (e) { await c.query('rollback').catch(() => {}); throw e; } finally { c.release(); }
    },
    exec: async (q) => { await pool.query(q); },
    close: () => pool.end(),
  };
}
