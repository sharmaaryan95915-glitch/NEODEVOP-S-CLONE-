import "server-only";
import type { Pool } from "pg";
import { hashPassword } from "@/lib/auth/password";
import { normalizeMobile } from "@/lib/auth/identity";

/*
 * Creates the very first Admin from BOOTSTRAP_ADMIN_* environment variables, but
 * only while the database has no Admin at all. Once an Admin exists these
 * variables are ignored and can be deleted.
 */
export async function bootstrapAdmin(pool: Pool): Promise<void> {
  const name = process.env.BOOTSTRAP_ADMIN_NAME?.trim();
  const mobile = normalizeMobile(process.env.BOOTSTRAP_ADMIN_MOBILE ?? "");
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD ?? "";
  if (!name || !mobile || password.length < 8) return;

  const { rows } = await pool.query("select 1 from profiles where role = 'admin' limit 1");
  if (rows.length) return;

  const hash = await hashPassword(password);
  const created = await pool.query<{ id: string }>(
    `insert into profiles (full_name, mobile, role, password_hash)
     select $1, $2, 'admin', $3
     where not exists (select 1 from profiles where role = 'admin')
     on conflict (mobile) do nothing
     returning id`,
    [name, mobile, hash],
  );
  const id = created.rows[0]?.id;
  if (!id) return;
  await pool.query(
    `insert into audit_logs (actor_id, action, entity_type, entity_id, details)
     values (null, 'employee.created', 'profile', $1, $2)`,
    [id, { full_name: name, mobile, role: "admin", via: "first-run setup" }],
  );
  console.log(`First Admin created for mobile ${mobile}. Sign in and change the password.`);
}
