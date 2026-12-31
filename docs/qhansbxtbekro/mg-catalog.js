// ═══════════════════════════════════════════════════════════════
// SUPPLIER CATALOGUE (MG Medicals) — search and pick for the bills page.
//
// This repository and the site are public, and the page's password is only
// checked in the browser. So the catalogue file is NEVER committed or served:
// staff load it once per browser from their own copy, and it stays in that
// browser's IndexedDB. Do not add the file, its prices or its pictures here.
//
// The supplier's list price is a reference for staff. It is kept on the line
// item as `mgList`, is never used as the unit price, and buildDocModel() does
// not read it, so it can't reach the PDF or DOCX.
// ═══════════════════════════════════════════════════════════════
const MG_FILE_TYPE = "hs-mg-catalog";
const MG_DB = "hs_mg_catalog";
const MG_PICTURE_KEY = "hs_mg_add_picture";
const MG_MAX_ROWS = 60;

let mgCatalog = null;   // the loaded file, or null
let mgQuery = "";
let mgGroup = "";
let mgFuse = null;
let mgOpen = null;      // index of the product whose details are open

// ── Browser storage ─────────────────────────────────────────────
function mgStore(mode, run) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(MG_DB, 1);
    open.onupgradeneeded = () => open.result.createObjectStore("files");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction("files", mode);
      const req = run(tx.objectStore("files"));
      tx.oncomplete = () => { db.close(); resolve(req.result); };
      tx.onerror = tx.onabort = () => { db.close(); reject(tx.error); };
    };
  });
}

// ── File check ──────────────────────────────────────────────────
// Keep only the fields the picker uses, so a wrong or altered file can't put
// anything unexpected on the page.
function mgCleanCatalog(raw) {
  if (!raw || raw.type !== MG_FILE_TYPE || raw.version !== 1 || !Array.isArray(raw.products) || !raw.products.length) return null;
  const text = v => (typeof v === "string" ? v : "");
  const list = v => (Array.isArray(v) ? v.filter(x => typeof x === "string") : []);
  const groups = list(raw.groups);
  const products = raw.products.filter(p => p && text(p.name)).map(p => ({
    model: text(p.model), name: text(p.name),
    group: groups[p.group] || "Other",
    price: typeof p.price === "number" && p.price > 0 ? p.price : null,
    dims: text(p.dims), material: text(p.material), sizes: text(p.sizes),
    features: list(p.features), included: list(p.included), optional: list(p.optional),
    note: text(p.note), words: text(p.words),
    image: /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(p.image) ? p.image : null,
    w: Number(p.w) || 0, h: Number(p.h) || 0,
  }));
  return products.length ? { priceLabel: text(raw.priceLabel) || "MG list price, without VAT", groups, products } : null;
}

const mgKey = s => String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const mgPlain = s => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

function mgUse(catalog) {
  mgCatalog = catalog;
  mgOpen = null;
  mgGroup = "";
  mgFuse = null;
  if (!catalog) return;
  catalog.products.forEach(p => {
    p.key = mgKey(p.model);
    p.hay = " " + mgPlain([p.model, p.name, p.group, p.material, p.words].join(" "));
  });
  if (window.Fuse) {
    mgFuse = new Fuse(catalog.products, { ignoreLocation: true, threshold: 0.34, minMatchCharLength: 2, keys: ["name", "words"] });
  }
}

