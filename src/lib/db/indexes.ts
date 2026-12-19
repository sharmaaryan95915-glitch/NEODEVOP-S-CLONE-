import type { Db } from "mongodb";
import { col } from "./schema";

let done: Promise<void> | null = null;

/** Unique and lookup indexes. Idempotent; runs once per server start. */
export function ensureIndexes(db: Db): Promise<void> {
  done ??= (async () => {
    await Promise.all([
      col.profiles(db).createIndex({ mobile: 1 }, { unique: true, name: "profiles_mobile_unique" }),
      col.profiles(db).createIndex({ role: 1, is_active: 1 }),
      col.teams(db).createIndex({ name_key: 1 }, { unique: true, name: "teams_name_unique" }),
      col.teams(db).createIndex({ manager_id: 1 }),
      // One current team per person, one current manager per telecaller
      col.memberships(db).createIndex(
        { profile_id: 1 },
        { unique: true, partialFilterExpression: { active: true }, name: "one_active_membership" },
      ),
      col.memberships(db).createIndex({ team_id: 1, active: 1 }),
      col.memberships(db).createIndex({ profile_id: 1, started_at: -1 }),
      col.assignments(db).createIndex(
        { telecaller_id: 1 },
        { unique: true, partialFilterExpression: { active: true }, name: "one_active_manager" },
      ),
      col.assignments(db).createIndex({ manager_id: 1, active: 1 }),
      col.assignments(db).createIndex({ telecaller_id: 1, started_at: -1 }),
      col.audit(db).createIndex({ created_at: -1 }),
      col.audit(db).createIndex({ entity_id: 1, created_at: -1 }),
      col.sessions(db).createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 }),
      col.sessions(db).createIndex({ user_id: 1 }),
    ]);
  })().catch((e) => {
    done = null;
    throw e;
  });
  return done;
}
