import { currentUser } from "../../lib/auth.js";
import { ensureSchema, hasDb } from "../../lib/db.js";
import { json } from "../../lib/http.js";

export default async function handler(req, res) {
  if (req.method !== "GET") return json(res, 405, { error: "method_not_allowed" });
  if (!hasDb()) return json(res, 503, { error: "db_not_configured" });
  try {
    await ensureSchema();
    const user = await currentUser(req);
    if (!user) return json(res, 401, { error: "unauthorized" });
    return json(res, 200, { user });
  } catch (e) {
    return json(res, 500, { error: "server_error" });
  }
}