// ── Search ──────────────────────────────────────────────────────
function mgSearch() {
  const inGroup = p => !mgGroup || p.group === mgGroup;
  const q = mgQuery.trim();
  if (!q) return mgCatalog.products.filter(inGroup);
  // A model number, typed with or without "MG" and spaces.
  const key = mgKey(q);
  if (/\d/.test(key)) {
    const byModel = mgCatalog.products.filter(p => p.key && (p.key.startsWith(key) || p.key.startsWith("MG" + key)));
    const exact = p => (p.key === key || p.key === "MG" + key ? 0 : 1);
    if (byModel.length) return byModel.filter(inGroup).sort((a, b) => exact(a) - exact(b));
  }
  // Every word must start a word in the product.
  const words = mgPlain(q).split(" ").filter(Boolean);
  const byWords = words.length ? mgCatalog.products.filter(p => words.every(w => p.hay.includes(" " + w))) : [];
  if (byWords.length) return byWords.filter(inGroup);
  // Misspellings.
  return mgFuse ? mgFuse.search(q).map(r => r.item).filter(inGroup) : [];
}

// HS's own price, if this model has one under ⚙ Products.
function mgOwnPrice(p) {
  if (!p.key) return 0;
  const own = PRODUCTS.find(x => mgKey(x.sku) === p.key && parseFloat(x.price) > 0);
  return own ? parseFloat(own.price) : 0;
}

// ── Picker ──────────────────────────────────────────────────────
function mgRender() {
  const has = !!mgCatalog;
  document.getElementById("mg-empty").classList.toggle("is-hidden", has);
  document.getElementById("mg-browse").classList.toggle("is-hidden", !has);
  if (!has) return;
  const sel = document.getElementById("mg-group");
  sel.innerHTML = `<option value="">All ${mgCatalog.products.length} products</option>` +
    mgCatalog.groups.map(g => `<option value="${escHtml(g)}"${g === mgGroup ? " selected" : ""}>${escHtml(g)}</option>`).join("");
  document.getElementById("mg-price-label").textContent = `${mgCatalog.priceLabel}. For your reference only: it never prints on a document.`;
  mgRenderList();
}

function mgDetails(p) {
  const row = (label, v) => v && v.length ? `<div><strong>${label}:</strong> ${escHtml(Array.isArray(v) ? v.join("; ") : v)}</div>` : "";
  return `<div class="mg-details">
    ${p.image ? `<img src="${p.image}" alt="">` : ""}
    ${row("Size", p.dims || p.sizes)}${row("Material", p.material)}${row("Features", p.features)}
    ${row("Included", p.included)}${row("Optional", p.optional)}${row("Check", p.note)}
  </div>`;
}

function mgRenderList() {
  const wrap = document.getElementById("mg-list");
  const found = mgSearch();
  if (!found.length) { wrap.innerHTML = `<div class="empty-state">No MG products match.</div>`; return; }
  const more = found.length - MG_MAX_ROWS;
  wrap.innerHTML = found.slice(0, MG_MAX_ROWS).map(p => {
    const i = mgCatalog.products.indexOf(p);
    const own = mgOwnPrice(p);
    return `
    <div class="product-item" data-mg="${i}">
      ${p.image ? `<img class="mg-thumb" src="${p.image}" alt="" loading="lazy">` : `<span class="mg-thumb"></span>`}
      <span class="pinfo">
        <span class="name">${escHtml(p.name)}</span><br>
        <span class="mg-model">${escHtml(p.model || p.group)}</span>
        <button class="mg-more" data-mgmore="${i}" type="button">${mgOpen === i ? "Hide" : "Details"}</button><br>
        <span class="mg-list-price">${p.price ? `MG list LKR ${fmt(p.price)}` : "no MG list price"}</span>
        ${own ? `<br><span class="price">Your price LKR ${fmt(own)}</span>` : ""}
      </span>
      <button class="add-btn" data-mgadd="${i}" title="Add to document" type="button">+</button>
    </div>${mgOpen === i ? mgDetails(p) : ""}`;
  }).join("") + (more > 0 ? `<div class="empty-state">${more} more. Type a name or model to narrow the list.</div>` : "");
}

