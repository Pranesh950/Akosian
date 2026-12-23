import { currentUser } from "../lib/auth.js";
import { ensureSchema, getSql, hasDb } from "../lib/db.js";
import { whoopConfigured } from "../lib/whoop.js";
import { json } from "../lib/http.js";

export default async function handler(req, res) {
  if (req.method !== "GET") return json(res, 405, { error: "method_not_allowed" });
  if (!hasDb()) return json(res, 503, { error: "db_not_configured" });
  try {
    await ensureSchema();
    const user = await currentUser(req);
    if (!user) return json(res, 401, { error: "unauthorized" });
    const sql = getSql();
    const rows = await sql`select provider, account_label, last_sync_at, last_sync_status, created_at
      from connections where user_id = ${user.id} order by created_at`;
    return json(res, 200, {
      connections: rows,
      configured: { whoop: whoopConfigured(), garminPersonalKey: true }
    });
  } catch (e) {
    return json(res, 500, { error: "server_error" });
  }
}
