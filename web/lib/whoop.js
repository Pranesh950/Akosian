import { getSql } from "./db.js";
import { fmtDur, markSync, num, saveMetrics, upsertImported } from "./store.js";

export const WHOOP_API = "https://api.prod.whoop.com/developer";
export const WHOOP_AUTH_URL = "https://api.prod.whoop.com/oauth/oauth2/auth";
export const WHOOP_TOKEN_URL = "https://api.prod.whoop.com/oauth/oauth2/token";
export const WHOOP_SCOPES =
  "offline read:recovery read:cycles read:sleep read:workout read:profile";
export const WHOOP_COOKIE = "akosian_whoop_oauth";
export const WHOOP_COOKIE_PATH = "/api/connect/whoop";

export function whoopConfigured() {
  return Boolean(
    (process.env.WHOOP_CLIENT_ID || "").trim() &&
      (process.env.WHOOP_CLIENT_SECRET || "").trim()
  );
}

export function whoopAuthUrl(origin, state) {
  const url = new URL(WHOOP_AUTH_URL);
  url.searchParams.set("client_id", process.env.WHOOP_CLIENT_ID.trim());
  url.searchParams.set("redirect_uri", origin + "/api/connect/whoop/callback");
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", WHOOP_SCOPES);
  url.searchParams.set("state", state);
  return url.toString();
}

async function tokenRequest(params) {
  const form = new URLSearchParams(params);
  let res = await fetch(WHOOP_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body: form
  });
  if (!res.ok) {
    // WHOOP docs show JSON bodies in some samples, so try that once.
    res = await fetch(WHOOP_TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(params)
    });
  }
  const data = await res.json().catch(function () {
    return {};
  });
  if (!res.ok || !data.access_token) return null;
  return data;
}

export function exchangeWhoopCode(code, redirectUri) {
  return tokenRequest({
    grant_type: "authorization_code",
    code: code,
    redirect_uri: redirectUri,
    client_id: process.env.WHOOP_CLIENT_ID.trim(),
    client_secret: process.env.WHOOP_CLIENT_SECRET.trim()
  });
}

function expired(conn) {
  if (!conn.token_expires_at) return true;
  const t = new Date(conn.token_expires_at).getTime();
  return !Number.isFinite(t) || t < Date.now() + 60000;
}

async function refreshWhoop(userId, conn) {
  if (!conn.refresh_token) throw new Error("whoop_no_refresh_token");
  const data = await tokenRequest({
    grant_type: "refresh_token",
    refresh_token: conn.refresh_token,
    client_id: process.env.WHOOP_CLIENT_ID.trim(),
    client_secret: process.env.WHOOP_CLIENT_SECRET.trim(),
    scope: "offline"
  });
  if (!data) throw new Error("whoop_refresh_failed");
  const expiresAt = new Date(Date.now() + (num(data.expires_in) || 3600) * 1000).toISOString();
  const sql = getSql();
  const rows = await sql`update connections
    set access_token = ${data.access_token},
        refresh_token = ${data.refresh_token || conn.refresh_token},
        token_expires_at = ${expiresAt}::timestamptz,
        updated_at = now()
    where user_id = ${userId} and provider = 'whoop'
    returning *`;
  if (!rows[0]) throw new Error("whoop_connection_missing");
  return rows[0];
}

async function whoopGet(userId, conn, path) {
  let current = conn;
  if (expired(current)) current = await refreshWhoop(userId, current);
  const call = function (c) {
    return fetch(WHOOP_API + path, {
      headers: { Authorization: "Bearer " + c.access_token, Accept: "application/json" }
    });
  };
  let res = await call(current);
  if (res.status === 401) {
    current = await refreshWhoop(userId, current);
    res = await call(current);
  }
  if (!res.ok) throw new Error("whoop_http_" + res.status);
  return { data: await res.json(), conn: current };
}

function recScore(rec) {
  return rec && rec.score_state === "SCORED" && rec.score ? rec.score : null;
}

export function mapWhoopSleep(rec) {
  const score = recScore(rec);
  if (!rec || !rec.id) return null;
  const stage = (score && score.stage_summary) || {};
  const inBed = num(stage.total_in_bed_time_milli);
  const awake = num(stage.total_awake_time_milli) || 0;
  const asleep = inBed !== null ? Math.max(0, inBed - awake) : null;
  const parts = [];
  if (asleep !== null) parts.push(fmtDur(asleep));
  else if (rec.start && rec.end) parts.push(fmtDur(new Date(rec.end) - new Date(rec.start)));
  if (score && num(score.sleep_performance_percentage) !== null) {
    parts.push("performance " + Math.round(num(score.sleep_performance_percentage)) + "%");
  }
  if (score && num(score.sleep_efficiency_percentage) !== null) {
    parts.push("efficiency " + Math.round(num(score.sleep_efficiency_percentage)) + "%");
  }
  const label = rec.nap ? "Nap" : "Sleep";
  const loggedAt = rec.end || rec.start || rec.created_at;
  if (!loggedAt) return null;
  return {
    kind: "sleep",
    note: label + " " + parts.join(" · "),
    loggedAt: new Date(loggedAt).toISOString(),
    sourceId: "whoop:sleep:" + rec.id
  };
}

