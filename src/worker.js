// Cloudflare Worker: serves the static app from docs/ and a tiny sync API.
//
// API (all routes need "Authorization: Bearer <key>"):
//   GET  /api/ping   -> { ok, role }            role is "write" or "read"
//   GET  /api/state  -> { json, savedAt }       json is the app state as a string (null if empty)
//   PUT  /api/state  <- { json, savedAt }       write key only; older savedAt is rejected with 409
//
// Secrets (set in the Cloudflare dashboard, never in the repo):
//   WRITE_KEY  key for the device that records workouts (read + write)
//   READ_KEY   key for devices that only follow progress (read only)

import { DurableObject } from "cloudflare:workers";

const MAX_CHARS = 512 * 1024;

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });

async function digest(text) {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
}

// Constant-time comparison (hash first so both buffers have the same length).
async function sameSecret(given, expected) {
  if (!given || !expected) return false;
  const [a, b] = await Promise.all([digest(given), digest(expected)]);
  return crypto.subtle.timingSafeEqual(a, b);
}

async function roleOf(request, env) {
  const match = (request.headers.get("authorization") || "").match(/^Bearer\s+(.+)$/i);
  if (!match) return null;
  const key = match[1].trim();
  if (await sameSecret(key, env.WRITE_KEY)) return "write";
  if (await sameSecret(key, env.READ_KEY)) return "read";
  return null;
}

// One Durable Object instance holds the whole program state (SQLite-backed, free plan).
export class ProgressStore extends DurableObject {
  async read() {
    return (await this.ctx.storage.get("state")) ?? { json: null, savedAt: 0 };
  }

  async write(record) {
    const current = await this.ctx.storage.get("state");
    if (current && current.savedAt > record.savedAt) return { ok: false, current };
    await this.ctx.storage.put("state", record);
    return { ok: true };
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(request);

    if (!env.WRITE_KEY || !env.READ_KEY) return json({ error: "not_configured" }, 503);
    const role = await roleOf(request, env);
    if (!role) return json({ error: "unauthorized" }, 401);

    if (url.pathname === "/api/ping") {
      return request.method === "GET" ? json({ ok: true, role }) : json({ error: "method_not_allowed" }, 405);
    }

    if (url.pathname === "/api/state") {
      const store = env.PROGRESS.get(env.PROGRESS.idFromName("jeremy"));

      if (request.method === "GET") return json(await store.read());

      if (request.method === "PUT") {
        if (role !== "write") return json({ error: "read_only" }, 403);
        const text = await request.text();
        if (text.length > MAX_CHARS) return json({ error: "too_large" }, 413);
        let body;
        try {
          body = JSON.parse(text);
        } catch {
          return json({ error: "bad_json" }, 400);
        }
        if (typeof body?.json !== "string" || typeof body?.savedAt !== "number" || !Number.isFinite(body.savedAt)) {
          return json({ error: "bad_request" }, 400);
        }
        try {
          JSON.parse(body.json);
        } catch {
          return json({ error: "bad_state" }, 400);
        }
        const result = await store.write({ json: body.json, savedAt: body.savedAt, updatedAt: Date.now() });
        return result.ok ? json({ ok: true, savedAt: body.savedAt }) : json(result.current, 409);
      }

      return json({ error: "method_not_allowed" }, 405);
    }

    return json({ error: "not_found" }, 404);
  },
};
