import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { Pool, type PoolClient, type QueryResultRow } from "pg";
import { serverEnv } from "@/lib/env";
import { bootstrapAdmin } from "./bootstrap";

/** Anything that can run a query: the pool, or a client inside a transaction. */
export type Db = Pool | PoolClient;

type Cache = { pool?: Pool; ready?: Promise<Pool> };
const g = globalThis as unknown as { __ldpPg?: Cache };
const cache: Cache = (g.__ldpPg ??= {});

function needsSsl(url: string) {
  // Render's internal URL (host without a domain) and localhost need no TLS; external hosts do.
  const host = new URL(url).hostname;
  return host.includes(".") && host !== "127.0.0.1" && !host.endsWith(".local");
}

/** Shared pool, reused across requests (and hot reloads in dev). Creates the schema on first use. */
export function getDb(): Promise<Pool> {
  if (!cache.ready) {
    const url = serverEnv.databaseUrl();
    const pool = new Pool({
      connectionString: url,
      max: 5,
      connectionTimeoutMillis: 10_000,
      idleTimeoutMillis: 30_000,
      ssl: needsSsl(url) ? { rejectUnauthorized: false } : undefined,
      options: "-c search_path=ldp_crm",
    });
    pool.on("error", (e) => console.error("postgres pool error", e));
    cache.pool = pool;
    cache.ready = (async () => {
      const ddl = await readFile(path.join(process.cwd(), "db", "schema.sql"), "utf8");
      const c = await pool.connect();
      try {
        await c.query("begin");
        await c.query("select pg_advisory_xact_lock(724001)"); // one migrator at a time
        await c.query(ddl);
        await c.query("commit");
      } catch (e) {
        await c.query("rollback").catch(() => {});
        throw e;
      } finally {
        c.release();
      }
      await bootstrapAdmin(pool);
      return pool;
    })().catch((e) => {
      cache.ready = undefined;
      throw e;
    });
  }
  return cache.ready;
}

export async function rows<T extends QueryResultRow>(db: Db, text: string, params: unknown[] = []): Promise<T[]> {
  return (await db.query<T>(text, params)).rows;
}

export async function one<T extends QueryResultRow>(db: Db, text: string, params: unknown[] = []): Promise<T | null> {
  return (await db.query<T>(text, params)).rows[0] ?? null;
}

/** Runs fn in a transaction: all writes succeed or none do. */
export async function withTransaction<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
  const pool = await getDb();
  const c = await pool.connect();
  try {
    await c.query("begin");
    const result = await fn(c);
    await c.query("commit");
    return result;
  } catch (e) {
    await c.query("rollback").catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}
