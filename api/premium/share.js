const REPO = process.env.GITHUB_REPOSITORY || "examforge99/campus-storefront-engine";
const BRANCH = process.env.GITHUB_BRANCH || process.env.VERCEL_GIT_COMMIT_REF || "main";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

module.exports = async function handler(req, res) {
  try {
    const r = await fetch(
      "https://api.github.com/repos/" + REPO + "/contents/data/store.json?ref=" + encodeURIComponent(BRANCH),
      { headers: { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" } }
    );
    if (!r.ok) return res.status(503).send("Store temporarily unavailable");

    const file = await r.json();
    const store = JSON.parse(Buffer.from(file.content.replace(/\n/g, ""), "base64").toString("utf8"));

    const origin = "https://" + (req.headers["x-forwarded-host"] || req.headers.host);
    const brand = store.brand || {};
    const name = String(brand.name || "Our Store").trim();
    const tagline = String(brand.tagline || "").trim().replace(/[.!?]+$/, "");

    const rawImage = brand.logoUrl || store.store?.heroImageUrl || "";
    let image = "";
    try { image = rawImage ? new URL(rawImage, origin).href : ""; } catch {}

    const title = tagline ? name + " | " + tagline : name;
    const description = tagline
      ? "Discover the menu at " + name + " — " + tagline + ". Browse products and order directly through WhatsApp."
      : "Discover the menu at " + name + ". Browse products and order directly through WhatsApp.";

    const canonical = origin + "/premium/share";
    const destination = "/premium/";

    res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    return res.status(200).send(
      "<!doctype html><html lang=\"en\"><head>" +
      "<meta charset=\"utf-8\">" +
      "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">" +
      "<title>" + esc(title) + "</title>" +
      "<meta name=\"description\" content=\"" + esc(description) + "\">" +
      "<link rel=\"canonical\" href=\"" + esc(canonical) + "\">" +
      "<meta property=\"og:type\" content=\"website\">" +
      "<meta property=\"og:site_name\" content=\"" + esc(name) + "\">" +
      "<meta property=\"og:title\" content=\"" + esc(title) + "\">" +
      "<meta property=\"og:description\" content=\"" + esc(description) + "\">" +
      (image ? "<meta property=\"og:image\" content=\"" + esc(image) + "\">" : "") +
      "<meta property=\"og:url\" content=\"" + esc(canonical) + "\">" +
      "<meta name=\"twitter:card\" content=\"summary_large_image\">" +
      "<meta name=\"twitter:title\" content=\"" + esc(title) + "\">" +
      "<meta name=\"twitter:description\" content=\"" + esc(description) + "\">" +
      (image ? "<meta name=\"twitter:image\" content=\"" + esc(image) + "\">" : "") +
      "<meta http-equiv=\"refresh\" content=\"0;url=" + esc(destination) + "\">" +
      "</head><body><p>Opening " + esc(title) + "…</p>" +
      "<script>location.replace(" + JSON.stringify(destination) + ")</script>" +
      "</body></html>"
    );
  } catch (e) {
    return res.status(500).send("Unable to open this link");
  }
};
