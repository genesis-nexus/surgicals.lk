#!/usr/bin/env node
// Builds one indexable page per product listed in pages.json.
//
// Price, material, dimensions, features and images come from the catalog in
// docs/script.js, so a price added there shows up here on the next build.
// Header, footer, sheets and contact bar are copied from
// docs/hospital-beds-sri-lanka.html so the pages match the rest of the site.
//
// Run from the repo root:  node tools/product-pages/build.js
// It rewrites the product pages, the product links on the category pages and
// the product block in docs/sitemap.xml. Running it twice changes nothing.
//
// Only pages worth a search result are offered to Google: a page is indexed when
// its product has a catalog price, or when pages.json sets "keepIndexed": true
// (used for unpriced pages that have already earned a click in Search Console).
// Every other page stays live and linked for customers, but carries "noindex"
// and is left out of the sitemap. Add a price to the catalog and rebuild, and
// the page is indexable again.

"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "../..");
const DOCS = path.join(ROOT, "docs");
const SITE = "https://surgicals.lk";
const WA_COLOMBO = "94719669666";
const TEMPLATE = "hospital-beds-sri-lanka.html";
const config = JSON.parse(fs.readFileSync(path.join(__dirname, "pages.json"), "utf8"));

// ---------------------------------------------------------------- catalog
function loadCatalog() {
  const src = fs.readFileSync(path.join(DOCS, "script.js"), "utf8");
  const cut = src.indexOf("const locationImages");
  if (cut < 0) throw new Error("script.js: catalog end marker not found");
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(src.slice(0, cut) + ";globalThis.__products = products;", ctx);
  return new Map(ctx.__products.map(p => [p.sku, p]));
}

// ---------------------------------------------------------------- helpers
const esc = s => String(s)
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const rs = n => "Rs. " + Number(n).toLocaleString("en-US");

function pngSize(file) {
  try {
    const b = fs.readFileSync(path.join(DOCS, file));
    if (b.toString("ascii", 1, 4) !== "PNG") return null;
    return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
  } catch { return null; }
}

function picture(img, alt, eager) {
  const size = pngSize(img.src);
  const dims = size ? ` width="${size.w}" height="${size.h}"` : "";
  return `<picture>
            <source srcset="${esc(img.webp)}" type="image/webp">
            <img src="${esc(img.src)}" alt="${esc(alt)}" loading="${eager ? "eager" : "lazy"}"${dims}>
          </picture>`;
}

const WA_ICON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347M12.05 21.785h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374A9.86 9.86 0 0 1 2.166 11.89c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884"/></svg>';
const PHONE_ICON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.8 19.8 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/></svg>';

function waLink(p, url) {
  const ask = p.price ? `Hi, I'd like to order the ${p.title} (Code ${p.sku}), listed at ${rs(p.price)}.`
                      : `Hi, I'd like the price of the ${p.title} (Code ${p.sku}).`;
  return `https://wa.me/${WA_COLOMBO}?text=${encodeURIComponent(`${ask}\nDelivery location: \n${url}`)}`;
}

// The part of a page that is its own content: everything but the header, footer
// and menus it shares with the rest of the site. The sitemap date follows this,
// so a new footer link doesn't redate every product page.
const ownContent = html => html.slice(0, html.indexOf("<body>"))
  + html.slice(html.indexOf('<main id="main-content"'), html.indexOf("</main>"));

const isPriced = p => Number.isFinite(p.price) && p.price > 0;
const isIndexed = (page, p) => isPriced(p) || page.keepIndexed === true;

// ---------------------------------------------------------------- template
function loadChrome() {
  const html = fs.readFileSync(path.join(DOCS, TEMPLATE), "utf8");
  const csp = html.match(/<meta http-equiv="Content-Security-Policy"[^>]*>/)[0];
  const bodyStart = html.indexOf("<body>");
  const mainStart = html.indexOf('<main id="main-content">');
  const mainEnd = html.indexOf("</main>");
  if ([bodyStart, mainStart, mainEnd].some(i => i < 0)) throw new Error(TEMPLATE + ": landmarks not found");
  const top = html.slice(bodyStart, mainStart).replace(/ aria-current="page"/g, "");
  const bottom = html.slice(mainEnd + "</main>".length);
  return { csp, top, bottom };
}

