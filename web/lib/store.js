// Shared helpers for imported health data.

export function fmtDur(ms) {
  const totalMin = Math.max(0, Math.round(Number(ms) / 60000));
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h && m) return h + "h " + m + "m";
  if (h) return h + "h";
  return m + "m";
}

export function num(value) {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

// Insert or update one imported entry. The source + source_id pair keeps syncs idempotent.
export async function upsertImported(sql, userId, source, item) {
  await sql`insert into entries (user_id, kind, note, logged_at, source, source_id)
    values (${userId}, ${item.kind}, ${item.note}, ${item.loggedAt}::timestamptz, ${source}, ${item.sourceId})
    on conflict (user_id, source, source_id) where source_id is not null
    do update set kind = excluded.kind, note = excluded.note, logged_at = excluded.logged_at`;
}

export async function markSync(sql, userId, provider, error) {
  if (error) {
    await sql`update connections
      set last_sync_at = now(), last_sync_status = 'error', last_sync_error = ${String(error).slice(0, 200)}, updated_at = now()
      where user_id = ${userId} and provider = ${provider}`;
  } else {
    await sql`update connections
      set last_sync_at = now(), last_sync_status = 'ok', last_sync_error = null, updated_at = now()
      where user_id = ${userId} and provider = ${provider}`;
  }
}

export function parseDate(value) {
  if (!value) return null;
  let text = String(value).trim();
  if (!text) return null;
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(text)) text = text.replace(" ", "T") + "Z";
  const d = new Date(text);
  return Number.isNaN(d.getTime()) ? null : d;
}
