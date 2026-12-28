const crypto = require("node:crypto");

const REPO = process.env.GITHUB_REPOSITORY || "examforge99/campus-storefront-engine";
const BRANCH = process.env.GITHUB_BRANCH || process.env.VERCEL_GIT_COMMIT_REF || "main";
const STORE_PATH = "data/store.json";
const COOKIE = "premium_admin";
const MAX_IMAGE_BYTES = 3 * 1024 * 1024;

function sign(value) {
  return crypto.createHmac("sha256", process.env.SESSION_SECRET).update(value).digest("hex");
}
function safeEqual(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}
function cookie(req) {
  const raw = (req.headers.cookie || "").split(";").map(v => v.trim()).find(v => v.startsWith(COOKIE + "="));
  if (!raw) return "";
  try { return decodeURIComponent(raw.slice(COOKIE.length + 1)); } catch { return ""; }
}
function valid(req) {
  if (!process.env.SESSION_SECRET) return false;
  const [payload, mac] = cookie(req).split(".");
  if (!payload || !mac || !safeEqual(sign(payload), mac)) return false;
  try { return JSON.parse(Buffer.from(payload, "base64url").toString()).exp > Date.now(); }
  catch { return false; }
}
function setCookie(res, value, maxAge) {
  res.setHeader("Set-Cookie", COOKIE + "=" + encodeURIComponent(value) + "; HttpOnly; Secure; SameSite=Strict; Path=/api/premium; Max-Age=" + maxAge);
}
function sameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return false;
  try {
    const expectedHost = req.headers["x-forwarded-host"] || req.headers.host;
    return new URL(origin).host === expectedHost;
  } catch { return false; }
}
async function github(path, options = {}) {
  if (!process.env.GITHUB_TOKEN) throw new Error("GITHUB_TOKEN is not configured");
  return fetch("https://api.github.com/repos/" + REPO + "/contents/" + path, {
    ...options,
    headers: {
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      Authorization: "Bearer " + process.env.GITHUB_TOKEN,
      "Content-Type": "application/json",
      ...(options.headers || {})
    }
  });
}
async function readFile() {
  const r = await github(STORE_PATH + "?ref=" + encodeURIComponent(BRANCH));
  if (!r.ok) throw new Error("Could not read Premium store data");
  const f = await r.json();
  return {
    data: JSON.parse(Buffer.from(f.content.replace(/\n/g, ""), "base64").toString("utf8")),
    sha: f.sha
  };
}
function validStore(d) {
  if (!d || !d.brand || !d.store || !d.catalog) return false;
  if (!Array.isArray(d.catalog.products) || !Array.isArray(d.catalog.categories)) return false;
  if (typeof d.brand.name !== "string" || !d.brand.name.trim()) return false;
  if (!/^\d{8,15}$/.test(String(d.store.whatsappNumber || ""))) return false;
  if (d.catalog.products.length > 500 || d.catalog.categories.length > 80) return false;
  const ids = new Set();
  for (const p of d.catalog.products) {
    if (!p || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(p.id || "")) return false;
    if (ids.has(p.id) || typeof p.name !== "string" || !p.name.trim()) return false;
    if (typeof p.category !== "string" || !p.category.trim()) return false;
    if (!Number.isFinite(Number(p.price)) || Number(p.price) < 0) return false;
    if (p.imageUrl && typeof p.imageUrl !== "string") return false;
    ids.add(p.id);
  }
  const h = d.store.openingHours;
  if (h) {
    const time = /^([01]\d|2[0-3]):[0-5]\d$/;
    if (!time.test(h.open || "") || !time.test(h.close || "")) return false;
    if (!Array.isArray(h.days) || h.days.some(day => !Number.isInteger(day) || day < 0 || day > 6)) return false;
  }
  if (d.store.statusOverride && !["automatic", "open", "closed"].includes(d.store.statusOverride)) return false;
  return true;
}
function imageType(mime) {
  return ({
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif"
  })[mime] || "";
}
function imageSignature(buffer, mime) {
  if (mime === "image/jpeg") return buffer.length > 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if (mime === "image/png") return buffer.length > 8 && buffer.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  if (mime === "image/webp") return buffer.length > 12 && buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP";
  if (mime === "image/gif") return buffer.length > 6 && ["GIF87a", "GIF89a"].includes(buffer.toString("ascii", 0, 6));
  return false;
}
module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  const action = String(req.query.action || "");
  try {
    if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method) && !sameOrigin(req)) {
      return res.status(403).json({ error: "Request origin could not be verified" });
    }
    if (action === "login" && req.method === "POST") {
      if (!process.env.ADMIN_PASSWORD || !process.env.SESSION_SECRET) {
        return res.status(503).json({ error: "Admin security is not configured. Set ADMIN_PASSWORD and SESSION_SECRET in Vercel." });
      }
      const password = String(req.body && req.body.password || "");
      if (!safeEqual(password, process.env.ADMIN_PASSWORD)) return res.status(401).json({ error: "Incorrect password" });
      const payload = Buffer.from(JSON.stringify({ exp: Date.now() + 8 * 60 * 60 * 1000 })).toString("base64url");
      setCookie(res, payload + "." + sign(payload), 8 * 60 * 60);
      return res.status(200).json({ ok: true });
    }
    if (action === "logout" && req.method === "POST") {
      setCookie(res, "", 0);
      return res.status(200).json({ ok: true });
    }
    if (!valid(req)) return res.status(401).json({ error: "Please sign in again" });
    if (action === "me" && req.method === "GET") return res.status(200).json({ ok: true });
    if (action === "store" && req.method === "GET") {
      const { data } = await readFile();
      return res.status(200).json(data);
    }
    if (action === "store" && req.method === "PUT") {
      const data = req.body;
      if (!validStore(data)) return res.status(400).json({ error: "Store data is incomplete or contains invalid entries" });
      const { sha } = await readFile();
      const content = Buffer.from(JSON.stringify(data, null, 2)).toString("base64");
      const r = await github(STORE_PATH, {
        method: "PUT",
        body: JSON.stringify({ message: "Update Premium storefront settings and catalogue", content, sha, branch: BRANCH })
      });
      if (r.status === 409 || r.status === 422) return res.status(409).json({ error: "The store data changed elsewhere. Reload the dashboard and try again." });
      if (!r.ok) return res.status(502).json({ error: "Could not save changes to GitHub" });
      return res.status(200).json({ ok: true, message: "Premium store saved" });
    }
    if (action === "upload" && req.method === "POST") {
      const body = req.body || {};
      const mime = String(body.mimeType || "");
      const ext = imageType(mime);
      const name = String(body.fileName || "product").replace(/\.[^.]+$/, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48) || "product";
      const encoded = String(body.data || "");
      if (!ext || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) return res.status(400).json({ error: "Choose a JPG, PNG, WEBP or GIF image." });
      if (encoded.length > Math.ceil(MAX_IMAGE_BYTES * 4 / 3) + 8) return res.status(413).json({ error: "Image must be 3 MB or smaller." });
      const buffer = Buffer.from(encoded, "base64");
      if (!buffer.length || buffer.length > MAX_IMAGE_BYTES || !imageSignature(buffer, mime)) {
        return res.status(400).json({ error: "The image file is invalid or exceeds the 3 MB limit." });
      }
      const filename = name + "-" + Date.now().toString(36) + "-" + crypto.randomBytes(3).toString("hex") + "." + ext;
      const path = "assets/uploads/" + filename;
      const r = await github(path, {
        method: "PUT",
        body: JSON.stringify({
          message: "Upload Premium product image",
          content: buffer.toString("base64"),
          branch: BRANCH
        })
      });
      if (!r.ok) return res.status(502).json({ error: "Image upload failed. Check the GitHub token permissions." });
      return res.status(200).json({ ok: true, imageUrl: "./assets/uploads/" + filename, path });
    }
    return res.status(404).json({ error: "Unknown admin action" });
  } catch (e) {
    return res.status(500).json({ error: e.message || "Server error" });
  }
};