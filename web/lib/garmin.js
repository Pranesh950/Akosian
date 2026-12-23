import { getSql } from "./db.js";
import { fmtDur, markSync, num, parseDate, saveMetrics, upsertImported } from "./store.js";

export const GARMIN_API = "https://personal.connectapi.garmin.com";
export const GARMIN_TOKEN_URL =
  GARMIN_API + "/personalapitoken-service/personal-api/personal-api-key/token";

// Exchange a Garmin Connect personal API key for an access token (a JWT string).
export async function garminToken(apiKey) {
  const res = await fetch(GARMIN_TOKEN_URL, {
    method: "POST",
    headers: { Authorization: "ApiKey " + apiKey, Accept: "*/*" }
  });
  const text = (await res.text()).trim();
  if (!res.ok || !text) return null;
  return { token: text, expiresAt: jwtExpiry(text) };
}

function jwtExpiry(token) {
  try {
    const part = token.split(".")[1];
    if (!part) return Date.now() + 23 * 3600 * 1000;
    const payload = JSON.parse(Buffer.from(part, "base64url").toString("utf8"));
    if (payload && typeof payload.exp === "number") return payload.exp * 1000;
  } catch (e) {
    // fall through
  }
  return Date.now() + 23 * 3600 * 1000;
}

function isoDay(offsetDays) {
  const d = new Date(Date.now() + offsetDays * 86400 * 1000);
  return d.toISOString().slice(0, 10);
}

function pretty(value) {
  return String(value || "")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, function (c) {
      return c.toUpperCase();
    })
    .trim();
}

export function mapGarminActivity(a) {
  if (!a || a.activityId === undefined || a.activityId === null) return null;
  const typeKey = (a.activityType && a.activityType.typeKey) || a.activityName || "Activity";
  const parts = [];
  const km = num(a.distance);
  if (km !== null && km > 0) parts.push((km / 1000).toFixed(1) + " km");
  const dur = num(a.duration);
  if (dur !== null && dur > 0) parts.push(fmtDur(dur * 1000));
  const hr = num(a.averageHR);
  if (hr !== null && hr > 0) parts.push("avg HR " + Math.round(hr) + " bpm");
  const kcal = num(a.calories);
  if (kcal !== null && kcal > 0) parts.push(Math.round(kcal) + " kcal");
  const loggedAt = parseDate(a.startTimeGMT) || parseDate(a.startTimeLocal) || new Date();
  return {
    kind: "workout",
    note: pretty(typeKey) + (parts.length ? " · " + parts.join(" · ") : ""),
    loggedAt: loggedAt.toISOString(),
    sourceId: "garmin:activity:" + a.activityId
  };
}

export function mapGarminSleep(s) {
  if (!s) return null;
  const date = s.calendarDate || s.sleepDate || String(s.startTimeLocal || "").slice(0, 10);
  const secs = num(s.sleepTimeSeconds ?? s.totalSleepSeconds ?? s.sleepDurationSeconds);
  if (!date || secs === null) return null;
  const parts = [fmtDur(secs * 1000)];
  const deep = num(s.deepSleepSeconds);
  if (deep !== null && deep > 0) parts.push("deep " + fmtDur(deep * 1000));
  const rem = num(s.remSleepSeconds);
  if (rem !== null && rem > 0) parts.push("REM " + fmtDur(rem * 1000));
  let score = num(s.overallSleepScore ?? s.sleepScore);
  if (score === null && s.sleepScores && s.sleepScores.overallScore) {
    const os = s.sleepScores.overallScore;
    score = num(typeof os === "object" ? os.value : os);
  }
  if (score !== null) parts.push("score " + Math.round(score));
  const loggedAt =
    parseDate(s.endTimeGMT) ||
    parseDate(s.endTimeLocal) ||
    new Date(date + "T12:00:00Z");
  return {
    kind: "sleep",
    note: "Sleep " + parts.join(" · "),
    loggedAt: loggedAt.toISOString(),
    sourceId: "garmin:sleep:" + date
  };
}

