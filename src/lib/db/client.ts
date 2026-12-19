import "server-only";
import { MongoClient, type ClientSession, type Db } from "mongodb";
import { serverEnv } from "@/lib/env";
import { ensureIndexes } from "./indexes";

type Cache = { client?: MongoClient; db?: Promise<Db> };
const g = globalThis as unknown as { __ldpMongo?: Cache };
const cache: Cache = (g.__ldpMongo ??= {});

/** Shared connection, reused across requests (and hot reloads in dev). */
export function getDb(): Promise<Db> {
  if (!cache.db) {
    cache.client = new MongoClient(serverEnv.mongoUri(), {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 8000,
      appName: "payandserve-ldp-crm",
    });
    cache.db = cache.client
      .connect()
      .then(async (c) => {
        const db = c.db(serverEnv.mongoDbName());
        await ensureIndexes(db);
        return db;
      })
      .catch((e) => {
        cache.db = undefined;
        throw e;
      });
  }
  return cache.db;
}

/** Runs fn in a multi-document transaction: all writes succeed or none do. */
export async function withTransaction<T>(fn: (session: ClientSession) => Promise<T>): Promise<T> {
  await getDb();
  const session = cache.client!.startSession();
  try {
    let result!: T;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}
