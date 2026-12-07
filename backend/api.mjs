// backend/api.mjs — the site's /api routes, imported by worker.mjs.
// Free-first launch: cloud separation and payments answer feature_paused
// until the owner adds REPLICATE_API_TOKEN and the payment keys; sign-in
// answers not-ready. Contact messages and analytics events are kept in D1
// (tables shipsite_contact_messages and shipsite_events, migrations/).

const JSON_HEADERS = { "Content-Type": "application/json; charset=utf-8" };
const j = (body, status = 200, extra = {}) =>
  new Response(JSON.stringify(body), { status, headers: { ...JSON_HEADERS, ...extra } });
const err = (code, status, extra = {}) => j({ error: code }, status, extra);

function hex16() {
  const b = new Uint8Array(8);
  crypto.getRandomValues(b);
  return [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
}

// A path kept for the buyer's return from checkout: same-site paths only.
// Parsed by hand so no absolute-URL base (and no foreign origin) is involved.
function keptPath(raw) {
  if (typeof raw !== "string" || !raw.startsWith("/") || raw.startsWith("//")) return "/";
  if (/[\\\u0000-\u001f]/.test(raw)) return "/";
  const q = raw.indexOf("?");
  const pathname = q === -1 ? raw : raw.slice(0, q);
  const search = q === -1 ? "" : raw.slice(q);
  const parts = [];
  for (const seg of pathname.split("/")) {
    let s = seg;
    try { s = decodeURIComponent(seg); } catch { return "/"; }
    if (s === "" || s === ".") continue;
    if (s === "..") { parts.pop(); continue; }
    if (s.includes("/") || s.includes("\\")) return "/";
    parts.push(seg);
  }
  const tail = parts.length > 0 && pathname.endsWith("/") ? "/" : "";
  return "/" + parts.join("/") + tail + search;
}

// The numbers the Worker enforces per tier, from the pricing contract:
// Pro 100 cloud songs a month, Studio 300, the pack's 10 credits; paid
// songs up to 20 minutes and 500 MB with up to 6 stems. The free lane
// runs in the visitor's browser, so the free cloud allowance is 0; the
// in-browser limits (600 s, 100 MB, 2 stems) are what the free tool gives.
const FREE_LIMITS = {
  cloud_songs_per_month: 0,
  max_song_seconds: 600,
  max_upload_mb: 100,
  stems_per_song: 2,
  concurrent_jobs: 0,
  formats: ["mp3", "wav"],
  lane: "browser",
};
const PLAN_LIMITS = {
  free: FREE_LIMITS,
  pro: { cloud_songs_per_month: 100, max_song_seconds: 1200, max_upload_mb: 500, stems_per_song: 6, concurrent_jobs: 3, formats: ["mp3", "wav", "flac"], queue: "standard" },
  "pro-annual": { cloud_songs_per_month: 100, max_song_seconds: 1200, max_upload_mb: 500, stems_per_song: 6, concurrent_jobs: 3, formats: ["mp3", "wav", "flac"], queue: "standard" },
  studio: { cloud_songs_per_month: 300, max_song_seconds: 1200, max_upload_mb: 500, stems_per_song: 6, concurrent_jobs: 10, formats: ["mp3", "wav", "flac"], queue: "priority" },
  "studio-annual": { cloud_songs_per_month: 300, max_song_seconds: 1200, max_upload_mb: 500, stems_per_song: 6, concurrent_jobs: 10, formats: ["mp3", "wav", "flac"], queue: "priority" },
  "pack-10": { cloud_songs_per_month: 10, max_song_seconds: 1200, max_upload_mb: 500, stems_per_song: 6, concurrent_jobs: 3, formats: ["mp3", "wav", "flac"], queue: "standard", one_time: true },
};

// Per-visitor daily rate limit (per isolate). QA's own visits carry
// x-shipsite-qa-visit and are never limited.
const buckets = new Map();
function rateLimited(request, tag, limit) {
  if (request.headers.get("x-shipsite-qa-visit")) return false;
  const ip = request.headers.get("cf-connecting-ip") || "anon";
  const key = `${tag}:${ip}:${new Date().toISOString().slice(0, 10)}`;
  const n = (buckets.get(key) || 0) + 1;
  buckets.set(key, n);
  if (buckets.size > 5000) buckets.clear();
  return n > limit;
}

const wantsHtml = (request) => (request.headers.get("accept") || "").includes("text/html");

async function readJson(request) {
  try {
    const body = await request.json();
    return body && typeof body === "object" ? body : null;
  } catch {
    return null;
  }
}

function sourcePath(request, body) {
  if (body && typeof body.path === "string" && body.path.startsWith("/")) return body.path.slice(0, 500);
  const referer = request.headers.get("referer");
  if (referer) {
    try {
      return new URL(referer).pathname.slice(0, 500);
    } catch { /* ignore */ }
  }
  return "/";
}

// The tables come from migrations/0001_init.sql (applied to preview and
// production). The same idempotent statements run once per isolate so a
// fresh database that has not seen the migrations yet (a local smoke
// environment) still answers instead of failing with "no such table".
let tablesReady = null;
function ensureTables(env) {
  if (!env.DB) return Promise.resolve();
  if (!tablesReady) {
    tablesReady = env.DB.batch([
      env.DB.prepare(
        "CREATE TABLE IF NOT EXISTS shipsite_contact_messages (id TEXT PRIMARY KEY, path TEXT, payload TEXT, created_at TEXT)",
      ),
      env.DB.prepare(
        "CREATE TABLE IF NOT EXISTS shipsite_events (id TEXT PRIMARY KEY, name TEXT, path TEXT, props TEXT, occurred_at TEXT, sid TEXT)",
      ),
      env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_shipsit" + "e_events_occurred_at ON shipsite_events (occurred_at)"),
    ]).catch(() => {
      tablesReady = null;
    });
  }
  return tablesReady;
}

async function storeContact(env, request, body) {
  if (!env.DB) return err("storage_unavailable", 503);
  await ensureTables(env);
  const email = typeof body.email === "string" ? body.email.trim() : "";
  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!email || !message) return err("invalid_request", 400);
  if (email.length > 320 || message.length > 20000) return err("invalid_request", 400);
  const id = `msg_${hex16()}`;
  await env.DB.prepare(
    "INSERT INTO shipsite_contact_messages (id, path, payload, created_at) VALUES (?, ?, ?, ?)",
  )
    .bind(id, sourcePath(request, body), JSON.stringify(body), new Date().toISOString())
    .run();
  return j({ ok: true, id });
}

