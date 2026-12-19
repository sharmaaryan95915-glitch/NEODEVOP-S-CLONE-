import "server-only";
import { one, rows } from "@/lib/db/client";
import { isCustomerStatus, type CustomerStatus } from "@/lib/customers";
import type { Option } from "./types";
import { idsParam, isUuid, likeEscape, viewer, visibleProfileIds, type Viewer } from "./scope";

/*
 * Who sees which customers:
 *   Telecaller     the customers they own
 *   Sales Manager  their own and those of the Telecallers they manage
 *   Admin          every customer
 * (the same rule as employee visibility: a customer is visible when its owner is)
 */

export type CustomerRow = {
  id: string;
  full_name: string;
  mobile: string;
  district: string | null;
  address: string | null;
  status: CustomerStatus;
  rating: number | null;
  next_follow_up: string | null; // YYYY-MM-DD (India time)
  owner_id: string;
  owner_name: string;
  created_by_name: string;
  last_note: string | null;
  created_at: string;
  updated_at: string;
};

export type CustomerUpdateRow = {
  id: string;
  author_name: string;
  status: CustomerStatus;
  rating: number | null;
  next_follow_up: string | null;
  note: string | null;
  created_at: string;
};

export type CustomerFilters = { q?: string; status?: string; rating?: string; owner?: string; due?: string };

const TODAY = "(now() at time zone 'Asia/Kolkata')::date";

const CUSTOMER_SELECT = `
  select c.id, c.full_name, c.mobile, c.district, c.address, c.status, c.rating,
         to_char(c.next_follow_up, 'YYYY-MM-DD') as next_follow_up,
         c.owner_id, o.full_name as owner_name, cb.full_name as created_by_name,
         (select u.note from customer_updates u where u.customer_id = c.id and u.note is not null
           order by u.created_at desc limit 1) as last_note,
         c.created_at, c.updated_at
    from customers c
    join profiles o on o.id = c.owner_id
    join profiles cb on cb.id = c.created_by`;

type DbCustomer = Omit<CustomerRow, "created_at" | "updated_at"> & { created_at: Date; updated_at: Date };
const toRow = (c: DbCustomer): CustomerRow => ({ ...c, created_at: c.created_at.toISOString(), updated_at: c.updated_at.toISOString() });

/** Owner ids whose customers the viewer may see, or "all". */
async function visibleOwners(v: Viewer): Promise<"all" | string[]> {
  return v.me.is_active ? visibleProfileIds(v) : [];
}

export async function listCustomers(filters: CustomerFilters = {}): Promise<CustomerRow[]> {
  const v = await viewer();
  if (!v) return [];
  const q = filters.q?.trim() || null;
  const digits = q ? q.replace(/\D/g, "") : "";
  const minRating = filters.rating && /^[1-5]$/.test(filters.rating) ? Number(filters.rating) : null;
  const due = filters.due === "today" || filters.due === "overdue" ? filters.due : null;

  const r = await rows<DbCustomer>(
    v.db,
    `${CUSTOMER_SELECT}
     where ($1::uuid[] is null or c.owner_id = any($1))
       and ($2::text is null or c.full_name ilike $2 or c.district ilike $2 or ($3::text is not null and c.mobile like $3))
       and ($4::text is null or c.status = $4)
       and ($5::int is null or c.rating >= $5)
       and ($6::uuid is null or c.owner_id = $6)
       and ($7::text is null
            or ($7 = 'today' and c.next_follow_up = ${TODAY})
            or ($7 = 'overdue' and c.next_follow_up < ${TODAY}))
     order by
       case when c.next_follow_up is not null and c.next_follow_up <= ${TODAY} then 0 else 1 end,
       c.next_follow_up nulls last, c.updated_at desc
     limit 500`,
    [
      idsParam(await visibleOwners(v)),
      q ? `%${likeEscape(q)}%` : null,
      digits.length >= 3 ? `%${digits}%` : null,
      isCustomerStatus(filters.status) ? filters.status : null,
      minRating,
      filters.owner && isUuid(filters.owner) ? filters.owner : null,
      due,
    ],
  );
  return r.map(toRow);
}

