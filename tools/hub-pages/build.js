#!/usr/bin/env node
// Builds the category hub pages listed in tools/hub-pages/hubs/*.json.
//
// Why these exist: 92 product pages hang off four hubs, so 34 products in the
// mobility, diagnostics, supports and home-care groups had no parent page of
// their own — nothing to rank for "crutches in Sri Lanka" or "adult diapers",
// and breadcrumbs that stopped at the homepage.
//
// Copy comes from the JSON files; prices, names and images come from the
// catalog in docs/script.js, so a price added there appears here on the next
// build. Header, footer and sheets are copied from docs/wheelchairs-sri-lanka.html
// so the pages match the rest of the site.
//
// Run from the repo root:  node tools/hub-pages/build.js
// It rewrites the hub pages and their block in docs/sitemap.xml. Running it
// again, on any day, changes nothing unless the copy or the catalog changed.
// Run it after tools/product-pages/build.js.
//
// Never type a price into the JSON copy: write {{price:SKU}} and the build fills
// in the catalog price (and stops if that product has none).

"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "../..");
const DOCS = path.join(ROOT, "docs");
const SITE = "https://surgicals.lk";
const WA_COLOMBO = "94719669666";
const TEMPLATE = "wheelchairs-sri-lanka.html";
const HUB_DIR = path.join(__dirname, "hubs");
const hubs = fs.readdirSync(HUB_DIR).filter(f => f.endsWith(".json")).sort()
  .map(f => JSON.parse(fs.readFileSync(path.join(HUB_DIR, f), "utf8")));

const esc = s => String(s)
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const rs = n => "Rs. " + Number(n).toLocaleString("en-US");

function loadCatalog() {
  const src = fs.readFileSync(path.join(DOCS, "script.js"), "utf8");
  const cut = src.indexOf("const locationImages");
  if (cut < 0) throw new Error("script.js: catalog end marker not found");
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(src.slice(0, cut) + ";globalThis.__products = products;", ctx);
  return new Map(ctx.__products.map(p => [p.sku, p]));
}

function loadChrome() {
  const html = fs.readFileSync(path.join(DOCS, TEMPLATE), "utf8");
  const csp = html.match(/<meta http-equiv="Content-Security-Policy"[^>]*>/)[0];
  const bodyStart = html.indexOf("<body>");
  const mainStart = html.indexOf('<main id="main-content">');
  const mainEnd = html.indexOf("</main>");
  if ([bodyStart, mainStart, mainEnd].some(i => i < 0)) throw new Error(TEMPLATE + ": landmarks not found");
  const top = html.slice(bodyStart, mainStart).replace(/ aria-current="page"/g, "");
  const bottom = html.slice(mainEnd + "</main>".length).replace(/ aria-current="page"/g, "");
  return { csp, top, bottom };
}

// Fills {{price:SKU}} in the hub copy from the catalog, so a price in a
// paragraph or an FAQ answer can't drift from the price table.
function fillPrices(value, catalog, slug) {
  if (Array.isArray(value)) return value.map(v => fillPrices(v, catalog, slug));
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, fillPrices(v, catalog, slug)]));
  }
  if (typeof value !== "string") return value;
  return value.replace(/\{\{price:([A-Z0-9]+)\}\}/g, (_, sku) => {
    const p = catalog.get(sku);
    if (!p || !(Number.isFinite(p.price) && p.price > 0)) throw new Error(`${slug}: {{price:${sku}}} has no catalog price`);
    return rs(p.price);
  });
}

// The part of a page that is its own content: everything but the header, footer
// and menus it shares with the rest of the site. The sitemap date follows this.
const ownContent = html => html.slice(0, html.indexOf("<body>"))
  + html.slice(html.indexOf('<main id="main-content"'), html.indexOf("</main>"));

const waAsk = (p, url, priced) => `https://wa.me/${WA_COLOMBO}?text=` + encodeURIComponent(
  (priced ? `Hi, I'd like to order the ${p.title} (Code ${p.sku}), listed at ${rs(p.price)}.`
          : `Hi, I'd like the price of the ${p.title} (Code ${p.sku}).`) + `\nDelivery location: \n${url}`);

