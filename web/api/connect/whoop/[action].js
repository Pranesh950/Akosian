import { currentUser, randomToken } from "../../../lib/auth.js";
import { ensureSchema, getSql, hasDb } from "../../../lib/db.js";
import {
  appendCookie,
  json,
  originOf,
  parseCookies,
  redirect,
  serializeCookie
} from "../../../lib/http.js";
import {
  WHOOP_API,
  WHOOP_COOKIE,
  WHOOP_COOKIE_PATH,
  exchangeWhoopCode,
  revokeWhoop,
  syncWhoop,
  whoopAuthUrl,
  whoopConfigured
} from "../../../lib/whoop.js";

// One function handles all WHOOP routes to stay under the Vercel Hobby limit of 12 functions.
// URLs stay the same: /api/connect/whoop/start | callback | sync | disconnect.

async function start(req, res) {
  if (req.method !== "GET") return json(res, 405, { error: "method_not_allowed" });
  if (!whoopConfigured()) {
    return json(res, 503, {
      error: "whoop_not_configured",
      message: "Set WHOOP_CLIENT_ID and WHOOP_CLIENT_SECRET to turn on WHOOP."
    });
  }
  const user = await currentUser(req);
  if (!user) return json(res, 401, { error: "unauthorized" });
  const state = randomToken(16);
  const pending = Buffer.from(JSON.stringify({ state: state, userId: user.id })).toString(
    "base64url"
  );
  appendCookie(
    res,
    serializeCookie(WHOOP_COOKIE, pending, { maxAge: 600, path: WHOOP_COOKIE_PATH })
  );
  return redirect(res, whoopAuthUrl(originOf(req), state));
}

async function callback(req, res) {
  if (req.method !== "GET") return json(res, 405, { error: "method_not_allowed" });

  const fail = function (code) {
    return redirect(res, "/?connect_error=" + encodeURIComponent(code));
  };

  if (!hasDb()) return fail("db_not_configured");
  appendCookie(res, serializeCookie(WHOOP_COOKIE, "", { maxAge: 0, path: WHOOP_COOKIE_PATH }));
  if (!whoopConfigured()) return fail("whoop_not_configured");

  const query = req.query || {};
  if (query.error) return fail("access_denied");

  await ensureSchema();
  const user = await currentUser(req);
  if (!user) return fail("signin_required");

  let pending = null;
  try {
    const raw = parseCookies(req)[WHOOP_COOKIE] || "";
    pending = JSON.parse(Buffer.from(raw, "base64url").toString("utf8"));
  } catch (e) {
    pending = null;
  }
  const state = String(query.state || "");
  const code = String(query.code || "");
  if (
    !pending ||
    !pending.state ||
    !code ||
    state !== pending.state ||
    pending.userId !== user.id
  ) {
    return fail("state_mismatch");
  }

  const redirectUri = originOf(req) + "/api/connect/whoop/callback";
  const tokens = await exchangeWhoopCode(code, redirectUri);
  if (!tokens) return fail("token_failed");

  let label = null;
  let providerUserId = null;
  try {
    const info = await fetch(WHOOP_API + "/v2/user/profile/basic", {
      headers: { Authorization: "Bearer " + tokens.access_token, Accept: "application/json" }
    });
    if (info.ok) {
      const profile = await info.json();
      providerUserId = profile.user_id != null ? String(profile.user_id) : null;
      const name = [profile.first_name, profile.last_name].filter(Boolean).join(" ");
      label = profile.email || name || null;
    }
  } catch (e) {
    // Profile is optional; the connection still works without it.
  }

  const expiresAt = new Date(Date.now() + (Number(tokens.expires_in) || 3600) * 1000).toISOString();
  const sql = getSql();
  const rows = await sql`insert into connections
      (user_id, provider, provider_user_id, account_label, access_token, refresh_token, token_expires_at)
    values (${user.id}, 'whoop', ${providerUserId}, ${label}, ${tokens.access_token},
      ${tokens.refresh_token || null}, ${expiresAt}::timestamptz)
    on conflict (user_id, provider) do update
      set provider_user_id = excluded.provider_user_id,
          account_label = excluded.account_label,
          access_token = excluded.access_token,
          refresh_token = excluded.refresh_token,
          token_expires_at = excluded.token_expires_at,
          last_sync_error = null,
          updated_at = now()
    returning *`;

  let synced = 0;
  try {
    const result = await syncWhoop(user.id, rows[0]);
    synced = result.imported;
  } catch (e) {
    // The connection is saved; the app can retry the sync.
  }
  return redirect(res, "/?connected=whoop&synced=" + synced);
}

async function sync(req, res) {
  if (req.method !== "POST") return json(res, 405, { error: "method_not_allowed" });
  const user = await currentUser(req);
  if (!user) return json(res, 401, { error: "unauthorized" });
  const sql = getSql();
  const rows = await sql`select * from connections where user_id = ${user.id} and provider = 'whoop' limit 1`;
  if (!rows[0]) return json(res, 404, { error: "not_connected" });
  const result = await syncWhoop(user.id, rows[0]);
  return json(res, 200, { ok: true, imported: result.imported });
}

async function disconnect(req, res) {
  if (req.method !== "POST") return json(res, 405, { error: "method_not_allowed" });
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
}

export default async function handler(req, res) {
  const action = String((req.query && req.query.action) || "");

  if (action === "callback") {
    try {
      return await callback(req, res);
    } catch (e) {
      return redirect(res, "/?connect_error=server_error");
    }
  }

  try {
    if (!hasDb()) return json(res, 503, { error: "db_not_configured" });
    await ensureSchema();
    if (action === "start") return await start(req, res);
    if (action === "sync") return await sync(req, res);
    if (action === "disconnect") return await disconnect(req, res);
    return json(res, 404, { error: "not_found" });
  } catch (e) {
    if (action === "sync") return json(res, 502, { error: "sync_failed" });
    return json(res, 500, { error: "server_error" });
  }
}
