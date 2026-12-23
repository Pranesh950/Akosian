import crypto from "node:crypto";
import { getSql } from "./db.js";
import { appendCookie, parseCookies, serializeCookie } from "./http.js";

export const SESSION_COOKIE = "akosian_session";
export const OAUTH_COOKIE = "akosian_oauth";
export const SESSION_DAYS = 30;
export const OAUTH_COOKIE_PATH = "/api/auth/google";

export function googleConfigured() {
  return Boolean(
    (process.env.GOOGLE_CLIENT_ID || "").trim() &&
      (process.env.GOOGLE_CLIENT_SECRET || "").trim()
  );
}

export function normalizeCode(value) {
  return String(value || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

export function codeMatches(value) {
  const expected = normalizeCode(process.env.ACCESS_CODE || "PRONESH");
  const given = normalizeCode(value);
  if (!expected || !given) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(given);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function randomToken(bytes) {
  return crypto.randomBytes(bytes || 32).toString("base64url");
}

export function sha256Hex(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export function sha256Base64Url(value) {
  return crypto.createHash("sha256").update(value).digest("base64url");
}

export function safeNext(next) {
  if (typeof next !== "string") return "/";
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return "/";
  return next;
}

export async function createSession(res, userId, req) {
  const sql = getSql();
  const token = randomToken(32);
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400 * 1000).toISOString();
  const ua = String((req.headers && req.headers["user-agent"]) || "").slice(0, 200);
  await sql`insert into sessions (token_hash, user_id, expires_at, user_agent)
    values (${sha256Hex(token)}, ${userId}, ${expiresAt}::timestamptz, ${ua})`;
  appendCookie(
    res,
    serializeCookie(SESSION_COOKIE, token, { maxAge: SESSION_DAYS * 86400, path: "/" })
  );
  return token;
}

export async function currentUser(req) {
  const token = parseCookies(req)[SESSION_COOKIE];
  if (!token) return null;
  const sql = getSql();
  const rows = await sql`select u.id, u.email, u.name, u.picture, u.created_at
    from sessions s
    join users u on u.id = s.user_id
    where s.token_hash = ${sha256Hex(token)} and s.expires_at > now()
    limit 1`;
  return rows[0] || null;
}

export async function endSession(req, res) {
  const token = parseCookies(req)[SESSION_COOKIE];
  if (token) {
    try {
      const sql = getSql();
      await sql`delete from sessions where token_hash = ${sha256Hex(token)}`;
    } catch (e) {
      // still clear the cookie even if the database is down
    }
  }
  appendCookie(res, serializeCookie(SESSION_COOKIE, "", { maxAge: 0, path: "/" }));
}