export function mapWhoopRecovery(rec) {
  const score = recScore(rec);
  if (!rec || score === null) return null;
  const parts = [];
  const recovery = num(score.recovery_score);
  if (recovery !== null) parts.push("Recovery " + Math.round(recovery) + "%");
  const hrv = num(score.hrv_rmssd_milli);
  if (hrv !== null) parts.push("HRV " + hrv.toFixed(1) + " ms");
  const rhr = num(score.resting_heart_rate);
  if (rhr !== null) parts.push("RHR " + Math.round(rhr) + " bpm");
  const loggedAt = rec.created_at || rec.updated_at;
  if (!loggedAt || !parts.length) return null;
  return {
    kind: "recovery",
    note: parts.join(" · "),
    loggedAt: new Date(loggedAt).toISOString(),
    sourceId: "whoop:recovery:" + (rec.sleep_id || rec.cycle_id)
  };
}

export function mapWhoopWorkout(rec) {
  const score = recScore(rec);
  if (!rec || !rec.id) return null;
  const name = String(rec.sport_name || "Workout").replace(/(^|\s)\S/g, function (c) {
    return c.toUpperCase();
  });
  const parts = [];
  if (rec.start && rec.end) parts.push(fmtDur(new Date(rec.end) - new Date(rec.start)));
  if (score && num(score.distance_meter) !== null && num(score.distance_meter) > 0) {
    parts.push((num(score.distance_meter) / 1000).toFixed(1) + " km");
  }
  if (score && num(score.strain) !== null) {
    parts.push("strain " + num(score.strain).toFixed(1));
  }
  if (score && num(score.average_heart_rate) !== null) {
    parts.push("avg HR " + Math.round(num(score.average_heart_rate)) + " bpm");
  }
  const loggedAt = rec.start || rec.created_at;
  if (!loggedAt) return null;
  return {
    kind: "workout",
    note: name + (parts.length ? " · " + parts.join(" · ") : ""),
    loggedAt: new Date(loggedAt).toISOString(),
    sourceId: "whoop:workout:" + rec.id
  };
}

export function whoopSleepMetrics(rec) {
  if (!rec) return null;
  const end = rec.end || rec.start;
  if (!end) return null;
  const when = new Date(end);
  if (Number.isNaN(when.getTime())) return null;
  const score = recScore(rec);
  const stage = (score && score.stage_summary) || {};
  const inBed = num(stage.total_in_bed_time_milli);
  const awake = num(stage.total_awake_time_milli);
  let asleepMs = inBed !== null ? Math.max(0, inBed - (awake || 0)) : null;
  if (asleepMs === null && rec.start && rec.end) {
    const span = new Date(rec.end) - new Date(rec.start);
    if (span > 0) asleepMs = span;
  }
  if (asleepMs === null) return null;
  const deep = num(stage.total_slow_wave_sleep_time_milli);
  const rem = num(stage.total_rem_sleep_time_milli);
  return {
    day: when.toISOString().slice(0, 10),
    metrics: {
      sleepHours: asleepMs / 3600000,
      sleepDeepHours: deep !== null ? deep / 3600000 : null,
      sleepRemHours: rem !== null ? rem / 3600000 : null,
      sleepAwakeHours: awake !== null ? awake / 3600000 : null,
      sleepHasStages: deep !== null || rem !== null
    }
  };
}

export function whoopRecoveryMetrics(rec) {
  const score = recScore(rec);
  if (!rec || score === null) return null;
  const when = rec.created_at || rec.updated_at;
  if (!when) return null;
  const date = new Date(when);
  if (Number.isNaN(date.getTime())) return null;
  return {
    day: date.toISOString().slice(0, 10),
    metrics: {
      hrvMs: num(score.hrv_rmssd_milli),
      restingHr: num(score.resting_heart_rate),
      recovery: num(score.recovery_score)
    }
  };
}

export function whoopWorkoutMetrics(rec) {
  const score = recScore(rec);
  if (!rec || !rec.start) return null;
  const when = new Date(rec.start);
  if (Number.isNaN(when.getTime())) return null;
  const metrics = {
    avgHr: score ? num(score.average_heart_rate) : null,
    distanceM: score ? num(score.distance_meter) : null
  };
  if (metrics.avgHr === null && metrics.distanceM === null) return null;
  return { day: when.toISOString().slice(0, 10), metrics: metrics };
}

export async function syncWhoop(userId, conn) {
  const sql = getSql();
  try {
    let current = conn;
    const saved = [];
    const metricRows = [];
    const lists = [
      ["/v2/activity/sleep?limit=10", mapWhoopSleep, whoopSleepMetrics],
      ["/v2/recovery?limit=10", mapWhoopRecovery, whoopRecoveryMetrics],
      ["/v2/activity/workout?limit=10", mapWhoopWorkout, whoopWorkoutMetrics]
    ];
    for (const pair of lists) {
      const result = await whoopGet(userId, current, pair[0]);
      current = result.conn;
      const records = (result.data && result.data.records) || [];
      for (const rec of records) {
        const item = pair[1](rec);
        if (item) saved.push(item);
        const mm = pair[2](rec);
        if (mm) metricRows.push(mm);
      }
    }
    for (const item of saved) {
      await upsertImported(sql, userId, "whoop", item);
    }
    for (const mm of metricRows) {
      await saveMetrics(sql, userId, "whoop", mm.day, mm.metrics);
    }
    await markSync(sql, userId, "whoop", null);
    return { imported: saved.length };
  } catch (err) {
    await markSync(sql, userId, "whoop", err && err.message ? err.message : "sync_failed");
    throw err;
  }
}

export async function revokeWhoop(conn) {
  if (!conn || !conn.access_token) return;
  try {
    const res = await fetch(WHOOP_API + "/v2/user/access", {
      method: "DELETE",
      headers: { Authorization: "Bearer " + conn.access_token }
    });
    return res.ok;
  } catch (e) {
    return false;
  }
}
