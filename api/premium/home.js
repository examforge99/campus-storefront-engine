const fs = require("fs");
const path = require("path");

const REPO = process.env.GITHUB_REPOSITORY || "examforge99/campus-storefront-engine";
const BRANCH = process.env.GITHUB_BRANCH || process.env.VERCEL_GIT_COMMIT_REF || "main";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

module.exports = async function handler(req, res) {
  const templatePath = path.join(process.cwd(), "premium", "index.html");

  try {
    let html = fs.readFileSync(templatePath, "utf8");
    const origin = "https://" + (req.headers["x-forwarded-host"] || req.headers.host);

    let brand = { name: "Our Store", tagline: "" };
    let heroImageUrl = "";

    try {
      const r = await fetch(
        "https://api.github.com/repos/" + REPO + "/contents/data/store.json?ref=" + encodeURIComponent(BRANCH),
        { headers: { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" } }
      );
      if (r.ok) {
        const file = await r.json();
        const store = JSON.parse(Buffer.from(file.content.replace(/\n/g, ""), "base64").toString("utf8"));
        brand = store.brand || brand;
        heroImageUrl = store.store?.heroImageUrl || "";
      }
    } catch {
      // Fall back to defaults below if the store data can't be read.
    }

    const name = String(brand.name || "Our Store").trim();
    const tagline = String(brand.tagline || "").trim().replace(/[.!?]+$/, "");
    const title = tagline ? name + " | " + tagline : name;
    const description = tagline
      ? "Discover the menu at " + name + " — " + tagline + ". Browse products and order directly through WhatsApp."
      : "Discover the menu at " + name + ". Browse products and order directly through WhatsApp.";

    const rawImage = brand.logoUrl || heroImageUrl || "";
    let image = "";
    try {
      image = rawImage ? new URL(rawImage, origin).href : "";
    } catch {
      image = "";
    }

    const canonical = origin + "/premium/";

    const ogTags =
      '  <meta property="og:type" content="website">\n' +
      '  <meta property="og:site_name" content="' + esc(name) + '">\n' +
      '  <meta property="og:title" content="' + esc(title) + '">\n' +
      '  <meta property="og:description" content="' + esc(description) + '">\n' +
      (image ? '  <meta property="og:image" content="' + esc(image) + '">\n' : '') +
      '  <meta property="og:url" content="' + esc(canonical) + '">\n' +
      '  <meta name="twitter:card" content="summary_large_image">\n' +
      '  <meta name="twitter:title" content="' + esc(title) + '">\n' +
      '  <meta name="twitter:description" content="' + esc(description) + '">\n' +
      (image ? '  <meta name="twitter:image" content="' + esc(image) + '">\n' : '');

    // Swap each existing static tag independently (resilient to minor template changes),
    // and inject the OG/Twitter block right before </head> if it isn't already there.
    html = html.replace(/<meta name="description"[^>]*>/, '<meta name="description" content="' + esc(description) + '">');
    html = html.replace(/<meta name="robots"[^>]*>/, '<meta name="robots" content="index,follow,max-image-preview:large">');
    html = html.replace(/<link rel="canonical"[^>]*>/, '<link rel="canonical" href="' + esc(canonical) + '">');
    html = html.replace(/<title>[^<]*<\/title>/, '<title>' + esc(title) + '</title>');
    if (html.includes("</head>")) {
      html = html.replace("</head>", ogTags + "</head>");
    }

    res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    return res.status(200).send(html);
  } catch (e) {
    return res.status(500).send("Unable to load storefront");
  }
};
