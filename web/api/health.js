import { getSql, hasDb } from "../lib/db.js";
import { googleConfigured } from "../lib/auth.js";
import { whoopConfigured } from "../lib/whoop.js";
import { json } from "../lib/http.js";

export default async function handler(req, res) {
  const out = {
    ok: true,
    service: "akosian-web",
    time: new Date().toISOString(),
    db: false,
    googleAuth: googleConfigured(),
    whoopAuth: whoopConfigured()
  };

  if (hasDb()) {
    try {
      await getSql()`select 1 as ok`;
      out.db = true;
    } catch (e) {
      out.ok = false;
      out.error = "db_unreachable";
    }
  } else {
    out.ok = false;
    out.error = "db_not_configured";
  }

  return json(res, out.ok ? 200 : 503, out);
}