function row(e) {
  const { p, page } = e;
  const priced = Number.isFinite(p.price) && p.price > 0;
  const url = `${SITE}/${page.slug}.html`;
  const note = page.short ? `<small>${esc(page.short)}</small>` : "";
  const cell = priced
    ? `${esc(rs(p.price))}<a href="${esc(waAsk(p, url, true))}" target="_blank" rel="noopener" aria-label="Enquire on WhatsApp about the ${esc(p.title)} (${p.sku})">Enquire</a>`
    : `On request<a href="${esc(waAsk(p, url, false))}" target="_blank" rel="noopener" aria-label="Ask for the price of the ${esc(p.title)} (${p.sku}) on WhatsApp">Ask for price</a>`;
  return `            <tr>
              <th scope="row"><a href="/${page.slug}.html">${esc(p.title)}</a>${note}</th>
              <td>${cell}</td>
            </tr>`;
}

function table(e, label) {
  return `        <table class="wheelchair-prices" aria-label="${esc(label)}">
          <thead>
            <tr><th scope="col">Model and feature</th><th scope="col">Price and enquiry</th></tr>
          </thead>
          <tbody>
${e.rows.map(row).join("\n")}
          </tbody>
        </table>`;
}

function heroVisual(hub, groups) {
  if (!hub.heroImageSku) return "";
  const e = groups.flatMap(g => g.rows).find(r => r.p.sku === hub.heroImageSku);
  if (!e) throw new Error(`${hub.slug}: heroImageSku ${hub.heroImageSku} is not in this hub`);
  const img = e.p.images[0];
  return `        <div class="hero__visual">
          <picture>
            <source srcset="${esc(img.webp)}" type="image/webp">
            <img src="${esc(img.src)}" alt="${esc(`${e.p.title} from Hettiarachchi Surgicals, Sri Lanka`)}" loading="eager" fetchpriority="high">
          </picture>
        </div>`;
}

function sectionHtml(s) {
  const paras = (s.paragraphs || []).length
    ? `        <div class="about__text">\n${s.paragraphs.map(t => `          <p>${t}</p>`).join("\n")}\n        </div>`
    : "";
  const list = (s.bullets || []).length
    ? `          <ul class="landing-cross-links">\n${s.bullets.map(b => `            <li>${b}</li>`).join("\n")}\n          </ul>`
    : "";
  return `    <section class="section"${s.id ? ` id="${s.id}"` : ""}>
      <div class="container">
        <div class="section-header" data-reveal>
          <span class="eyebrow">${esc(s.eyebrow || "")}</span>
          <h2>${esc(s.h2)}</h2>
        </div>
${paras}
${list}
      </div>
    </section>`;
}

function faqHtml(hub) {
  const items = hub.faq.map(f => `          <details>
            <summary>${esc(f.q)}</summary>
            <p>${esc(f.a)}</p>
          </details>`).join("\n");
  return `    <section class="section">
      <div class="container">
        <div class="section-header" data-reveal>
          <span class="eyebrow">FAQ</span>
          <h2>${esc(hub.faqHeading)}</h2>
        </div>
        <div class="faq-list" data-reveal>
${items}
        </div>
      </div>
    </section>`;
}

