/* Consent-gated, first-party analytics for Campus Storefront.
   No form values, names, email addresses, phone numbers, full URLs, IPs or user agents are collected. */
(function () {
  "use strict";
  const CONSENT_KEY = "cs_analytics_consent_v1";
  const SESSION_KEY = "cs_analytics_session_v1";
  const ENDPOINT = "/api/premium/analytics";
  const ALLOWED_PAGES = new Set(["/", "/terms/", "/privacy/", "/basic/", "/premium/"]);
  const pagePath = (() => {
    const p = location.pathname;
    const normalized = p.endsWith("/") ? p : p + "/";
    return ALLOWED_PAGES.has(normalized) ? normalized : "/";
  })();
  let banner;

  function consent() {
    try { return localStorage.getItem(CONSENT_KEY); } catch (_) { return null; }
  }
  function sessionId() {
    try {
      let id = sessionStorage.getItem(SESSION_KEY);
      if (!/^[a-f0-9]{32}$/.test(id || "")) {
        const bytes = new Uint8Array(16);
        crypto.getRandomValues(bytes);
        id = Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
        sessionStorage.setItem(SESSION_KEY, id);
      }
      return id;
    } catch (_) { return ""; }
  }
  function deviceClass() {
    const ua = navigator.userAgent || "";
    if (/ipad|tablet|playbook|silk/i.test(ua)) return "tablet";
    if (/mobi|android|iphone|ipod/i.test(ua)) return "mobile";
    return "desktop";
  }
  function referrerHost() {
    try { return document.referrer ? new URL(document.referrer).hostname : ""; }
    catch (_) { return ""; }
  }
  function send(eventName, elementKey, destination) {
    if (consent() !== "accepted") return;
    const sid = sessionId();
    if (!sid) return;
    const payload = {
      event_name: eventName,
      session_id: sid,
      page_path: pagePath,
      element_key: String(elementKey || "").replace(/[^a-zA-Z0-9_:-]/g, "").slice(0, 64),
      destination: destination || "",
      referrer_host: referrerHost(),
      device_class: deviceClass()
    };
    try {
      fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        keepalive: true,
        credentials: "same-origin"
      }).catch(function () {});
    } catch (_) {}
  }
  function keyFor(el) {
    const detail = el.closest("details");
    if (detail && el.tagName === "SUMMARY") return detail.id || (detail.classList.contains("term") ? "terms_accordion" : "accordion");
    return el.getAttribute("data-analytics") || el.id || el.getAttribute("data-package") || el.getAttribute("aria-label") || el.tagName.toLowerCase();
  }
  function destinationFor(el) {
    const href = el.getAttribute("href") || "";
    if (!href) return "";
    try {
      const url = new URL(href, location.href);
      if (url.hostname === "wa.me" || /(^|\.)whatsapp\.com$/.test(url.hostname)) return "whatsapp";
      if (url.origin !== location.origin) return "external";
      const path = url.pathname.endsWith("/") ? url.pathname : url.pathname + "/";
      return (ALLOWED_PAGES.has(path) ? path : path.slice(0, 110)) + (url.hash ? url.hash.slice(0, 40) : "");
    } catch (_) { return ""; }
  }
  function trackClick(el) {
    const tag = el.tagName.toLowerCase();
    const key = keyFor(el);
    const destination = destinationFor(el);
    let eventName = "click";
    if (destination === "whatsapp") eventName = "whatsapp_click";
    else if (key === "rentalTab" || key === "purchaseTab") eventName = "plan_select";
    else if (key === "basic" || key === "premium") eventName = "package_select";
    else if (key === "acceptTerms") eventName = "terms_accept";
    else if (key === "continueBtn") eventName = "agreement_continue";
    else if (key === "menu") eventName = "menu_toggle";
    else if (el.closest(".faq")) eventName = "faq_toggle";
    else if (el.closest(".image-lightbox") || el.closest("[data-gallery]") || el.closest(".carousel-track")) eventName = "gallery_action";
    send(eventName, key, destination);
  }
  function mountBanner() {
    if (document.getElementById("cs-consent-banner")) return;
    banner = document.createElement("section");
    banner.id = "cs-consent-banner";
    const style = document.createElement("style");
    style.textContent = "#cs-consent-banner{position:fixed;z-index:99999;left:18px;right:18px;bottom:18px;max-width:860px;margin:auto;display:flex;align-items:center;justify-content:space-between;gap:22px;padding:18px 20px;border:1px solid #385071;border-radius:16px;background:#101f3b;color:#f7f9ff;box-shadow:0 18px 60px #0008;font:13px/1.5 system-ui,sans-serif}#cs-consent-banner p{margin:5px 0;color:#c1cce0;font-size:12px}#cs-consent-banner a{color:#9fc0ff}#cs-consent-banner .cs-consent-actions{display:flex;gap:8px;flex-wrap:wrap;flex-shrink:0}#cs-consent-banner button{border:0;border-radius:999px;padding:10px 13px;font-size:11px;font-weight:800;cursor:pointer;background:#ffc928;color:#101a2c}#cs-consent-banner button[data-cs-choice=reject]{background:#203657;color:#fff}@media(max-width:650px){#cs-consent-banner{left:10px;right:10px;bottom:10px;display:block;padding:15px}#cs-consent-banner .cs-consent-actions{margin-top:12px}#cs-consent-banner button{flex:1}}";
    document.head.appendChild(style);
    banner.setAttribute("role", "dialog");
    banner.setAttribute("aria-label", "Analytics preferences");
    banner.innerHTML = '<div class="cs-consent-copy"><strong>Help us improve Campus Storefront</strong><p>With your permission, we use privacy-conscious analytics to understand page visits and button interactions. We do not collect form contents or contact details. You can change your choice at any time.</p><a href="/privacy/">Read our Privacy Notice</a></div><div class="cs-consent-actions"><button type="button" data-cs-choice="reject">Reject optional analytics</button><button type="button" data-cs-choice="accept">Accept analytics</button></div>';
    document.body.appendChild(banner);
    banner.querySelectorAll("[data-cs-choice]").forEach(button => {
      button.addEventListener("click", function () {
        try { localStorage.setItem(CONSENT_KEY, this.dataset.csChoice === "accept" ? "accepted" : "rejected"); } catch (_) {}
        banner.remove();
        if (consent() === "accepted") send("page_view", "page_view", "");
      });
    });
  }
  function openPreferences() {
    try { localStorage.removeItem(CONSENT_KEY); } catch (_) {}
    mountBanner();
    banner.hidden = false;
    banner.scrollIntoView({ behavior: "smooth", block: "end" });
  }
  window.CSAnalytics = {
    track: send,
    openPreferences: openPreferences,
    hasConsent: function () { return consent() === "accepted"; }
  };
  if (consent() === "accepted") {
    send("page_view", "page_view", "");
  } else if (!consent()) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mountBanner, { once: true });
    else mountBanner();
  }
  document.addEventListener("click", function (event) {
    const el = event.target.closest && event.target.closest("a,button,summary,[role='button']");
    if (!el || el.closest("#cs-consent-banner")) return;
    trackClick(el);
  }, true);
  document.addEventListener("change", function (event) {
    const el = event.target;
    if (el && el.id === "acceptTerms" && el.checked) send("terms_accept", "acceptTerms", "");
  }, true);
})();