export function mapGarminDay(d) {
  if (!d) return null;
  const date = d.calendarDate || d.date || String(d.startTimeLocal || "").slice(0, 10);
  if (!date) return null;
  const parts = [];
  const steps = num(d.totalSteps ?? d.steps);
  if (steps !== null) parts.push("Steps " + Math.round(steps).toLocaleString("en-US"));
  const rhr = num(d.restingHeartRate);
  if (rhr !== null && rhr > 0) parts.push("RHR " + Math.round(rhr) + " bpm");
  const hrv = num(d.lastNightAvg ?? d.hrvLastNightAvg);
  if (hrv !== null && hrv > 0) parts.push("HRV " + Math.round(hrv) + " ms");
  const battery = num(d.bodyBatteryMostRecentValue ?? d.bodyBatteryHighestValue ?? d.maxBodyBattery);
  if (battery !== null && battery > 0) parts.push("Body Battery " + Math.round(battery));
  const kcal = num(d.totalKilocalories ?? d.calories);
  if (kcal !== null && kcal > 0) parts.push(Math.round(kcal) + " kcal");
  if (!parts.length) return null;
  const loggedAt = new Date(date + "T12:00:00Z");
  return {
    kind: "recovery",
    note: parts.join(" · "),
    loggedAt: loggedAt.toISOString(),
    sourceId: "garmin:day:" + date
  };
}

export function garminActivityMetrics(a) {
  if (!a) return null;
  const when = parseDate(a.startTimeGMT) || parseDate(a.startTimeLocal);
  if (!when) return null;
  const metrics = {
    avgHr: num(a.averageHR),
    distanceM: num(a.distance),
    activeCalories: num(a.calories)
  };
  if (metrics.avgHr === null && metrics.distanceM === null && metrics.activeCalories === null) return null;
  return { day: when.toISOString().slice(0, 10), metrics: metrics };
}

export function garminSleepMetrics(s) {
  if (!s) return null;
  const day = s.calendarDate || s.sleepDate || String(s.startTimeLocal || "").slice(0, 10);
  const secs = num(s.sleepTimeSeconds ?? s.totalSleepSeconds ?? s.sleepDurationSeconds);
  if (!day || secs === null) return null;
  const deep = num(s.deepSleepSeconds);
  const rem = num(s.remSleepSeconds);
  const awake = num(s.awakeSleepSeconds ?? s.awakeTimeSeconds);
  return {
    day: day,
    metrics: {
      sleepHours: secs / 3600,
      sleepDeepHours: deep !== null ? deep / 3600 : null,
      sleepRemHours: rem !== null ? rem / 3600 : null,
      sleepAwakeHours: awake !== null ? awake / 3600 : null,
      sleepHasStages: deep !== null || rem !== null
    }
  };
}

export function garminDayMetrics(d) {
  if (!d) return null;
  const day = d.calendarDate || d.date || String(d.startTimeLocal || "").slice(0, 10);
  if (!day) return null;
  const metrics = {
    steps: num(d.totalSteps ?? d.steps),
    activeCalories: num(d.activeKilocalories ?? d.activeCalories ?? d.activeCaloriesKcal),
    distanceM: num(d.totalDistanceMeters ?? d.totalDistanceM ?? d.distanceMeters),
    restingHr: num(d.restingHeartRate),
    hrvMs: num(d.lastNightAvg ?? d.hrvLastNightAvg ?? d.avgOvernightHrv ?? d.hrvValue),
    respRate: num(d.avgRespirationValue ?? d.avgRespirationRate ?? d.respirationRate),
    bloodOxygen: num(d.averageSpO2Value ?? d.avgSpO2 ?? d.latestSpO2Value),
    avgHr: num(d.averageHeartRate ?? d.avgHeartRate)
  };
  const hasAny = Object.keys(metrics).some(function (key) {
    return metrics[key] !== null;
  });
  return hasAny ? { day: day, metrics: metrics } : null;
}

function asList(data, keys) {
  if (Array.isArray(data)) return data;
  if (!data || typeof data !== "object") return [];
  for (const key of keys) {
    if (Array.isArray(data[key])) return data[key];
  }
  return [];
}

