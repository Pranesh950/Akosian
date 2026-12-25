// Journal habit rules, copied from the Akosian phone app:
// src/services/journal.ts, src/services/habitAutofill.ts and app/(tabs)/journal.tsx.
import { num } from "./store.js";

export const HABIT_LIBRARY = [
  {"id": "sugar", "label": "No added sugar", "emoji": "🍬", "category": "daytime", "type": "binary"},
  {"id": "keto", "label": "Keto diet", "emoji": "🥑", "category": "daytime", "type": "binary"},
  {"id": "low_carbs", "label": "Low carbs", "emoji": "🥖", "category": "daytime", "type": "binary"},
  {"id": "intermittent_fast", "label": "Intermittent fast", "emoji": "⏰", "category": "daytime", "type": "binary"},
  {"id": "protein_goal", "label": "Protein servings", "emoji": "🥩", "category": "daytime", "type": "counter", "target": 4},
  {"id": "veggies", "label": "Veggie servings", "emoji": "🥬", "category": "daytime", "type": "counter", "target": 5},
  {"id": "no_processed", "label": "No processed food", "emoji": "🥗", "category": "daytime", "type": "binary"},
  {"id": "home_cooked", "label": "Home cooked meal", "emoji": "🍳", "category": "daytime", "type": "binary"},
  {"id": "water_goal", "label": "Glasses of water", "emoji": "💧", "category": "daytime", "type": "counter", "target": 8},
  {"id": "vitamins", "label": "Took vitamins", "emoji": "💊", "category": "daytime", "type": "binary"},
  {"id": "walk", "label": "Walks", "emoji": "🚶", "category": "daytime", "type": "counter", "target": 1},
  {"id": "gym", "label": "Gym / workout", "emoji": "🏋️", "category": "daytime", "type": "binary"},
  {"id": "stretch", "label": "Stretching / yoga", "emoji": "🧘", "category": "daytime", "type": "binary"},
  {"id": "sunlight", "label": "Morning sunlight", "emoji": "☀️", "category": "daytime", "type": "binary"},
  {"id": "meditate", "label": "Meditation", "emoji": "🧠", "category": "daytime", "type": "binary"},
  {"id": "journal", "label": "Journaling", "emoji": "📓", "category": "daytime", "type": "binary"},
  {"id": "read_book", "label": "Reading", "emoji": "📖", "category": "daytime", "type": "measure", "unit": "min", "step": 5, "decimals": 0},
  {"id": "social", "label": "Talked to friends/family", "emoji": "💬", "category": "daytime", "type": "binary"},
  {"id": "weight_kg", "label": "Daily weight", "emoji": "⚖️", "category": "daytime", "type": "measure", "unit": "kg", "step": 0.1, "decimals": 1, "healthSource": "weight"},
  {"id": "waist_cm", "label": "Waist", "emoji": "📏", "category": "daytime", "type": "measure", "unit": "cm", "step": 1, "decimals": 0},
  {"id": "meal_prep", "label": "Meal prep", "emoji": "🥡", "category": "daytime", "type": "binary"},
  {"id": "slow_meal", "label": "Slow meal (20+ min)", "emoji": "🍽️", "category": "daytime", "type": "binary"},
  {"id": "protein_breakfast", "label": "Protein breakfast", "emoji": "🥚", "category": "daytime", "type": "binary"},
  {"id": "no_screens_meals", "label": "No screens at meals", "emoji": "📵", "category": "daytime", "type": "binary"},
  {"id": "morning_routine", "label": "Morning routine", "emoji": "🌅", "category": "daytime", "type": "binary"},
  {"id": "sugar_free_drinks", "label": "No sugary drinks", "emoji": "🧃", "category": "daytime", "type": "binary"},
  {"id": "gratitude", "label": "Gratitude", "emoji": "🙏", "category": "daytime", "type": "binary"},
  {"id": "no_phone_first_hour", "label": "No phone first hour", "emoji": "🌤️", "category": "daytime", "type": "binary"},
  {"id": "stress_checkin", "label": "Stress check-in", "emoji": "🧭", "category": "daytime", "type": "binary"},
  {"id": "sleep_hours", "label": "Sleep (hours)", "emoji": "😴", "category": "daytime", "type": "measure", "unit": "h", "step": 0.5, "decimals": 1},
  {"id": "food_log", "label": "Logged my meals", "emoji": "🧾", "category": "daytime", "type": "binary"},
  {"id": "run_km", "label": "Run distance", "emoji": "🏃", "category": "daytime", "type": "measure", "unit": "km", "step": 1, "decimals": 1, "healthSource": "run_distance"},
  {"id": "zone2", "label": "Zone 2 session", "emoji": "🚴", "category": "daytime", "type": "binary"},
  {"id": "rehab", "label": "Rehab exercises", "emoji": "🩹", "category": "daytime", "type": "binary"},
  {"id": "breathwork", "label": "Breathwork", "emoji": "🌬️", "category": "daytime", "type": "binary"},
  {"id": "fiber_goal", "label": "Fiber servings", "emoji": "🌾", "category": "daytime", "type": "counter", "target": 5},
  {"id": "oily_fish", "label": "Omega-3s", "emoji": "🐟", "category": "daytime", "type": "binary"},
  {"id": "fermented", "label": "Fermented food", "emoji": "🥣", "category": "daytime", "type": "binary"},
  {"id": "nuts", "label": "Handful of nuts", "emoji": "🥜", "category": "daytime", "type": "binary"},
  {"id": "fruit", "label": "Fruit servings", "emoji": "🍎", "category": "daytime", "type": "counter", "target": 2},
  {"id": "green_tea", "label": "Green tea (1 cup)", "emoji": "🍵", "category": "daytime", "type": "binary"},
  {"id": "water_before_coffee", "label": "Water before coffee", "emoji": "💦", "category": "daytime", "type": "binary"},
  {"id": "salad_first", "label": "Salad or soup first", "emoji": "🥗", "category": "daytime", "type": "binary"},
  {"id": "make_bed", "label": "Made my bed", "emoji": "🛏️", "category": "daytime", "type": "binary"},
  {"id": "stairs", "label": "Took the stairs", "emoji": "🪜", "category": "daytime", "type": "binary"},
  {"id": "stand_breaks", "label": "Hourly stand break", "emoji": "🧍", "category": "daytime", "type": "binary"},
  {"id": "pushup_sets", "label": "Push-up sets", "emoji": "💪", "category": "daytime", "type": "counter", "target": 3},
  {"id": "squat_sets", "label": "Squat sets", "emoji": "🦵", "category": "daytime", "type": "counter", "target": 3},
  {"id": "plank_hold", "label": "Plank hold", "emoji": "🧱", "category": "daytime", "type": "binary"},
  {"id": "cold_shower", "label": "Cold shower", "emoji": "🚿", "category": "daytime", "type": "binary"},
  {"id": "sunscreen", "label": "Applied SPF", "emoji": "🧴", "category": "daytime", "type": "binary"},
  {"id": "floss", "label": "Flossed", "emoji": "🦷", "category": "daytime", "type": "binary"},
  {"id": "tongue_scrape", "label": "Tongue scrape", "emoji": "👅", "category": "daytime", "type": "binary"},
  {"id": "creatine", "label": "Creatine", "emoji": "🧪", "category": "daytime", "type": "binary"},
  {"id": "legs_up", "label": "Legs up the wall", "emoji": "🦶", "category": "daytime", "type": "binary"},
  {"id": "to_do_list", "label": "Made a to-do list", "emoji": "✅", "category": "daytime", "type": "binary"},
  {"id": "device_bed", "label": "No devices in bed", "emoji": "📱", "category": "nighttime", "type": "binary"},
  {"id": "early_bed", "label": "Bed before 10pm", "emoji": "🌙", "category": "nighttime", "type": "binary"},
  {"id": "no_late_food", "label": "No food after 8pm", "emoji": "🚫", "category": "nighttime", "type": "binary"},
  {"id": "sleep_routine", "label": "Night routine", "emoji": "🛁", "category": "nighttime", "type": "binary"},
  {"id": "no_caffeine_pm", "label": "No caffeine after 2pm", "emoji": "☕", "category": "nighttime", "type": "binary"},
  {"id": "blue_blockers", "label": "Blue blockers", "emoji": "👓", "category": "nighttime", "type": "binary"},
  {"id": "cool_room", "label": "Cool bedroom", "emoji": "❄️", "category": "nighttime", "type": "binary"},
  {"id": "digital_sunset", "label": "Digital sunset", "emoji": "🌇", "category": "nighttime", "type": "binary"},
  {"id": "consistent_wake", "label": "Consistent wake time", "emoji": "⏰", "category": "nighttime", "type": "binary"},
  {"id": "no_snooze", "label": "No snooze", "emoji": "🔕", "category": "nighttime", "type": "binary"},
  {"id": "brain_dump", "label": "Brain dump before bed", "emoji": "📝", "category": "nighttime", "type": "binary"},
  {"id": "consist_bedtime", "label": "Same bedtime (±30 min)", "emoji": "🛌", "category": "nighttime", "type": "binary"},
  {"id": "evening_walk", "label": "Evening walk", "emoji": "🌆", "category": "nighttime", "type": "binary"},
  {"id": "dim_lights", "label": "Dimmed lights in evening", "emoji": "🕯️", "category": "nighttime", "type": "binary"},
  {"id": "white_noise", "label": "White noise", "emoji": "🔉", "category": "nighttime", "type": "binary"},
  {"id": "sleep_mask", "label": "Sleep mask", "emoji": "🕶️", "category": "nighttime", "type": "binary"},
  {"id": "wash_face", "label": "Washed face before bed", "emoji": "🧼", "category": "nighttime", "type": "binary"},
  {"id": "epsom_bath", "label": "Epsom salt bath", "emoji": "🛀", "category": "nighttime", "type": "binary"},
  {"id": "tidied_room", "label": "Tidied room", "emoji": "🧺", "category": "nighttime", "type": "binary"},
  {"id": "prep_tomorrow", "label": "Prepped for tomorrow", "emoji": "🎒", "category": "nighttime", "type": "binary"}
];

