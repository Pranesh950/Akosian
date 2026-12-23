export function json(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body));
}

export function redirect(res, location, status = 302) {
  res.statusCode = status;
  res.setHeader("Location", location);
  res.setHeader("Cache-Control", "no-store");
  res.end();
}

export function parseCookies(req) {
  const header = req.headers && req.headers.cookie ? req.headers.cookie : "";
  const out = {};
  header.split(";").forEach(function (part) {
    const i = part.indexOf("=");
    if (i === -1) return;
    const key = part.slice(0, i).trim();
    if (!key) return;
    const value = part.slice(i + 1).trim();
    try {
      out[key] = decodeURIComponent(value);
    } catch (e) {
      out[key] = value;
    }
  });
  return out;
}

export function serializeCookie(name, value, opts) {
  const o = opts || {};
  let str = name + "=" + encodeURIComponent(value);
  if (o.maxAge != null) str += "; Max-Age=" + Math.floor(o.maxAge);
  str += "; Path=" + (o.path || "/");
  if (o.httpOnly !== false) str += "; HttpOnly";
  if (o.secure !== false) str += "; Secure";
  str += "; SameSite=" + (o.sameSite || "Lax");
  return str;
}

export function appendCookie(res, cookie) {
  const prev = res.getHeader("Set-Cookie");
  const list = prev ? (Array.isArray(prev) ? prev : [String(prev)]) : [];
  list.push(cookie);
  res.setHeader("Set-Cookie", list);
}

export function originOf(req) {
  const fromEnv = (process.env.APP_ORIGIN || "").trim().replace(/\/+$/, "");
  if (fromEnv) return fromEnv;
  const headers = req.headers || {};
  const proto = String(headers["x-forwarded-proto"] || "https").split(",")[0].trim();
  const host = String(headers["x-forwarded-host"] || headers.host || "").split(",")[0].trim();
  return proto + "://" + host;
}
