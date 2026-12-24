import { currentUser } from "../lib/auth.js";
import { ensureSchema, getSql, hasDb } from "../lib/db.js";
import { json } from "../lib/http.js";

const KINDS = {
  sleep: "Sleep",
  food: "Food",
  workout: "Workout",
  recovery: "Recovery",
  mood: "Mood",
  note: "Note"
};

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

function rowOut(row) {
  return {
    id: row.id,
    kind: row.kind,
    kindLabel: KINDS[row.kind] || row.kind,
    note: row.note,
    loggedAt: row.logged_at,
    source: row.source || "manual",
    createdAt: row.created_at
  };
}

function isJournal(req) {
  const q = req.query || {};
  return q.journal === "1" || q.journal === "true";
}

function journalOut(row) {
  return { id: row.id, text: row.text, done: row.done, createdAt: row.created_at };
}

// Journal checklist lives on this route so the app stays within the Vercel function limit.
async function handleJournal(req, res, sql, user) {
  if (req.method === "GET") {
    const rows = await sql`select id, text, done, created_at from journal_items
      where user_id = ${user.id}
      order by created_at asc
      limit 200`;
    return json(res, 200, { items: rows.map(journalOut) });
  }

  if (req.method === "POST") {
    const body = readBody(req);
    const text = String(body.text || "").trim().slice(0, 200);
    if (!text) return json(res, 400, { error: "empty_text" });
    const rows = await sql`insert into journal_items (user_id, text)
      values (${user.id}, ${text})
      returning id, text, done, created_at`;
    return json(res, 201, { item: journalOut(rows[0]) });
  }

  if (req.method === "PATCH") {
    const body = readBody(req);
    const id = String((req.query && req.query.id) || body.id || "").trim();
    if (!/^[0-9a-f-]{36}$/i.test(id)) return json(res, 400, { error: "bad_id" });
    if (typeof body.done !== "boolean") return json(res, 400, { error: "bad_done" });
    const rows = await sql`update journal_items
      set done = ${body.done}, updated_at = now()
      where id = ${id}::uuid and user_id = ${user.id}
      returning id, text, done, created_at`;
    if (!rows.length) return json(res, 404, { error: "not_found" });
    return json(res, 200, { item: journalOut(rows[0]) });
  }

  if (req.method === "DELETE") {
    const body = readBody(req);
    const id = String((req.query && req.query.id) || body.id || "").trim();
    if (!/^[0-9a-f-]{36}$/i.test(id)) return json(res, 400, { error: "bad_id" });
    const rows = await sql`delete from journal_items
      where id = ${id}::uuid and user_id = ${user.id}
      returning id`;
    if (!rows.length) return json(res, 404, { error: "not_found" });
    return json(res, 200, { ok: true, id });
  }

  return json(res, 405, { error: "method_not_allowed" });
}

export default async function handler(req, res) {
  if (!hasDb()) return json(res, 503, { error: "db_not_configured" });

  try {
    await ensureSchema();
    const user = await currentUser(req);
    if (!user) return json(res, 401, { error: "unauthorized" });
    const sql = getSql();

    if (isJournal(req)) return await handleJournal(req, res, sql, user);

    if (req.method === "GET") {
      const rows = await sql`select id, kind, note, logged_at, created_at, source
        from entries where user_id = ${user.id}
        order by logged_at desc, created_at desc
        limit 200`;
      return json(res, 200, { entries: rows.map(rowOut) });
    }

    if (req.method === "POST") {
      const body = readBody(req);
      const kind = String(body.kind || "").toLowerCase().trim();
      if (!KINDS[kind]) return json(res, 400, { error: "bad_kind" });
      const note = String(body.note || "").trim().slice(0, 1000);
      let loggedAt = new Date();
      if (body.loggedAt) {
        const parsed = new Date(body.loggedAt);
        if (!Number.isNaN(parsed.getTime())) loggedAt = parsed;
      }
      const rows = await sql`insert into entries (user_id, kind, note, logged_at)
        values (${user.id}, ${kind}, ${note}, ${loggedAt.toISOString()}::timestamptz)
        returning id, kind, note, logged_at, created_at, source`;
      return json(res, 201, { entry: rowOut(rows[0]) });
    }

    if (req.method === "DELETE") {
      const body = readBody(req);
      const id = String((req.query && req.query.id) || body.id || "").trim();
      if (!/^[0-9a-f-]{36}$/i.test(id)) return json(res, 400, { error: "bad_id" });
      const rows = await sql`delete from entries
        where id = ${id}::uuid and user_id = ${user.id}
        returning id`;
      if (!rows.length) return json(res, 404, { error: "not_found" });
      return json(res, 200, { ok: true, id });
    }

    return json(res, 405, { error: "method_not_allowed" });
  } catch (e) {
    return json(res, 500, { error: "server_error" });
  }
}