export const DEFAULT_HABIT_IDS = ["water_goal", "veggies", "walk", "sunlight", "meditate"];
export const MAX_CUSTOM_HABITS = 25;
export const MAX_CUSTOM_LABEL_LENGTH = 40;
export const CUSTOM_EMOJIS = [
  "⭐", "🎯", "💧", "🏋️", "📖", "🧘", "🚶", "🥗",
  "🍎", "🥩", "💊", "☀️", "🌙", "📵", "🙏", "✍️",
  "🎨", "🎵", "📞", "🧹", "🐕", "🌿", "💰", "🧠",
  "😴", "🚭", "🍬", "💻", "🧺", "🏃", "🚴", "🧼"
];

const BY_ID = {};
HABIT_LIBRARY.forEach(function (h) {
  BY_ID[h.id] = h;
});

export function findHabit(id, customs) {
  if (typeof id === "string" && id.indexOf("custom_") === 0 && Array.isArray(customs)) {
    const custom = customs.find(function (h) {
      return h.id === id;
    });
    if (custom) return custom;
  }
  if (BY_ID[id]) return BY_ID[id];
  if (Array.isArray(customs)) {
    return (
      customs.find(function (h) {
        return h.id === id;
      }) || null
    );
  }
  return null;
}

export function publicHabit(h) {
  const out = {
    id: h.id,
    label: h.label,
    emoji: h.emoji,
    category: h.category,
    type: h.type
  };
  if (h.target !== undefined) out.target = h.target;
  if (h.unit !== undefined) out.unit = h.unit;
  if (h.decimals !== undefined) out.decimals = h.decimals;
  if (h.step !== undefined) out.step = h.step;
  if (typeof h.id === "string" && h.id.indexOf("custom_") === 0) out.custom = true;
  return out;
}

