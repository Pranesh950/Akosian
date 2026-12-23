import { currentUser } from "../lib/auth.js";
import { ensureSchema, getSql, hasDb } from "../lib/db.js";
import { json } from "../lib/http.js";

// Same limits as the phone app (src/services/profile.ts).
const SEXES = ["female", "male", "unspecified"];
const AGE_MIN = 18;
const AGE_MAX = 100;
const HEIGHT_MIN = 120;
const HEIGHT_MAX = 230;
const WEIGHT_MIN = 30;
const WEIGHT_MAX = 300;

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

function round1(n) {
  return Math.round(n * 10) / 10;
}

function emptyProfile() {
  return {
    age: null,
    biologicalSex: "unspecified",
    heightCm: null,
    weightKg: null,
    bmi: null,
    updatedAt: null
  };
}

function rowOut(row) {
  if (!row) return emptyProfile();
  const age = row.age == null ? null : Number(row.age);
  const heightCm = row.height_cm == null ? null : round1(Number(row.height_cm));
  const weightKg = row.weight_kg == null ? null : round1(Number(row.weight_kg));
  const biologicalSex = SEXES.includes(row.biological_sex) ? row.biological_sex : "unspecified";
  let bmi = null;
  if (weightKg != null && heightCm != null && weightKg > 0 && heightCm > 0) {
    const value = weightKg / Math.pow(heightCm / 100, 2);
    if (Number.isFinite(value)) bmi = round1(value);
  }
  return { age, biologicalSex, heightCm, weightKg, bmi, updatedAt: row.updated_at || null };
}

export default async function handler(req, res) {
  if (!hasDb()) return json(res, 503, { error: "db_not_configured" });

  try {
    await ensureSchema();
    const user = await currentUser(req);
    if (!user) return json(res, 401, { error: "unauthorized" });
    const sql = getSql();

    if (req.method === "GET") {
      const rows = await sql`select age, biological_sex, height_cm, weight_kg, updated_at
        from profiles where user_id = ${user.id}`;
      return json(res, 200, { profile: rowOut(rows[0]) });
    }

    if (req.method === "POST" || req.method === "PUT") {
      const body = readBody(req);

      let age = null;
      if (body.age !== "" && body.age != null) {
        age = Number(body.age);
        if (!Number.isInteger(age) || age < AGE_MIN || age > AGE_MAX) {
          return json(res, 400, { error: "bad_age" });
        }
      }

      const sex = String(body.biologicalSex || "unspecified").toLowerCase().trim();
      if (!SEXES.includes(sex)) return json(res, 400, { error: "bad_sex" });

      let heightCm = null;
      if (body.heightCm !== "" && body.heightCm != null) {
        heightCm = round1(Number(body.heightCm));
        if (!Number.isFinite(heightCm) || heightCm < HEIGHT_MIN || heightCm > HEIGHT_MAX) {
          return json(res, 400, { error: "bad_height" });
        }
      }

      let weightKg = null;
      if (body.weightKg !== "" && body.weightKg != null) {
        weightKg = round1(Number(body.weightKg));
        if (!Number.isFinite(weightKg) || weightKg < WEIGHT_MIN || weightKg > WEIGHT_MAX) {
          return json(res, 400, { error: "bad_weight" });
        }
      }

      const rows = await sql`insert into profiles (user_id, age, biological_sex, height_cm, weight_kg)
        values (${user.id}, ${age}, ${sex}, ${heightCm}, ${weightKg})
        on conflict (user_id) do update set
          age = excluded.age,
          biological_sex = excluded.biological_sex,
          height_cm = excluded.height_cm,
          weight_kg = excluded.weight_kg,
          updated_at = now()
        returning age, biological_sex, height_cm, weight_kg, updated_at`;
      return json(res, 200, { profile: rowOut(rows[0]) });
    }

    return json(res, 405, { error: "method_not_allowed" });
  } catch (e) {
    return json(res, 500, { error: "server_error" });
  }
}