/** One customer, or null when it does not exist or the viewer may not see it. */
export async function getCustomer(id: string): Promise<CustomerRow | null> {
  const v = await viewer();
  if (!v || !isUuid(id)) return null;
  const c = await one<DbCustomer>(v.db, `${CUSTOMER_SELECT} where c.id = $1`, [id]);
  if (!c) return null;
  const owners = await visibleOwners(v);
  if (owners !== "all" && !owners.includes(c.owner_id)) return null;
  return toRow(c);
}

export async function listCustomerUpdates(customerId: string): Promise<CustomerUpdateRow[]> {
  if (!(await getCustomer(customerId))) return [];
  const v = (await viewer())!;
  const r = await rows<Omit<CustomerUpdateRow, "created_at"> & { created_at: Date }>(
    v.db,
    `select u.id, p.full_name as author_name, u.status, u.rating,
            to_char(u.next_follow_up, 'YYYY-MM-DD') as next_follow_up, u.note, u.created_at
       from customer_updates u join profiles p on p.id = u.author_id
      where u.customer_id = $1 order by u.created_at desc limit 200`,
    [customerId],
  );
  return r.map((x) => ({ ...x, created_at: x.created_at.toISOString() }));
}

export type CustomerStats = {
  total: number;
  by_status: Record<CustomerStatus, number>;
  due_today: number;
  overdue: number;
  by_owner: { owner_id: string; owner_name: string; total: number; hot_deal: number; converted: number; due: number }[];
};

/** Counts for dashboards, limited to what the viewer may see. */
export async function customerStats(): Promise<CustomerStats> {
  const empty: CustomerStats = {
    total: 0,
    by_status: { new: 0, in_conversation: 0, follow_up: 0, hot_deal: 0, converted: 0, not_interested: 0 },
    due_today: 0, overdue: 0, by_owner: [],
  };
  const v = await viewer();
  if (!v) return empty;
  const owners = idsParam(await visibleOwners(v));
  const [statusRows, dueRow, ownerRows] = await Promise.all([
    rows<{ status: CustomerStatus; n: number }>(
      v.db, "select status, count(*)::int as n from customers where ($1::uuid[] is null or owner_id = any($1)) group by status", [owners],
    ),
    one<{ today: number; overdue: number }>(
      v.db,
      `select count(*) filter (where next_follow_up = ${TODAY})::int as today,
              count(*) filter (where next_follow_up < ${TODAY})::int as overdue
         from customers where ($1::uuid[] is null or owner_id = any($1))`,
      [owners],
    ),
    rows<CustomerStats["by_owner"][number]>(
      v.db,
      `select c.owner_id, p.full_name as owner_name, count(*)::int as total,
              count(*) filter (where c.status = 'hot_deal')::int as hot_deal,
              count(*) filter (where c.status = 'converted')::int as converted,
              count(*) filter (where c.next_follow_up <= ${TODAY})::int as due
         from customers c join profiles p on p.id = c.owner_id
        where ($1::uuid[] is null or c.owner_id = any($1))
        group by c.owner_id, p.full_name order by count(*) desc limit 50`,
      [owners],
    ),
  ]);
  const by_status = { ...empty.by_status };
  for (const s of statusRows) by_status[s.status] = s.n;
  return {
    total: statusRows.reduce((a, s) => a + s.n, 0),
    by_status,
    due_today: dueRow?.today ?? 0,
    overdue: dueRow?.overdue ?? 0,
    by_owner: ownerRows,
  };
}

/** Who a customer can be assigned to: Admins pick any active employee, managers their own people. */
export async function assignableOwners(): Promise<Option[]> {
  const v = await viewer();
  if (!v || !v.me.is_active || v.me.role === "telecaller") return [];
  const r = await rows<{ id: string; full_name: string; role: string }>(
    v.db,
    `select id, full_name, role from profiles
      where is_active and role <> 'admin' and ($1::uuid[] is null or id = any($1))
      order by lower(full_name)`,
    [idsParam(await visibleProfileIds(v))],
  );
  return r.map((p) => ({ id: p.id, label: p.role === "sales_manager" ? `${p.full_name} (Sales Manager)` : p.full_name }));
}
