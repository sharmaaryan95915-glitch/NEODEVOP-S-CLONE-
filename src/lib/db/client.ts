import "server-only";
import { createHash } from "node:crypto";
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

/**
 * Connection settings for any Postgres host: local, Render (internal or external) or Neon.
 * - TLS is used for every host with a domain name; Neon's certificates are verified.
 * - A Neon "-pooler" address is switched to the direct one, because the app sets
 *   search_path at connect time and the pooler does not keep session settings.
 * - sslmode / channel_binding in the URL are dropped so the ssl setting here applies.
 */
export function connectionConfig(raw: string) {
  const u = new URL(raw);
  if (u.hostname.endsWith(".neon.tech")) u.hostname = u.hostname.replace("-pooler.", ".");
  u.searchParams.delete("sslmode");
  u.searchParams.delete("channel_binding");
  const host = u.hostname;
  const tls = host.includes(".") && host !== "127.0.0.1" && !host.endsWith(".local");
  return {
    connectionString: u.toString(),
    ssl: tls ? { rejectUnauthorized: host.endsWith(".neon.tech") } : undefined,
  };
}

/** Shared pool, reused across requests (and hot reloads in dev). Creates the schema on first use. */
export function getDb(): Promise<Pool> {
  if (!cache.ready) {
    const pool = new Pool({
      ...connectionConfig(serverEnv.databaseUrl()),
      // Serverless hosts (Vercel) run many small instances: keep each one to a couple of connections.
      max: process.env.VERCEL ? 2 : 5,
      connectionTimeoutMillis: 10_000,
      idleTimeoutMillis: 30_000,
      options: "-c search_path=ldp_crm",
    });
    pool.on("error", (e) => console.error("postgres pool error", e));
    cache.pool = pool;
    cache.ready = (async () => {
      const ddl = await readFile(path.join(process.cwd(), "db", "schema.sql"), "utf8");
      // The schema's comment holds a hash of the last schema.sql applied, so cold starts skip unchanged DDL.
      const version = `ldp-schema ${createHash("sha256").update(ddl).digest("hex").slice(0, 16)}`;
      const current = await pool.query<{ v: string | null }>(
        "select obj_description(oid, 'pg_namespace') as v from pg_namespace where nspname = 'ldp_crm'",
      );
      if (current.rows[0]?.v === version) {
        await bootstrapAdmin(pool);
        return pool;
      }
      const c = await pool.connect();
      try {
        await c.query("begin");
        await c.query("select pg_advisory_xact_lock(724001)"); // one migrator at a time
        await c.query(ddl);
        await c.query(`comment on schema ldp_crm is '${version}'`);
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
