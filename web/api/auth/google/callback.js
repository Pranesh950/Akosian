import {
  OAUTH_COOKIE,
  OAUTH_COOKIE_PATH,
  createSession,
  googleConfigured,
  safeNext
} from "../../../lib/auth.js";
import {
  appendCookie,
  json,
  originOf,
  parseCookies,
  redirect,
  serializeCookie
} from "../../../lib/http.js";
import { ensureSchema, getSql } from "../../../lib/db.js";

export default async function handler(req, res) {
  if (req.method !== "GET") return json(res, 405, { error: "method_not_allowed" });

  const fail = function (code) {
    return redirect(res, "/?auth_error=" + encodeURIComponent(code));
  };

  const origin = originOf(req);

  // The pending sign-in cookie is single use.
  appendCookie(res, serializeCookie(OAUTH_COOKIE, "", { maxAge: 0, path: OAUTH_COOKIE_PATH }));

  if (!googleConfigured()) return fail("google_not_configured");

  const query = req.query || {};
  if (query.error) return fail("access_denied");

  let pending = null;
  try {
    const raw = parseCookies(req)[OAUTH_COOKIE] || "";
    pending = JSON.parse(Buffer.from(raw, "base64url").toString("utf8"));
  } catch (e) {
    pending = null;
  }

  const state = String(query.state || "");
  const code = String(query.code || "");
  if (!pending || !pending.state || !code || state !== pending.state) {
    return fail("state_mismatch");
  }

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code: code,
        client_id: process.env.GOOGLE_CLIENT_ID.trim(),
        client_secret: process.env.GOOGLE_CLIENT_SECRET.trim(),
        redirect_uri: origin + "/api/auth/google/callback",
        grant_type: "authorization_code",
        code_verifier: pending.verifier
      })
    });
    const tokens = await tokenRes.json().catch(function () {
      return {};
    });
    if (!tokenRes.ok || !tokens.access_token) return fail("token_exchange_failed");

    const infoRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: "Bearer " + tokens.access_token }
    });
    const profile = await infoRes.json().catch(function () {
      return {};
    });
    if (!infoRes.ok || !profile.sub || !profile.email) return fail("profile_failed");

    await ensureSchema();
    const sql = getSql();
    const rows = await sql`insert into users (google_sub, email, name, picture)
      values (${profile.sub}, ${profile.email}, ${profile.name || null}, ${profile.picture || null})
      on conflict (google_sub) do update
        set email = excluded.email,
            name = excluded.name,
            picture = excluded.picture,
            updated_at = now()
      returning id`;

    const userId = rows[0] && rows[0].id;
    if (!userId) return fail("user_save_failed");

    await createSession(res, userId, req);
    return redirect(res, safeNext(pending.next));
  } catch (e) {
    return fail("server_error");
  }
}