function mgAdd(i) {
  const p = mgCatalog && mgCatalog.products[i];
  if (!p) return;
  const own = mgOwnPrice(p);
  const picture = p.image && document.getElementById("mg-with-picture").checked;
  lineItems.push({
    id: newItemId(), sku: p.model, description: p.name, manufacturer: "", warranty: "", qty: 1,
    unitPrice: own ? String(own) : "",
    image: picture ? p.image : null, imageW: picture ? p.w : 0, imageH: picture ? p.h : 0, imageSize: "medium",
    excludeTotal: false, fromMg: true, mgList: p.price,
  });
  renderItems();
  showToast(own ? `"${p.name}" added at your price` : `"${p.name}" added. Enter your selling price.`);
}

// Shown under the unit price of a picked line, on this page only.
function mgPriceNote(item) {
  if (!item.fromMg) return "";
  return `<div class="mg-ref" title="Supplier's price, for reference. Not printed on the document.">${
    item.mgList ? `MG list ${fmt(item.mgList)}<br>without VAT, not printed` : "No MG list price"}</div>`;
}

// ── Load / remove ───────────────────────────────────────────────
async function mgLoadFile(file) {
  let catalog = null;
  try { catalog = mgCleanCatalog(JSON.parse(await file.text())); } catch (e) { /* not JSON */ }
  if (!catalog) { showToast("That isn't the MG catalog file."); return; }
  let saved = true;
  try { await mgStore("readwrite", s => s.put(catalog, "catalog")); } catch (e) { saved = false; }
  mgUse(catalog);
  mgRender();
  showToast(saved ? `MG catalog loaded: ${catalog.products.length} products.`
                  : "MG catalog loaded, but this browser couldn't keep it. Load it again next time.", 4000);
}

function mgShowTab(tab) {
  document.querySelectorAll("#picker-tabs [data-picker]").forEach(b => b.classList.toggle("active", b.dataset.picker === tab));
  document.getElementById("own-picker").classList.toggle("is-hidden", tab !== "own");
  document.getElementById("mg-picker").classList.toggle("is-hidden", tab !== "mg");
  if (tab === "mg") mgRender();   // prices under ⚙ Products may have changed
}

async function initMgCatalog() {
  const $ = id => document.getElementById(id);
  $("picker-tabs").addEventListener("click", e => {
    const b = e.target.closest("[data-picker]");
    if (b) mgShowTab(b.dataset.picker);
  });
  $("mg-search").addEventListener("input", e => { mgQuery = e.target.value; mgOpen = null; mgRenderList(); });
  $("mg-group").addEventListener("change", e => { mgGroup = e.target.value; mgOpen = null; mgRenderList(); });
  $("mg-list").addEventListener("click", e => {
    const more = e.target.closest("[data-mgmore]");
    if (more) {
      const i = parseInt(more.dataset.mgmore);
      mgOpen = mgOpen === i ? null : i;
      mgRenderList();
      return;
    }
    const row = e.target.closest("[data-mg]");
    if (row) mgAdd(parseInt(row.dataset.mg));
  });

  const pic = $("mg-with-picture");
  pic.checked = localStorage.getItem(MG_PICTURE_KEY) !== "0";
  pic.addEventListener("change", () => { try { localStorage.setItem(MG_PICTURE_KEY, pic.checked ? "1" : "0"); } catch (e) {} });

  const input = $("mg-file");
  $("mg-load-btn").addEventListener("click", () => input.click());
  $("mg-replace-btn").addEventListener("click", () => input.click());
  input.addEventListener("change", async () => {
    const file = input.files[0];
    if (file) await mgLoadFile(file);
    input.value = "";
  });
  $("mg-remove-btn").addEventListener("click", async () => {
    if (!confirm("Remove the MG catalog from this browser? You can load the file again later.")) return;
    try { await mgStore("readwrite", s => s.delete("catalog")); }
    catch (e) { showToast("Could not remove the MG catalog."); return; }
    mgUse(null);
    mgRender();
    showToast("MG catalog removed from this browser.");
  });

  try { mgUse((await mgStore("readonly", s => s.get("catalog"))) || null); } catch (e) { /* storage blocked: load per visit */ }
  mgRender();
}
