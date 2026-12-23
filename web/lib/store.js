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

// Save daily overview metrics for one provider. Empty fields keep the old value.
export async function saveMetrics(sql, userId, source, day, m) {
  if (!userId || !day || !m) return;
  const steps = num(m.steps);
  const activeCalories = num(m.activeCalories);
  const distanceM = num(m.distanceM);
  const hrvMs = num(m.hrvMs);
  const restingHr = num(m.restingHr);
  const avgHr = num(m.avgHr);
  const sleepHours = num(m.sleepHours);
  const sleepDeepHours = num(m.sleepDeepHours);
  const sleepRemHours = num(m.sleepRemHours);
  const sleepAwakeHours = num(m.sleepAwakeHours);
  const sleepHasStages =
    m.sleepHasStages === true ? true : m.sleepHasStages === false ? false : null;
  const respRate = num(m.respRate);
  const bloodOxygen = num(m.bloodOxygen);
  const recovery = num(m.recovery);
  await sql`insert into metrics (
      user_id, day, source, steps, active_calories, distance_m, hrv_ms, resting_hr, avg_hr,
      sleep_hours, sleep_deep_hours, sleep_rem_hours, sleep_awake_hours, sleep_has_stages,
      resp_rate, blood_oxygen, recovery)
    values (${userId}, ${day}::date, ${source}, ${steps}, ${activeCalories}, ${distanceM},
      ${hrvMs}, ${restingHr}, ${avgHr}, ${sleepHours}, ${sleepDeepHours}, ${sleepRemHours},
      ${sleepAwakeHours}, ${sleepHasStages}, ${respRate}, ${bloodOxygen}, ${recovery})
    on conflict (user_id, day, source) do update set
      steps = coalesce(excluded.steps, metrics.steps),
      active_calories = coalesce(excluded.active_calories, metrics.active_calories),
      distance_m = coalesce(excluded.distance_m, metrics.distance_m),
      hrv_ms = coalesce(excluded.hrv_ms, metrics.hrv_ms),
      resting_hr = coalesce(excluded.resting_hr, metrics.resting_hr),
      avg_hr = coalesce(excluded.avg_hr, metrics.avg_hr),
      sleep_hours = coalesce(excluded.sleep_hours, metrics.sleep_hours),
      sleep_deep_hours = coalesce(excluded.sleep_deep_hours, metrics.sleep_deep_hours),
      sleep_rem_hours = coalesce(excluded.sleep_rem_hours, metrics.sleep_rem_hours),
      sleep_awake_hours = coalesce(excluded.sleep_awake_hours, metrics.sleep_awake_hours),
      sleep_has_stages = coalesce(excluded.sleep_has_stages, metrics.sleep_has_stages),
      resp_rate = coalesce(excluded.resp_rate, metrics.resp_rate),
      blood_oxygen = coalesce(excluded.blood_oxygen, metrics.blood_oxygen),
      recovery = coalesce(excluded.recovery, metrics.recovery),
      updated_at = now()`;
}

export function parseDate(value) {
  if (!value) return null;
  let text = String(value).trim();
  if (!text) return null;
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(text)) text = text.replace(" ", "T") + "Z";
  const d = new Date(text);
  return Number.isNaN(d.getTime()) ? null : d;
}
