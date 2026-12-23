// Overview dashboard logic, copied from the Akosian phone app Home tab.
// Score formulas match src/services/health.ts (computeSleepScore, computeStrainScore).
import { num } from "./store.js";

function sleepDurationScore(hours) {
  const factor =
    hours <= 0
      ? 0.05
      : hours < 4
        ? 0.05 + (hours / 4) * 0.25
        : hours < 5
          ? 0.3 + (hours - 4) * 0.15
          : hours < 6
            ? 0.45 + (hours - 5) * 0.2
            : hours < 7
              ? 0.65 + (hours - 6) * 0.2
              : hours < 8
                ? 0.85 + (hours - 7) * 0.15
                : hours < 9
                  ? 1 - (hours - 8) * 0.15
                  : hours < 10
                    ? 0.85 - (hours - 9) * 0.25
                    : hours < 12
                      ? 0.6 - (hours - 10) * 0.1
                      : 0.35;
  return 40 * factor;
}

function sleepScoreDurationOnly(sleepHours) {
  if (!sleepHours || sleepHours <= 0) return 0;
  return Math.min(85, Math.round(sleepDurationScore(sleepHours) * 2 + 5));
}

function sleepFragmentationScore(awakePct) {
  if (awakePct <= 0.03) return 20;
  if (awakePct <= 0.08) return 17;
  if (awakePct <= 0.12) return 14;
  if (awakePct <= 0.18) return 10;
  if (awakePct <= 0.25) return 7;
  return 4;
}

function sleepDeepScore(deepPct) {
  if (deepPct <= 0.02) return 5;
  if (deepPct < 0.05) return 9;
  if (deepPct < 0.08) return 13;
  if (deepPct < 0.13) return 17;
  if (deepPct <= 0.23) return 20;
  if (deepPct <= 0.3) return 17;
  if (deepPct <= 0.4) return 14;
  return 12;
}

function sleepRemScore(remPct) {
  if (remPct <= 0.03) return 4;
  if (remPct < 0.08) return 6;
  if (remPct < 0.13) return 9;
  if (remPct < 0.18) return 12;
  if (remPct <= 0.25) return 15;
  if (remPct <= 0.32) return 13;
  return 11;
}

function sleepLightScore(asleepHours, deepHours, remHours) {
  if (asleepHours <= 0) return 0;
  const lightPct = Math.max(0, (asleepHours - deepHours - remHours) / asleepHours);
  if (lightPct >= 0.35 && lightPct <= 0.7) return 5;
  if (lightPct >= 0.25 && lightPct <= 0.8) return 3;
  return 1;
}

export function sleepScore(m) {
  const sleepHours = num(m && m.sleepHours);
  if (!sleepHours || sleepHours <= 0) return 0;
  if (!m.sleepHasStages) return sleepScoreDurationOnly(sleepHours);
  const asleep = sleepHours;
  const awake = num(m.sleepAwakeHours) || 0;
  const deep = num(m.sleepDeepHours) || 0;
  const rem = num(m.sleepRemHours) || 0;
  const nightTotal = asleep + awake;
  const awakePct = nightTotal > 0 ? awake / nightTotal : 0;
  const total =
    sleepDurationScore(asleep) +
    sleepFragmentationScore(awakePct) +
    sleepDeepScore(deep / asleep) +
    sleepRemScore(rem / asleep) +
    sleepLightScore(asleep, deep, rem);
  return Math.max(0, Math.min(100, Math.round(total)));
}

export function strainScore(m) {
  const cal = num(m && m.activeCalories) || 0;
  const steps = num(m && m.steps) || 0;
  const distance = num(m && m.distanceM) || 0;
  const avgHr = num(m && m.avgHr);
  const calScore = Math.min(50, (cal / 600) * 50);
  const stepScore = Math.min(30, (steps / 10000) * 30);
  const hrScore =
    avgHr !== null && avgHr > 100
      ? Math.min(20, (avgHr / 160) * 20)
      : Math.min(20, (distance / 8000) * 20);
  return Math.round(Math.min(100, calScore + stepScore + hrScore));
}

const FIELDS = [
  "steps",
  "activeCalories",
  "distanceM",
  "hrvMs",
  "restingHr",
  "avgHr",
  "sleepHours",
  "sleepDeepHours",
  "sleepRemHours",
  "sleepAwakeHours",
  "sleepHasStages",
  "respRate",
  "bloodOxygen",
  "recovery"
];

const SOURCE_ORDER = ["garmin", "whoop"];

// Merge all sources for one day. Garmin wins when both sources have a value.
export function mergeDay(rows) {
  const sorted = (rows || []).slice().sort(function (a, b) {
    const ia = SOURCE_ORDER.indexOf(a.source);
    const ib = SOURCE_ORDER.indexOf(b.source);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });
  const out = {};
  for (const key of FIELDS) {
    out[key] = null;
    for (const row of sorted) {
      const value = row[key];
      if (value === null || value === undefined || value === "") continue;
      if (key === "sleepHasStages") {
        out[key] = value === true || value === "true";
        break;
      }
      const n = num(value);
      if (n !== null) {
        out[key] = n;
        break;
      }
    }
  }
  return out;
}

export function buildOverview(rows) {
  const byDay = new Map();
  for (const row of rows || []) {
    let day = row && row.day;
    if (!day) continue;
    day = typeof day === "string" ? day.slice(0, 10) : new Date(day).toISOString().slice(0, 10);
    if (!byDay.has(day)) byDay.set(day, []);
    byDay.get(day).push(row);
  }
  const days = Array.from(byDay.keys()).sort().reverse();
  const latest = days[0] || null;
  const today = new Date().toISOString().slice(0, 10);

  if (!latest) {
    return {
      day: null,
      isToday: false,
      sleep: { score: 0, hasData: false },
      strain: { score: 0, hasData: false },
      today: { steps: null, activeCalories: null, distanceM: null },
      vitals: {
        hrvMs: null,
        restingHr: null,
        sleepHours: null,
        respRate: null,
        bloodOxygen: null,
        avgHr: null
      }
    };
  }

  const m = mergeDay(byDay.get(latest));
  const hasSleep = m.sleepHours !== null && m.sleepHours > 0;
  const hasActivity = (m.steps || 0) > 0 || (m.activeCalories || 0) > 0 || (m.distanceM || 0) > 0;

  return {
    day: latest,
    isToday: latest === today,
    sleep: { score: hasSleep ? sleepScore(m) : 0, hasData: hasSleep },
    strain: { score: hasActivity ? strainScore(m) : 0, hasData: hasActivity },
    today: {
      steps: m.steps,
      activeCalories: m.activeCalories,
      distanceM: m.distanceM
    },
    vitals: {
      hrvMs: m.hrvMs,
      restingHr: m.restingHr,
      sleepHours: hasSleep ? m.sleepHours : null,
      respRate: m.respRate,
      bloodOxygen: m.bloodOxygen,
      avgHr: m.avgHr
    }
  };
}
