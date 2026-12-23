import { currentUser } from "../../../lib/auth.js";
import { ensureSchema, getSql, hasDb } from "../../../lib/db.js";
import { json } from "../../../lib/http.js";
import { syncWhoop } from "../../../lib/whoop.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return json(res, 405, { error: "method_not_allowed" });
  if (!hasDb()) return json(res, 503, { error: "db_not_configured" });
  try {
    await ensureSchema();
    const user = await currentUser(req);
    if (!user) return json(res, 401, { error: "unauthorized" });
    const sql = getSql();
    const rows = await sql`select * from connections where user_id = ${user.id} and provider = 'whoop' limit 1`;
    if (!rows[0]) return json(res, 404, { error: "not_connected" });
    const result = await syncWhoop(user.id, rows[0]);
    return json(res, 200, { ok: true, imported: result.imported });
  } catch (e) {
    return json(res, 502, { error: "sync_failed" });
  }
}