async function garminFetchToken(userId, conn) {
  const sql = getSql();
  if (
    conn.access_token &&
    conn.token_expires_at &&
    new Date(conn.token_expires_at).getTime() > Date.now() + 60000
  ) {
    return conn;
  }
  const got = await garminToken(conn.api_key || "");
  if (!got) throw new Error("garmin_key_invalid");
  const rows = await sql`update connections
    set access_token = ${got.token},
        token_expires_at = ${new Date(got.expiresAt).toISOString()}::timestamptz,
        updated_at = now()
    where user_id = ${userId} and provider = 'garmin'
    returning *`;
  if (!rows[0]) throw new Error("garmin_connection_missing");
  return rows[0];
}

async function garminGet(userId, conn, path) {
  let current = await garminFetchToken(userId, conn);
  const call = function (c) {
    return fetch(GARMIN_API + path, {
      headers: { Authorization: "Bearer " + c.access_token, Accept: "*/*" }
    });
  };
  let res = await call(current);
  if (res.status === 401) {
    // A token can be revoked early; get a fresh one from the key and retry once.
    const sql = getSql();
    await sql`update connections set token_expires_at = now() - interval '1 minute'
      where user_id = ${userId} and provider = 'garmin'`;
    current = await garminFetchToken(userId, current);
    res = await call(current);
  }
  if (res.status === 204) return null;
  if (!res.ok) throw new Error("garmin_http_" + res.status);
  const text = await res.text();
  if (!text.trim()) return null;
  try {
    return JSON.parse(text);
  } catch (e) {
    return null;
  }
}

export async function syncGarmin(userId, conn) {
  const sql = getSql();
  const errors = [];
  let imported = 0;
  const start = isoDay(-7);
  const end = isoDay(0);
  try {
    // Workouts
    try {
      const data = await garminGet(
        userId,
        conn,
        "/activitylist-service/activities/search/activities?start=0&limit=20"
      );
      for (const raw of asList(data, ["activityList", "activities", "data"])) {
        const item = mapGarminActivity(raw);
        if (item) {
          await upsertImported(sql, userId, "garmin", item);
          imported++;
        }
        const gm = garminActivityMetrics(raw);
        if (gm) await saveMetrics(sql, userId, "garmin", gm.day, gm.metrics);
      }
    } catch (e) {
      errors.push("activities");
    }
    // Sleep summaries (last 7 days)
    try {
      const data = await garminGet(
        userId,
        conn,
        "/sleep-service/sleep/dailySleepSummariesByDate?startDate=" + start + "&endDate=" + end
      );
      for (const raw of asList(data, ["sleepSummaries", "sleeps", "data"])) {
        const item = mapGarminSleep(raw);
        if (item) {
          await upsertImported(sql, userId, "garmin", item);
          imported++;
        }
        const gm = garminSleepMetrics(raw);
        if (gm) await saveMetrics(sql, userId, "garmin", gm.day, gm.metrics);
      }
    } catch (e) {
      errors.push("sleep");
    }
    // Daily summaries (last 7 days)
    try {
      const data = await garminGet(
        userId,
        conn,
        "/usersummary-service/v2/dailysummaries?startDate=" + start + "&endDate=" + end
      );
      for (const raw of asList(data, ["data", "summaries", "dailySummaries"])) {
        const item = mapGarminDay(raw);
        if (item) {
          await upsertImported(sql, userId, "garmin", item);
          imported++;
        }
        const gm = garminDayMetrics(raw);
        if (gm) await saveMetrics(sql, userId, "garmin", gm.day, gm.metrics);
      }
    } catch (e) {
      errors.push("daily");
    }
    if (errors.length === 3 && imported === 0) {
      throw new Error("garmin_sync_failed");
    }
    await markSync(sql, userId, "garmin", null);
    return { imported: imported, partial: errors.length > 0 };
  } catch (err) {
    await markSync(sql, userId, "garmin", err && err.message ? err.message : "sync_failed");
    throw err;
  }
}
