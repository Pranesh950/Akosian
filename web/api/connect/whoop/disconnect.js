import { currentUser } from "../../../lib/auth.js";
import { ensureSchema, getSql, hasDb } from "../../../lib/db.js";
import { json } from "../../../lib/http.js";
import { revokeWhoop } from "../../../lib/whoop.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return json(res, 405, { error: "method_not_allowed" });
  if (!hasDb()) return json(res, 503, { error: "db_not_configured" });
  try {
    await ensureSchema();
    const user = await currentUser(req);
    if (!user) return json(res, 401, { error: "unauthorized" });
    const sql = getSql();
    const rows = await sql`select * from connections where user_id = ${user.id} and provider = 'whoop' limit 1`;
    if (rows[0]) {
      await revokeWhoop(rows[0]);
      await sql`delete from connections where user_id = ${user.id} and provider = 'whoop'`;
      await sql`delete from entries where user_id = ${user.id} and source = 'whoop'`;
    }
    return json(res, 200, { ok: true });
  } catch (e) {
    return json(res, 500, { error: "server_error" });
  }
}