// ---------------------------------------------------------------- page
function buildPage(page, p, cat, siblings, chrome) {
  const file = page.slug + ".html";
  const url = `${SITE}/${file}`;
  const priced = isPriced(p);
  const features = page.features || p.features || [];
  const img = p.images[0];
  const priceText = priced ? rs(p.price) : "Price on request";

  const offerEnd = priced && p.priceValidUntil;
  const offerEndLabel = offerEnd && new Intl.DateTimeFormat("en-GB", {
    dateStyle: "long", timeZone: "UTC",
  }).format(new Date(offerEnd));
  const offerNote = offerEnd
    ? `<p>Seasonal price valid through <time datetime="${esc(offerEnd)}">${offerEndLabel}</time>.</p>`
    : "";

  // Kept near 60 characters so search results show it whole. seoName adds
  // the words people search for ("hospital bed") where the catalog title
  // leaves them out.
  const name = page.seoName || p.title;
  // Unpriced pages used to promise "Price in Sri Lanka" and then answer "price
  // on request" — the page told the searcher nothing they had come for, and the
  // title read as a bait. Say "price on request" in the title instead, and drop
  // the code (then the country) when the title would run past a search result.
  let title = priced ? `${name}: ${rs(p.price)} in Sri Lanka` : `${name} (${p.sku}) Price on Request | Sri Lanka`;
  if (!priced && title.length > 60) title = `${name} Price on Request | Sri Lanka`;
  if (title.length > 65) title = `${name} | Price on Request`;
  const description = `${page.kicker} ${p.sku}: ${page.short}. `
    + (priced ? `${rs(p.price)}. ` : "Ask for the price on WhatsApp. ")
    + "Galle showroom, island-wide delivery in Sri Lanka.";

  const crumbs = [["Home", "/"], ...cat.crumbs, [p.title, "/" + file]];
  const ld = [{
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map(([name, href], i) => ({
      "@type": "ListItem", position: i + 1, name, item: SITE + href,
    })),
  }];
  // Product markup only where a price is published (same rule as the category
  // pages): Google needs an Offer with a price for product rich results.
  if (priced) {
    ld.push({
      "@context": "https://schema.org",
      "@type": "Product",
      name: p.title,
      sku: p.sku,
      description: page.intro,
      image: p.images.map(i => `${SITE}/${i.src}`),
      offers: {
        "@type": "Offer",
        url,
        priceCurrency: "LKR",
        price: String(p.price),
        ...(offerEnd ? { priceValidUntil: offerEnd } : {}),
        seller: { "@type": "Organization", name: "Hettiarachchi Surgicals" },
      },
    });
  }

  const specRows = [
    ["Product code", esc(p.sku)],
    p.material && ["Material", esc(p.material)],
    p.dimensions && ["Dimensions", esc(p.dimensions)],
    features.length && ["Features", `<ul>${features.map(f => `<li>${esc(f)}</li>`).join("")}</ul>`],
    ["Price", priced ? esc(rs(p.price)) : `On request. <a href="${esc(waLink(p, url))}" target="_blank" rel="noopener">Ask on WhatsApp</a>`],
  ].filter(Boolean);

  const extraImages = p.images.slice(1).map((im, i) =>
    `<figure class="product-detail__figure">
          ${picture(im, `${p.title} (Code ${p.sku}), view ${i + 2}`, false)}
        </figure>`).join("\n        ");

  const crumbHtml = crumbs.map(([name, href], i) => i === crumbs.length - 1
    ? `<span aria-current="page">${esc(name)}</span>`
    : `<a href="${href}">${esc(name)}</a>`).join(' <span aria-hidden="true">/</span> ');

  const siblingHtml = siblings.map(s => `<a href="/${s.slug}.html">${esc(s.title)} (${s.sku}) →</a>`).join("\n          ");

  const head = `<!DOCTYPE html>
<html lang="en" dir="ltr">

<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  ${chrome.csp}
  <meta name="referrer" content="strict-origin-when-cross-origin">
  <script src="early.js"></script>
  <meta name="description" content="${esc(description)}">
  <meta name="author" content="Hettiarachchi Surgicals">
  <meta name="robots" content="${isIndexed(page, p) ? "index, follow, max-image-preview:large" : "noindex, follow"}">
  <meta name="theme-color" content="#FFFFFF">

  <meta property="og:type" content="product">
  <meta property="og:site_name" content="Hettiarachchi Surgicals">
  <meta property="og:locale" content="en_LK">
  <meta property="og:url" content="${url}">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:image" content="${SITE}/${esc(img.src)}">
  <meta property="og:image:alt" content="${esc(`${p.title} (Code ${p.sku})`)}">

  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(title)}">
  <meta name="twitter:description" content="${esc(description)}">
  <meta name="twitter:image" content="${SITE}/${esc(img.src)}">

  <title>${esc(title)}</title>
  <link rel="stylesheet" href="style.css">
  <link rel="icon" type="image/x-icon" href="favicon.ico">
  <link rel="icon" type="image/png" sizes="32x32" href="favicon.png">
  <link rel="apple-touch-icon" sizes="180x180" href="apple-touch-icon.png">
  <link rel="canonical" href="${url}">
  <link rel="manifest" href="manifest.json">

${ld.map(o => `  <script type="application/ld+json">\n${JSON.stringify(o, null, 2).replace(/^/gm, "  ")}\n  </script>`).join("\n")}

  <script async src="https://www.googletagmanager.com/gtag/js?id=G-BKS3RG4P6J"></script>
  <script src="gtag-init.js"></script>
  <script src="track.js"></script>
</head>

`;

  const main = `<main id="main-content" class="product-detail" data-sku="${esc(p.sku)}">

    <nav class="container breadcrumb" aria-label="Breadcrumb">
      ${crumbHtml}
    </nav>

    <section class="hero">
      <div class="container hero__inner">
        <div class="hero__content">
          <span class="eyebrow">Code ${esc(p.sku)} · ${esc(page.kicker)}</span>
          <h1>${esc(p.title)}</h1>
          <p class="product-detail__price${priced ? "" : " product-detail__price--ask"}">${esc(priceText)}</p>${offerNote}
          <p class="hero__lede">${esc(page.intro)}</p>
          <div class="hero__actions">
            <a href="${esc(waLink(p, url))}" target="_blank" rel="noopener" class="btn btn--whatsapp" data-track-source="product_page">
              ${WA_ICON}
              ${priced ? "Order on WhatsApp" : "Ask for the price"}
            </a>
            <button type="button" class="btn btn--ghost" data-sheet-open="call-sheet">
              ${PHONE_ICON}
              Call us
            </button>
          </div>
          <ul class="hero__meta">
            <li><span class="dot dot--teal"></span>Galle showroom · island-wide delivery</li>
            <li><span class="dot dot--teal"></span>Same-day WhatsApp quotation</li>
          </ul>
        </div>
        <div class="hero__visual">
          ${picture(img, `${p.title} (Code ${p.sku}) from Hettiarachchi Surgicals, Sri Lanka`, true)}
        </div>
      </div>
    </section>

    <section class="section" id="specifications">
      <div class="container">
        <h2>${esc(p.title)} specifications</h2>
        <table class="product-specs">
          <tbody>
            ${specRows.map(([k, v]) => `<tr><th scope="row">${k}</th><td>${v}</td></tr>`).join("\n            ")}
          </tbody>
        </table>
        ${extraImages}
        <p class="product-detail__guide">${esc(cat.guide)} <a href="${cat.guideLink[1]}">${esc(cat.guideLink[0])}</a>.</p>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <h2>${esc(cat.otherHeading || `Other ${cat.label.toLowerCase()} models`)}</h2>
        <div class="landing-cross-links">
          ${siblingHtml}
        </div>
      </div>
    </section>

    <section class="section section--contact">
      <div class="container">
        <div class="contact-card" data-reveal="zoom">
          <div class="contact-card__left">
            <span class="eyebrow eyebrow--light">${priced ? "Order" : "Get a price"}</span>
            <h2>${priced ? `${esc(p.title)}: ${esc(rs(p.price))}` : `Ask for the ${esc(p.title)} price`}</h2>
            <p>
              Message us on WhatsApp with the quantity and your delivery location
              (Colombo, Galle or anywhere in Sri Lanka) and we'll reply the same business
              day with a stamped quotation.
            </p>
            <div class="hero__actions">
              <a href="${esc(waLink(p, url).replace(WA_COLOMBO, "94718208654"))}" target="_blank" rel="noopener" class="btn btn--whatsapp">
                WhatsApp Galle: 071 820 8654
              </a>
              <a href="${esc(waLink(p, url))}" target="_blank" rel="noopener" class="btn btn--whatsapp">
                WhatsApp Colombo: 071 966 9666
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  </main>`;

  return { file, url, html: (head + chrome.top + main + chrome.bottom).replace(/[ \t]+$/gm, "") };
}

