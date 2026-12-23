import { currentUser, randomToken } from "../../../lib/auth.js";
import { ensureSchema, hasDb } from "../../../lib/db.js";
import { appendCookie, json, originOf, redirect, serializeCookie } from "../../../lib/http.js";
import {
  WHOOP_COOKIE,
  WHOOP_COOKIE_PATH,
  whoopAuthUrl,
  whoopConfigured
} from "../../../lib/whoop.js";

export default async function handler(req, res) {
  if (req.method !== "GET") return json(res, 405, { error: "method_not_allowed" });
  if (!hasDb()) return json(res, 503, { error: "db_not_configured" });
  if (!whoopConfigured()) {
    return json(res, 503, {
      error: "whoop_not_configured",
      message: "Set WHOOP_CLIENT_ID and WHOOP_CLIENT_SECRET to turn on WHOOP."
    });
  }
  try {
    await ensureSchema();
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
  } catch (e) {
    return json(res, 500, { error: "server_error" });
  }
}
