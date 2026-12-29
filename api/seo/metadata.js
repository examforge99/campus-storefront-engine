const esc = value => String(value ?? "").replace(/[&<>"']/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[char]));

function absoluteUrl(value, origin) {
  if (!value) return "";
  try { return new URL(String(value), origin + "/").href; } catch { return ""; }
}

function buildMetadata({ store, origin, pathname, product }) {
  const brand = store.brand || {};
  const settings = store.store || {};
  const name = String(brand.name || "Campus Storefront").trim();
  const tagline = String(brand.tagline || "").trim();
  const location = String(settings.location || "").trim();
  const brandImage = absoluteUrl(brand.logoUrl || settings.heroImageUrl, origin);

  if (product) {
    const productName = String(product.name || "Product").trim();
    const description = String(product.desc || ("Discover " + productName + " at " + name + ".")).trim();
    const image = absoluteUrl(product.imageUrl, origin) || brandImage;
    const title = productName + " | " + name;
    return {
      title,
      description,
      image,
      canonical: origin + pathname,
      siteName: name,
      type: "product",
      product
    };
  }

  const isBasic = pathname.startsWith("/basic");
  const isPremium = pathname.startsWith("/premium");

  if (!isBasic && !isPremium) {
    const title = name + " | Campus Storefront";
    const description = "Discover Campus Storefront, the platform that helps campus businesses showcase products and make it easier for customers to order.";
    return {
      title,
      description,
      image: origin + "/assets/brand-logo-og.jpg",
      canonical: origin + pathname,
      siteName: "Campus Storefront",
      type: "website"
    };
  }

  const pageLabel = isBasic ? "Basic Storefront" : "Premium Storefront";
  const title = tagline ? name + " | " + tagline : name + " | " + pageLabel;
  const description = [
    tagline ? name + " — " + tagline + "." : "Explore " + name + " online.",
    location ? "Based in " + location + "." : "",
    "Browse products and contact the store directly to order."
  ].filter(Boolean).join(" ");

  return {
    title,
    description,
    image: brandImage,
    canonical: origin + (isBasic ? "/basic/" : "/premium/"),
    siteName: name,
    type: "website"
  };
}

function renderTags(meta) {
  const tags = [
    '<title>' + esc(meta.title) + '</title>',
    '<meta name="description" content="' + esc(meta.description) + '">',
    '<meta name="robots" content="index,follow">',
    '<link rel="canonical" href="' + esc(meta.canonical) + '">',
    '<meta property="og:type" content="' + esc(meta.type) + '">',
    '<meta property="og:site_name" content="' + esc(meta.siteName) + '">',
    '<meta property="og:title" content="' + esc(meta.title) + '">',
    '<meta property="og:description" content="' + esc(meta.description) + '">',
    '<meta property="og:url" content="' + esc(meta.canonical) + '">',
    meta.image ? '<meta property="og:image" content="' + esc(meta.image) + '">' : "",
    meta.image ? '<meta property="og:image:alt" content="' + esc(meta.title) + '">' : "",
    '<meta name="twitter:card" content="' + (meta.image ? "summary_large_image" : "summary") + '">',
    '<meta name="twitter:title" content="' + esc(meta.title) + '">',
    '<meta name="twitter:description" content="' + esc(meta.description) + '">',
    meta.image ? '<meta name="twitter:image" content="' + esc(meta.image) + '">' : ""
  ].filter(Boolean);
  return tags.join("\n  ");
}

function injectMetadata(html, meta) {
  const cleaned = html
    .replace(/\s*<title>[\s\S]*?<\/title>/i, "")
    .replace(/\s*<meta\s+name=["']description["'][^>]*>/i, "")
    .replace(/\s*<meta\s+name=["']robots["'][^>]*>/i, "")
    .replace(/\s*<link\s+rel=["']canonical["'][^>]*>/i, "")
    .replace(/\s*<meta\s+property=["']og:[^"']+["'][^>]*>/gi, "")
    .replace(/\s*<meta\s+name=["']twitter:[^"']+["'][^>]*>/gi, "");
  return cleaned.replace(/<\/head>/i, "  " + renderTags(meta) + "\n</head>");
}

module.exports = { buildMetadata, injectMetadata, esc, absoluteUrl };