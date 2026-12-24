import { currentUser } from "../lib/auth.js";
import { ensureSchema, getSql, hasDb } from "../lib/db.js";
import { json } from "../lib/http.js";
import {
  CUSTOM_EMOJIS,
  DEFAULT_HABIT_IDS,
  HABIT_LIBRARY,
  MAX_CUSTOM_HABITS,
  addDays,
  applyAutofill,
  clampTz,
  customFromRow,
  dayStartUtc,
  defaultLog,
  deriveForDay,
  findHabit,
  localDayOfIso,
  newCustomId,
  parseDayKey,
  parseJsonObject,
  publicHabit,
  sanitizeCustom,
  scoreLog
} from "../lib/journal.js";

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

function journalMode(req) {
  const q = req.query || {};
  if (q.habits === "1" || q.habits === "true") return "habits";
  if (q.date !== undefined) return "day";
  return "checklist";
}

// ---- Journal habit tracker (modelled on the Akosian phone app Journal tab) ----

function journalDayOut(day, row) {
  const base = defaultLog(day);
  if (!row) return base;
  return {
    date: day,
    formatVersion: 2,
    completed: parseJsonObject(row.completed),
    counters: parseJsonObject(row.counters),
    hydration: Number(row.hydration) || 0,
    mood: row.mood === null || row.mood === undefined ? null : Number(row.mood),
    note: row.note || ""
  };
}

async function loadCustoms(sql, userId) {
  const rows = await sql`select habit_id, label, emoji, category, type, target, unit
    from journal_custom_habits where user_id = ${userId}
    order by created_at asc`;
  const customs = [];
  rows.forEach(function (row) {
    const habit = customFromRow(row);
    if (habit) customs.push(habit);
  });
  return customs;
}

async function loadActiveHabits(sql, userId) {
  const customs = await loadCustoms(sql, userId);
  const rows = await sql`select habit_id from journal_habits
    where user_id = ${userId}
    order by sort asc, created_at asc`;
  const habits = [];
  rows.forEach(function (row) {
    const meta = findHabit(row.habit_id, customs);
    if (meta) habits.push(publicHabit(meta));
  });
  return { habits: habits, customs: customs };
}

function libraryOut(customs) {
  return customs.concat(HABIT_LIBRARY).map(publicHabit);
}

// Seed the landing page's Journal habits on first use so the tab is not empty.
async function ensureJournalSeed(sql, userId) {
  const habits = await sql`select count(*)::int as n from journal_habits where user_id = ${userId}`;
  if (habits[0].n > 0) return;
  const days = await sql`select count(*)::int as n from journal_days where user_id = ${userId}`;
  if (days[0].n > 0) return;
  let sort = 0;
  for (const id of DEFAULT_HABIT_IDS) {
    sort += 1;
    await sql`insert into journal_habits (user_id, habit_id, sort)
      values (${userId}, ${id}, ${sort})
      on conflict (user_id, habit_id) do nothing`;
  }
}

async function habitsPayload(sql, userId) {
  const active = await loadActiveHabits(sql, userId);
  return {
    active: active.habits.map(function (h) {
      return h.id;
    }),
    habits: active.habits,
    customs: active.customs.map(function (h) {
      return h.id;
    }),
    library: libraryOut(active.customs),
    emojis: CUSTOM_EMOJIS
  };
}

// Everything already logged elsewhere in the app that auto-fill reads from:
// entries (food, workouts), synced sleep metrics and the saved profile weight.
async function loadAutofillContext(sql, userId, fromDay, toDay, tz) {
  const start = dayStartUtc(fromDay, tz);
  const end = dayStartUtc(addDays(toDay, 1), tz);
  const entries = await sql`select kind, note, logged_at from entries
    where user_id = ${userId}
      and logged_at >= ${start}::timestamptz and logged_at < ${end}::timestamptz`;
  const metrics = await sql`select day::text as day, source, sleep_hours from metrics
    where user_id = ${userId} and day between ${fromDay}::date and ${toDay}::date`;
  const profiles = await sql`select weight_kg from profiles where user_id = ${userId}`;

  const entriesByDay = new Map();
  entries.forEach(function (e) {
    const day = localDayOfIso(e.logged_at, tz);
    if (!day) return;
    if (!entriesByDay.has(day)) entriesByDay.set(day, []);
    entriesByDay.get(day).push({ kind: e.kind, note: e.note || "" });
  });

  // Garmin wins when both sources have a sleep value for the same day.
  const order = { garmin: 0, whoop: 1 };
  const sorted = metrics.slice().sort(function (a, b) {
    const ia = order[a.source] === undefined ? 9 : order[a.source];
    const ib = order[b.source] === undefined ? 9 : order[b.source];
    return ia - ib;
  });
  const metricsByDay = new Map();
  sorted.forEach(function (m) {
    const day = String(m.day || "").slice(0, 10);
    if (!day) return;
    if (!metricsByDay.has(day)) metricsByDay.set(day, { sleepHours: null });
    const cur = metricsByDay.get(day);
    if (cur.sleepHours !== null) return;
    const hours = m.sleep_hours === null || m.sleep_hours === undefined ? null : Number(m.sleep_hours);
    if (hours !== null && Number.isFinite(hours) && hours > 0) cur.sleepHours = hours;
  });

  const weight = profiles[0] && profiles[0].weight_kg !== null ? Number(profiles[0].weight_kg) : null;
  return {
    entriesByDay: entriesByDay,
    metricsByDay: metricsByDay,
    weightKg: weight
  };
}