function build(hub, groups, chrome, allHubs) {
  const file = hub.slug + ".html";
  const url = `${SITE}/${file}`;
  const crumb = [{ "@type": "ListItem", position: 1, name: "Home", item: `${SITE}/` },
                 { "@type": "ListItem", position: 2, name: hub.crumb, item: url }];
  // Names and links only. Google wants Product markup on the product's own page,
  // not on a category list, and rejects a Product with no offer, which is what
  // every unpriced item here would be.
  const listItems = groups.flatMap(g => g.rows).map((e, i) => ({
    "@type": "ListItem", position: i + 1, name: e.p.title, url: `${SITE}/${e.page.slug}.html`,
  }));
  const ld = [
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: crumb },
    { "@context": "https://schema.org", "@type": "ItemList", name: hub.itemListName, itemListElement: listItems },
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: hub.faq.map(f => ({
        "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) },
  ];
  const others = allHubs.filter(h => h.slug !== hub.slug)
    .map(h => `          <li><a href="/${h.slug}.html">${esc(h.crumb)}</a></li>`).join("\n");
  const head = `<!DOCTYPE html>
<html lang="en" dir="ltr">

<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  ${chrome.csp}
  <meta name="referrer" content="strict-origin-when-cross-origin">
  <script src="early.js"></script>
  <meta name="description" content="${esc(hub.description)}">
  <meta name="author" content="Hettiarachchi Surgicals">
  <meta name="robots" content="index, follow, max-image-preview:large">
  <meta name="theme-color" content="#FFFFFF">
  <meta name="geo.region" content="LK-31">
  <meta name="geo.placename" content="Galle, Sri Lanka">

  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Hettiarachchi Surgicals">
  <meta property="og:locale" content="en_LK">
  <meta property="og:url" content="${url}">
  <meta property="og:title" content="${esc(hub.title)}">
  <meta property="og:description" content="${esc(hub.description)}">
  <meta property="og:image" content="${SITE}/${esc(groups[0].rows[0].p.images[0].src)}">

  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(hub.title)}">
  <meta name="twitter:description" content="${esc(hub.description)}">
  <meta name="twitter:image" content="${SITE}/${esc(groups[0].rows[0].p.images[0].src)}">

  <title>${esc(hub.title)}</title>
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
  const body = `<main id="main-content">

    <nav class="container breadcrumb" aria-label="Breadcrumb">
      <a href="/">Home</a> <span aria-hidden="true">/</span> <span aria-current="page">${esc(hub.crumb)}</span>
    </nav>

    <section class="hero">
      <div class="container hero__inner">
        <div class="hero__content">
          <span class="eyebrow">${esc(hub.eyebrow)}</span>
          <h1>${esc(hub.h1)}</h1>
          <p class="hero__lede">${esc(hub.lede)}</p>
          <div class="hero__actions">
            <a href="${esc(`https://wa.me/${WA_COLOMBO}?text=` + encodeURIComponent(hub.waText))}" target="_blank" rel="noopener" class="btn btn--whatsapp" data-track-source="hub_${hub.slug}">Ask on WhatsApp</a>
            <button type="button" class="btn btn--ghost" data-sheet-open="call-sheet">Call us</button>
          </div>
          <ul class="hero__meta">
            <li><span class="dot dot--teal"></span>Galle showroom · island-wide delivery</li>
            <li><span class="dot dot--teal"></span>Same-day WhatsApp quotation</li>
          </ul>
        </div>
${heroVisual(hub, groups)}
      </div>
    </section>

${groups.map(g => `    <section class="section section--products"${g.id ? ` id="${g.id}"` : ""}>
      <div class="container">
        <div class="section-header" data-reveal>
          <span class="eyebrow">${esc(g.eyebrow)}</span>
          <h2>${esc(g.h2)}</h2>
          <p class="section-subtitle">${esc(g.subtitle)}</p>
        </div>
${table(g, g.h2)}
      </div>
    </section>`).join("\n\n")}

${hub.sections.map(sectionHtml).join("\n\n")}

${faqHtml(hub)}

    <section class="section">
      <div class="container">
        <div class="section-header" data-reveal>
          <span class="eyebrow">More from us</span>
          <h2>Other categories</h2>
        </div>
        <ul class="landing-cross-links">
${others}
          <li><a href="/wheelchairs-sri-lanka.html">Wheelchairs in Sri Lanka</a></li>
          <li><a href="/hospital-beds-sri-lanka.html">Hospital beds in Sri Lanka</a></li>
          <li><a href="/hospital-furniture-sri-lanka.html">Hospital furniture in Sri Lanka</a></li>
          <li><a href="/surgical-consumables-sri-lanka.html">Surgical consumables in Sri Lanka</a></li>
          <li><a href="/#products">Full catalog</a></li>
        </ul>
      </div>
    </section>

    <section class="section section--contact">
      <div class="container">
        <div class="contact-card" data-reveal="zoom">
          <div class="contact-card__left">
            <span class="eyebrow eyebrow--light">${esc(hub.ctaEyebrow)}</span>
            <h2>${esc(hub.ctaHeading)}</h2>
            <p>${esc(hub.ctaBody)}</p>
            <div class="hero__actions">
              <a href="https://wa.me/94718208654?text=${encodeURIComponent(hub.waText)}" target="_blank" rel="noopener" class="btn btn--whatsapp">WhatsApp Galle: 071 820 8654</a>
              <a href="https://wa.me/${WA_COLOMBO}?text=${encodeURIComponent(hub.waText)}" target="_blank" rel="noopener" class="btn btn--whatsapp">WhatsApp Colombo: 071 966 9666</a>
            </div>
          </div>
        </div>
      </div>
    </section>
  </main>`;
  return { file, url, html: (head + chrome.top + body + chrome.bottom).replace(/[ \t]+$/gm, "") };
}

function updateSitemap(entries, lastmod) {
  const file = path.join(DOCS, "sitemap.xml");
  const xml = fs.readFileSync(file, "utf8");
  const START = "  <!-- hub-pages:start (generated by tools/hub-pages/build.js) -->";
  const END = "  <!-- hub-pages:end -->";
  const old = xml.includes(START) ? xml.slice(xml.indexOf(START), xml.indexOf(END) + END.length) : null;
  const dateOf = url => {
    const at = old ? old.indexOf(`<loc>${url}</loc>`) : -1;
    const m = at < 0 ? null : old.slice(at).match(/<lastmod>([^<]+)<\/lastmod>/);
    return m ? m[1] : lastmod;
  };
  const block = [START, ...entries.map(e => `  <url>
    <loc>${e.url}</loc>
    <lastmod>${e.changed ? lastmod : dateOf(e.url)}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.9</priority>
    <image:image>
      <image:loc>${SITE}/${esc(e.image)}</image:loc>
      <image:title>${esc(e.title)}</image:title>
    </image:image>
  </url>`), END].join("\n");
  const next = old ? xml.replace(old, block) : xml.replace("</urlset>", block + "\n\n</urlset>");
  if (next !== xml) fs.writeFileSync(file, next);
  return next !== xml;
}

function main() {
  const catalog = loadCatalog();
  const chrome = loadChrome();
  const today = new Date().toISOString().slice(0, 10);
  const built = [];
  for (const raw of hubs) {
    const hub = fillPrices(raw, catalog, raw.slug);
    const groups = hub.groups.map(g => ({
      ...g,
      rows: g.skus.map(sku => {
        const p = catalog.get(sku);
        if (!p) throw new Error(`${hub.slug}: ${sku} is not in the catalog`);
        return { p, page: { slug: p.pageSlug || slugFor(sku, catalog), short: g.shorts && g.shorts[sku] } };
      }),
    }));
    const out = build(hub, groups, chrome, hubs);
    const target = path.join(DOCS, out.file);
    const prev = fs.existsSync(target) ? fs.readFileSync(target, "utf8") : null;
    if (prev !== out.html) fs.writeFileSync(target, out.html);
    const changed = prev === null || ownContent(prev) !== ownContent(out.html);
    built.push({ url: out.url, changed, title: hub.itemListName, image: groups[0].rows[0].p.images[0].src });
    console.log(`docs/${out.file} ${prev === out.html ? "unchanged" : "written"}`);
  }
  console.log(`sitemap: ${updateSitemap(built, today) ? "updated" : "unchanged"}`);
}

// Product page slugs are generated from pages.json; read them from there.
function slugFor(sku) {
  const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "product-pages", "pages.json"), "utf8"));
  const page = cfg.pages.find(p => p.sku === sku);
  if (!page) throw new Error(`${sku}: no product page in tools/product-pages/pages.json`);
  return page.slug;
}

main();
