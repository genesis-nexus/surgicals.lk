// ═══════════════════════════════════════════════════════════════
// SUPPLIER CATALOGUE (MG Medicals) — search and pick for the bills page.
//
// This repository and the site are public, and the page's password is only
// checked in the browser. So the catalogue is split in two:
//   mg/catalog.json + mg/img/   names, models, specs, pictures. Public.
//   mg/prices.enc.json          list prices and price notes, encrypted with
//                               AES-GCM. Optional: the picker works without it.
// The price code that opens the second file is made at random on this page and
// is never stored in the repo. NEVER commit the plain price file.
//
// The supplier's list price is a reference for staff. It is kept on the line
// item as `mgList`, is never used as the unit price, and buildDocModel() does
// not read it, so it can't reach the PDF or DOCX.
// ═══════════════════════════════════════════════════════════════
const MG_FILE_TYPE = "hs-mg-catalog";
const MG_LOCKED_TYPE = "hs-mg-prices-locked";
const MG_DB = "hs_mg_catalog";
const MG_PICTURE_KEY = "hs_mg_add_picture";
const MG_MAX_ROWS = 60;
const MG_ROUNDS = 600000;

let mgCatalog = null;   // { groups, products } from mg/catalog.json
let mgPrices = null;    // { label, items: { "model|name": { price, note } } }, or null
let mgLocked = null;    // the encrypted price file, or null when the site has none
let mgCode = null;      // the price code this browser remembers
let mgOpened = false;   // whether mgCode opened mgLocked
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

const mgSave = (key, value) => mgStore("readwrite", s => (value === null ? s.delete(key) : s.put(value, key)));
const mgLoad = key => mgStore("readonly", s => s.get(key));

// ── Prices ──────────────────────────────────────────────────────
const mgPriceKey = p => `${p.model || ""}|${p.name}`;

// Keep only what the picker uses, so a wrong or altered file can't put
// anything unexpected on the page.
function mgCleanPrices(raw) {
  if (!raw || raw.type !== MG_FILE_TYPE || raw.version !== 1 || !Array.isArray(raw.products)) return null;
  const items = {};
  let count = 0;
  raw.products.forEach(p => {
    if (!p || typeof p.name !== "string") return;
    const price = typeof p.price === "number" && p.price > 0 ? p.price : null;
    const note = typeof p.note === "string" ? p.note : "";
    if (price) count++;
    if (price || note) items[mgPriceKey(p)] = { price, note };
  });
  const label = typeof raw.priceLabel === "string" && raw.priceLabel ? raw.priceLabel : "MG list price, without VAT";
  return count ? { label, items } : null;
}

const mgPriceOf = p => (mgPrices && mgPrices.items[mgPriceKey(p)]) || { price: null, note: "" };

// 25 random characters (125 bits), without the look-alikes I, L, O and U.
const MG_LETTERS = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
function mgNewCode() {
  return Array.from(crypto.getRandomValues(new Uint8Array(25)), b => MG_LETTERS[b & 31]).join("").replace(/(.{5})(?=.)/g, "$1-");
}
const mgTidyCode = c => String(c || "").toUpperCase().replace(/O/g, "0").replace(/[IL]/g, "1").replace(/[^0-9A-Z]/g, "");

const mgToB64 = bytes => { let s = ""; bytes.forEach(b => { s += String.fromCharCode(b); }); return btoa(s); };
const mgFromB64 = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));

async function mgDeriveKey(code, salt, rounds) {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(mgTidyCode(code)), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt, iterations: rounds }, base,
    { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

async function mgLock(prices, code) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await mgDeriveKey(code, salt, MG_ROUNDS);
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(JSON.stringify(prices)));
  return { type: MG_LOCKED_TYPE, version: 1, rounds: MG_ROUNDS, salt: mgToB64(salt), iv: mgToB64(iv), data: mgToB64(new Uint8Array(data)) };
}

// The prices, or null when the code doesn't open the file.
async function mgUnlock(locked, code) {
  try {
    const key = await mgDeriveKey(code, mgFromB64(locked.salt), locked.rounds);
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: mgFromB64(locked.iv) }, key, mgFromB64(locked.data));
    const prices = JSON.parse(new TextDecoder().decode(plain));
    return prices && prices.items ? prices : null;
  } catch (e) { return null; }
}

