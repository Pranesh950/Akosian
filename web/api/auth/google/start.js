import {
  OAUTH_COOKIE,
  OAUTH_COOKIE_PATH,
  googleConfigured,
  randomToken,
  safeNext,
  sha256Base64Url
} from "../../../lib/auth.js";
import { appendCookie, json, originOf, redirect, serializeCookie } from "../../../lib/http.js";

export default async function handler(req, res) {
  if (req.method !== "GET") return json(res, 405, { error: "method_not_allowed" });
  if (!googleConfigured()) {
    return json(res, 503, {
      error: "google_not_configured",
      message: "Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to turn on Google sign-in."
    });
  }

  const clientId = process.env.GOOGLE_CLIENT_ID.trim();
  const origin = originOf(req);
  const next = safeNext(req.query && req.query.next);
  const state = randomToken(24);
  const verifier = randomToken(32);
  const pending = Buffer.from(JSON.stringify({ state: state, verifier: verifier, next: next })).toString(
    "base64url"
  );

  appendCookie(
    res,
    serializeCookie(OAUTH_COOKIE, pending, { maxAge: 600, path: OAUTH_COOKIE_PATH })
  );

  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", origin + "/api/auth/google/callback");
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", state);
  url.searchParams.set("code_challenge", sha256Base64Url(verifier));
  url.searchParams.set("code_challenge_method", "S256");
  url.searchParams.set("access_type", "online");
  url.searchParams.set("prompt", "select_account");

  return redirect(res, url.toString());
}
