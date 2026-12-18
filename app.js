/* monkeydonkey – wyszukiwarka okazji w czasie rzeczywistym (100% statyczna, GitHub Pages) */
(() => {
  const $ = s => document.querySelector(s);
  const LS = {
    get: (k, d) => { try { const v = localStorage.getItem("md_" + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
    set: (k, v) => { try { localStorage.setItem("md_" + k, JSON.stringify(v)); } catch {} },
  };
  const STORES = window.MD_STORES;
  const PUBLIC_PROXIES = [
    u => "https://corsproxy.io/?url=" + encodeURIComponent(u),
    u => "https://api.allorigins.win/raw?url=" + encodeURIComponent(u),
    u => "https://api.codetabs.com/v1/proxy?quest=" + encodeURIComponent(u),
  ];
  const ACCESSORY = ["etui","case","szklo","szkielko","szkla","folia","folie","hydrozel","hydrogel","pokrowiec","obudowa","plecki","nakladka","nakladki","ladowarka","kabel","uchwyt","pasek","bransoleta","oslona","oslonka","glass","cover","adapter","rysik","stylus","powerbank","sluchawki","naklejka","futeral","flip","kabura","spigen","tpu","silikon","silicon","silikonowe","pancerne","pancerny","hybrydowe","magsafe","portfel","wallet","bumper","protector","ochronne","ochronna","ochronny","hartowane","hartowanego","pierscien","ring","popsocket","smycz","torba","stojak","statyw","selfie","9h","3d","5d","privacy","antyspy","kamere","aparat","obiektyw","lens","zestaw szkiel","tfo","matt","shine","nillkin","ringke","uag","otterbox","supcase","esr","wozinsky","hofi","3mk","forcell","tech-protect","mercury","dux ducis"];
  const ACC_RE = /\b(do|dla|na|pod)\s+(telefon|telefonu|smartfon|smartfona|samsung|galaxy|iphone|apple|xiaomi|redmi|poco|motorola|moto|oppo|realme|huawei|honor|nokia|oneplus|google|pixel|vivo|tcl|sony|ekran|aparat)/;
  const CACHE_TTL = 5 * 60 * 1000;

  let settings = {
    proxy: LS.get("proxy", ""),
    fallback: LS.get("fallback", true),
    disabled: LS.get("disabled", []),
  };

  // ---------- helpers ----------
  const norm = s => (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ł/g, "l").replace(/\s+/g, " ").trim();
  const fmt = n => n.toLocaleString("pl-PL", { style: "currency", currency: "PLN" });
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function parsePrice(v) {
    if (v == null) return NaN;
    if (typeof v === "number") return v;
    let s = String(v).replace(/[^\d,.\s\u00a0]/g, "").replace(/[\s\u00a0]/g, "");
    if (!s) return NaN;
    if (s.includes(",") && s.includes(".")) s = s.lastIndexOf(",") > s.lastIndexOf(".") ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
    else if (s.includes(",")) s = s.replace(",", ".");
    else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
    return parseFloat(s);
  }
  const okPrice = p => isFinite(p) && p >= 1 && p < 200000;
  const absUrl = (u, base) => { if (!u || typeof u !== "string") return null; try { return new URL(u, base).href; } catch { return null; } };
  const buildUrl = (tpl, q) => tpl.replace("{q+}", encodeURIComponent(q).replace(/%20/g, "+")).replace("{q}", encodeURIComponent(q));

  // ---------- fetching ----------
  async function fetchText(url, ms = 20000) {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
    try {
      const r = await fetch(url, { signal: ctl.signal });
      if (!r.ok) throw new Error("HTTP " + r.status);
      const txt = await r.text();
      if (txt.length < 500) throw new Error("pusta odpowiedź");
      return txt;
    } finally { clearTimeout(t); }
  }

  async function getPage(target) {
    const key = "md_c_" + target;
    try { const c = JSON.parse(sessionStorage.getItem(key)); if (c && Date.now() - c.t < CACHE_TTL) return c.h; } catch {}
    const tries = [];
    if (settings.proxy) tries.push(settings.proxy.replace(/\/+$/, "") + "/?url=" + encodeURIComponent(target));
    else if (settings.fallback) PUBLIC_PROXIES.forEach(p => tries.push(p(target)));
    if (!tries.length) throw new Error("brak proxy");
    let lastErr;
    for (const u of tries) {
      try {
        const h = await fetchText(u);
        if (/captcha|datadome|cf-chl|Just a moment|Access Denied/i.test(h.slice(0, 4000)) && h.length < 60000) throw new Error("blokada anty-bot");
        try { sessionStorage.setItem(key, JSON.stringify({ t: Date.now(), h })); } catch {}
        return h;
      } catch (e) { lastErr = e; }
    }
    throw lastErr || new Error("błąd pobierania");
  }

  // ---------- extraction ----------
  function fromJsonLd(doc, base) {
    const out = [];
    const take = (p) => {
      if (!p || typeof p !== "object") return;
      const types = [].concat(p["@type"] || []);
      if (types.includes("ItemList") && p.itemListElement) return [].concat(p.itemListElement).forEach(e => take(e.item || e));
      if (p["@graph"]) return [].concat(p["@graph"]).forEach(take);
      if (types.includes("Product") || p.offers) {
        const offers = [].concat(p.offers || []);
        let price = NaN;
        for (const o of offers) {
          const c = parsePrice(o.lowPrice ?? o.price ?? (o.priceSpecification && o.priceSpecification.price));
          if (okPrice(c) && !(c >= price)) price = c;
        }
        if (p.name && okPrice(price)) out.push({ title: p.name, price, url: absUrl(p.url || (offers[0] && offers[0].url) || "", base), img: absUrl([].concat(p.image || [])[0]?.url || [].concat(p.image || [])[0] || "", base) });
      }
    };
    doc.querySelectorAll('script[type="application/ld+json"]').forEach(s => {
      try { [].concat(JSON.parse(s.textContent)).forEach(take); } catch {}
    });
    return out;
  }

  const NAME_KEYS = ["name", "title", "productName", "product_name", "displayName", "fullName"];
  const PRICE_KEYS = ["price", "finalPrice", "priceGross", "salePrice", "currentPrice", "minPrice", "lowestPrice", "grossPrice", "promoPrice", "amount", "priceValue", "gross", "brutto", "priceBrutto", "value"];
  const URL_KEYS = ["url", "link", "href", "productUrl", "webUrl", "slug", "path"];
  const IMG_KEYS = ["image", "img", "imageUrl", "photo", "thumbnail", "mainImage", "picture"];

  function priceOf(o, depth = 0) {
    for (const k of PRICE_KEYS) {
      if (!(k in o)) continue;
      const v = o[k];
      if (typeof v === "number" || typeof v === "string") { const p = parsePrice(v); if (okPrice(p)) return p; }
      else if (v && typeof v === "object" && depth < 2) { const p = priceOf(v, depth + 1); if (okPrice(p)) return p; }
    }
    return NaN;
  }
  function strOf(o, keys) { for (const k of keys) { const v = o[k]; if (typeof v === "string" && v.length > 1) return v; if (v && typeof v === "object" && typeof v.url === "string") return v.url; if (Array.isArray(v) && typeof v[0] === "string") return v[0]; } return null; }

  function fromEmbeddedJson(doc, base) {
    const out = [];
    const walk = (o, d) => {
      if (!o || typeof o !== "object" || d > 14) return;
      if (Array.isArray(o)) return o.forEach(x => walk(x, d + 1));
      const name = strOf(o, NAME_KEYS);
      if (name && name.length > 6 && name.length < 300) {
        const price = priceOf(o);
        if (okPrice(price)) {
          const u = strOf(o, URL_KEYS);
          out.push({ title: name, price, url: u ? absUrl(u, base) : null, img: absUrl(strOf(o, IMG_KEYS) || "", base) });
        }
      }
      for (const k in o) walk(o[k], d + 1);
    };
    doc.querySelectorAll("script:not([src])").forEach(s => {
      const t = s.textContent.trim();
      if (t.length < 60 || s.type === "application/ld+json") return;
      let j = null;
      try { j = JSON.parse(t); } catch {
        const m = t.match(/=\s*(\{[\s\S]*\}|\[[\s\S]*\])\s*;?\s*$/);
        if (m) try { j = JSON.parse(m[1]); } catch {}
      }
      if (j) walk(j, 0);
    });
    return out;
  }

  const PRICE_RE = /(\d{1,3}(?:[ \u00a0.]\d{3})+|\d+)(?:[,.](\d{2}))?\s*(?:zł|PLN)/i;

  function fromDom(doc, base) {
    const out = [];
    // 1) atrybuty data-* z nazwą i ceną (np. Ceneo)
    doc.querySelectorAll("[data-productname],[data-product-name],[data-name]").forEach(el => {
      const title = el.getAttribute("data-productname") || el.getAttribute("data-product-name") || el.getAttribute("data-name");
      const pAttr = [...el.attributes].find(a => /price/i.test(a.name) && okPrice(parsePrice(a.value)));
      if (!title || !pAttr) return;
      const a = el.querySelector("a[href]");
      const img = el.querySelector("img");
      out.push({ title, price: parsePrice(pAttr.value), url: a ? absUrl(a.getAttribute("href"), base) : null, img: img ? absUrl(img.getAttribute("data-original") || img.getAttribute("data-src") || img.getAttribute("src") || "", base) : null });
    });
    // 2) heurystyka: tekst z ceną -> najbliższy kontener z linkiem do produktu
    const walker = doc.createTreeWalker(doc.body || doc, NodeFilter.SHOW_TEXT);
    const seen = new Set();
    let n;
    while ((n = walker.nextNode())) {
      const txt = n.textContent;
      if (txt.length > 60 || !/\d/.test(txt)) continue;
      let el = n.parentElement, priceTxt = txt;
      const par = el && el.parentElement;
      const parTxt = par ? par.textContent.replace(/\s+/g, " ").trim() : "";
      // cena rozbita na kilka elementów: <span>1 049</span><span>,99 zł</span>
      if (par && parTxt.length <= 40 && PRICE_RE.test(parTxt)) { el = par; priceTxt = parTxt; }
      else if (!PRICE_RE.test(priceTxt)) continue;
      if (!el || seen.has(el) || el.closest("del,s,strike,[class*=old],[class*=Old],[class*=crossed],[class*=before],[class*=regular]")) continue;
      seen.add(el);
      const m = priceTxt.match(PRICE_RE);
      const price = parsePrice(m[1] + (m[2] ? "," + m[2] : ""));
      if (!okPrice(price)) continue;
      let box = el;
      for (let i = 0; i < 8 && box; i++) {
        box = box.parentElement;
        if (!box) break;
        const links = [...box.querySelectorAll("a[href]")].filter(a => (a.textContent.trim().length > 12 || a.title || a.querySelector("img[alt]")));
        if (links.length) {
          if (box.textContent.length > 3000) break;
          const a = links.sort((x, y) => (y.title || y.textContent).trim().length - (x.title || x.textContent).trim().length)[0];
          const imgEl = box.querySelector("img");
          const title = (a.title || a.textContent || imgEl?.alt || "").replace(/\s+/g, " ").trim();
          if (title.length > 8) out.push({ title: title.slice(0, 200), price, url: absUrl(a.getAttribute("href"), base), img: imgEl ? absUrl(imgEl.getAttribute("data-src") || imgEl.getAttribute("data-original") || imgEl.getAttribute("src") || "", base) : null });
          break;
        }
      }
    }
    return out;
  }

  function extract(html, base) {
    const doc = new DOMParser().parseFromString(html, "text/html");
    let items = fromJsonLd(doc, base);
    if (items.length < 3) items = items.concat(fromEmbeddedJson(doc, base));
    if (items.length < 3) items = items.concat(fromDom(doc, base));
    const map = new Map();
    for (const it of items) {
      if (it.img && (it.img.startsWith("data:") || !/^https?:/.test(it.img))) it.img = null;
      const k = norm(it.title).slice(0, 80) + "|" + (it.url || "");
      const prev = map.get(k);
      if (!prev || it.price < prev.price) map.set(k, it);
    }
    return [...map.values()];
  }

  // ---------- filtering ----------
  function filterItems(items, q) {
    const tokens = norm(q).split(/[\s\-\/]+/).filter(t => t.length > 0);
    const strict = $("#strict").checked, noAcc = $("#noAcc").checked;
    const pmin = parseFloat($("#pmin").value) || 0, pmax = parseFloat($("#pmax").value) || Infinity;
    const qWantsAcc = ACCESSORY.some(a => norm(q).includes(a));
    let res = items.filter(it => {
      const t = norm(it.title).replace(/[\-\/]/g, " ");
      if (it.price < pmin || it.price > pmax) return false;
      if (strict && !tokens.every(tk => t.includes(tk))) return false;
      if (noAcc && !qWantsAcc && (ACC_RE.test(t) || ACCESSORY.some(a => new RegExp("(^|[^a-z0-9])" + a.replace(/[-]/g, "\\$&") + "([^a-z0-9]|$)").test(t)))) return false;
      return true;
    });
    if (noAcc && !qWantsAcc && res.length >= 2) {
      // przepaść cenowa: jeśli najtańsze oferty są wielokrotnie tańsze od reszty, to akcesoria/części – utnij je
      const pr = res.map(r => r.price).sort((x, y) => x - y);
      let cut = 0, best = 1;
      for (let i = 0; i < pr.length - 1; i++) {
        const ratio = pr[i + 1] / pr[i];
        if (ratio > best && pr[i + 1] >= 50) { best = ratio; cut = pr[i + 1]; }
      }
      if (best >= 2.5) res = res.filter(r => r.price >= cut);
    }
    return res.sort((a, b) => a.price - b.price);
  }

  // ---------- UI ----------
  let all = [], currentQ = "", runId = 0;

  function renderStores(q, states = {}) {
    $("#stores").innerHTML = STORES.filter(s => !settings.disabled.includes(s.id)).map(s => {
      const st = states[s.id] || {};
      const label = st.state === "ok" ? `${st.count}` : st.state === "err" ? "✕" : st.state === "loading" ? "…" : "";
      return `<a class="chip ${st.state || ""}" href="${esc(q ? buildUrl(s.search, q) : "#")}" target="_blank" rel="noopener" title="${esc(st.err || "Otwórz wyszukiwanie w sklepie")}"><span class="dot"></span>${esc(s.name)} <b>${label}</b></a>`;
    }).join("");
  }

  function render() {
    const items = filterItems(all, currentQ);
    $("#empty").classList.toggle("hidden", !(currentQ && items.length === 0 && all.length));
    if (!items.length) { $("#results").innerHTML = ""; $("#summary").classList.add("hidden"); return; }
    const prices = items.map(i => i.price);
    const min = prices[0], max = prices[prices.length - 1], med = prices[Math.floor(prices.length / 2)];
    const shops = new Set(items.map(i => i.store)).size;
    $("#summary").classList.remove("hidden");
    $("#summary").innerHTML = `
      <div class="stat"><small>Najtaniej</small><strong style="color:var(--good)">${fmt(min)}</strong><small>${esc(items[0].store)}</small></div>
      <div class="stat"><small>Mediana</small><strong>${fmt(med)}</strong></div>
      <div class="stat"><small>Najdrożej</small><strong>${fmt(max)}</strong></div>
      <div class="stat"><small>Oszczędzasz vs mediana</small><strong>${fmt(med - min)}</strong><small>${items.length} ofert · ${shops} źródeł</small></div>`;
    $("#results").innerHTML = items.slice(0, 120).map((it, i) => `
      <a class="item ${i === 0 ? "best" : ""}" href="${esc(it.url || it.searchUrl)}" target="_blank" rel="noopener nofollow">
        ${it.img ? `<img src="${esc(it.img)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.outerHTML='<div class=noimg></div>'">` : `<div class="noimg"></div>`}
        <div><div class="t">${esc(it.title)}${i === 0 ? '<span class="badge">NAJLEPSZA CENA</span>' : ""}</div>
        <div class="s"><span style="color:${esc(it.color)}">●</span> ${esc(it.store)}${it.store.startsWith("Ceneo") ? " · najniższa cena spośród sklepów na Ceneo" : ""}</div></div>
        <div class="price">${fmt(it.price)}</div>
      </a>`).join("");
  }

  async function search(q) {
    const id = ++runId;
    currentQ = q; all = [];
    history.replaceState(null, "", "?q=" + encodeURIComponent(q));
    document.title = q + " – monkeydonkey";
    const states = {};
    const active = STORES.filter(s => !settings.disabled.includes(s.id));
    active.forEach(s => states[s.id] = { state: "loading" });
    renderStores(q, states); render();
    await Promise.all(active.map(async s => {
      const url = buildUrl(s.search, q);
      try {
        const html = await getPage(url);
        if (id !== runId) return;
        const items = extract(html, url).map(it => ({ ...it, store: s.name, color: s.color, searchUrl: url }));
        all.push(...items);
        states[s.id] = { state: items.length ? "ok" : "err", count: filterItems(items, q).length, err: items.length ? "" : "Nie znaleziono cen na stronie (zmieniona struktura lub blokada)" };
      } catch (e) {
        if (id !== runId) return;
        states[s.id] = { state: "err", err: String(e.message || e) };
      }
      renderStores(q, states); render();
    }));
  }

  // ---------- settings ----------
  function openSettings() {
    $("#proxyUrl").value = settings.proxy;
    $("#useFallback").checked = settings.fallback;
    $("#storeToggles").innerHTML = STORES.map(s => `<label><input type="checkbox" data-id="${s.id}" ${settings.disabled.includes(s.id) ? "" : "checked"}> ${esc(s.name)}</label>`).join("");
    $("#settings").showModal();
  }
  $("#saveSettings").addEventListener("click", () => {
    settings.proxy = $("#proxyUrl").value.trim();
    settings.fallback = $("#useFallback").checked;
    settings.disabled = [...document.querySelectorAll("#storeToggles input")].filter(i => !i.checked).map(i => i.dataset.id);
    LS.set("proxy", settings.proxy); LS.set("fallback", settings.fallback); LS.set("disabled", settings.disabled);
    $("#proxyWarn").classList.toggle("hidden", !!settings.proxy);
    renderStores(currentQ);
    if (currentQ) search(currentQ);
  });
  $("#settingsBtn").addEventListener("click", openSettings);
  $("#searchForm").addEventListener("submit", e => { e.preventDefault(); const q = $("#q").value.trim(); if (q) search(q); });
  ["#strict", "#noAcc", "#pmin", "#pmax"].forEach(s => $(s).addEventListener("input", render));

  // init: ?proxy=… pozwala jednorazowo ustawić proxy linkiem
  const params = new URLSearchParams(location.search);
  if (params.get("proxy")) { settings.proxy = params.get("proxy"); LS.set("proxy", settings.proxy); }
  $("#proxyWarn").classList.toggle("hidden", !!settings.proxy);
  renderStores("");
  if (params.get("q")) { $("#q").value = params.get("q"); search(params.get("q")); }

  window.__md = { extract, parsePrice, filterItems }; // do testów
})();
