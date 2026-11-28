const HOUR = 3_600_000;
const hex = (bytes) => Array.from(bytes, (n) => n.toString(16).padStart(2, "0")).join("");

function reply(status, error, headers = {}) {
  return Response.json(error ? { ok: false, error } : { ok: true }, {
    status, headers: { "Cache-Control": "no-store", ...headers },
  });
}

async function readJson(request) {
  if (!request.body) throw new SyntaxError();
  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let length = 0;
  let body = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > 32 * 1024) {
        await reader.cancel();
        throw new RangeError();
      }
      body += decoder.decode(value, { stream: true });
    }
    return JSON.parse(body + decoder.decode());
  } finally {
    reader.releaseLock();
  }
}

export async function handleContact(request, env) {
  if (request.method !== "POST") return reply(405, "method_not_allowed", { Allow: "POST" });
  const origin = request.headers.get("Origin");
  if (origin && origin !== new URL(request.url).origin) return reply(403, "invalid_origin");
  if (request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return reply(415, "expected_json");
  }
  let input;
  try {
    input = await readJson(request);
  } catch (error) {
    return error instanceof RangeError ? reply(413, "message_too_large") : reply(400, "invalid_json");
  }
  const text = (key) => typeof input?.[key] === "string" ? input[key].trim() : "";
  const email = text("email");
  const message = text("message");
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email) || !message || message.length > 5000) {
    return reply(400, "invalid_contact_fields");
  }
  if (!env.DB) return reply(503, "contact_unavailable");

  const visit = env.SHIPSITE_ENVIRONMENT === "preview" ? request.headers.get("x-shipsite-qa-visit") : null;
  const now = Date.now();
  const window = Math.floor(now / HOUR);
  const key = visit ? `qa:${visit.slice(0, 128)}` : `ip:${request.headers.get("CF-Connecting-IP") || "unknown"}`;
  const visitor = hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${window}:${key}`))));
  try {
    // The rate increment and insert commit or roll back together.
    const [, slot] = await env.DB.batch([
      env.DB.prepare("DELETE FROM contact_rate_windows WHERE window < ?").bind(window),
      env.DB.prepare(`INSERT INTO contact_rate_windows (visitor, window) VALUES (?, ?)
        ON CONFLICT (visitor, window) DO UPDATE SET count = count + 1 WHERE count < 5
        RETURNING count`).bind(visitor, window),
      env.DB.prepare(`INSERT INTO shipsite_contact_messages (id, path, payload, created_at)
        SELECT ?, ?, ?, ? WHERE changes() = 1`).bind(
          `msg_${hex(crypto.getRandomValues(new Uint8Array(8)))}`, "/contact/",
          JSON.stringify({ name: text("name").slice(0, 200), email, message }), new Date(now).toISOString(),
        ),
    ]);
    if (!slot.results.length) return reply(429, "rate_limited", { "Retry-After": String(Math.ceil(((window + 1) * HOUR - now) / 1000)) });
    return reply(201);
  } catch {
    return reply(503, "contact_unavailable");
  }
}
