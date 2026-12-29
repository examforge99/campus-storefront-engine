const fs = require("fs");
const path = require("path");
const { buildMetadata, injectMetadata, esc, absoluteUrl } = require("./metadata");

const REPO = process.env.GITHUB_REPOSITORY || "examforge99/campus-storefront-engine";
const BRANCH = process.env.GITHUB_BRANCH || process.env.VERCEL_GIT_COMMIT_REF || "main";

async function loadStore() {
  const response = await fetch(
    "https://api.github.com/repos/" + REPO + "/contents/data/store.json?ref=" + encodeURIComponent(BRANCH),
    { headers: { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" } }
  );
  if (!response.ok) throw new Error("Store configuration unavailable");
  const file = await response.json();
  return JSON.parse(Buffer.from(file.content.replace(/\n/g, ""), "base64").toString("utf8"));
}

function getOrigin(req) {
  const hostHeader = req.headers["x-forwarded-host"] || req.headers.host || "campus-storefront-engine.vercel.app";
  const host = String(hostHeader).split(",")[0].trim();
  return "https://" + host;
}

function productPreview({ product, store, origin, id }) {
  const brand = String(store.brand?.name || "Our Store").trim();
  const currency = String(store.store?.currency || "₦");
  const amount = Number(product.price || 0);
  const description = [product.desc, currency + amount.toLocaleString("en-NG")].filter(Boolean).join(" · ");
  const pathname = "/premium/product/" + encodeURIComponent(id);
  const meta = buildMetadata({ store, origin, pathname, product });
  meta.description = description || meta.description;
  const destination = "/premium/?product=" + encodeURIComponent(id) +
    "&category=" + encodeURIComponent(product.category || "All") + "#menu";

  return "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\">" +
    "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">" +
    renderPreviewMetadata(meta, brand, product, currency) +
    "<meta http-equiv=\"refresh\" content=\"0;url=" + esc(destination) + "\">" +
    "</head><body><p>Opening " + esc(meta.title) + "…</p>" +
    "<script>location.replace(" + JSON.stringify(destination) + ")</script></body></html>";
}

function renderPreviewMetadata(meta, brand, product, currency) {
  const tags = [
    "<title>" + esc(meta.title) + "</title>",
    '<meta name="description" content="' + esc(meta.description) + '">',
    '<link rel="canonical" href="' + esc(meta.canonical) + '">',
    '<meta property="og:type" content="' + (product && product.name ? "product" : "website") + '">',
    '<meta property="og:site_name" content="' + esc(brand) + '">',
    '<meta property="og:title" content="' + esc(meta.title) + '">',
    '<meta property="og:description" content="' + esc(meta.description) + '">',
    '<meta property="og:url" content="' + esc(meta.canonical) + '">',
    meta.image ? '<meta property="og:image" content="' + esc(meta.image) + '">' : "",
    product && product.name ? '<meta property="product:price:amount" content="' + esc(Number(product.price || 0).toFixed(2)) + '">' : "",
    product && product.name ? '<meta property="product:price:currency" content="NGN">' : "",
    '<meta name="twitter:card" content="' + (meta.image ? "summary_large_image" : "summary") + '">',
    '<meta name="twitter:title" content="' + esc(meta.title) + '">',
    '<meta name="twitter:description" content="' + esc(meta.description) + '">',
    meta.image ? '<meta name="twitter:image" content="' + esc(meta.image) + '">' : ""
  ].filter(Boolean);
  return tags.join("");
}

module.exports = async function handler(req, res) {
  try {
    const origin = getOrigin(req);
    const type = String(req.query.type || "");
    const store = await loadStore();

    if (type === "product") {
      const id = String(req.query.id || "");
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) return res.status(400).send("Invalid product link");
      const product = (store.catalog?.products || []).find(item => item.id === id);
      if (!product) return res.status(404).send("Product not found");
      res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      return res.status(200).send(productPreview({ product, store, origin, id }));
    }

    if (type === "legacy-share") {
      const destination = "/premium/";
      const meta = buildMetadata({ store, origin, pathname: destination });
      res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      return res.status(200).send("<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\">" +
        renderPreviewMetadata(meta, meta.siteName, {}, "₦") +
        "<meta http-equiv=\"refresh\" content=\"0;url=" + destination + "\"></head><body>" +
        "<script>location.replace(" + JSON.stringify(destination) + ")</script></body></html>");
    }

    const page = type === "basic" ? "basic" : type === "premium" ? "premium" : "";
    if (!page) return res.status(404).send("Page not found");

    const filePath = path.join(process.cwd(), "templates", page + ".html");
    const html = fs.readFileSync(filePath, "utf8");
    const pathname = "/" + page + "/";
    const metadata = buildMetadata({ store, origin, pathname });
    const output = injectMetadata(html, metadata);

    res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    return res.status(200).send(output);
  } catch (error) {
    return res.status(500).send("Unable to generate this storefront page");
  }
};