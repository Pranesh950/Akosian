import { codeMatches, createSession } from "../../lib/auth.js";
import { ensureSchema, getSql, hasDb } from "../../lib/db.js";
import { json } from "../../lib/http.js";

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

  const body = readBody(req);
  if (!codeMatches(body.code)) return json(res, 401, { error: "bad_code" });

  try {
    await ensureSchema();
    const sql = getSql();
    const rows = await sql`insert into users (name) values ('Web user')
      returning id, email, name, picture, created_at`;
    const user = rows[0];
    if (!user) return json(res, 500, { error: "server_error" });
    await createSession(res, user.id, req);
    return json(res, 200, { ok: true, user });
  } catch (e) {
    return json(res, 500, { error: "server_error" });
  }
}