async function saveJournalDay(sql, userId, log, snapshot) {
  const mood = log.mood === null || log.mood === undefined ? null : Number(log.mood);
  await sql`insert into journal_days (user_id, day, completed, counters, hydration, mood, note, autofill, updated_at)
    values (${userId}, ${log.date}::date, ${JSON.stringify(log.completed || {})}::jsonb,
      ${JSON.stringify(log.counters || {})}::jsonb, ${Number(log.hydration) || 0}, ${mood},
      ${String(log.note || "")}, ${JSON.stringify(snapshot || {})}::jsonb, now())
    on conflict (user_id, day) do update set
      completed = excluded.completed,
      counters = excluded.counters,
      hydration = excluded.hydration,
      mood = excluded.mood,
      note = excluded.note,
      autofill = excluded.autofill,
      updated_at = now()`;
}

async function handleJournalDay(req, res, sql, user) {
  const q = req.query || {};
  const date = parseDayKey(q.date);
  if (!date) return json(res, 400, { error: "bad_date" });
  const weekStart = parseDayKey(q.weekStart) || date;
  const tz = clampTz(q.tz);
  await ensureJournalSeed(sql, user.id);

  if (req.method === "GET") {
    const active = await loadActiveHabits(sql, user.id);
    const weekEnd = addDays(weekStart, 6);
    const from = weekStart < date ? weekStart : date;
    const to = weekEnd > date ? weekEnd : date;
    const ctx = await loadAutofillContext(sql, user.id, from, to, tz);
    const rows = await sql`select day::text as day, completed, counters, hydration, mood, note, autofill
      from journal_days
      where user_id = ${user.id} and day between ${from}::date and ${to}::date`;
    const byDay = new Map();
    rows.forEach(function (row) {
      byDay.set(String(row.day).slice(0, 10), row);
    });

    // Auto-fill applies to the selected day, like the phone app. Days that
    // were not opened keep the values that were saved on their last visit.
    const selRow = byDay.get(date) || null;
    const selLog = journalDayOut(date, selRow);
    const selSnap = parseJsonObject(selRow && selRow.autofill);
    const applied = applyAutofill(selLog, deriveForDay(date, ctx), selSnap);
    if (!selRow || applied.changed || applied.snapChanged) {
      await saveJournalDay(sql, user.id, applied.log, applied.snapshot);
    }

    const week = [];
    for (let i = 0; i < 7; i++) {
      const day = addDays(weekStart, i);
      let log;
      if (day === date) log = applied.log;
      else if (byDay.has(day)) log = journalDayOut(day, byDay.get(day));
      else log = defaultLog(day);
      week.push({ date: day, score: Math.round(scoreLog(log, active.habits) * 1000) / 1000 });
    }

    return json(res, 200, {
      date: date,
      log: applied.log,
      auto: applied.auto,
      habits: active.habits,
      week: week,
      library: libraryOut(active.customs),
      emojis: CUSTOM_EMOJIS
    });
  }

  if (req.method === "PATCH") {
    const body = readBody(req);
    const active = await loadActiveHabits(sql, user.id);
    const rows = await sql`select completed, counters, hydration, mood, note, autofill
      from journal_days where user_id = ${user.id} and day = ${date}::date`;
    const row = rows[0] || null;
    const log = journalDayOut(date, row);
    const snapshot = parseJsonObject(row && row.autofill);

    if (body.habitId !== undefined) {
      const habit = active.habits.find(function (h) {
        return h.id === body.habitId;
      });
      if (!habit) return json(res, 400, { error: "unknown_habit" });
      if (habit.type === "binary") {
        if (!("completed" in body)) return json(res, 400, { error: "bad_completed" });
        if (body.completed === null) {
          delete log.completed[habit.id];
        } else if (typeof body.completed === "boolean") {
          log.completed[habit.id] = body.completed;
        } else {
          return json(res, 400, { error: "bad_completed" });
        }
      } else {
        if (!("counter" in body)) return json(res, 400, { error: "bad_counter" });
        const raw = Number(body.counter);
        if (!Number.isFinite(raw) || raw < 0 || raw > 100000) {
          return json(res, 400, { error: "bad_counter" });
        }
        const dp = habit.type === "measure" ? habit.decimals || 0 : 0;
        const factor = Math.pow(10, dp);
        const rounded = Math.round(raw * factor) / factor;
        if (rounded <= 0) delete log.counters[habit.id];
        else log.counters[habit.id] = rounded;
      }
    } else if ("hydration" in body) {
      const raw = Number(body.hydration);
      if (!Number.isFinite(raw) || raw < 0 || raw > 100) {
        return json(res, 400, { error: "bad_hydration" });
      }
      log.hydration = Math.round(raw * 10) / 10;
    } else if ("mood" in body) {
      if (body.mood === null) {
        log.mood = null;
      } else if (Number.isInteger(body.mood) && body.mood >= 0 && body.mood <= 4) {
        log.mood = body.mood;
      } else {
        return json(res, 400, { error: "bad_mood" });
      }
    } else {
      return json(res, 400, { error: "bad_patch" });
    }

    const ctx = await loadAutofillContext(sql, user.id, date, date, tz);
    const applied = applyAutofill(log, deriveForDay(date, ctx), snapshot);
    await saveJournalDay(sql, user.id, applied.log, applied.snapshot);
    return json(res, 200, { date: date, log: applied.log, auto: applied.auto });
  }

  return json(res, 405, { error: "method_not_allowed" });
}