// ---- Dates ----

const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function parseDayKey(value) {
  const m = DAY_RE.exec(String(value || ""));
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return m[0];
}

function dayMs(day) {
  const m = DAY_RE.exec(day);
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

export function addDays(day, count) {
  return new Date(dayMs(day) + count * 86400000).toISOString().slice(0, 10);
}

// Client timezone offset in minutes ahead of UTC (e.g. IST = 330).
export function clampTz(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.max(-840, Math.min(840, Math.round(n)));
}

// UTC instant of local midnight for a day in a timezone tz minutes ahead of UTC.
export function dayStartUtc(day, tz) {
  return new Date(dayMs(day) - tz * 60000).toISOString();
}

export function localDayOfIso(iso, tz) {
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return null;
  return new Date(t + tz * 60000).toISOString().slice(0, 10);
}

// ---- Auto-fill from data already logged elsewhere in the app ----

export function defaultLog(day) {
  return {
    date: day,
    formatVersion: 2,
    completed: {},
    counters: {},
    hydration: 0,
    mood: null,
    note: ""
  };
}

export function parseJsonObject(value) {
  if (value && typeof value === "object") return value;
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (e) {
      return {};
    }
  }
  return {};
}

function firstKm(note) {
  const m = /(\d+(?:\.\d+)?)\s*km\b/i.exec(note);
  if (!m) return 0;
  const v = Number(m[1]);
  return Number.isFinite(v) && v > 0 ? v : 0;
}

