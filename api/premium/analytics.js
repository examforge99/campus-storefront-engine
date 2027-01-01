const crypto = require("node:crypto");

const COOKIE = "premium_admin";
const EVENTS = new Set([
  "page_view", "click", "plan_select", "package_select", "terms_accept",
  "agreement_continue", "agreement_recorded", "whatsapp_click", "faq_toggle",
  "gallery_action", "menu_toggle"
]);
const PATHS = new Set(["/", "/terms/", "/privacy/", "/basic/", "/premium/"]);

function safeEqual(a, b) {
  const x = Buffer.from(String(a || ""));
  const y = Buffer.from(String(b || ""));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}
function sign(value) {
  return crypto.createHmac("sha256", process.env.SESSION_SECRET).update(value).digest("hex");
}
function valid(req) {
  if (!process.env.SESSION_SECRET) return false;
  const raw = String(req.headers.cookie || "").split(";").map(v => v.trim()).find(v => v.startsWith(COOKIE + "="));
  if (!raw) return false;
  let token = "";
  try { token = decodeURIComponent(raw.slice(COOKIE.length + 1)); } catch { return false; }
  const [payload, mac] = token.split(".");
  if (!payload || !mac || !safeEqual(sign(payload), mac)) return false;
  try { return JSON.parse(Buffer.from(payload, "base64url").toString()).exp > Date.now(); }
  catch { return false; }
}
function sameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return false;
  try {
    return new URL(origin).host === (req.headers["x-forwarded-host"] || req.headers.host);
  } catch { return false; }
}
function cleanPath(value) {
  const path = String(value || "").split("?")[0].split("#")[0];
  if (!path.startsWith("/") || path.startsWith("//") || path.length > 120) return "/";
  return path.endsWith("/") ? path : path + "/";
}
async function db(path, options = {}) {
  const base = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!base || !key) throw new Error("Analytics storage is not configured. Set SUPABASE_URL and SUPABASE_SECRET_KEY.");
  return fetch(base.replace(/\/$/, "") + "/rest/v1/" + path, {
    ...options,
    headers: {
      apikey: key,
      Authorization: "Bearer " + key,
      "Content-Type": "application/json",
      ...(options.method === "POST" ? { "Content-Profile": "campus_storefront" } : { "Accept-Profile": "campus_storefront" }),
      ...(options.headers || {})
    }
  });
}
module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  try {
    if (req.method === "POST") {
      if (!sameOrigin(req)) return res.status(403).json({ error: "Request origin could not be verified" });
      const b = req.body && typeof req.body === "object" ? req.body : {};
      const eventName = String(b.event_name || "");
      const sessionId = String(b.session_id || "");
      const pagePath = cleanPath(b.page_path);
      const elementKey = String(b.element_key || "").replace(/[^a-zA-Z0-9_:-]/g, "").slice(0, 64);
      const destination = ["whatsapp", "external"].includes(b.destination) ? b.destination : cleanPath(b.destination);
      const referrerHost = String(b.referrer_host || "").toLowerCase().replace(/[^a-z0-9.-]/g, "").slice(0, 120);
      const deviceClass = ["mobile", "tablet", "desktop", "unknown"].includes(b.device_class) ? b.device_class : "unknown";
      if (!EVENTS.has(eventName) || !/^[a-f0-9]{32}$/.test(sessionId) || !PATHS.has(pagePath)) {
        return res.status(400).json({ error: "Invalid analytics event" });
      }
      const response = await db("cs_analytics_events", {
        method: "POST",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify({
          session_id: sessionId,
          event_name: eventName,
          page_path: pagePath,
          element_key: elementKey || null,
          destination: typeof destination === "string" && destination.startsWith("/") ? destination : destination,
          referrer_host: referrerHost || null,
          device_class: deviceClass
        })
      });
      if (!response.ok) return res.status(502).json({ error: "Could not save analytics event" });
      return res.status(202).json({ ok: true });
    }
    if (req.method === "GET" && String(req.query.cleanup || "") === "1") {
      const expected = process.env.CRON_SECRET;
      if (!expected || !safeEqual(String(req.headers.authorization || ""), "Bearer " + expected)) return res.status(401).json({ error: "Unauthorized" });
      const cutoff = new Date(Date.now() - 90 * 86400000).toISOString();
      const cleanup = await db("cs_analytics_events?occurred_at=lt." + encodeURIComponent(cutoff), { method: "DELETE", headers: { Prefer: "return=minimal" } });
      if (!cleanup.ok) return res.status(502).json({ error: "Analytics retention cleanup failed" });
      return res.status(200).json({ ok: true });
    }
    if (req.method === "GET") {
      if (!valid(req)) return res.status(401).json({ error: "Please sign in to the admin workspace" });
      const days = Math.min(90, Math.max(1, Number(req.query.days) || 30));
      const since = new Date(Date.now() - days * 86400000).toISOString();
      const response = await db("cs_analytics_events?select=session_id,event_name,page_path,element_key,destination,referrer_host,device_class,occurred_at&occurred_at=gte." + encodeURIComponent(since) + "&order=occurred_at.desc&limit=10000");
      if (!response.ok) return res.status(502).json({ error: "Could not load analytics data" });
      const events = await response.json();
      return res.status(200).json({ events, days, truncated: events.length === 10000 });
    }
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Method not allowed" });
  } catch (error) {
    return res.status(503).json({ error: error.message || "Analytics service unavailable" });
  }
};