async function handleJournalHabits(req, res, sql, user) {
  await ensureJournalSeed(sql, user.id);

  if (req.method === "GET") {
    return json(res, 200, await habitsPayload(sql, user.id));
  }

  if (req.method === "POST") {
    const body = readBody(req);
    if (body.action === "add") {
      const id = String(body.id || "").trim();
      const customs = await loadCustoms(sql, user.id);
      if (!findHabit(id, customs) || (id.indexOf("custom_") === 0 && !customs.some(function (c) { return c.id === id; }))) {
        return json(res, 404, { error: "unknown_habit" });
      }
      const maxRows = await sql`select coalesce(max(sort), 0)::int as m from journal_habits where user_id = ${user.id}`;
      await sql`insert into journal_habits (user_id, habit_id, sort)
        values (${user.id}, ${id}, ${maxRows[0].m + 1})
        on conflict (user_id, habit_id) do nothing`;
      return json(res, 200, await habitsPayload(sql, user.id));
    }
    if (body.action === "create") {
      const customs = await loadCustoms(sql, user.id);
      if (customs.length >= MAX_CUSTOM_HABITS) {
        return json(res, 400, { error: "too_many_custom" });
      }
      const id = newCustomId();
      const parsed = sanitizeCustom(body, id);
      if (parsed.error) return json(res, 400, { error: parsed.error });
      const h = parsed.habit;
      await sql`insert into journal_custom_habits (user_id, habit_id, label, emoji, category, type, target, unit, decimals, step)
        values (${user.id}, ${h.id}, ${h.label}, ${h.emoji}, ${h.category}, ${h.type},
          ${h.target === undefined ? null : h.target}, ${h.unit === undefined ? null : h.unit},
          ${h.decimals === undefined ? null : h.decimals}, ${h.step === undefined ? null : h.step})`;
      const maxRows = await sql`select coalesce(max(sort), 0)::int as m from journal_habits where user_id = ${user.id}`;
      await sql`insert into journal_habits (user_id, habit_id, sort)
        values (${user.id}, ${h.id}, ${maxRows[0].m + 1})
        on conflict (user_id, habit_id) do nothing`;
      return json(res, 201, await habitsPayload(sql, user.id));
    }
    return json(res, 400, { error: "bad_action" });
  }

  if (req.method === "DELETE") {
    const q = req.query || {};
    const id = String(q.id || "").trim();
    if (!id) return json(res, 400, { error: "bad_id" });
    let removed = 0;
    const activeRows = await sql`delete from journal_habits
      where user_id = ${user.id} and habit_id = ${id} returning habit_id`;
    removed += activeRows.length;
    if ((q.delete === "1" || q.delete === "true") && id.indexOf("custom_") === 0) {
      const customRows = await sql`delete from journal_custom_habits
        where user_id = ${user.id} and habit_id = ${id} returning habit_id`;
      removed += customRows.length;
    }
    if (!removed) return json(res, 404, { error: "not_found" });
    return json(res, 200, await habitsPayload(sql, user.id));
  }

  return json(res, 405, { error: "method_not_allowed" });
}

// ---- Legacy simple checklist (kept so older clients keep working) ----

function journalOut(row) {
  return { id: row.id, text: row.text, done: row.done, createdAt: row.created_at };
}

async function handleJournalChecklist(req, res, sql, user) {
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
    return json(res, 200, { ok: true, id: id });
  }

  return json(res, 405, { error: "method_not_allowed" });
}

// Journal lives on this route so the app stays within the Vercel function limit.
async function handleJournal(req, res, sql, user) {
  const mode = journalMode(req);
  if (mode === "habits") return await handleJournalHabits(req, res, sql, user);
  if (mode === "day") return await handleJournalDay(req, res, sql, user);
  return await handleJournalChecklist(req, res, sql, user);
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
      return json(res, 200, { ok: true, id: id });
    }

    return json(res, 405, { error: "method_not_allowed" });
  } catch (e) {
    return json(res, 500, { error: "server_error" });
  }
}