function parseDurationMin(note) {
  const hm = /(\d+)\s*h\b(?:\s*(\d+)\s*m(?:in)?\b)?/i.exec(note);
  if (hm) return Number(hm[1]) * 60 + (hm[2] ? Number(hm[2]) : 0);
  const mm = /(\d+)\s*m(?:in)?\b/i.exec(note);
  return mm ? Number(mm[1]) : null;
}

function parseAvgHr(note) {
  const m = /avg\s*hr\s*(\d+)/i.exec(note) || /average\s*heart\s*rate\s*(\d+)/i.exec(note);
  return m ? Number(m[1]) : null;
}

// A workout counts as Zone 2 when it lasts 20+ minutes and its average heart
// rate sits in the aerobic band (or no heart rate was logged).
function looksZone2(note) {
  const duration = parseDurationMin(note);
  if (duration === null || duration < 20) return false;
  const hr = parseAvgHr(note);
  if (hr === null) return true;
  return hr >= 90 && hr <= 155;
}

/**
 * Derives habit values from logged data for a day. Keys absent from the
 * result mean "no data" and stay blank, like the phone app.
 * ctx: { entriesByDay: Map(day -> [{kind, note}]), metricsByDay: Map(day -> {sleepHours}), weightKg }
 */
export function deriveForDay(day, ctx) {
  const counters = {};
  const completed = {};
  const dayEntries = (ctx.entriesByDay && ctx.entriesByDay.get(day)) || [];

  if (
    dayEntries.some(function (e) {
      return e.kind === "food";
    })
  ) {
    completed.food_log = true;
  }

  const workouts = dayEntries.filter(function (e) {
    return e.kind === "workout";
  });
  if (workouts.length) {
    completed.gym = true;
    let runKm = 0;
    let hasRun = false;
    workouts.forEach(function (w) {
      const note = String(w.note || "");
      if (/run|jog/i.test(note)) {
        hasRun = true;
        runKm += firstKm(note);
      }
      if (/walk|hik/i.test(note)) counters.walk = 1;
      if (/yoga|pilates|stretch|mobility/i.test(note)) completed.stretch = true;
      if (looksZone2(note)) completed.zone2 = true;
    });
    if (hasRun && runKm > 0) counters.run_km = Math.round(runKm * 10) / 10;
  }

  const m = ctx.metricsByDay && ctx.metricsByDay.get(day);
  if (m && m.sleepHours !== null && m.sleepHours > 0) {
    counters.sleep_hours = Math.round(m.sleepHours * 10) / 10;
  }

  const weight = num(ctx.weightKg);
  if (weight !== null && weight > 0) counters.weight_kg = Math.round(weight * 10) / 10;

  return { counters: counters, completed: completed };
}

/**
 * Applies derived values to a day's habit log. Only blank habits, or habits
 * whose value still equals the last auto-filled one, are touched. A value
 * the user entered by hand always wins. Mirrors applyHabitAutofill in the
 * phone app.
 */
