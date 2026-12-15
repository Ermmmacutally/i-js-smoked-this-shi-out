// FF lite: a small, fast day engine for Mode 14. No panel and no calculator: one sales read a day, then
// every store's stock order and the marketing through the game's own wizards. It does no B2B, Web Market or rent.
(async () => {
  if (window.__fflite) window.__fflite.stop();
  if (window.__ff && window.__ff.stop) window.__ff.stop();   // never two bots ordering in one tab
  const BUILD = "lite v1", LOGK = "ff-reader-log:" + location.host, KEY = "ff-lite:" + location.host;
  const cfg = {on: true, cover: 3.5, lot: 500, stock: true, mkt: true, ord: {}};
  try { Object.assign(cfg, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) {} };
  let LOG = []; try { LOG = JSON.parse(localStorage.getItem(LOGK)) || []; } catch (e) {}
  const log = m => {
    console.log("%c[FF lite] " + m, "color:#2445A8;font-weight:bold");
    LOG.push([Date.now(), "14", "Lite: " + String(m).slice(0, 400)]); if (LOG.length > 2000) LOG = LOG.slice(-2000);
    try { localStorage.setItem(LOGK, JSON.stringify(LOG)); } catch (e) {}
  };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const dom = h => new DOMParser().parseFromString(h, "text/html");
  const tx = el => (el && el.textContent || "").replace(/[\u200b-\u200d\ufeff]/g, "").replace(/\s+/g, " ").trim();   // the game's tables carry zero-width spaces
  const num = s => +String(s).replace(/[^\d.]/g, "") || 0;
  const norm = s => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const place = s => norm(String(s).replace(/ship to\s*:?/i, "")).replace(/retail$/, "");
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  // requests: list screens stay 1.03 s apart (the game refuses them under 1.0 s); lite only ever sends the two wizards
  let stopped = false, lastList = 0, hits = 0;
  const req = async (url, body) => {
    const u = new URL(url, location.href);
    if (u.origin !== location.origin) throw new Error("not this game's address");
    if (body != null && !(/ms_sure_wizard/i.test(u.pathname) && /^(procurement|marketingInvest)$/.test(u.searchParams.get("cmd") || ""))) throw new Error("refused: lite only sends stock orders and marketing");
    for (let t = 0; t < 3; t++) {
      if (stopped) throw new Error("stopped");
      if (/table_record/i.test(u.href)) { const w = lastList + 1030 - Date.now(); if (w > 0) await sleep(w); lastList = Date.now(); }
      const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 20000); let h, ok;
      try { const r = await fetch(u.href, {credentials: "same-origin", signal: ctl.signal, ...(body != null ? {method: "POST", headers: {"Content-Type": "application/x-www-form-urlencoded"}, body} : {})}); ok = r.ok; h = await r.text(); hits++; }
      finally { clearTimeout(to); }
      if (body != null && !ok) throw new Error("the game answered with an error page");
      if (h.length > 4000 || !/slow down|too fast/i.test(h)) return h;
      await sleep(600*(t + 1));
    }
    throw new Error("the game kept asking to slow down");
  };
  const formOf = h => {
    const fs = [...dom(h).forms], f = fs.find(x => x.querySelector("[name=nextAction]")) || fs[0]; if (!f) return null;
    const fields = [];
    for (const el of f.elements) { const t = (el.type || "").toLowerCase();
      if (!el.name || el.disabled || /^(submit|button|image|reset|file)$/.test(t) || (/^(checkbox|radio)$/.test(t) && !el.checked)) continue; fields.push([el.name, el.value]); }
    return {action: new URL(f.getAttribute("action") || location.href, location.href).href, fields};
  };
  const send = (h, set) => {
    const f = formOf(h); if (!f) throw new Error("no form on the game's screen");
    const q = new URLSearchParams(); for (const [k, v] of f.fields) if (!Object.hasOwn(set, k)) q.append(k, v); for (const k in set) q.append(k, set[k]);
    return req(f.action, q.toString());
  };
  const plain = h => { const d = dom(h); d.querySelectorAll("script,style,noscript,select").forEach(e => e.remove()); return tx(d.body); };
  const ERR = /not enough[^.]{0,60}|insufficient[^.]{0,60}|invalid[^.]{0,60}|exceed[^.]{0,60}|error[^.]{0,60}|cannot[^.]{0,60}|failed[^.]{0,60}/gi;
  const errIn = (h, before) => { const b = plain(before); return (plain(h).match(ERR) || []).find(m => !b.includes(m)) || ""; };
  const step = async (h, set, next) => {
    const r = await send(h, set), e = errIn(r, h); if (e) throw new Error(`the game said “${e}”`);
    if (next && !dom(r).querySelector(`[data-action='${next}']`)) throw new Error("the game's screen didn't move on");
    return r;
  };
  const WIZ = (cmd, loc) => new URL(`ms_sure_wizard?cmd=${cmd}&locType=${loc}&tpe=FG`, location.href).href;
  const now = () => { const m = tx(document.getElementById("KPI_DAY____")).match(/(\d+)\s*\/\s*(\d+)/) || document.body.innerText.match(/(\d+)\s*\/\s*(\d+)/); return m ? {day: +m[1], max: +m[2]} : null; };
  const live = day => !stopped && cfg.on && (now() || {}).day === day;

  // Retail Sales & Price: one screen with every store's Unit Sold and Unit Remain per product (the day before)
  const readStores = async () => {
    const a = document.getElementById("MENU2_MODE_RTL_SALES"), href = a && a.getAttribute("href"); if (!href) throw new Error("no Retail Sales & Price menu");
    const d = dom(await req(href)); d.querySelectorAll("script,style").forEach(e => e.remove());
    const names = [...new Set([...d.body.querySelectorAll("*")].map(e => (tx(e).match(/^(.{1,40}?)\s*Retail\s*Change Price$/i) || [])[1]).filter(Boolean).map(s => s.trim()))];
    const t = tx(d.body).replace(/Unit Sold.*?Unit Remain/gi, " "), at = names.map(n => [n, t.search(new RegExp(`(?<![A-Za-z])${esc(n)} ?Retail ?Change Price`, "i"))]).filter(x => x[1] >= 0).sort((a, b) => a[1] - b[1]);
    const stores = at.map(([n, i], k) => { const b = t.slice(i + n.length, k + 1 < at.length ? at[k + 1][1] : undefined).replace(/^ ?Retail ?Change Price/i, "");
      return {name: n, items: [...b.matchAll(/([A-Za-z][A-Za-z .'&-]*?)\s+((?:[\d,]+(?:\.\d+)?\s+){4}[\d,]+(?:\.\d+)?)(?=\s|$)/g)].map(r => { const v = r[2].trim().split(/\s+/).map(num); return {name: r[1].trim(), sold: v[0], remain: v[4]}; })}; }).filter(s => s.items.length);
    return {day: +((t.match(/Search Day\s*:?\s*(\d+)/i) || [])[1] || 0), stores};
  };

  // stock: each store up to cover days of its sales; once a store orders, every product rides along (one order a store)
  const linesOf = (s, day, max) => {
    const tr = (cfg.ord[day - 1] || {})[s.name] || {}, lot = cfg.lot, up = q => Math.ceil(q/lot)*lot, left = Math.max(0, max - day);
    const w = s.items.map(it => { const d = it.sold, have = it.remain + (tr[it.name] || 0), t = Math.min(Math.ceil(d*cfg.cover), d*left); return {name: it.name, d, have, t}; });
    if (!w.some(x => x.d > 0 && x.t > x.have)) return [];
    return w.filter(x => x.d > 0).map(x => ({name: x.name, q: x.t > x.have ? up(x.t - x.have) : Math.max(lot, up(x.t + x.d - x.have))}));
  };
  const boxOf = (h, product, names) => {   // the quantity box (P1, P2...) of a product on the wizard's second screen
    const d = dom(h), ps = [...d.querySelectorAll("input[type=hidden]")].map(e => e.name).filter(k => /^P\d+$/.test(k)), body = tx(d.body);
    const own = names.filter(x => !names.some(y => y !== x && y.includes(x) && body.includes(y)));
    const by = ps.find(k => { let e = d.getElementById(k + "_display"); while (e && !own.some(x => tx(e).includes(x))) e = e.parentElement; const hit = e ? own.filter(x => tx(e).includes(x)) : []; return hit.length === 1 && hit[0] === product; });
    const order = own.filter(x => body.includes(x)).sort((a, b) => body.indexOf(a) - body.indexOf(b));
    return by || (order.length === ps.length ? ps[order.indexOf(product)] : null);
  };
  const buy = async (h1, store, lines, names) => {
    const cards = [...dom(h1).querySelectorAll("[data-action^='vendor']")].map(el => ({act: el.getAttribute("data-action"), text: tx(el)}));
    if (!cards.length) throw new Error("no vendors on the order screen");
    const price = (c, p) => { const m = c.text.match(new RegExp(esc(p) + "\\s*:?\\s*([\\d.]+)")); return m ? +m[1] : Infinity; };
    const best = cards.map(c => ({c, cost: lines.reduce((t, l) => t + l.q*price(c, l.name), 0)})).sort((a, b) => a.cost - b.cost)[0];
    const h2 = await step(h1, {nextAction: best.c.act}, "ImmediateCash");
    const dests = [...dom(h2).querySelectorAll("input[type=radio][name^='destination']")].map(e => ({k: e.name, v: e.value, t: tx(e.closest("label,li,tr") || e.parentElement)}));
    const hit = dests.filter(x => place(x.t) === place(store)), dest = hit.length === 1 ? hit[0] : null; if (!dest) throw new Error(`no “${store}” among the places to ship to`);
    const set = {[dest.k]: dest.v, nextAction: "ImmediateCash"};
    for (const l of lines) { const k = boxOf(h2, l.name, names); if (!k) throw new Error(`no ${l.name} on the order screen`); set[k] = l.q; }
    const h3 = await step(h2, set, "PurchaseExecute");
    await step(h3, {nextAction: "PurchaseExecute"});
    return isFinite(best.cost) ? best.cost : null;
  };

  // marketing: the store's lowest Unit Sold, split over Media A/B/C (remainder to A, then B); a store already at its amount isn't sent again
  const media = want => { const b = Math.floor(want/3), r = want % 3; return [b + (r > 0), b + (r > 1), b]; };
  const boxes = h => { const d = dom(h); d.querySelectorAll("script,style").forEach(e => e.remove());
    const ins = [...d.querySelectorAll("input[name^='invest']")], seg = tx(d.body).split(/\(\s*[A-Z]{3}\s*\)/).slice(0, -1);
    return ins.map((e, i) => ({k: e.name, v: num(e.value), t: seg.length === ins.length ? seg[i] : ""})); };
  const market = async (stores, day) => {
    const want = new Map(stores.map(s => [s.name, Math.min(...s.items.map(i => i.sold))]));
    const h1 = await req(WIZ("marketingInvest", "")), cards = [...dom(h1).querySelectorAll("[data-action^='marketing']")].map(el => el.getAttribute("data-action"));
    if (cards.length !== 3) throw new Error("the marketing screen doesn't show Media A, B and C");
    let sent = 0;
    for (const [i, act] of cards.entries()) {
      if (!live(day)) return sent;
      const h2 = await step(h1, {nextAction: act}, "MarketingExecute"), set = {nextAction: "MarketingExecute"};
      for (const [name, w] of want) { const hit = boxes(h2).filter(b => place(b.t).endsWith(place(name))); if (hit.length !== 1) { log(`Day ${day}: no marketing box for ${name}`); continue; }
        const v = media(w)[i]; if (hit[0].v !== v) set[hit[0].k] = v; }
      if (Object.keys(set).length === 1) continue;
      await step(h2, set); sent++;
    }
    return sent;
  };

  // the day: read once, then the orders, then the marketing
  let busy = false, done = 0;
  const run = async day => {
    if (busy || !live(day) || done === day) return; busy = true; done = day;
    if (window.__ff && window.__ff.bot && window.__ff.bot.on) { log(`Day ${day}: the main bot is running in this tab, so lite stays off.`); busy = false; return; }
    const t0 = Date.now(), h0 = hits, max = (now() || {}).max || 0, out = [];
    try {
      let r = await readStores();
      for (let k = 0; r.day && r.day < day - 1 && k < 4 && live(day); k++) { await sleep(1500); r = await readStores(); }   // the sales screen can lag a moment behind the new day
      if (!r.stores.length) { log(`Day ${day}: no stores on Retail Sales & Price, nothing to do.`); return; }
      const names = [...new Set(r.stores.flatMap(s => s.items.map(i => i.name)))];
      if (cfg.stock && day < max) {
        let h1 = null, n = 0; cfg.ord[day] = {};
        for (const s of r.stores) {
          const lines = linesOf(s, day, max); if (!lines.length) continue;
          if (!live(day)) { out.push("the day ended before every order"); break; }
          try { h1 = h1 || await req(WIZ("procurement", "RTL")); await buy(h1, s.name, lines, names); n++;
            cfg.ord[day][s.name] = Object.fromEntries(lines.map(l => [l.name, l.q])); save(); }
          catch (e) { log(`Day ${day}: ${s.name} order: ${e.message}`); }
        }
        for (const d of Object.keys(cfg.ord)) if (+d < day - 2) delete cfg.ord[d];
        save(); out.push(`${n} stock order${n === 1 ? "" : "s"}`);
      }
      if (cfg.mkt && live(day)) { try { const m = await market(r.stores, day); out.push(m ? `marketing sent on ${m} media` : "marketing unchanged"); } catch (e) { log(`Day ${day}: marketing: ${e.message}`); } }
    } catch (e) { log(`Day ${day}: ${e.message}`); }
    finally { busy = false; const t = ((Date.now() - t0)/1000).toFixed(1); log(`Day ${day}: ${out.join(", ") || "nothing sent"} in ${t} s (${hits - h0} requests).`); paint(`day ${day} · ${t} s`); }
  };

  // a small switch at the bottom left: click to turn lite on or off
  const pill = document.createElement("button");
  pill.id = "ff-lite"; pill.type = "button";
  pill.style.cssText = "position:fixed;left:12px;bottom:12px;z-index:2147483647;font:600 12px system-ui,sans-serif;padding:6px 12px;border-radius:999px;border:2px solid #2445A8;cursor:pointer";
  const paint = m => { pill.textContent = `FF lite ${cfg.on ? "on" : "off"}${m ? " · " + m : ""}`; pill.style.background = cfg.on ? "#2445A8" : "#FAFBF8"; pill.style.color = cfg.on ? "#fff" : "#18231E"; };
  pill.onclick = () => { cfg.on = !cfg.on; save(); paint(); log(cfg.on ? "On." : "Off."); if (cfg.on) { done = 0; tick(); } };
  document.getElementById("ff-lite")?.remove(); document.body.appendChild(pill); paint();
  const tick = () => { const n = now(); if (n && cfg.on && !busy && done !== n.day) run(n.day); };
  const iv = setInterval(tick, 200);
  window.__fflite = {stop: () => { stopped = true; clearInterval(iv); pill.remove(); }, cfg, run: () => { done = 0; tick(); }, build: BUILD};
  log(`${BUILD} started: ${cfg.on ? "plays each new day" : "off, click the FF lite button to turn it on"}.`);
  tick();
})();
