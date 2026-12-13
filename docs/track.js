// Enquiry tracking for GA4. Sends one event per enquiry action so Analytics can
// show which pages and products bring WhatsApp chats, calls and quotes:
//   whatsapp_click  any wa.me link or script-opened WhatsApp chat
//   phone_click     any tel: link
//   add_to_quote    a product added to the quote cart
// Each event carries contact_point (colombo / galle / number), source (the
// button or section it came from) and product_sku when one product is named.
// Loaded right after gtag-init.js, so `gtag` is defined.
(function () {
  "use strict";
  if (typeof window.gtag !== "function") return;

  var POINTS = {
    "94719669666": "colombo",
    "94719249267": "colombo",
    "94718208654": "galle",
    "94777068063": "galle"
  };

  // The element the visitor last pressed, so a chat opened by script
  // (window.open) can be credited to the button that opened it.
  var lastPressed = null;

  function send(name, params) {
    params.transport_type = "beacon";
    window.gtag("event", name, params);
  }

  function sourceOf(el) {
    if (!el || !el.closest) return "unknown";
    var tagged = el.closest("[data-track-source]");
    if (tagged) return tagged.getAttribute("data-track-source");
    if (el.closest("[data-ask-sku]")) return "product_card";
    if (el.closest("#quote-form")) return "quote_form";
    if (el.closest("#quote-drawer")) return "quote_cart";
    var withId = el.closest("[id]");
    if (withId) return withId.id;
    var card = el.closest(".product-card");
    if (card) return "product_card";
    if (el.closest(".utility-bar, header")) return "header";
    return el.closest("footer") ? "footer" : "page";
  }

  function digits(s) { return String(s || "").replace(/\D/g, ""); }

  // Product codes named in a pre-filled message, e.g. "(Code MG1010)".
  function skusIn(text) {
    var out = [];
    var re = /Code\s+([A-Z0-9-]+)/g;
    var m;
    while ((m = re.exec(text || ""))) if (out.indexOf(m[1]) < 0) out.push(m[1]);
    return out;
  }

  function whatsappParams(url, el) {
    var number = "";
    var text = "";
    try {
      var u = new URL(url, window.location.href);
      number = digits(u.pathname);
      text = u.searchParams.get("text") || "";
    } catch (_) { /* malformed link: still count it */ }
    var params = {
      contact_point: POINTS[number] || number || "unknown",
      source: sourceOf(el)
    };
    var ask = el && el.closest && el.closest("[data-ask-sku]");
    var skus = ask ? [ask.getAttribute("data-ask-sku")] : skusIn(text);
    if (skus.length === 1) params.product_sku = skus[0];
    if (skus.length > 1) params.product_count = skus.length;
    return params;
  }

  function isWhatsApp(url) {
    return /^https?:\/\/(wa\.me|api\.whatsapp\.com|web\.whatsapp\.com)\//i.test(String(url || ""));
  }

  document.addEventListener("click", function (e) {
    var el = e.target;
    lastPressed = el;
    var link = el && el.closest && el.closest("a[href]");
    if (link) {
      var href = link.getAttribute("href");
      if (isWhatsApp(link.href)) {
        send("whatsapp_click", whatsappParams(link.href, link));
      } else if (/^tel:/i.test(href)) {
        var number = digits(href);
        send("phone_click", {
          contact_point: POINTS[number] || number || "unknown",
          source: sourceOf(link)
        });
      }
      return;
    }
    var add = el && el.closest && el.closest("[data-add-sku]");
    if (add) {
      send("add_to_quote", {
        product_sku: add.getAttribute("data-add-sku"),
        source: add.closest(".hero-result") ? "search_results" : "product_card"
      });
    }
  }, true);

  // Quote-cart sends, the quote form and product "Ask" buttons open WhatsApp
  // with window.open, which Analytics' outbound-click tracking never sees.
  var open = window.open;
  window.open = function (url) {
    if (isWhatsApp(url)) send("whatsapp_click", whatsappParams(url, lastPressed));
    return open.apply(window, arguments);
  };
})();