export function applyAutofill(log, derived, snapshot) {
  const done = Object.assign({}, log.completed || {});
  const cnt = Object.assign({}, log.counters || {});
  const prevSnap = snapshot && typeof snapshot === "object" ? snapshot : {};
  const dCount = Object.assign({}, (derived && derived.counters) || {});
  const dDone = Object.assign({}, (derived && derived.completed) || {});

  // Hydration lives on the same log, so the water counter can mirror it.
  const hydration = num(log.hydration);
  if (hydration !== null && hydration > 0) dCount.water_goal = Math.round(hydration);

  const nextSnap = Object.assign({}, dCount, dDone);
  const auto = {};
  let changed = false;

  function applyCounter(id) {
    const fresh = dCount[id];
    const prev = prevSnap[id];
    const current = cnt[id] || 0;
    // A blank counter is auto-filled. A counter the user set to zero stays zero.
    const stillAuto = current === 0 ? prev === undefined : current === prev;
    if (stillAuto) {
      if (fresh != null && fresh > 0) {
        if (current !== fresh) {
          cnt[id] = fresh;
          changed = true;
        }
        auto[id] = true;
      } else if (current !== 0) {
        delete cnt[id];
        changed = true;
      }
    } else if (fresh != null && current === fresh) {
      auto[id] = true;
    }
  }

  function applyBinary(id) {
    const fresh = dDone[id];
    const prev = prevSnap[id];
    const current = done[id];
    const stillAuto = current === undefined || current === prev;
    if (stillAuto) {
      if (fresh === true) {
        if (current !== true) {
          done[id] = true;
          changed = true;
        }
        auto[id] = true;
      } else if (current !== undefined) {
        delete done[id];
        changed = true;
      }
    } else if (fresh === true && current === true) {
      auto[id] = true;
    }
  }

  Object.keys(dCount).forEach(applyCounter);
  Object.keys(prevSnap).forEach(function (id) {
    if (typeof prevSnap[id] === "number" && !(id in dCount)) applyCounter(id);
  });
  Object.keys(dDone).forEach(applyBinary);
  Object.keys(prevSnap).forEach(function (id) {
    if (typeof prevSnap[id] === "boolean" && !(id in dDone)) applyBinary(id);
  });

  const nextLog = Object.assign({}, log, { completed: done, counters: cnt });
  const snapChanged = JSON.stringify(nextSnap) !== JSON.stringify(prevSnap);
  return { log: nextLog, auto: auto, snapshot: nextSnap, changed: changed, snapChanged: snapChanged };
}

// ---- Completion score ----

export function scoreLog(log, habits) {
  if (!habits || !habits.length) return 0;
  let total = 0;
  habits.forEach(function (habit) {
    if (habit.type === "counter") {
      const value = (log && log.counters && log.counters[habit.id]) || 0;
      const target = habit.target || 1;
      total += Math.min(Math.max(value / target, 0), 1);
    } else if (habit.type === "measure") {
      total += ((log && log.counters && log.counters[habit.id]) || 0) > 0 ? 1 : 0;
    } else {
      total += log && log.completed && log.completed[habit.id] === true ? 1 : 0;
    }
  });
  return total / habits.length;
}

export function habitDone(log, habit) {
  if (!log || !habit) return false;
  if (habit.type === "counter") {
    const value = (log.counters && log.counters[habit.id]) || 0;
    return value >= (habit.target || 1);
  }
  if (habit.type === "measure") return ((log.counters && log.counters[habit.id]) || 0) > 0;
  return Boolean(log.completed && log.completed[habit.id] === true);
}

// ---- Custom habits ----

export function sanitizeCustom(input, id) {
  const r = input && typeof input === "object" ? input : {};
  const label = typeof r.label === "string" ? r.label.trim().slice(0, MAX_CUSTOM_LABEL_LENGTH) : "";
  if (!label) return { error: "empty_label" };
  const category = r.category === "nighttime" || r.category === "daytime" ? r.category : null;
  if (!category) return { error: "bad_category" };
  const type = r.type === "binary" || r.type === "counter" || r.type === "measure" ? r.type : null;
  if (!type) return { error: "bad_type" };
  const emoji =
    typeof r.emoji === "string" && r.emoji ? Array.from(r.emoji).slice(0, 2).join("") : "⭐";
  const habit = { id: id || r.id, label: label, emoji: emoji, category: category, type: type };
  if (type === "counter") {
    const target = Math.round(Number(r.target));
    habit.target = Number.isFinite(target) ? Math.min(99, Math.max(1, target)) : 1;
  }
  if (type === "measure") {
    habit.unit = typeof r.unit === "string" ? r.unit.trim().slice(0, 8) : "";
    habit.decimals = 0;
    habit.step = 1;
  }
  return { habit: habit };
}

export function customFromRow(row) {
  if (!row || typeof row.habit_id !== "string" || row.habit_id.indexOf("custom_") !== 0) return null;
  const res = sanitizeCustom(
    {
      label: row.label,
      emoji: row.emoji,
      category: row.category,
      type: row.type,
      target: row.target,
      unit: row.unit
    },
    row.habit_id
  );
  return res.habit || null;
}

export function newCustomId() {
  return "custom_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
}
