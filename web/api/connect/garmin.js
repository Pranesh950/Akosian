import { currentUser } from "../../lib/auth.js";
import { ensureSchema, getSql, hasDb } from "../../lib/db.js";
import { json } from "../../lib/http.js";
import { garminToken, syncGarmin } from "../../lib/garmin.js";

function readBody(req) {
  let body = req.body;
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch (e) {
      body = {};
    }
  }
  return body && typeof body === "object" ? body : {};
}

export default async function handler(req, res) {
  if (req.method !== "POST") return json(res, 405, { error: "method_not_allowed" });
  if (!hasDb()) return json(res, 503, { error: "db_not_configured" });

  try {
    await ensureSchema();
    const user = await currentUser(req);
    if (!user) return json(res, 401, { error: "unauthorized" });
    const sql = getSql();
    const body = readBody(req);
    const action = String(body.action || "connect");

    if (action === "connect") {
      const apiKey = String(body.apiKey || "").trim();
      if (apiKey.length < 10 || /\s/.test(apiKey)) {
        return json(res, 400, { error: "bad_key" });
      }
      const got = await garminToken(apiKey);
      if (!got) return json(res, 400, { error: "bad_key" });
      const expiresAt = new Date(got.expiresAt).toISOString();
      const rows = await sql`insert into connections
          (user_id, provider, access_token, token_expires_at, api_key)
        values (${user.id}, 'garmin', ${got.token}, ${expiresAt}::timestamptz, ${apiKey})
        on conflict (user_id, provider) do update
          set access_token = excluded.access_token,
              token_expires_at = excluded.token_expires_at,
              api_key = excluded.api_key,
              last_sync_error = null,
              updated_at = now()
        returning *`;
      let imported = 0;
      let syncFailed = false;
      try {
        const result = await syncGarmin(user.id, rows[0]);
        imported = result.imported;
      } catch (e) {
        syncFailed = true;
      }
      return json(res, 200, { ok: true, imported: imported, syncFailed: syncFailed });
    }

    if (action === "sync") {
      const rows = await sql`select * from connections where user_id = ${user.id} and provider = 'garmin' limit 1`;
      if (!rows[0]) return json(res, 404, { error: "not_connected" });
      try {
        const result = await syncGarmin(user.id, rows[0]);
        return json(res, 200, { ok: true, imported: result.imported });
      } catch (e) {
        return json(res, 502, { error: "sync_failed" });
      }
    }

    if (action === "disconnect") {
      await sql`delete from connections where user_id = ${user.id} and provider = 'garmin'`;
      await sql`delete from entries where user_id = ${user.id} and source = 'garmin'`;
      return json(res, 200, { ok: true });
    }

    return json(res, 400, { error: "bad_action" });
  } catch (e) {
    return json(res, 500, { error: "server_error" });
  }
}