const mgKey = s => String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const mgPlain = s => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

function mgUse(catalog) {
  mgCatalog = catalog;
  catalog.products.forEach(p => {
    p.group = catalog.groups[p.group] || "Other";
    p.src = p.picture ? `mg/img/${encodeURIComponent(p.id)}.jpg` : null;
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
  document.getElementById("mg-loading").classList.toggle("is-hidden", !!mgCatalog);
  document.getElementById("mg-browse").classList.toggle("is-hidden", !mgCatalog);
  if (!mgCatalog) return;
  const sel = document.getElementById("mg-group");
  sel.innerHTML = `<option value="">All ${mgCatalog.products.length} products</option>` +
    mgCatalog.groups.map(g => `<option value="${escHtml(g)}"${g === mgGroup ? " selected" : ""}>${escHtml(g)}</option>`).join("");
  mgRenderPriceBox();
  mgRenderList();
}

function mgRenderPriceBox() {
  const show = (id, on) => document.getElementById(id).classList.toggle("is-hidden", !on);
  document.getElementById("mg-price-label").textContent = mgPrices
    ? `${mgPrices.label}. For your reference only: it never prints on a document.`
    : mgLocked ? "MG's prices are locked. Enter the price code once and this browser remembers it."
               : "MG's prices aren't on this page yet. Products, specs and pictures are.";
  show("mg-code-row", !!mgLocked && !mgOpened);
  show("mg-forget-btn", !!mgPrices);
}

function mgDetails(p) {
  const { note } = mgPriceOf(p);
  const row = (label, v) => v && v.length ? `<div><strong>${label}:</strong> ${escHtml(Array.isArray(v) ? v.join("; ") : v)}</div>` : "";
  return `<div class="mg-details">
    ${p.src ? `<img src="${p.src}" alt="">` : ""}
    ${row("Size", p.dims || p.sizes)}${row("Material", p.material)}${row("Features", p.features)}
    ${row("Included", p.included)}${row("Optional", p.optional)}${row("Check", note)}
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
    const { price } = mgPriceOf(p);
    return `
    <div class="product-item" data-mg="${i}">
      ${p.src ? `<img class="mg-thumb" src="${p.src}" alt="" loading="lazy">` : `<span class="mg-thumb"></span>`}
      <span class="pinfo">
        <span class="name">${escHtml(p.name)}</span><br>
        <span class="mg-model">${escHtml(p.model || p.group)}</span>
        <button class="mg-more" data-mgmore="${i}" type="button">${mgOpen === i ? "Hide" : "Details"}</button><br>
        ${mgPrices ? `<span class="mg-list-price">${price ? `MG list LKR ${fmt(price)}` : "no MG list price"}</span>` : ""}
        ${own ? `<br><span class="price">Your price LKR ${fmt(own)}</span>` : ""}
      </span>
      <button class="add-btn" data-mgadd="${i}" title="Add to document" type="button">+</button>
    </div>${mgOpen === i ? mgDetails(p) : ""}`;
  }).join("") + (more > 0 ? `<div class="empty-state">${more} more. Type a name or model to narrow the list.</div>` : "");
}

// The picture as a data: URL, which is what the exporters need.
async function mgPicture(p) {
  try {
    const resp = await fetch(p.src);
    if (!resp.ok) return null;
    const blob = await resp.blob();
    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch (e) { return null; }
}

async function mgAdd(i) {
  const p = mgCatalog && mgCatalog.products[i];
  if (!p) return;
  const own = mgOwnPrice(p);
  const picture = p.src && document.getElementById("mg-with-picture").checked ? await mgPicture(p) : null;
  lineItems.push({
    id: newItemId(), sku: p.model, description: p.name, manufacturer: "", warranty: "", qty: 1,
    unitPrice: own ? String(own) : "",
    image: picture, imageW: picture ? p.w : 0, imageH: picture ? p.h : 0, imageSize: "medium",
    excludeTotal: false, fromMg: true, mgList: mgPriceOf(p).price,
  });
  renderItems();
  showToast(own ? `"${p.name}" added at your price` : `"${p.name}" added. Enter your selling price.`);
}

// Shown under the unit price of a picked line, on this page only.
function mgPriceNote(item) {
  if (!item.fromMg || !item.mgList) return "";
  return `<div class="mg-ref" title="Supplier's price, for reference. Not printed on the document.">MG list ${fmt(item.mgList)}<br>without VAT, not printed</div>`;
}

// ── Price code and price file ───────────────────────────────────
async function mgEnterCode() {
  const input = document.getElementById("mg-code");
  const code = mgTidyCode(input.value);
  if (!code) return;
  const prices = await mgUnlock(mgLocked, code);
  if (!prices) { showToast("That price code doesn't open MG's prices. Check it and try again."); return; }
  input.value = "";
  mgPrices = prices;
  mgCode = code;
  mgOpened = true;
  try { await mgSave("code", code); await mgSave("prices", null); } catch (e) { /* asked again next time */ }
  mgRender();
  showToast("MG's prices are open in this browser.");
}

// Lock a plain price file for the website. Nothing is uploaded: the locked
// file downloads here, and is then committed as mg/prices.enc.json.
async function mgLockFile(file) {
  let prices = null;
  try { prices = mgCleanPrices(JSON.parse(await file.text())); } catch (e) { /* not JSON */ }
  if (!prices) { showToast("That isn't the MG price file."); return; }
  // Keep the code for a new price list, unless it isn't the one the site uses.
  const known = mgCode && (!mgLocked || mgOpened) ? mgCode : null;
  const code = known ? known.replace(/(.{5})(?=.)/g, "$1-") : mgNewCode();
  const locked = await mgLock(prices, code);
  mgPrices = prices;
  mgCode = mgTidyCode(code);
  try { await mgSave("code", mgCode); await mgSave("prices", prices); } catch (e) { /* this visit only */ }
  const url = URL.createObjectURL(new Blob([JSON.stringify(locked)], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url; a.download = "prices.enc.json"; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  document.getElementById("mg-new-code").textContent = code;
  document.getElementById("mg-new-code-box").classList.remove("is-hidden");
  mgRender();
}

async function mgForget() {
  if (!confirm("Remove MG's prices and the price code from this browser?")) return;
  try { await mgSave("code", null); await mgSave("prices", null); }
  catch (e) { showToast("Could not remove the prices."); return; }
  mgPrices = null;
  mgCode = null;
  mgOpened = false;
  document.getElementById("mg-new-code").textContent = "";
  document.getElementById("mg-new-code-box").classList.add("is-hidden");
  mgRender();
  showToast("MG's prices removed from this browser.");
}

async function mgFindPrices() {
  try {
    const resp = await fetch("mg/prices.enc.json", { cache: "no-cache" });
    const locked = resp.ok ? await resp.json() : null;
    if (locked && locked.type === MG_LOCKED_TYPE && locked.version === 1) mgLocked = locked;
  } catch (e) { /* none on the site, or offline */ }
  try {
    mgCode = (await mgLoad("code")) || null;
    if (mgLocked && mgCode) mgPrices = await mgUnlock(mgLocked, mgCode);
    mgOpened = !!mgPrices;
    if (!mgPrices) mgPrices = (await mgLoad("prices")) || null;
    // The first version of this tab kept a whole catalogue file here.
    const old = await mgLoad("catalog");
    if (old) {
      if (!mgPrices) {
        mgPrices = mgCleanPrices({ ...old, type: MG_FILE_TYPE, version: 1 });
        if (mgPrices) await mgSave("prices", mgPrices);
      }
      await mgSave("catalog", null);
    }
  } catch (e) { /* storage blocked */ }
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

  $("mg-code-btn").addEventListener("click", mgEnterCode);
  $("mg-code").addEventListener("keydown", e => { if (e.key === "Enter") mgEnterCode(); });
  $("mg-forget-btn").addEventListener("click", mgForget);
  const input = $("mg-file");
  $("mg-lock-btn").addEventListener("click", () => input.click());
  input.addEventListener("change", async () => {
    const file = input.files[0];
    if (file) await mgLockFile(file);
    input.value = "";
  });

  try {
    const resp = await fetch("mg/catalog.json", { cache: "no-cache" });
    if (!resp.ok) throw new Error(resp.status);
    mgUse(await resp.json());
  } catch (e) {
    $("mg-loading").textContent = "The MG catalog couldn't load. Check your connection and reload the page.";
    return;
  }
  mgRender();
  await mgFindPrices();
  mgRender();
}
