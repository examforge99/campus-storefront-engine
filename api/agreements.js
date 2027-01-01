const crypto = require("crypto");

const INBOX = "victordarasimi02@gmail.com";
const TERMS_VERSION = "2027-01-01";
const ALLOWED_PACKAGES = {
  "premium-rental": { name: "Premium Storefront Rental", price: "₦3,000 / month" },
  "basic-purchase": { name: "Basic Storefront Purchase", price: "₦8,000 one-time" },
  "premium-purchase": { name: "Premium Storefront Purchase", price: "₦20,000 one-time" }
};

function clean(value, max) {
  return String(value || "").trim().replace(/[\\r\\n\\t]+/g, " ").slice(0, max);
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const origin = String(req.headers.origin || "");
  const host = String(req.headers.host || "");
  if (origin) {
    try {
      const parsed = new URL(origin);
      if (parsed.host !== host || !["https:", "http:"].includes(parsed.protocol)) {
        return res.status(403).json({ error: "Request origin not allowed" });
      }
    } catch (_) {
      return res.status(403).json({ error: "Request origin not allowed" });
    }
  }

  const body = req.body && typeof req.body === "object" ? req.body : {};
  if (clean(body.website, 200)) return res.status(200).json({ ok: true });
  const fullName = clean(body.fullName, 100);
  const businessName = clean(body.businessName, 120);
  const whatsapp = clean(body.whatsapp, 24);
  const email = clean(body.email, 160);
  const plan = ALLOWED_PACKAGES[clean(body.packageKey, 40)];
  if (!fullName || !businessName || !whatsapp || !plan || body.accepted !== true || body.termsVersion !== TERMS_VERSION) {
    return res.status(400).json({ error: "Please complete the required fields and confirm the current terms." });
  }
  if (!/^[+0-9()\\s.-]{7,24}$/.test(whatsapp)) return res.status(400).json({ error: "Enter a valid WhatsApp number." });
  if (email && !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)) return res.status(400).json({ error: "Enter a valid email address." });
  if (!process.env.RESEND_API_KEY || !process.env.RESEND_FROM_EMAIL) {
    return res.status(503).json({ error: "Agreement email delivery is not configured yet. Please contact us on WhatsApp." });
  }

  const reference = "CS-" + new Date().toISOString().slice(0, 10).replace(/-/g, "") + "-" + crypto.randomBytes(4).toString("hex").toUpperCase();
  const acceptedAt = new Date().toISOString();
  const lines = [
    "A customer has accepted Campus Storefront terms.",
    "",
    "Agreement reference: " + reference,
    "Accepted at (UTC): " + acceptedAt,
    "Terms version: " + TERMS_VERSION,
    "",
    "Customer name: " + fullName,
    "Business/store: " + businessName,
    "WhatsApp: " + whatsapp,
    "Email: " + (email || "Not provided"),
    "",
    "Selected package: " + plan.name,
    "Package price: " + plan.price,
    "",
    "Acceptance: Customer checked the acceptance confirmation and submitted this form."
  ];
  try {
    const delivery = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + process.env.RESEND_API_KEY,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from: process.env.RESEND_FROM_EMAIL,
        to: [INBOX],
        subject: "New Campus Storefront agreement · " + reference,
        text: lines.join("\\n")
      })
    });
    if (!delivery.ok) {
      return res.status(502).json({ error: "We could not deliver the agreement record. Please try again shortly." });
    }
    return res.status(200).json({ ok: true, reference });
  } catch (_) {
    return res.status(502).json({ error: "Agreement delivery failed. Please try again shortly." });
  }
};
