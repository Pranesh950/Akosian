import { currentUser } from "../lib/auth.js";
import { ensureSchema, getSql, hasDb } from "../lib/db.js";
import { json } from "../lib/http.js";
import { buildOverview } from "../lib/overview.js";

export default async function handler(req, res) {
  if (req.method !== "GET") return json(res, 405, { error: "method_not_allowed" });
  if (!hasDb()) return json(res, 503, { error: "db_not_configured" });
  try {
    await ensureSchema();
    const user = await currentUser(req);
    if (!user) return json(res, 401, { error: "unauthorized" });
    const sql = getSql();
    const rows = await sql`select day::text as day, source,
        steps, active_calories as "activeCalories", distance_m as "distanceM",
        hrv_ms as "hrvMs", resting_hr as "restingHr", avg_hr as "avgHr",
        sleep_hours as "sleepHours", sleep_deep_hours as "sleepDeepHours",
        sleep_rem_hours as "sleepRemHours", sleep_awake_hours as "sleepAwakeHours",
        sleep_has_stages as "sleepHasStages",
        resp_rate as "respRate", blood_oxygen as "bloodOxygen", recovery
      from metrics where user_id = ${user.id}
      order by day desc limit 120`;
    const conns = await sql`select provider from connections where user_id = ${user.id}`;
    const overview = buildOverview(rows);
    overview.connected = conns.map(function (c) {
      return c.provider;
    });
    return json(res, 200, overview);
  } catch (e) {
    return json(res, 500, { error: "server_error" });
  }
}