// ---------------------------------------------------------------- links on category pages
function linkCategoryPages(entries) {
  const bySku = new Map(entries.map(e => [e.p.sku, e]));
  const changed = [];
  for (const name of ["index.html", "hospital-beds-sri-lanka.html", "hospital-furniture-sri-lanka.html",
    "surgical-consumables-sri-lanka.html", "wheelchairs-sri-lanka.html"]) {
    const file = path.join(DOCS, name);
    const before = fs.readFileSync(file, "utf8");
    let html = before;
    // Product cards: the card's image alt carries "(Code SKU)".
    html = html.replace(/<article class="product-card"[\s\S]*?<\/article>/g, card => {
      const m = card.match(/\(Code ([A-Z]+\d+)\)/);
      const e = m && bySku.get(m[1]);
      if (!e) return card;
      return card.replace(/<h3((?: id="[^"]*")? class="product-card__title")>([^<]+)<\/h3>/,
        (_, attrs, t) => `<h3${attrs}><a href="/${e.page.slug}.html">${t}</a></h3>`);
    });
    // Wheelchair price table rows and showroom headings.
    for (const e of entries) {
      const t = esc(e.p.title);
      // Structured-data urls and "Details" buttons that pointed at the
      // catalog deep link now point at the product's own page.
      html = html.split(`"${SITE}/?product=${e.p.sku}"`).join(`"${SITE}/${e.page.slug}.html"`);
      html = html.split(`href="/?product=${e.p.sku}"`).join(`href="/${e.page.slug}.html"`);
      html = html.split(`<th scope="row">${t}<small>`).join(`<th scope="row"><a href="/${e.page.slug}.html">${t}</a><small>`);
      if (name === "wheelchairs-sri-lanka.html") {
        html = html.split(`<h3>${t}</h3>`).join(`<h3><a href="/${e.page.slug}.html">${t}</a></h3>`);
      }
    }
    if (html !== before) { fs.writeFileSync(file, html); changed.push(name); }
  }
  return changed;
}

// ---------------------------------------------------------------- category index
// The consumables hub lists every surgical product, not only the ones that have
// a card on it. Without this list 21 of the 25 surgical pages had no link from
// their own category page (three of them, CV01/AN02/NS01, had no internal link
// at all), so nothing but the sitemap pointed a crawler at them.
function updateCategoryIndex(entries) {
  const file = path.join(DOCS, "surgical-consumables-sri-lanka.html");
  const START = "          <!-- surgical-index:start (generated by tools/product-pages/build.js) -->";
  const END = "          <!-- surgical-index:end -->";
  const html = fs.readFileSync(file, "utf8");
  if (!html.includes(START) || !html.includes(END)) return false;
  const items = entries.filter(e => e.page.category === "surgical")
    .map(e => `          <li><a href="/${e.page.slug}.html">${esc(e.p.title)} (${esc(e.p.sku)})</a></li>`);
  const block = [START, ...items, END].join("\n");
  const old = html.slice(html.indexOf(START), html.indexOf(END) + END.length);
  const next = html.replace(old, block);
  if (next === html) return false;
  fs.writeFileSync(file, next);
  return true;
}

// ---------------------------------------------------------------- sitemap
function updateSitemap(entries, lastmod) {
  const file = path.join(DOCS, "sitemap.xml");
  const xml = fs.readFileSync(file, "utf8");
  const START = "  <!-- product-pages:start (generated by tools/product-pages/build.js) -->";
  const END = "  <!-- product-pages:end -->";
  const old = xml.includes(START) ? xml.slice(xml.indexOf(START), xml.indexOf(END) + END.length) : null;
  const dateOf = slug => {
    if (!old) return lastmod;
    const m = old.match(new RegExp(`<loc>${SITE}/${slug}\\.html</loc>\\s*<lastmod>([^<]+)</lastmod>`));
    return m ? m[1] : lastmod;
  };
  const block = [START, ...entries.map(e => `  <url>
    <loc>${e.url}</loc>
    <lastmod>${e.contentChanged ? lastmod : dateOf(e.page.slug)}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.7</priority>
${e.p.images.map(i => `    <image:image>
      <image:loc>${SITE}/${esc(i.src)}</image:loc>
      <image:title>${esc(`${e.p.title} (${e.p.sku}) - Sri Lanka`)}</image:title>
    </image:image>`).join("\n")}
  </url>`), END].join("\n");
  const next = old ? xml.replace(old, block) : xml.replace("</urlset>", block + "\n\n</urlset>");
  if (next !== xml) fs.writeFileSync(file, next);
  return next !== xml;
}

// ---------------------------------------------------------------- main
function main() {
  const catalog = loadCatalog();
  const chrome = loadChrome();
  const today = new Date().toISOString().slice(0, 10);

  const entries = config.pages.map(page => {
    const p = catalog.get(page.sku);
    if (!p) throw new Error(`pages.json: ${page.sku} is not in the catalog`);
    if (!config.categories[page.category]) throw new Error(`pages.json: unknown category ${page.category}`);
    return { page, p };
  });

  for (const e of entries) {
    const cat = config.categories[e.page.category];
    // Up to 8 links to related models, same kind of product first, so large
    // groups such as trolleys don't turn into a long list.
    const siblings = entries.filter(o => o.page.category === e.page.category && o !== e)
      .map((o, i) => ({ o, i, same: o.page.kicker === e.page.kicker ? 0 : 1 }))
      .sort((a, b) => a.same - b.same || a.i - b.i)
      .slice(0, 8)
      .map(({ o }) => ({ slug: o.page.slug, title: o.p.title, sku: o.p.sku }));
    const out = buildPage(e.page, e.p, cat, siblings, chrome);
    const target = path.join(DOCS, out.file);
    const prev = fs.existsSync(target) ? fs.readFileSync(target, "utf8") : null;
    e.url = out.url;
    e.changed = prev !== out.html;
    e.contentChanged = prev === null || ownContent(prev) !== ownContent(out.html);
    if (e.changed) fs.writeFileSync(target, out.html);
  }

  const scriptFile = path.join(DOCS, "script.js");
  const script = fs.readFileSync(scriptFile, "utf8");
  const marker = /const productPagePaths = [\s\S]*?;\n\/\/ End generated product page paths\./;
  if (!marker.test(script)) throw new Error("Missing product page paths marker in script.js");
  const paths = Object.fromEntries(entries.map(({ page }) => [page.sku, `/${page.slug}.html`]));
  const updated = script.replace(marker, `const productPagePaths = ${JSON.stringify(paths, null, 2)};\n// End generated product page paths.`);
  if (updated !== script) fs.writeFileSync(scriptFile, updated);

  const linked = linkCategoryPages(entries);
  const index = updateCategoryIndex(entries);
  const indexed = entries.filter(e => isIndexed(e.page, e.p));
  const sitemap = updateSitemap(indexed, today);
  console.log(`pages: ${entries.length} (${entries.filter(e => e.changed).length} written, ${indexed.length} indexed, ${entries.length - indexed.length} noindex)`);
  console.log(`category pages linked: ${linked.join(", ") || "none changed"}`);
  console.log(`surgical index: ${index ? "updated" : "unchanged"}`);
  console.log(`sitemap: ${sitemap ? "updated" : "unchanged"}`);
}

main();
