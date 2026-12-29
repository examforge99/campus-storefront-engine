const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

module.exports = async function handler(req, res) {
  try {
    const origin = "https://" + (req.headers["x-forwarded-host"] || req.headers.host);

    const title = "Campus Storefront | Your Business, Online";
    const description = "Give your campus business a home online. Showcase your products, organise your catalogue and make it easier for customers to order through WhatsApp.";
    const image = origin + "/assets/brand-logo-og.jpg";
    const canonical = origin + "/share";
    const destination = "/";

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
      "<meta property=\"og:site_name\" content=\"Campus Storefront\">" +
      "<meta property=\"og:title\" content=\"" + esc(title) + "\">" +
      "<meta property=\"og:description\" content=\"" + esc(description) + "\">" +
      "<meta property=\"og:image\" content=\"" + esc(image) + "\">" +
      "<meta property=\"og:url\" content=\"" + esc(canonical) + "\">" +
      "<meta name=\"twitter:card\" content=\"summary_large_image\">" +
      "<meta name=\"twitter:title\" content=\"" + esc(title) + "\">" +
      "<meta name=\"twitter:description\" content=\"" + esc(description) + "\">" +
      "<meta name=\"twitter:image\" content=\"" + esc(image) + "\">" +
      "<meta http-equiv=\"refresh\" content=\"0;url=" + esc(destination) + "\">" +
      "</head><body><p>Opening " + esc(title) + "…</p>" +
      "<script>location.replace(" + JSON.stringify(destination) + ")</script>" +
      "</body></html>"
    );
  } catch (e) {
    return res.status(500).send("Unable to open this link");
  }
};
