import "server-only";
import type { PoolClient } from "pg";
import { one, withTransaction } from "@/lib/db/client";
import { AppError } from "@/lib/errors";
import type { CurrentProfile } from "@/lib/auth/session";
import type { CustomerStatus } from "@/lib/customers";
import type { Role } from "@/lib/roles";

/*
 * Every customer write goes through here. Each operation re-reads the actor from
 * the database, checks they may touch this customer, and runs in one transaction.
 *   Telecaller     their own customers; new customers are always theirs
 *   Sales Manager  their own and their Telecallers' customers; may reassign among them
 *   Admin          every customer; may reassign to any active employee
 */

type Actor = { id: string; role: Role };
type Tx = { c: PoolClient; actor: Actor };

async function actorTx<T>(me: CurrentProfile, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return withTransaction(async (c) => {
    const a = await one<{ role: Role; is_active: boolean }>(c, "select role, is_active from profiles where id = $1", [me.id]);
    if (!a?.is_active) throw new AppError("Your account is not active.");
    return fn({ c, actor: { id: me.id, role: a.role } });
  });
}

/** True if the actor may see and work on customers owned by ownerId. */
async function canManageOwner(tx: Tx, ownerId: string): Promise<boolean> {
  if (tx.actor.role === "admin" || tx.actor.id === ownerId) return true;
  if (tx.actor.role !== "sales_manager") return false;
  const r = await one(
    tx.c,
    `select 1 where exists (select 1 from manager_assignments where manager_id = $1 and telecaller_id = $2 and ended_at is null)
        or exists (select 1 from team_memberships m join teams t on t.id = m.team_id
                    where t.manager_id = $1 and m.profile_id = $2 and m.ended_at is null)`,
    [tx.actor.id, ownerId],
  );
  return Boolean(r);
}

/** The owner a new or reassigned customer gets, checked against the actor's rights. */
async function resolveOwner(tx: Tx, requested: string | null, fallback: string): Promise<string> {
  const ownerId = tx.actor.role === "telecaller" ? tx.actor.id : (requested ?? fallback);
  if (ownerId === tx.actor.id) return ownerId;
  const p = await one<{ role: Role; is_active: boolean }>(tx.c, "select role, is_active from profiles where id = $1", [ownerId]);
  if (!p?.is_active || p.role === "admin") throw new AppError("Assign the customer to an active Telecaller or Sales Manager.", "owner_id");
  if (!(await canManageOwner(tx, ownerId))) throw new AppError("You can only assign customers to people you manage.", "owner_id");
  return ownerId;
}

async function lockCustomer(tx: Tx, id: string) {
  const c = await one<{ id: string; owner_id: string; full_name: string; mobile: string; district: string | null; address: string | null; rating: number | null }>(
    tx.c, "select id, owner_id, full_name, mobile, district, address, rating from customers where id = $1 for update", [id],
  );
  if (!c || !(await canManageOwner(tx, c.owner_id))) throw new AppError("Customer not found.");
  return c;
}

async function assertMobileFree(tx: Tx, mobile: string, exceptId?: string) {
  const dup = await one<{ owner_name: string }>(
    tx.c,
    `select p.full_name as owner_name from customers c join profiles p on p.id = c.owner_id
      where c.mobile = $1 and ($2::uuid is null or c.id <> $2)`,
    [mobile, exceptId ?? null],
  );
  if (dup) throw new AppError(`This customer is already in the CRM (with ${dup.owner_name}).`, "mobile");
}

async function audit(tx: Tx, action: string, id: string, details: Record<string, unknown>) {
  await tx.c.query(
    "insert into audit_logs (actor_id, action, entity_type, entity_id, details) values ($1, $2, 'customer', $3, $4)",
    [tx.actor.id, action, id, details],
  );
}

type Stage = { status: CustomerStatus; rating: number | null; next_follow_up: string | null; note: string | null };
// A closed customer needs no follow-up date
const followUpFor = (s: Stage) => (s.status === "converted" || s.status === "not_interested" ? null : s.next_follow_up);

const clean = (v: string) => v.trim().replace(/\s+/g, " ");

export async function createCustomer(
  me: CurrentProfile,
  input: Stage & { full_name: string; mobile: string; district: string | null; address: string | null; owner_id: string | null },
): Promise<string> {
  return actorTx(me, async (tx) => {
    await assertMobileFree(tx, input.mobile);
    const ownerId = await resolveOwner(tx, input.owner_id, tx.actor.id);
    const followUp = followUpFor(input);
    const created = await one<{ id: string }>(
      tx.c,
      `insert into customers (full_name, mobile, district, address, status, rating, next_follow_up, owner_id, created_by)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9) returning id`,
      [clean(input.full_name), input.mobile, input.district, input.address, input.status, input.rating, followUp, ownerId, tx.actor.id],
    );
    const id = created!.id;
    await tx.c.query(
      `insert into customer_updates (customer_id, author_id, status, rating, next_follow_up, note)
       values ($1, $2, $3, $4, $5, $6)`,
      [id, tx.actor.id, input.status, input.rating, followUp, input.note ?? "Customer added."],
    );
    await audit(tx, "customer.created", id, { full_name: clean(input.full_name), owner_id: ownerId, status: input.status });
    return id;
  });
}

export async function updateCustomerDetails(
  me: CurrentProfile,
  input: { id: string; full_name: string; mobile: string; district: string | null; address: string | null; owner_id: string | null },
) {
  await actorTx(me, async (tx) => {
    const old = await lockCustomer(tx, input.id);
    if (input.mobile !== old.mobile) await assertMobileFree(tx, input.mobile, old.id);
    const ownerId = tx.actor.role === "telecaller" ? old.owner_id : await resolveOwner(tx, input.owner_id, old.owner_id);
    await tx.c.query(
      "update customers set full_name = $2, mobile = $3, district = $4, address = $5, owner_id = $6, updated_at = now() where id = $1",
      [old.id, clean(input.full_name), input.mobile, input.district, input.address, ownerId],
    );
    await audit(tx, ownerId !== old.owner_id ? "customer.reassigned" : "customer.updated", old.id, {
      before: { full_name: old.full_name, mobile: old.mobile, district: old.district, address: old.address, owner_id: old.owner_id },
      after: { full_name: clean(input.full_name), mobile: input.mobile, district: input.district, address: input.address, owner_id: ownerId },
    });
  });
}

/** Logs a call or status change and moves the customer to that stage. */
export async function addCustomerUpdate(me: CurrentProfile, input: Stage & { customer_id: string }) {
  await actorTx(me, async (tx) => {
    const c = await lockCustomer(tx, input.customer_id);
    const followUp = followUpFor(input);
    const rating = input.rating ?? c.rating; // keep the stars unless a new rating is given
    await tx.c.query(
      `insert into customer_updates (customer_id, author_id, status, rating, next_follow_up, note)
       values ($1, $2, $3, $4, $5, $6)`,
      [c.id, tx.actor.id, input.status, input.rating, followUp, input.note],
    );
    await tx.c.query(
      "update customers set status = $2, rating = $3, next_follow_up = $4, updated_at = now() where id = $1",
      [c.id, input.status, rating, followUp],
    );
  });
}
