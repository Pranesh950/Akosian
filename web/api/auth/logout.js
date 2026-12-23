import { endSession } from "../../lib/auth.js";
import { json } from "../../lib/http.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return json(res, 405, { error: "method_not_allowed" });
  await endSession(req, res);
  return json(res, 200, { ok: true });
}