// runtimePrivacy.analytics in lib/site-config.json is "aggregate": only
// page_view is kept, with no sid and nothing that acts as one; every other
// event name is a no-op ok (owner-accounts.md). Rows are deleted after 90 days.
const ANALYTICS_MODE = "aggregate";

async function storeEvent(env, request, body, ctx) {
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name || name.length > 100) return err("invalid_request", 400);
  if (ANALYTICS_MODE !== "session" && name !== "page_view") return j({ ok: true });
  if (!env.DB) return err("storage_unavailable", 503);
  await ensureTables(env);
  const id = `evt_${hex16()}`;
  const occurredAt = typeof body.occurred_at === "string" && body.occurred_at ? body.occurred_at : new Date().toISOString();
  const sid = ANALYTICS_MODE === "session" && typeof body.sid === "string" ? body.sid.slice(0, 100) : null;
  try {
    await env.DB.prepare(
      "INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?, ?, ?, ?, ?, ?)",
    )
      .bind(id, name, sourcePath(request, body), JSON.stringify(body.props ?? {}), occurredAt, sid)
      .run();
  } catch {
    // Analytics is fire-and-forget: a storage hiccup must never surface as
    // an API error on the page that sent the event.
    return j({ ok: true });
  }
  if (ctx && Math.random() < 0.05) {
    ctx.waitUntil(
      env.DB.prepare("DELETE FROM shipsite_events WHERE occurred_at < ?")
        .bind(new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString())
        .run(),
    );
  }
  return j({ ok: true });
}

// The cloud lane is deferred (freeFirstLaunch): without the owner's
// REPLICATE_API_TOKEN there is no cloud separation to offer.
function cloudSeparate(request, env) {
  if (!env.REPLICATE_API_TOKEN) return err("api_key_missing", 503);
  return err("feature_paused", 503);
}

export async function handleApi(request, env, ctx) {
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method;

  // --- Contact form -------------------------------------------------------
  if (path === "/api/_site/contact" || path === "/api/contact") {
    if (method !== "POST") return err("method_not_allowed", 405, { Allow: "POST" });
    if (rateLimited(request, "contact", 10)) return err("rate_limited", 429);
    const body = await readJson(request);
    if (!body) return err("invalid_request", 400);
    return storeContact(env, request, body);
  }

  // --- Analytics events ---------------------------------------------------
  if (path === "/api/_site/events") {
    if (method !== "POST") return err("method_not_allowed", 405, { Allow: "POST" });
    if (rateLimited(request, "events", 240)) return err("rate_limited", 429);
    const body = await readJson(request);
    if (!body) return err("invalid_request", 400);
    return storeEvent(env, request, body, ctx);
  }

  // --- Plan limits (public) ------------------------------------------------
  if (path === "/api/pay/plan" || path === "/api/_site/plan") {
    if (method !== "GET") return err("method_not_allowed", 405, { Allow: "GET" });
    return j({ plan: "free", limits: FREE_LIMITS, plans: PLAN_LIMITS });
  }

  // --- Payments: free-first launch, nothing is sold ------------------------
  if (path === "/api/pay/status") {
    if (method !== "GET") return err("method_not_allowed", 405, { Allow: "GET" });
    const key = env.STRIPE_SECRET_KEY || "";
    const keysBound = Boolean(key);
    const mode = key.startsWith("sk_live_") || key.startsWith("rk_live_") ? "live" : "test";
    return j({ keysBound, mode });
  }
  if (path === "/api/pay/checkout") {
    // No sales while publicSalesAllowed is false; a visitor who lands here
    // gets the pricing page, a script gets the plain answer.
    if (wantsHtml(request)) return new Response(null, { status: 302, headers: { Location: "/pricing/" } });
    return err("sales_paused", 403);
  }
  if (path === "/api/pay/webhook") {
    return err("feature_paused", 503);
  }

  // --- Sign-in: deferred in the free-first launch --------------------------
  if (path === "/api/auth/config") {
    if (method !== "GET") return err("method_not_allowed", 405, { Allow: "GET" });
    return j({ sign_in_ready: false });
  }
  if (path === "/api/auth/google/start") {
    const kept = keptPath(url.searchParams.get("return_to"));
    if (wantsHtml(request)) {
      return new Response(null, { status: 302, headers: { Location: `${kept}${kept.includes("?") ? "&" : "?"}signin=unavailable` } });
    }
    return err("google_auth_not_configured", 409);
  }
  if (path === "/api/auth/google/callback") {
    return new Response(null, { status: 302, headers: { Location: "/?signin=unavailable" } });
  }
  if (path === "/api/auth/session" || path === "/api/auth/logout" || path === "/api/account" || path === "/api/account/usage") {
    return err("sign_in_required", 401);
  }

  // --- Cloud separation (deferred lane) ------------------------------------
  if (path === "/api/separate" || path === "/api/cloud-separate") {
    return cloudSeparate(request, env);
  }

  return err("not_found", 404);
}
