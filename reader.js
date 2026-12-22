//only i know how this work gg

(async () => {
  if (window.__ff && window.__ff.stop) window.__ff.stop();
  document.getElementById("ff-reader-box")?.remove(); document.getElementById("ff-calc")?.remove();
  const V = 4, BUILD = "v13.31", LIST = 1030, CLICK = 1500, DEV = 0.0203, DEVN = 8;
  const MODE = String(window.__FF_MODE || ""), TAG = MODE;
  const LOGK = "ff-reader-log:" + location.host;
  let LOG = []; try { LOG = JSON.parse(localStorage.getItem(LOGK)) || []; } catch (e) {}
  const log = m => {
    console.log("%c[FF] " + m, "color:#2445A8;font-weight:bold");
    LOG.push([Date.now(), TAG, String(m).slice(0, 400)]); if (LOG.length > 2000) LOG = LOG.slice(-2000);
    try { localStorage.setItem(LOGK, JSON.stringify(LOG)); } catch (e) {}
  };
  const toNum = s => s == null ? null : +String(s).replace(/[^\d.]/g, "");
  const dom = h => new DOMParser().parseFromString(h, "text/html");
  const text = h => dom(h).body.textContent.replace(/\s+/g, " ");
  const $id = id => document.getElementById(id);
  const hrefOf = a => { const h = a && a.getAttribute("href"); return h && !/^(#|javascript:)/i.test(h) ? h : null; };
  const menus = () => [...document.querySelectorAll('[id^="MENU2_"]')];
  const sec = ms => (Math.max(0, ms)/1000).toFixed(1) + " s", after = ms => ms < 100 ? "at once" : "after " + sec(ms);

  const waits = new Set();
  const wake = () => { const now = Date.now(); for (const w of waits) if (now >= w.at) { waits.delete(w); w.go(); } };
  const sleep = ms => new Promise(go => { const w = {at: Date.now() + ms, go}; waits.add(w); setTimeout(() => { if (waits.delete(w)) go(); }, ms); });

  const KEY = "ff-reader:" + location.host + (TAG ? ":" + TAG : "");
  let mem = {}; try { mem = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) {} };

  const kindOf = url => /table_record/i.test(url) ? "list" : /ajax\.php/i.test(url) ? "ajax" : "page";
  const floors = {list: LIST, page: 0, ajax: 0}, gaps = {}, lastAt = {}, slowAt = {};
  for (const [k, v] of Object.entries(mem.gapFloors || {})) if (k in floors) floors[k] = Math.min(3000, Math.max(floors[k], +v || 0));
  for (const k in floors) gaps[k] = floors[k];
  const devCycle = () => {   // a fresh run of DEVN factors that sum to DEVN: DEVN/2 ± pairs, so the ±DEV wobble nets zero every DEVN clicks (same average pace)
    const a = []; for (let i = 0; i < DEVN / 2; i++) { const d = Math.random() * DEV; a.push(1 + d, 1 - d); }
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  const jcyc = {};   // per kind: pop one factor per click; refill with a fresh cycle when empty
  const dev = k => { let a = jcyc[k]; if (!a || !a.length) a = jcyc[k] = devCycle(); return a.pop(); };
  let hits = 0;
  const URG = {};
  const hold = k => {
    if (k !== "list" || !dayAt || dayLen < 10000 || !BOT.on || BOT.dry || !$id("MENU2_B2Bincm")) return 0;
    const due = dayAt + dayLen - Date.now(); return due < 1200 && due > -1500 ? 50 : 0;
  };
  const pace = async (k, ms = gaps[k], urgent) => {
    if (urgent) URG[k] = (URG[k] || 0) + 1;
    else if (ms > 0) ms = Math.round(ms * dev(k));   // wobble the gap by up to ±DEV (never below the game's floor, since 1030×(1-0.0203)=1009 > the 1 s limit)
    try { for (let w; (w = Math.max((lastAt[k] || 0) + ms - Date.now(), urgent ? 0 : URG[k] ? 30 : hold(k))) > 0;) await sleep(w); lastAt[k] = Date.now(); }
    finally { if (urgent) URG[k]--; }
  };
  const LOCKED = /PRC|PRICE/i;
  const cmds = (url, body, k = "cmd") => [...new URL(url, location.href).searchParams.getAll(k), ...(body ? new URLSearchParams(body).getAll(k) : [])];
  const ONROW = /^ACTION_ON_ROW$/i;
  let sentN = 0, writes = 0, posting = 0, CUR = null;
  const GOT = new Map();
  const req = async (url, body, meta) => {
    if (/SPACE_CANCEL/i.test(url)) throw new Error("refused: that link cancels a rental");
    const cs = cmds(url, body), acts = cmds(url, body, "action");
    if (cs.some(c => LOCKED.test(c))) throw new Error("refused: selling prices are locked");
    if (cs.some(c => /TOBUY/i.test(c))) throw new Error("refused: the team never buys on the Web Market");
    if (cs.some(c => /CANCEL/i.test(c)) || acts.some(a => /cancel/i.test(a))) throw new Error("refused: the bot never cancels anything");
    if (cs.some(c => ONROW.test(c)) && (body == null || !acts.length || acts.some(a => a !== "approve"))) throw new Error("refused: on a Transactions row the bot only approves");
    if (body != null && new URL(url, location.href).origin !== location.origin) throw new Error("refused: not this game's address");
    if (body != null && !cs.some(c => ONROW.test(c))) { sentN++; if (CUR) CUR.sent = true; }
    const k = kindOf(url);
    for (let t = 0; ; t++) {
      await pace(k, gaps[k], !!(meta && meta.urgent)); hits++;
      const at = Date.now(), w0 = posting ? -1 : writes, ctl = typeof AbortController === "function" ? new AbortController() : null, to = ctl && setTimeout(() => ctl.abort(), 20000);
      const opt = {credentials: "same-origin", signal: ctl ? ctl.signal : undefined};
      if (body != null) Object.assign(opt, {method: "POST", headers: {"Content-Type": "application/x-www-form-urlencoded", ...(/ajax\.php/i.test(url) ? {"X-Requested-With": "XMLHttpRequest"} : {})}, body});
      let h, ok = true; if (body != null) { writes++; posting++; } try { const r = await fetch(url, opt); ok = r.ok; h = await r.text(); } finally { clearTimeout(to); if (body != null) posting--; }
      if (body != null && !ok) throw new Error("the game answered with an error page");
      if (h.length > 4000 || !/slow down|too fast/i.test(h)) { if (gaps[k] > floors[k] && Date.now() - (slowAt[k] || 0) > 30000) gaps[k] = Math.max(floors[k], gaps[k] - 200); if (body == null) GOT.set(url, {at, w: w0, h}); if (meta) meta.at = at; return h; }
      const again = t || Date.now() - (slowAt[k] || 0) < 60000, what = k === "list" ? "list screens" : k === "ajax" ? "approvals" : "screens and orders";
      if (again) { floors[k] = Math.min(3000, floors[k] + (k === "list" ? 100 : 150)); mem.gapFloors = {...floors}; save(); gaps[k] = Math.min(Math.max(gaps[k]*1.5, floors[k], 300), 6000); }
      slowAt[k] = Date.now();
      log(again ? `The game asked to slow down again (${what}): ${sec(gaps[k])} apart for a while, then at least ${sec(floors[k])}.` : `The game asked to slow down (${what}): trying again in ${sec(Math.max(gaps[k], 400))}.`);
      if (t >= 2) { if (body != null) throw new Error("the game kept asking to slow down"); return h; }
      await sleep(Math.max(gaps[k], 400));
    }
  };
  const INF = new Map();
  const get = async (url, reuse, meta) => {
    if (reuse && INF.has(url)) try { await INF.get(url); } catch (e) {}
    const c = reuse && GOT.get(url);
    if (c && c.w === writes && Date.now() - c.at < reuse) { if (meta) meta.at = c.at; return c.h; }
    const p = req(url, null, meta); INF.set(url, p);
    try { return await p; } finally { if (INF.get(url) === p) INF.delete(url); }
  };
  const post = (url, body) => req(url, body);
  const page = async (id, reuse, meta) => { const h = hrefOf($id(id)); if (!h) throw new Error("Menu " + id + " not found. Open your game page first."); return get(h, reuse, meta); };
  const quiet = async (job, name) => { try { await job(); } catch (e) { if (name) log(name + ": " + e.message); } };

  let D = null, ready = false, host = null, stopped = false, busy = "", msg = "", note = "", noteAt = 0, stale = "", unseen = [], setupTried = -1, setupFailAt = 0,
    wantFull = false, wantSetup = "", newGame = false, lastSig = "", kpiDay = 0, lookAt = 0, seenDay = 0, dayAt = 0, dayLen = 0, backDays = 0, dayRead = 0,
    b2bSeries = null, salesWait = null, slowNext = 0, lastSlow = 0, sentBody = "", sendDue = false, lastSent = 0, mini = false, lastInput = 0, lap = {day: 0};

  const dash = () => {
    if (host) host.style.display = "none";
    const body = document.body.innerText;
    if (host) host.style.display = "";
    const X = {};
    const dm = (($id("KPI_DAY____") || {}).innerText || "").match(/(\d+)\s*\/\s*(\d+)/) || body.match(/(\d+)\s*\/\s*(\d+)/);
    if (dm) { X.day = +dm[1]; X.maxDay = +dm[2]; }
    const pick = re => { const m = body.match(re); return m ? toNum(m[1]) : null; };
    X.costs = Object.fromEntries([...body.matchAll(/(?:^|\n)\s*Cost - ([^\n]+?)\s*\n?\s*(\d[\d.,]*)\s*(?=\n|$)/g)].map(m => [m[1].replace(/\.{2,}$|…$/, "").trim(), toNum(m[2])]));
    X.cash = pick(/(?:^|\n)\s*Cash in Bank\s*\n?\s*([\d,]+)/); X.odUsed = pick(/(?:^|\n)\s*Overdraft Used\s*\n?\s*([\d,]+)/);
    X.delinq = pick(/(?:^|\n)\s*Delinquent Payouts\s*\n?\s*([\d,]+)/);
    X.stores = [...body.matchAll(/(?:^|\n)([^\n@]+)\n((?:[^\n@]+?\s*@\s*[\d.]+\s*\n\s*[\d,]+\s*\n)+)\s*Space utilization\s*\n?\s*\((\d+)%\)\s*([\d,]+)\s*\/\s*([\d,]+)/g)]
      .map(m => ({name: m[1].trim(), area: toNum(m[5]), used: toNum(m[4]),
        items: [...m[2].matchAll(/([^\n@]+?)\s*@\s*([\d.]+)\s*\n\s*([\d,]+)/g)].map(x => ({name: x[1].trim(), price: +x[2], qty: toNum(x[3])}))}));
    if (!X.stores.length) X.stores = boxStores();
    X.warehouses = [...body.matchAll(/(?:^|\n)([^\n@\d][^\n@]*)\n((?:[^\n@\d][^\n@]*\n\s*[\d,]+\s*\n)*)\s*Machines\s*\n\s*(\d+)\s*\n\s*Space utilization\s*\n?\s*\((\d+)%\)\s*([\d,]+)\s*\/\s*([\d,]+)/g)]
      .map(m => ({name: m[1].trim(), machines: +m[3], area: toNum(m[6]), used: toNum(m[5]),
        items: [...m[2].matchAll(/([^\n]+?)\s*\n\s*([\d,]+)/g)].map(x => ({name: x[1].trim(), qty: toNum(x[2])}))}));
    return X;
  };
  const boxStores = () => [...document.querySelectorAll("#RTL .kpi_title")].map(tl => {
    const st = {name: tl.textContent.replace(/\s+/g, " ").trim(), area: null, used: null, items: []};
    for (let el = tl.nextElementSibling; el && !el.classList.contains("kpi_title"); el = el.nextElementSibling)
      for (const li of el.matches("li") ? [el] : el.querySelectorAll("li")) {
        const tx = li.innerText.replace(/\s+/g, " ").trim(), m = tx.match(/^(.+?)\s*@\s*([\d.]+)\s*([\d,]+)?/), sp = tx.match(/Space utilization.*?([\d,]+)\s*\/\s*([\d,]+)/i);
        if (m) { const q = li.querySelector("span.right"); st.items.push({name: m[1].trim(), price: +m[2], qty: toNum(q ? q.textContent : m[3]) || 0}); }
        else if (sp) { st.used = toNum(sp[1]); st.area = toNum(sp[2]); }
      }
    return st;
  }).filter(st => st.items.length);
  const mergeDash = X => {
    for (const k of ["day", "maxDay", "cash", "odUsed", "delinq"]) if (X[k] != null) D[k] = X[k];
    if (X.cash != null) D.cashDay = X.day ?? D.day;
    if (X.stores.length || !D.stores) D.stores = X.stores;
    if (X.warehouses.length || !D.warehouses) D.warehouses = X.warehouses;
  };

  const readSetup = async why => {
    say(`Reading the game setup${why ? " (" + why + ")" : ""}: under half a minute, please don't click in the game.`);
    const cf = $id("MENU2_INF_cf"); if (!cf) throw new Error("The Configuration menu isn't on this page. Open your game's main page.");
    const box = () => $id("SlideTableMODE_CFG_PLAYER"), shown = () => !!(box() && box().getClientRects().length);
    const flat = () => (box() ? box().innerText : "").replace(/\n\s*\n+/g, "\n").split("\n").map(s => s.trim()).filter(Boolean).join("|");
    const until = async (ok, ms) => { for (const end = Date.now() + ms; !ok() && Date.now() < end;) await sleep(100); return ok(); };
    let wait = CLICK;
    const click = async el => { await pace("list", Math.max(gaps.list, wait)); el.click(); };
    const loaded = () => shown() && /GEN General|FIN Finance|Allow\|/.test(flat());
    busy = "setup"; paint();
    const wasOpen = shown();
    await click(cf); await sleep(600); await until(loaded, 5000);
    if (!shown()) { await click(cf); await sleep(600); await until(loaded, 5000); }
    const expand = async (label, check) => {
      for (let t = 0; t < 3 && box() && !flat().includes(check); t++) {
        const c = [...box().querySelectorAll("[onclick], a")].filter(e => /^\d+$/.test(e.textContent.trim()))
          .find(e => { const r = e.closest("[id^=row]"); return r && r.innerText.replace(/\s+/g, " ").trim().startsWith(label); });
        if (!c) return;
        await click(c);
        if (!await until(() => flat().includes(check), 4000)) wait = 3500;
      }
    };
    const steps = [["GEN General","Product 1 Allow"],["Physical Goods Allow","Product 1 Allow"],["FIN Finance","Initial Cash"],["PMN Procurement","Vendor 1 Allow"],["RTL Retail","Consumer Store Loyalty"],
      ["MKT Marketing","Marketing Report Fee"],["PRD Production","Equipment 1 Allow"],["HCM Human","Initial Staff Salary"],["Vendor 1 Allow","Vendor 1 Lead Time"]];
    const between = async () => { if (ready && D && D.day !== dayRead) await daily(); };
    for (const [l, c] of steps) { await between(); say(`Reading the game setup: ${l}…`); await expand(l, c); }
    for (let i = 1; i <= 12 && flat().includes(`Equipment ${i} Allow`); i++) { await between(); say(`Reading the game setup: Equipment ${i}…`); await expand(`Equipment ${i} Allow`, `Equipment ${i} Name`); }
    for (let i = 1; i <= 24 && flat().includes(`Product ${i} Allow`); i++) { await between(); say(`Reading the game setup: Product ${i}…`); await expand(`Product ${i} Allow`, `Product ${i} Name`); }
    const T = flat(), g = re => { const m = T.match(re); return m ? m[1] : null; };
    if (!wasOpen && shown()) { await click(cf); await until(() => !shown(), 3000); }
    const X = {setupDay: dash().day || 1, modules: [...new Set([...T.matchAll(/(?:^|\|)([A-Z][A-Z0-9]{1,3}) [A-Z][a-z]+/g)].map(m => m[1]))]};
    X.initialCash = toNum(g(/Initial Cash\|([\d,]+)/));
    X.overdraftLimit = toNum(g(/Overdraft limit\|([\d,]+)/));
    X.maxDelinq = toNum(g(/Maximum Delinquent Payouts\|([\d,]+)/));
    X.lead = toNum(g(/Vendor 1 Lead Time\|(\d+)/));
    X.payTerms = toNum(g(/Vendor 1 Payment Terms\|(\d+)/));
    X.loyalty = g(/Consumer Store Loyalty\|(\w+)/);
    X.fmcg = g(/Fast Moving Consumer Goods Industry Allow\|(\w+)/);
    X.reportFee = toNum(g(/Marketing Report Fee\|([\d,]+)/));
    X.salary = toNum(g(/Initial Staff Salary\|([\d,.]+)/)); X.headcount = toNum(g(/Planned Dept Headcount\|(\d+)/)); X.hireFee = toNum(g(/Hire Fee\|([\d,]+)/));
    X.machines = [];
    for (let i = 1; i <= 12; i++) {
      if (g(new RegExp(`Equipment ${i} Allow\\|(\\w+)`)) !== "Yes") continue;
      X.machines.push({name: g(new RegExp(`Equipment ${i} Name\\|([^|]+)`)), price: toNum(g(new RegExp(`Equipment ${i} Price\\|([\\d,]+)`))),
        cap: toNum(g(new RegExp(`Equipment ${i} Production Capacity\\|([\\d,]+)`))), m2: toNum(g(new RegExp(`Equipment ${i} Dimension\\|([\\d.,]+)`))),
        staff: toNum(g(new RegExp(`Equipment ${i} Staff Required\\|(\\d+)`)))});
    }
    X.products = [];
    for (let i = 1; i <= 24; i++) {
      const name = g(new RegExp(`Product ${i} Name\\|([^|]+)`)); if (!name) continue;
      const bom = (g(new RegExp(`Product ${i} Bill of Material\\|(.*?)\\|Product ${i} `)) || "").split("|")
        .map(s => s.match(/^([\d.]+) (.+?) \(/)).filter(Boolean).map(m => ({q: +m[1], name: m[2]}));
      X.products.push({name, price: toNum(g(new RegExp(`Product ${i} Initial Price\\|([\\d.,]+)`))), cost: toNum(g(new RegExp(`Product ${i} Initial Costs\\|([\\d.,]+)`))),
        dim: toNum(g(new RegExp(`Product ${i} Dimension\\|([\\d.,]+)`))), expire: toNum(g(new RegExp(`Product ${i} Expire Day\\|(\\d+)`))), allow: g(new RegExp(`Product ${i} Allow\\|(\\w+)`)), bom});
    }
    busy = "yes";
    if (!X.products.length) throw new Error("Couldn't read the products in Configuration. Try Update setup again.");
    const names = new Set(X.products.map(p => p.name));
    X.missing = [...new Set(X.products.flatMap(p => p.bom.map(b => b.name)).filter(nm => !names.has(nm)))];
    mem.setup = X; mem.menusSeen = [...new Set([...(mem.menusSeen || []), ...menus().map(a => a.id)])]; save();
    stale = ""; log(`Setup read: ${X.products.length} products, ${X.machines.length} machine types${X.missing.length ? `, not shown yet: ${X.missing.join(", ")}` : ""}.`);
  };

  const norm = s => String(s ?? "").toLowerCase().replace(/\s+retail\s*$/, "").replace(/[^a-z0-9]+/g, "");
  const seriesIn = h => {
    const sc = [...dom(h).querySelectorAll("script")].map(s => s.textContent).join("\n"), out = [];
    for (const m of sc.matchAll(/name\s*:\s*['"]([^'"]+)['"][\s\S]{0,300}?data\s*:\s*\[/g)) {
      const i = m.index + m[0].length - 1; let j = i, depth = 0;
      for (; j < sc.length; j++) { if (sc[j] === "[") depth++; else if (sc[j] === "]" && --depth === 0) break; }
      let d; try { d = JSON.parse(sc.slice(i, j + 1).replace(/\s+/g, "")); } catch (e) { continue; }
      if (!Array.isArray(d) || !d.length) continue;
      const start = +((sc.slice(m.index, i).match(/pointStart\s*:\s*(\d+)/) || [])[1] || 1);
      const pts = d.map((p, k) => Array.isArray(p) ? [+p[0], +p[1]] : [start + k, +p]).filter(p => isFinite(p[0]) && isFinite(p[1]));
      if (pts.length) out.push({name: m[1], pts, pairs: Array.isArray(d[0])});
    }
    return out;
  };
  const rowsIn = (doc, keyOf) => {
    const out = [];
    for (const t of doc.querySelectorAll("table")) {
      const trs = [...t.rows], hi = trs.findIndex(r => [...r.cells].some(c => /^\s*(units?\s*sold|sold|qty\s*sold)\s*$/i.test(c.textContent)));
      if (hi < 0) continue;
      const head = [...trs[hi].cells].map(c => c.textContent.trim().toLowerCase()), col = re => head.findIndex(x => re.test(x));
      const cD = col(/^day$/), cL = col(/dept|location|store|city|outlet/), cP = col(/product|item/), cS = col(/^(units?\s*sold|sold|qty\s*sold)$/);
      if (cS < 0 || cP < 0) continue;
      const above = cL < 0 ? (t.caption?.textContent || t.previousElementSibling?.textContent || "").trim() : "";
      for (const r of trs.slice(hi + 1)) { const v = [...r.cells].map(c => c.textContent.trim()), k = keyOf(cL >= 0 ? v[cL] : above, v[cP]); if (k) out.push({day: cD >= 0 ? toNum(v[cD]) : null, k, q: toNum(v[cS]) || 0}); }
    }
    return out;
  };
  const csvRows = (csv, keyOf) => {
    const lines = csv.split(/\r?\n/).filter(Boolean).map(l => (l.match(/("([^"]|"")*"|[^,]*)(,|$)/g) || []).map(c => c.replace(/,$/, "").replace(/^"|"$/g, "").trim()));
    if (lines.length < 2) return [];
    const head = lines[0].map(x => x.toLowerCase()), col = re => head.findIndex(x => re.test(x));
    const cD = col(/^day$/), cL = col(/dept|location|store|city/), cP = col(/product|item/), cS = col(/^(units?\s*sold|sold)$/);
    if (cS < 0 || cP < 0 || cL < 0) return [];
    return lines.slice(1).map(v => ({day: cD >= 0 ? toNum(v[cD]) : null, k: keyOf(v[cL], v[cP]), q: toNum(v[cS]) || 0})).filter(r => r.k);
  };
  const median = a => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m])/2) : 0; };
  const normalDaily = (rows, today, hol) => {
    const by = {};
    for (const r of rows) (by[r.k] = by[r.k] || []).push(r);
    const out = {}; let days = 0;
    for (const [k, rs] of Object.entries(by)) {
      const dated = rs.filter(r => r.day != null);
      let vals;
      if (dated.length) {
        const per = {}; for (const r of dated) if (r.day < today && !hol.has(r.day)) per[r.day] = (per[r.day] || 0) + r.q;
        const ds = Object.keys(per).map(Number).sort((a, b) => a - b), first = ds.findIndex(d => per[d] > 0);
        vals = first < 0 ? [] : ds.slice(first).slice(-5).map(d => per[d]);
      } else vals = rs.map(r => r.q);
      if (vals.length) { out[k] = Math.round(median(vals)); days = Math.max(days, vals.length); }
    }
    return {sales: out, days};
  };
  const readSales = async () => {
    const cities = (D.cities || []).map(c => c.name), prods = (D.products || []).map(p => p.name), pair = {};
    for (const c of cities) for (const p of prods) pair[norm(c) + "|" + norm(p)] = pair[norm(c) + norm(p)] = `${c}-${p}`;
    const keyOf = (loc, prod) => pair[norm(loc) + "|" + norm(prod)] || null, today = D.day || 1, hol = new Set(D.holidays || []);
    const score = a => (/retail|rtl/i.test(a.id + a.textContent) ? 2 : 0) - (/b2b|whole/i.test(a.id + a.textContent) ? 3 : 0) + (a.id === mem.salesId ? 9 : 0);
    const cands = menus().filter(a => hrefOf(a) && /sale|sold/i.test(a.id + " " + a.textContent) && !/forecast|fcst/i.test(a.id + " " + a.textContent)
      && !(/b2b|whole/i.test(a.id + a.textContent) && kindOf(hrefOf(a)) === "list"))
      .sort((a, b) => score(b) - score(a)).slice(0, 3);
    D.salesChecked = cands.map(a => a.id);
    for (const a of cands) {
      let h; try { h = await page(a.id); } catch (e) { continue; }
      const doc = dom(h);
      let rows = rowsIn(doc, keyOf);
      if (!rows.length) {
        const csv = [...doc.querySelectorAll("a[href]")].find(x => /csv/i.test(x.getAttribute("href") + x.textContent) && /sale/i.test(x.getAttribute("href") + x.textContent));
        if (csv) try { rows = csvRows(await get(csv.getAttribute("href")), keyOf); } catch (e) {}
      }
      if (!rows.length) for (const s of seriesIn(h)) { const k = pair[norm(s.name)]; if (k) for (const [d, q] of s.pts) rows.push({day: d, k, q}); }
      if (!rows.length) continue;
      const {sales, days} = normalDaily(rows, today, hol);
      if (!Object.keys(sales).length) continue;
      mem.salesId = a.id; save();
      D.sales = sales; D.salesFrom = `game sales report${days ? `, last ${days} day${days > 1 ? "s" : ""}` : ""}`;
      const dated = rows.filter(r => r.day != null);
      return dated.length ? Math.max(...dated.map(r => r.day)) : null;
    }
    const ds = Object.keys(mem.stock || {}).map(Number).filter(d => d < today).sort((a, b) => a - b).slice(-6);
    const rows = [];
    for (let i = 1; i < ds.length; i++) {
      const a = mem.stock[ds[i - 1]], b = mem.stock[ds[i]];
      for (const k of Object.keys(b)) if (a[k] != null && b[k] <= a[k]) rows.push({day: ds[i], k, q: (a[k] - b[k])/(ds[i] - ds[i - 1])});
    }
    const {sales, days} = normalDaily(rows, today, hol);
    if (Object.keys(sales).length) { D.sales = sales; D.salesFrom = `estimated from stock drops, ${days} day${days > 1 ? "s" : ""}`; }
    else { delete D.sales; D.salesFrom = ""; }
    return null;
  };
  const rememberStock = () => {
    const snap = {}, city = nm => (D.cities || []).find(c => norm(c.name) === norm(nm))?.name || nm;
    for (const s of D.stores || []) for (const it of s.items) snap[`${city(s.name)}-${it.name}`] = it.qty;
    if (!Object.keys(snap).length || !D.day) return;
    mem.stock = mem.stock || {}; mem.stock[D.day] = snap;
    for (const d of Object.keys(mem.stock).map(Number).sort((a, b) => b - a).slice(8)) delete mem.stock[d];
    save();
  };

  const cardsIn = h => [...dom(h).querySelectorAll(".ms-loc-card")].map(c => {
    const o = {name: tx(c.querySelector(".ms-loc-title")), demo: [...c.querySelectorAll(".ms-demo-item")].map(e => toNum(tx(e)))};
    for (const k of ["Retail", "Warehouse"]) { const t = tx([...c.querySelectorAll(".ms-dept")].find(x => tx(x.querySelector(".ms-dept-label")) === k));
      o[k] = {area: toNum((t.match(/([\d,]+) m2\b/) || [])[1]) || 0, rent: +((t.match(/Rent Fee: ([\d.]+)/) || [])[1] || 0)}; }
    return o;
  }).filter(c => c.name);
  const SLOW = {
    rents: async () => {
      const loc = text(await page("MENU2_retail_location"));
      let cities = [...loc.matchAll(/Location: ([^$]+?)\s*(?:\$\(|Specification)[\s\S]*?Retail Rental:\s*([\d.]+)/g)].map(m => {
        const demo = m[0].match(/Seniors ([\d,]+) Adults ([\d,]+) Juniors ([\d,]+)/);
        return {name: m[1].trim(), rent: +m[2], demo: demo ? demo.slice(1).map(toNum) : null};
      });
      if (cities.length) D.cities = cities;
      else if ((cities = cardsIn(await page("MENU2_retail_location"))).length) {   // 2026-11 layout: one card per city
        D.cities = cities.map(c => ({name: c.name, rent: c.Retail.rent, demo: c.demo}));
        D.shopArea = Object.fromEntries(cities.map(c => [c.name, c.Retail.area]));
        D.whLocs = cities.map(c => ({name: c.name, area: c.Warehouse.area})); if (!D.whRent) D.whRent = cities.map(c => c.Warehouse.rent).find(r => r > 0) || null;
      }
    },
    warehouse: async () => { const h = await page("MENU2_whs_location"), wh = text(h).match(/Warehouse Rental:\s*([\d.]+)/); if (wh) D.whRent = +wh[1]; whSeen(h); },
    // 2026-11 layout: the dashboard no longer lists stores, so stores come from Retail Sales & Price, warehouses from the Warehouse stock screen
    stores: async () => {
      if (dash().stores.length || !$id("MENU2_MODE_RTL_SALES") || !(D.cities || []).length) return;
      const t = text(await page("MENU2_MODE_RTL_SALES")), names = D.cities.map(c => c.name), esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const at = names.map(c => [c, t.search(new RegExp(`(?<![A-Za-z])${esc(c)} ?Retail ?Change Price`))]).filter(x => x[1] >= 0).sort((a, b) => a[1] - b[1]);
      const st = at.map(([c, i], k) => { const b = t.slice(i, k + 1 < at.length ? at[k + 1][1] : undefined);
        return {name: c, area: (D.shopArea || {})[c] ?? null, used: null, items: (D.products || []).map(p => { const m = b.match(new RegExp(`${esc(p.name)}((?:\\D{1,4}\\d[\\d,]*(?:\\.\\d+)?){5})`)), v = m && m[1].match(/\d[\d,]*(?:\.\d+)?/g);
            return v && {name: p.name, price: toNum(v[1]), qty: toNum(v[4])}; }).filter(Boolean)}; }).filter(s => s.items.length);   // Unit Sold, Price, Sales, COGS, Unit Remain
      if (st.length) D.stores = st;
      if (!$id("MENU2_MODE_WHS_INVENTORY")) return;
      const d = dom(await page("MENU2_MODE_WHS_INVENTORY"));
      D.warehouses = [...d.querySelectorAll('[href^="#loc-"]')].map(a => { const p = d.getElementById(a.getAttribute("href").slice(1)), name = tx(a), items = {};
        for (const b of p ? p.querySelectorAll(".box") : []) { const nm = tx(b.querySelector("span")); items[nm] = (items[nm] || 0) + (toNum(tx(b.querySelector('[id^="Q"]'))) || 0); }
        return {name, machines: 0, area: ((D.whLocs || []).find(w => name.startsWith(w.name)) || {}).area || 0, used: null, items: Object.entries(items).map(([name, qty]) => ({name, qty}))}; });
    },
    forecast: async () => {
      const fh = await page("MENU2_chart_rtl_forecast"), f = {}, spikes = new Set(), ratios = [];
      for (const s of seriesIn(fh).filter(s => s.pairs)) {
        const cnt = {}; s.pts.forEach(p => cnt[p[1]] = (cnt[p[1]] || 0) + 1);
        const base = +Object.entries(cnt).sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0];
        f[s.name] = base; s.pts.forEach(p => { if (base > 0 && p[1] > base*1.5) spikes.add(p[0]); });
        if (base > 0) ratios.push(Math.max(...s.pts.map(p => p[1]))/base);
      }
      if (Object.keys(f).length) { D.forecast = f; D.holidays = [...spikes].sort((a, b) => a - b); D.spike = ratios.length ? Math.round(Math.max(...ratios)*10)/10 : 1; }
    },
    b2b: async () => { b2bSeries = seriesIn(await page("MENU2_chart_b2b_forecast")).filter(s => s.pairs); b2bNow(); },
    orders: async () => { if ($id("MENU2_B2Bsoxx")) await readOrders(true); },
    plant: async () => { if (!D.machineTypes && $id("MENU2_PRDbuymach")) D.machineTypes = machineTypes(await page("MENU2_PRDbuymach")).map(({url, ...t}) => t); },
    web: async () => { if ($id("MENU2_web1")) await readWeb(true); }
  };
  const b2bNow = () => {
    if (!b2bSeries || !D) return;
    const b = {};
    for (const s of b2bSeries) { const ahead = s.pts.filter(p => p[0] >= (D.day || 1)).slice(0, 15), use = ahead.length ? ahead : s.pts; b[s.name] = Math.round(use.reduce((t, p) => t + p[1], 0)/use.length); }
    D.b2bForecast = b;
  };
  const readMachines = async () => {
    if (!$id("MENU2_PRDmach")) { D.ownMachines = []; return; }
    const mt = text(await page("MENU2_PRDmach"));
    D.ownMachines = [...mt.matchAll(/Asset ID (\d+) Type : (.+?) Age :[\s\S]*?Current Production capacity : ([\d,]+)[\s\S]*?Setup for : ([^$]*?)\s*Timetable/g)]
      .map(m => ({id: m[1], type: m[2].trim(), cap: toNum(m[3]), product: m[4].trim()}));
    machineStatus();
  };
  const machineTypes = h => blocks(h, u => /cmd=PRD_MACHINE_BUY/i.test(u), u => arg(u, "mac") || u).map(b => ({mac: b.key, url: b.url,
    name: ((b.text.match(/\bM\d+\s+(.+?)\s+Costs?\b/i) || b.text.match(/^(?:Machines\s+)?(.+?)\s+Costs?\b/i) || [])[1] || "").trim(), price: toNum((b.text.match(/Costs?\s*:\s*([\d,.]+)/i) || [])[1]),
    cap: toNum((b.text.match(/Capacity\s*:\s*([\d,]+)/i) || [])[1]), m2: toNum((b.text.match(/Area\s*:\s*([\d,.]+)/i) || [])[1]), staff: toNum((b.text.match(/Staff Required\s*:\s*(\d+)/i) || [])[1])})).filter(t => t.name);
  const readProduction = async () => {
    const d = dom(await page("MENU2_PRDdail")); d.querySelectorAll("script,style").forEach(e => e.remove());
    const P = {day: today(), total: null, byProduct: {}, perDay: []};
    for (const m of tx(d.body).matchAll(/Total Unit Produced\s*(.*?)\s*:\s*([\d,]+)\s*\(Unit\)/gi)) { if (m[1]) P.byProduct[m[1].trim()] = toNum(m[2]); else P.total = toNum(m[2]); }
    const tb = [...d.querySelectorAll("table")].find(t => t.rows.length && /Machine/i.test(tx(t.rows[0])));
    const rowsOf = (cell, w) => [...cell.querySelectorAll("div")].filter(e => e.children.length >= (w || 3) && (!w || e.children.length === w) && [...e.children].every(c => c.tagName === "DIV" && !c.querySelector("div div")));
    const head = tb && rowsOf(tb.rows[0])[0], cols = head ? [...head.children].map(tx) : [];
    const prods = cols.map((c, i) => [i, (c.match(/^Produce\s+(.+?)\s*\(unit\)$/i) || [])[1]]).filter(x => x[1]);
    if (tb && cols.length) for (const r of [...tb.rows].slice(1, 6)) {
      const day = toNum(tx(r.cells[0])); if (!day || !r.cells[1]) continue;
      for (const e of rowsOf(r.cells[1], cols.length)) { const v = [...e.children].map(tx); P.perDay.push({day, machine: v[0], setup: v[1], units: Object.fromEntries(prods.map(([i, p]) => [p, toNum(v[i]) || 0]))}); }
    }
    D.production = P; machineStatus();
  };
  const whStock = (name, ws) => (ws || D && D.warehouses || []).reduce((t, w) => t + (w.items || []).filter(it => prodIs(it.name, name)).reduce((a, it) => a + (it.qty || 0), 0), 0);
  const machineStatus = () => {
    const P = D.production, last = P && P.perDay.length ? Math.max(...P.perDay.map(x => x.day)) : null;
    for (const m of D.ownMachines || []) {
      const rows = last == null ? [] : P.perDay.filter(x => x.day === last && (norm(x.machine).includes(norm(m.id)) || (m.type && norm(x.machine).includes(norm(m.type)))));
      if (rows.length !== 1) { m.status = "unknown"; m.today = null; continue; }
      const made = Object.values(rows[0].units).reduce((a, b) => a + b, 0), bom = ((D.products || []).find(p => prodIs(p.name, m.product || rows[0].setup)) || {}).bom || [];
      m.today = made; m.day = last; m.status = made > 0 ? "making" : bom.some(b => whStock(b.name) < b.q) ? "noRaw" : "idle";
    }
  };
  const menuList = () => menus().map(a => a.id + (a.textContent.trim() ? "=" + a.textContent.trim().slice(0, 30) : "")).slice(0, 150);
  const checkNew = () => {
    const known = new Set([...(D.products || []).map(p => p.name), ...(mem.ignored || [])]), types = new Set([...(D.machines || []).map(m => m.name), ...(mem.ignored || [])]);
    unseen = [...new Set([...(D.stores || []).flatMap(s => s.items.map(i => i.name)), ...(D.warehouses || []).flatMap(w => w.items.map(i => i.name)),
      ...(D.ownMachines || []).map(o => o.type).filter(t => !types.has(t))].filter(nm => nm && !known.has(nm)))];
    const newMenus = menus().map(a => a.id).filter(id => !(mem.menusSeen || []).includes(id));
    stale = unseen.length ? "new in the game: " + unseen.slice(0, 3).join(", ") : newMenus.length ? "new menus in the game (a module switched on?)" : "";
  };
  const dayOffers = day => {
    let seen; const read = new Promise(r => { seen = r; });   // the day's read waits for the offers, not for the deals (grab-all deals took whole days, HKD game 2026-12-11)
    quiet(async () => { let r; try { r = await readOffers(true); } finally { seen(); } if (snapOn(day)) await snap(day, r); if (lap.day === day) lap.offers = Date.now(); deliver(); }, "B2B offers").finally(seen);
    if (lap.day === day) lap.op = read; return read;
  };
  const daily = async () => {
    const day = D.day;
    if (lap.day === day && lap.h0 == null) lap.h0 = hits;
    if (BOT.on && !BOT.dry && $id("MENU2_B2Bincm")) { const op = lap.day === day && lap.op; if (!op && ready) say(`Day ${day}: reading the B2B offers…`); await (op || dayOffers(day)); }
    if (ready) say(`Day ${day}: reading sales…`);
    await quiet(SLOW.stores, "Stores");
    let last = null; try { last = await readSales(); } catch (e) { log("Sales: " + e.message); }
    salesWait = last != null && last < day - 1 ? {day, tries: 0, at: Date.now()} : null;
    if (!salesWait) salesDone(day);
    if (D.ownMachines) deliver();
    await quiet(readMachines);
    if ((D.ownMachines || []).length && $id("MENU2_PRDdail")) await quiet(readProduction, "Production");
    if ($id("MENU2_B2Bsoxx")) await quiet(() => readOrders(false), "B2B sales orders");
    if (BOT.on && $id("MENU2_B2Bincm") && !(lap.day === day && lap.offers)) await quiet(async () => { const r = await readOffers(); if (snapOn(day)) await snap(day, r); }, "B2B offers");
    if (BOT.on && $id("MENU2_web1")) await quiet(() => readWeb(false), "Web Market");
    D.menus = menuList(); dayRead = day; checkNew();
    const b0 = sentBody; deliver(); if (lap.day === day && (sentBody !== b0 || lap.offers)) lap.full = Date.now();
    msg = ""; dayLog(day);
    if (mem.setup && mem.setup.fxDay !== day && $id("MENU2_retail_vendor")) { await quiet(fxRead, "Vendor prices"); mem.setup.fxDay = day; save(); deliver(); }
    if ($id("MENU2_retail_media")) await quiet(readMedia, "Media"); await quiet(readNews, "News"); deliver();
    if (B2B.used) { await quiet(b2bCheck, "B2B offers"); deliver(); }
    paint();
  };
  const feeIn = h => {
    const a = linksIn(dom(h), u => /MKT_REPORT/i.test(u))[0]; if (!a) return null;
    for (let c = a.el; c && c.tagName !== "BODY"; c = c.parentElement) {
      const t = tx(c); if (t.length > 400) break;
      const m = t.match(/([\d,]+(?:\.\d+)?)\s*(?:EUR|MYR|RM|€|\$)/i) || t.match(/(?:EUR|MYR|RM|€|\$)\s*([\d,]+(?:\.\d+)?)/i); if (m) return toNum(m[1]);
    }
    return null;
  };
  const readMedia = async () => {
    const f = feeIn(await pageAt("MENU2_retail_media")); if (f == null) return;
    if (D.reportFee != null && f !== D.reportFee) log(`Market report fee: ${n(D.reportFee)} → ${n(f)}.`);
    D.reportFee = f; D.reportFeeDay = today();
  };
  const NEWS = '[id*="news" i],[class*="news" i],[id*="announce" i],[class*="announce" i],[id*="broadcast" i],[class*="broadcast" i],[id*="ticker" i],[class*="ticker" i],marquee,[id*="event" i],[class*="event" i]';
  const leaves = el => [...el.querySelectorAll("p,li,tr,h1,h2,h3,h4,h5,h6,div,span")].filter(e => !e.querySelector("p,li,tr,div")).map(tx);
  const readNews = async () => {
    const out = new Map(), add = l => { l = String(l).replace(/\s+/g, " ").trim(); if (l.length < 8 || l.length > 300 || out.has(l)) return; const m = l.match(/\bday\s*(\d+)/i); out.set(l, m ? {day: +m[1], text: l} : l); };
    for (const el of document.querySelectorAll(NEWS)) {
      if ((host && host.contains(el)) || el.querySelector("#KPI_DAY____,[id^='MENU2_']") || (el.textContent || "").length > 3000) continue;
      String(el.innerText ?? el.textContent).split(/\n+/).forEach(add);
    }
    if ($id("MENU2_INF_ev")) try { leaves(dom(await page("MENU2_INF_ev")).body).filter(l => !/^(maximum day|seconds per day|total team|version)\b/i.test(l)).forEach(add); } catch (e) {}
    D.events = [...out.values()].slice(0, 40);
  };
  const dayLog = day => {
    if (!ready || lap.day !== day || lap.logged || salesWait) return;
    lap.logged = true; const n = hits - lap.h0;
    log(link.state === "linked" && lap.sent ? `Day ${day}: on the calculator ${after(lap.sent - lap.seen)}, its sales ${after((lap.sales || Date.now()) - lap.seen)} (${n} request${n === 1 ? "" : "s"}).`
      : `Day ${day}: sales read ${after(lap.read - lap.seen)} (${n} request${n === 1 ? "" : "s"}).`);
  };
  const salesDone = day => { D.salesDay = day; if (lap.day === day) lap.read = Date.now(); };
  const salesAgain = async () => {
    const w = salesWait; w.at = Date.now(); w.tries++;
    let last = null; try { last = await readSales(); } catch (e) {}
    if (last == null || last >= w.day - 1 || w.tries >= 4) { salesWait = null; salesDone(w.day); }
    deliver(); dayLog(w.day);
  };
  const readAll = async () => {
    const X = dash(), prev = D;
    D = Object.assign({ffcalc: V}, prev || {}, mem.setup || {}, {mode: TAG});
    if (!prev) { Object.assign(D, X); if (X.cash != null) D.cashDay = X.day; } else mergeDash(X);
    if (ready && D.day !== dayRead) await daily();
    say("Reading store rents…"); await quiet(SLOW.rents, "Store rents"); await quiet(SLOW.warehouse);
    say("Reading the demand forecasts…"); await quiet(SLOW.forecast, "Forecast"); D.forecast = D.forecast || {};
    await quiet(SLOW.b2b); D.b2bForecast = D.b2bForecast || {}; await quiet(SLOW.plant);
    rememberStock(); lastSlow = Date.now(); wantFull = false;
    say("Reading sales…"); await daily();
    if (!ready) { ready = true; lastSig = ""; paint(); log(`Live: the box at the bottom right follows the game${link.state === "linked" ? " and sends each change to the calculator at once" : ". Click Copy data there to paste it in the calculator"}.`); }
  };

  const link = {state: window.opener ? "looking" : "none", via: window.opener ? "opener" : "", origin: "*", ackAt: 0, helloAt: 0, sentAt: 0, win: null, locked: false};
  const SELF = [...document.scripts].map(s => s.src).filter(s => /\/reader\.js(\?|$)/.test(s)).pop() || "";
  const CALC = SELF ? new URL("calc/", SELF).href : "";
  const calcWin = () => link.win && !link.win.closed ? link.win : window.opener && !window.opener.closed ? window.opener : null;
  const toCalc = m => { try { const w = calcWin(); if (w) { w.postMessage(m, link.origin); return true; } } catch (e) {} return false; };
  const hello = () => { link.helloAt = Date.now(); link.origin = "*"; toCalc({ff: "hello", v: V, mode: TAG}); };
  const CB = {host: null, root: null, frame: null, at: 0, loadAt: 0, heard: 0, locked: false, pin: "", reloadAt: 0};
  try { CB.pin = localStorage.getItem("ff-calc-open") === "1" ? "show" : ""; } catch (e) {}
  const FRAME = CALC ? CALC + "?embed=1" + (TAG ? "&mode=" + encodeURIComponent(TAG) : "") : "";
  const wantTab = () => mem.calcTab === "you" || (+mem.calcTab || 0) > Date.now();
  const dropBox = () => { CB.host?.remove(); Object.assign(CB, {host: null, root: null, frame: null, heard: 0, locked: false}); if (link.via === "frame") { link.win = null; link.via = ""; } };
  const boxPaint = () => {
    if (!CB.root) return;
    const on = link.state === "linked" && link.via === "frame", show = CB.pin ? CB.pin === "show" : CB.locked && !on;
    CB.root.querySelector(".c").classList.toggle("f", !show);
    CB.root.querySelector('[data-f="t"]').textContent = on ? "FF calculator ✓ linked" : CB.locked ? "FF calculator: type the team passcode, tick Remember this device" : "FF calculator: opening…";
    CB.root.querySelector('[data-c="fold"]').textContent = show ? "Hide" : "Show";
  };
  const embedCalc = () => {
    if (!FRAME || stopped) return false;
    if (CB.frame && link.via === "frame" && calcWin()) return true;
    dropBox();
    const h = document.createElement("div"); h.id = "ff-calc"; h.style.cssText = "position:fixed;left:16px;bottom:16px;z-index:2147483646";
    const r = h.attachShadow({mode: "open"});
    r.innerHTML = `<style>:host{all:initial}*{box-sizing:border-box;font:13px/1.4 system-ui,sans-serif}.c{background:#FAFBF8;border:2px solid #2445A8;border-radius:8px;overflow:hidden;box-shadow:0 6px 24px rgba(0,0,0,.25)}
      .h{display:flex;align-items:center;gap:6px;background:#2445A8;color:#fff;padding:5px 8px}.h b{flex:1;font-weight:700}.h button{border:1px solid #fff;background:none;color:#fff;border-radius:4px;padding:2px 8px;cursor:pointer}
      .c{width:min(464px,calc(100vw - 32px))}.c.f{width:auto;max-width:calc(100vw - 32px)}.w{overflow:hidden}.c.f .w{width:0;height:0}
      iframe{display:block;border:0;width:min(460px,calc(100vw - 36px));height:min(620px,calc(100vh - 120px));background:#fff}</style>
      <div class="c"><div class="h"><b data-f="t"></b><button data-c="tab" title="Open the calculator in its own tab instead">Own tab</button><button data-c="fold"></button></div><div class="w"><iframe title="FF calculator" allow="clipboard-read; clipboard-write"></iframe></div></div>`;
    document.body.appendChild(h);
    const f = r.querySelector("iframe");
    Object.assign(CB, {host: h, root: r, frame: f, at: Date.now(), loadAt: 0, heard: 0, locked: false});
    f.addEventListener("load", () => { let blank = false; try { blank = f.contentWindow.location.href === "about:blank"; } catch (e) {} if (CB.frame !== f || blank) return; CB.loadAt = Date.now(); hello(); });
    r.addEventListener("click", e => {
      const b = e.target.closest("button[data-c]"); if (!b) return;
      if (b.dataset.c === "fold") { CB.pin = r.querySelector(".c").classList.contains("f") ? "show" : "hide"; try { localStorage.setItem("ff-calc-open", CB.pin === "show" ? "1" : "0"); } catch (err) {} boxPaint(); }
      if (b.dataset.c === "tab") { mem.calcTab = "you"; save(); log("The calculator opens in its own tab from now on (Use it inside this tab, in the Live tab, brings it back)."); openTab(); paint(); }
    });
    f.src = FRAME;
    link.win = f.contentWindow; link.via = "frame"; link.state = "looking"; link.helloAt = Date.now(); link.locked = false;
    boxPaint(); log("Opened the FF calculator inside this tab (bottom left)."); return true;
  };
  const openTab = () => {
    if (!CALC) return false;
    if (link.via === "tab" && calcWin() === link.win && link.win) return true;
    let w = null; try { w = window.open(CALC, "ff-calc-" + (TAG || "game")); } catch (e) {}
    if (!w) { log("Chrome blocked the calculator's tab (a pop-up)."); return false; }
    dropBox(); link.win = w; link.via = "tab"; link.state = "looking"; link.helloAt = Date.now(); link.locked = false;
    log("Opened the FF calculator in its own tab: unlock it there if it asks, and it links to this tab."); return true;
  };
  const linkCalc = click => {
    if (!CALC || link.state === "linked") return false;
    if (wantTab() && (openTab() || click)) return link.via === "tab";
    return embedCalc();
  };
  const frameMute = () => {
    log("The calculator inside this tab didn't answer" + (CB.loadAt ? " (an older calculator, or this page can't hold it)" : " (it didn't load)") + ": trying its own tab.");
    dropBox(); mem.calcTab = Date.now() + 6*3600e3; save();
    if (!openTab()) { link.state = window.opener ? "looking" : "none"; link.via = window.opener ? "opener" : ""; BOT.note = "The calculator didn't answer inside this tab, and Chrome blocked its own tab. Press Start again (or Open the calculator in the Live tab): it opens in its own tab."; log(BOT.note); }
    paint();
  };
  const calcWhy = () => link.state === "linked" ? ""
    : link.via === "frame" ? (CB.locked ? "the calculator at the bottom left is locked: type the team passcode there and tick Remember this device (once on this computer)" : "the calculator inside this tab is still opening")
    : link.locked ? "the calculator tab is locked: type the team passcode there and tick Remember this device"
    : link.via === "opener" && calcWin() ? "looking for the FF calculator that opened this tab"
    : calcWin() ? "the calculator tab hasn't answered yet: open it once so it loads" : CALC ? "no calculator yet: press Start, or Open the calculator in the Live tab" : "no calculator: open the game with Go live in the calculator, or paste a plan";
  const onMsg = e => {
    if (!calcWin() || e.source !== calcWin() || !e.data) return;
    if (e.data.ff === "plan") { const bad = takePlan(e.data, "calculator"); if (bad) log("Bot: " + bad); return; }
    if (e.data.ff !== "ack" && e.data.ff !== "calcReady") return;
    if (link.via === "frame") CB.heard = Date.now();
    if (e.data.locked) {
      if (!link.locked || (link.via === "frame" && !CB.locked)) log("The calculator is locked: waiting for the team passcode there.");
      if (link.via === "frame" && !CB.locked && CB.pin === "hide") CB.pin = "";
      link.locked = true; if (link.via === "frame") CB.locked = true;
      if (link.state === "linked") link.state = "looking";
      boxPaint(); paint(); return;
    }
    if (link.locked) log("The calculator is unlocked.");
    link.locked = false; CB.locked = false;
    if (e.data.ff === "calcReady") { hello(); boxPaint(); paint(); return; }
    const was = link.state;
    link.origin = e.origin && e.origin !== "null" ? e.origin : "*"; link.state = "linked"; link.ackAt = Date.now();
    if (was !== "linked") { log("Linked to the FF calculator" + (link.via === "frame" ? " inside this tab." : link.via === "tab" ? " in its own tab." : ".")); if (link.via === "frame" && typeof mem.calcTab === "number") { mem.calcTab = 0; save(); } if (/calculator/.test(BOT.note)) BOT.note = "";
      if (ready) send(); if (BOT.on) toCalc({ff: "botHello", v: 1}); for (const m of Object.values((BOT.days[today()] || {}).reports || {})) toCalc(m); }
    boxPaint(); paint();
  };
  window.addEventListener("message", onMsg);
  const send = () => {
    if (stopped || link.state !== "linked" || !D) return;
    const now = Date.now();
    if (now - lastSent < 300) { sendDue = true; return; }
    sendDue = false;
    if (!toCalc({ff: "data", v: V, data: D})) return;
    lastSent = link.sentAt = now;
    if (lap.day === D.day) { lap.sent = lap.sent || now; if (D.salesDay === lap.day) lap.sales = lap.sales || now; }
  };
  const deliver = () => {
    if (stopped || !D) return;
    D.url = location.href; D.whUser = mem.whUser || null;
    const body = JSON.stringify({...D, at: 0});
    if (body !== sentBody) { sentBody = body; D.at = Date.now(); window.__ffdata = JSON.stringify(D); send(); }
    paint();
  };

  host = document.createElement("div"); host.id = "ff-live";
  host.style.cssText = "position:fixed;right:16px;bottom:16px;z-index:2147483647";
  const POS = "ff-panel-pos";
  let tab = "live", hidden = false;
  try { const q = JSON.parse(localStorage.getItem(POS)); if (q && q.tab) tab = q.tab === "auto" ? "deals" : q.tab; if (q && q.x != null) place(q.x, q.y); } catch (e) {}
  function place(x, y){
    x = Math.max(0, Math.min(x, innerWidth - 60)); y = Math.max(0, Math.min(y, innerHeight - 40));
    Object.assign(host.style, {left: x + "px", top: y + "px", right: "auto", bottom: "auto"});
  }
  const keep = () => { try { const r = host.getBoundingClientRect(); localStorage.setItem(POS, JSON.stringify({x: host.style.left ? r.left : null, y: r.top, tab})); } catch (e) {} };
  const root = host.attachShadow({mode: "open"});
  document.body.appendChild(host);
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));
  const say = m => { msg = m; paint(); };
  const CSS = `<style>:host{all:initial}*{box-sizing:border-box;font:13px/1.4 system-ui,sans-serif}.b{width:min(330px,calc(100vw - 32px));background:#FAFBF8;color:#18231E;border:2px solid #2445A8;border-radius:8px;padding:10px 12px;box-shadow:0 6px 24px rgba(0,0,0,.25)}
      .h{display:flex;align-items:center;gap:6px}.h b{flex:1;font-weight:700}.x{border:0;background:none;cursor:pointer;font-size:16px;color:#18231E;padding:0 4px}
      p{margin:6px 0}p:empty{display:none}.m{color:#5a6660;font-size:12px}.w{color:#9a3412}.ok{color:#15803d;font-weight:600}
      .r{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}button.a{border:1px solid #999;background:#fff;color:#18231E;border-radius:5px;padding:6px 10px;cursor:pointer}button.p{background:#2445A8;border-color:#2445A8;color:#fff;font-weight:600}button:disabled{opacity:.55;cursor:default}
      .h{cursor:move;user-select:none;touch-action:none;margin:-10px -12px 0;padding:8px 12px;background:#2445A8;color:#fff;border-radius:5px 5px 0 0}.h .x{color:#fff}
      .tabs{display:flex;flex-wrap:wrap;gap:2px;margin:8px 0 2px;border-bottom:1px solid #D0D8D1}.tabs button{border:0;background:none;padding:5px 8px;cursor:pointer;color:#55655D;border-bottom:2px solid transparent;margin-bottom:-1px}.tabs button[aria-selected="true"]{color:#18231E;font-weight:600;border-bottom-color:#2445A8}
      .pane{max-height:min(320px,55vh);overflow:auto}table{border-collapse:collapse;width:100%;margin-top:4px}td,th{padding:3px 4px;border-top:1px solid #E2E7E1;text-align:left;vertical-align:top}th{font-size:11px;color:#55655D;font-weight:600}td.n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
      .bar{height:6px;background:#E2E7E1;border-radius:3px;overflow:hidden;margin-top:2px}.bar i{display:block;height:100%;background:#2A7546}.bar i.hi{background:#B2261E}
      ul{margin:4px 0;padding-left:18px}li{margin:3px 0}.k{color:#55655D;font-size:11px}
      .heads:empty{display:none}.heads{margin:8px 0 0;padding:6px 10px;border:2px solid #B86A00;border-radius:8px;background:#FBEFC9;color:#5C3A00}.heads p{display:flex;gap:8px;align-items:flex-start;justify-content:space-between}
      .stopbar:empty{display:none}.stopbar{margin-top:8px}button.stop{width:100%;background:#B2261E;border-color:#B2261E;color:#fff;font-weight:700}
      input[type=number]{font:inherit;padding:2px 4px;border:1px solid #999;border-radius:4px}label{cursor:pointer}
      button.big{width:100%;margin:4px 0;padding:9px;font-size:15px;font-weight:700}button.go{background:#2A7546;border-color:#2A7546;color:#fff}
      textarea{width:100%;min-height:64px;margin-top:4px;font:12px/1.3 ui-monospace,monospace;border:1px solid #999;border-radius:4px;padding:4px}summary{cursor:pointer;margin-top:10px}
      td.st{white-space:nowrap;font-weight:600}td.done{color:#15803d}td.failed{color:#B2261E}td.skipped{color:#5a6660;font-weight:400}td.checking{color:#15803d;font-weight:400}
      .pill{display:inline-flex;gap:6px;align-items:center;background:#FAFBF8;color:#18231E;border:2px solid #2445A8;border-radius:999px;padding:6px 12px;cursor:pointer;font-weight:600}
      @media (pointer:coarse){button.a{min-height:42px;padding:8px 14px}.x{min-width:40px;min-height:40px}.pill{min-height:42px}}
</style>`;
  const TABS = [["live", "Live"], ["today", "Today"], ["stores", "Stores"], ["stock", "Stock"], ["checks", "Checks"], ["deals", "Deals"], ["bids", "Bids"], ["bot", "Bot"]];

  try { localStorage.removeItem(KEY + ":clicks"); } catch (e) {}
  const B2B = {used: false, mode: "smart", margin: 1.15, under: 0, bidFrom: 0, bidUnit: "pct", bidMax: false, at: 0, offers: [], err: "", taken: {}};
  try { const q = JSON.parse(localStorage.getItem(KEY + ":b2b")) || {}; if (q.mode) B2B.mode = q.mode; if (+q.margin) B2B.margin = +q.margin; if (+q.under) B2B.under = +q.under; if (+q.bidFrom) B2B.bidFrom = +q.bidFrom; if (q.bidUnit === "usd") B2B.bidUnit = "usd"; B2B.bidMax = !!q.bidMax; } catch (e) {}
  const b2bSave = () => { try { localStorage.setItem(KEY + ":b2b", JSON.stringify({mode: B2B.mode, margin: B2B.margin, under: B2B.under, bidFrom: B2B.bidFrom, bidUnit: B2B.bidUnit, bidMax: B2B.bidMax})); } catch (e) {} };
  const isLabel = e => e.children.length < 3 && /^\s*OFFER\s*$/.test(e.textContent);
  const offerCards = doc => [...doc.querySelectorAll("body *")].filter(isLabel).map(l => {
    let c = l; while (c.parentElement && c.parentElement !== doc.body && [...c.parentElement.querySelectorAll("*")].filter(isLabel).length === 1) c = c.parentElement;
    return c;
  });
  const offerData = o => ({id: o.id, product: o.product, qty: o.qty, price: o.each, maxBid: o.maxBid, kind: o.kind, due: o.due, state: o.state,
    minBidders: o.minBidders, resultDay: o.resultDay, postDay: o.asked, penalty: o.penalty, client: o.client});
  const readOffers = async urgent => {
    const h = await page("MENU2_B2Bincm", 0, urgent ? {urgent: true} : undefined), cards = offerCards(dom(h)).map(c => ({c, o: parseOffer(c)})).filter(x => x.o.id);
    D.b2bOffers = cards.map(x => offerData(x.o)); mergeOffers(D.b2bOffers); return {h, cards};
  };
  const parseOffer = c => {
    const t = c.textContent.replace(/\s+/g, " "), g = (re, f = x => x) => { const m = t.match(re); return m ? f(m[1]) : null; };
    const pm = t.match(/Product\s*:\s*(.+?)\s+([\d,]+)\s*Unit/i);
    const bid = [...c.querySelectorAll("a,button,input[type=button],input[type=submit]")].find(b => /^\s*bid\s*$/i.test(b.textContent || b.value));
    const o = {id: g(/OFFER\s*(\d+)/), client: g(/Client\s*:\s*(.+?)\s+Product/), product: pm && pm[1].trim(), qty: pm && toNum(pm[2]),
      each: g(/Each\s*:\s*([\d.,]+)/, toNum), maxBid: g(/Max bid price allowed\s*:\s*([\d.,]+)/, toNum), due: g(/Expected Delivery Day\s*:\s*(\d+)/, Number),
      penalty: g(/Late penalty\s*:\s*([\d,]+)/, toNum), asked: g(/Requested\s*(\d+)/, Number), minBidders: g(/Minimum bidders\s*:\s*(\d+)/, Number), resultDay: g(/Bid Result Day\s*(\d+)/, Number)};
    o.kind = o.maxBid != null ? "bid" : "fixed";
    o.state = /We participated/i.test(t) ? "done" : /Taken by others/i.test(t) ? "gone" : /\b(won|lost|accepted|awarded|expired|closed)\b/i.test(t) ? "done" : o.kind === "bid" && !bid ? "done"
      : o.kind === "fixed" && ![...c.querySelectorAll("a,button,input[type=button],input[type=submit]")].some(b => /^(deal|accept|take|confirm)\b/i.test(((b.textContent || "") + " " + (b.getAttribute("value") || "")).trim())) ? "done" : "open";   // a deal we took shows no Deal button and no words in Mode 14 (HKD game 2026-12-11)
    return o;
  };
  const costsNow = () => { const c = dash().costs || {}; if (Object.keys(c).length) return c;   // the 2026-11 dashboard has no "Cost - <product>" lines: use Configuration's product costs
    const ps = (D && D.products || []).filter(p => p.cost > 0), nm1 = ps.map(p => p.name); return Object.fromEntries(ps.filter(p => !nm1.some(y => y !== p.name && y.startsWith(p.name))).map(p => [p.name, p.cost])); };
  const costOf = (costs, name) => { for (const k in costs) if (name && (name === k || name.startsWith(k))) return costs[k]; return null; };
  const stockOf = name => (D && D.warehouses || []).reduce((t, w) => t + (w.items || []).filter(it => it.name === name).reduce((a, it) => a + (it.qty || 0), 0), 0);
  const bidOf = (o, cost) => {   // what to bid on a bid offer: from the item's cost (Bids tab), else the old "under the max" fallback; never over the offer's max
    if (B2B.bidMax) return o.maxBid;
    if (cost != null && B2B.bidFrom > 0) return Math.min(o.maxBid, B2B.bidUnit === "usd" ? cost + B2B.bidFrom : cost * (1 + B2B.bidFrom / 100));
    return B2B.under > 0 ? Math.max(0, o.maxBid - B2B.under) : Math.floor(o.maxBid * 97) / 100;
  };
  const judge = (o, costs, used) => {
    const cost = costOf(costs, o.product), price = o.kind === "bid" ? +bidOf(o, cost).toFixed(2) : o.each, have = stockOf(o.product) - (used[o.product] || 0);
    const v = {price, cost, have, go: false, why: ""};
    if (o.state !== "open") { v.why = o.state === "gone" ? "taken by others" : "already in"; return v; }
    if (B2B.mode === "all") { v.go = true; v.why = "grab all"; return v; }
    if (B2B.taken[o.product] === (D && D.day)) { v.why = "already one for this product today"; return v; }
    if (cost == null) { v.why = "no cost per unit on the dashboard"; return v; }
    if (price < cost * B2B.margin) { v.why = `${price} is under cost ${cost} × ${B2B.margin}`; return v; }
    if (have < o.qty) { v.why = `only ${have.toLocaleString()} in the warehouses`; return v; }
    v.go = true; v.why = `+${Math.round((price - cost) * o.qty).toLocaleString()} profit`; return v;
  };
  const b2bCheck = async () => {
    B2B.used = true; B2B.err = ""; paint();
    const h = await page("MENU2_B2Bincm"), costs = costsNow(), used = {};
    B2B.offers = offerCards(dom(h)).map(parseOffer).filter(o => o.id).map(o => {
      const v = judge(o, costs, used); if (v.go) used[o.product] = (used[o.product] || 0) + o.qty; return {...o, v};
    });
    D.b2bOffers = B2B.offers.map(offerData); mergeOffers(D.b2bOffers);
    const seen = {}; for (const o of B2B.offers) if (o.v.go && B2B.mode !== "all") { if (seen[o.product]) { o.v.go = false; o.v.why = "one per product per day"; } seen[o.product] = 1; }
    B2B.at = Date.now(); paint();
  };
  const paneB2B = () => {
    const open = B2B.offers.filter(o => o.state === "open");
    return `<p style="margin-top:12px"><b>B2B deals</b> <span class="k">preview: shows what it would grab</span></p>
      <p class="r"><label>Mode <select data-b2b="mode"><option value="smart" ${B2B.mode === "smart" ? "selected" : ""}>Smart: in stock and profitable</option><option value="all" ${B2B.mode === "all" ? "selected" : ""}>Grab all</option></select></label>
      <label>Margin × <input type="number" min="1" max="3" step="0.01" value="${B2B.margin}" data-b2b="margin" style="width:4.5em"></label>
      <label>Bid $ under the max <input type="number" min="0" step="0.01" value="${B2B.under || ""}" placeholder="3%" data-b2b="under" style="width:4.5em"></label>
      <button class="a" data-b2b="demon">${B2B.mode === "all" ? "Demon grab-all: ON (back to smart)" : "Demon grab-all: off"}</button>
      <button class="a" data-b2b="check">${B2B.at ? "Check again" : "Check offers"}</button></p>
      ${B2B.err ? `<p class="w">${esc(B2B.err)}</p>` : ""}
      ${!B2B.at ? "" : !open.length ? '<p class="m">No open deals right now.</p>' : `<table><tr><th>Deal</th><th class="n">Price</th><th></th></tr>${open.map(o => `<tr><td>${esc(o.product)} ${n(o.qty)}<div class="k">${o.kind === "bid" ? "bid, max " + o.maxBid : "fixed"} · due day ${n(o.due)}</div></td><td class="n">${n(o.v.price)}</td><td>${o.v.go ? '<span class="ok">Grab</span>' : "Skip"}<div class="k">${esc(o.v.why)}</div></td></tr>`).join("")}</table>`}
      ${B2B.at ? `<p class="k">Checked ${esc(new Date(B2B.at).toLocaleTimeString())}, then again each new day.</p>` : ""}`;
  };
  const BKEY = KEY + ":bids";
  let BIDS = {rows: {}, team: ""};
  try { const q = JSON.parse(localStorage.getItem(BKEY)); if (q && q.rows) BIDS = q; } catch (e) {}
  const bidsSave = () => { try { localStorage.setItem(BKEY, JSON.stringify(BIDS)); } catch (e) {} };
  const FINAL = /^(completed|cancell?ed)$/i;
  const listRows = d => [...d.querySelectorAll('[id^="row"]')].filter(r => /^row\d+$/.test(r.id));
  const statusOf = r => { const sp = [...r.querySelectorAll("span")].find(s => /^\s*Status\s*:\s*$/i.test(s.textContent)), d = sp && sp.nextElementSibling; return d ? tx(d) : ""; };
  const parseSO = r => {
    const t = tx(r), g = (re, f = x => x) => { const m = t.match(re); return m ? f(m[1]) : null; }, pm = t.match(/Product\s*:\s*(.+?)\s+([\d,]+)\s*Unit/i);
    const bids = [...r.querySelectorAll("li")].filter(li => !li.querySelector("li") && li.parentElement && li.parentElement.closest("li"))
      .map(li => tx(li).match(/^(.*\S)\s+(\d+(?:\.\d+)?)\s*(\(\s*WINNER!?\s*\))?$/i)).filter(m => m && !/^(total|requested|approved|bid |fully|delivered)/i.test(m[1]))
      .map(m => ({team: m[1], price: +m[2], win: !!m[3]}));
    const al = [...r.querySelectorAll("strong")].map(e => tx(e).match(/([\d,]+)\s*\/\s*([\d,]+)\s*$/)).filter(Boolean).pop(), a = linksIn(r, u => /cmd=B2BECM_SOS_ALLOC/i.test(u))[0];
    return {so: g(/B2B SO\s*(\d+)/i) || r.id.slice(3), id: g(/Offer ID\s*:\s*(\d+)/i), kind: /Max bid price allowed/i.test(t) ? "bid" : "fixed", client: g(/Client\s*:\s*(.+?)\s+Product\b/i),
      product: pm && pm[1].trim(), qty: pm && toNum(pm[2]), maxBid: g(/Max bid price allowed\s*:\s*([\d.,]+)/i, toNum), each: g(/Each\s*:\s*([\d.,]+)/i, toNum),
      minBidders: g(/Minimum bidders\s*:\s*(\d+)/i, Number), due: g(/Expected Delivery Day\s*:\s*(\d+)/i, Number), penalty: g(/Late penalty\s*:\s*([\d,]+)/i, toNum),
      ourBid: g(/We Bid\s*([\d.]+)/i, Number), bids, postDay: g(/Requested\s*(\d+)/i, Number), resultDay: g(/Bid Result Day\s*(\d+)/i, Number),
      allocDay: g(/Fully Allocated Day\s*(\d+)/i, Number), deliveredDay: g(/Delivered\s*(\d+)/i, Number), status: statusOf(r), allocated: al ? toNum(al[1]) : null, allocUrl: a ? a.url : null};
  };
  const isUs = (r, b) => BIDS.team ? b.team === BIDS.team : r.ourBid != null && b.price === r.ourBid && (r.bids || []).filter(x => x.price === r.ourBid).length === 1;
  const fin = r => {
    if (!r.so) return {...r, result: r.result};
    const win = (r.bids || []).find(b => b.win), st = r.status || "";
    const result = /cancel/i.test(st) ? (win && !isUs(r, win) ? "lost" : win ? "cancelled" : "void") : /progress|complet|deliver|alloc|ship/i.test(st) ? "won" : win ? (isUs(r, win) ? "won" : "lost") : "open";
    return {...r, result, winPrice: win ? win.price : result === "won" ? (r.kind === "fixed" ? r.each : r.ourBid) : null, winner: win ? win.team : result === "won" ? BIDS.team || "us" : null};
  };
  const bidsOut = () => {
    const all = Object.values(BIDS.rows).map(fin).sort((a, b) => (b.postDay || 0) - (a.postDay || 0) || (+b.so || +b.id || 0) - (+a.so || +a.id || 0));
    for (const r of all.slice(300)) delete BIDS.rows[(r.so ? "s" : "o") + (r.so || r.id)];
    D.b2bBids = all.slice(0, 300).map(r => ({id: r.id, so: r.so || null, product: r.product, qty: r.qty, kind: r.kind, maxBid: r.maxBid ?? null, each: r.each ?? null, minBidders: r.minBidders ?? null,
      postDay: r.postDay ?? null, resultDay: r.resultDay ?? null, due: r.due ?? null, penalty: r.penalty ?? null, client: r.client || null, ourBid: r.ourBid ?? null, result: r.result,
      winPrice: r.winPrice ?? null, winner: r.winner ?? null, bids: (r.bids || []).map(b => ({team: b.team, price: b.price, us: isUs(r, b)})), status: r.status || null, allocDay: r.allocDay ?? null, deliveredDay: r.deliveredDay ?? null}));
    if (BIDS.team) D.team = BIDS.team;
    if (BIDS.full) D.b2bOrders = all.filter(r => r.result === "won" && !(r.deliveredDay && r.deliveredDay < today() - 10)).map(r => ({id: r.so, offer: r.id, product: r.product, qty: r.qty, each: r.winPrice,
      due: r.due, allocated: r.allocated ?? (r.allocDay ? r.qty : null), delivered: !!r.deliveredDay, deliverDay: r.deliveredDay ?? null, status: r.status, penalty: r.penalty ?? null}));
  };
  const bidsFresh = () => {
    const d = today(), mx = D && D.maxDay;
    if ((BIDS.day && d && d < BIDS.day - 1) || (BIDS.maxDay && mx && BIDS.maxDay !== mx)) BIDS = {rows: {}, team: ""};
    if (d) BIDS.day = d; if (mx) BIDS.maxDay = mx;
  };
  const teamOf = () => { const v = {}; for (const r of Object.values(BIDS.rows)) if (r.ourBid != null) { const m = (r.bids || []).filter(b => b.price === r.ourBid); if (m.length === 1) v[m[0].team] = (v[m[0].team] || 0) + 1; }
    return (Object.entries(v).sort((a, b) => b[1] - a[1])[0] || [BIDS.team || ""])[0]; };
  let ordersAt = 0;
  const readOrders = async deep => {
    ordersAt = Date.now();
    bidsFresh();
    let h = await page("MENU2_B2Bsoxx"), pages = 0, url = null;
    const open = new Set(Object.values(BIDS.rows).filter(r => r.so && !FINAL.test(r.status || "")).map(r => String(r.so)));
    for (;;) {
      const d = dom(h); d.querySelectorAll("script,style").forEach(e => e.remove());
      let known = true, more = (d.querySelector("#loadmore") || {getAttribute: () => null}).getAttribute("href");
      const rows = listRows(d).map(parseSO).filter(x => x.so);
      if (!rows.length) { if (deep && url) BIDS.cursor = url; break; }
      for (const x of rows) {
        const old = BIDS.rows["s" + x.so]; if (!(old && FINAL.test(old.status || "") && FINAL.test(x.status))) known = false;
        BIDS.rows["s" + x.so] = {...old, ...x, seen: today()}; if (x.id) delete BIDS.rows["o" + x.id]; open.delete(String(x.so));
      }
      if (!pages++ && deep && !BIDS.full && BIDS.cursor) more = BIDS.cursor;
      if (!deep) break;
      if (!more) { BIDS.full = true; BIDS.cursor = null; break; }
      if (BIDS.full && known && !open.size) break;
      if (pages >= 25 || stopped || D.day !== dayRead || BOT.busy || BOT.prepping) { BIDS.cursor = more; break; }
      url = abs(more); h = await get(url);
    }
    BIDS.team = teamOf(); bidsSave(); bidsOut();
  };
  const mergeOffers = offers => {
    let n0 = 0; bidsFresh();
    const so = new Set(Object.values(BIDS.rows).filter(r => r.so && r.id).map(r => String(r.id)));
    for (const o of offers || []) if ((o.state === "gone" || o.state === "done") && !so.has(String(o.id))) {
      BIDS.rows["o" + o.id] = {id: o.id, so: null, product: o.product, qty: o.qty, kind: o.kind, maxBid: o.maxBid, each: o.price, minBidders: o.minBidders, postDay: o.postDay, resultDay: o.resultDay,
        due: o.due, penalty: o.penalty, client: o.client, bids: [], result: o.state === "gone" ? "gone" : "open", status: o.state === "gone" ? "Taken by others" : "We participated", seen: today()}; n0++;
    }
    if (n0) bidsSave(); bidsOut();
  };

  const WEB = {rows: [], post: null, at: 0};
  const webRow = r => {
    const t = tx(r), g = (re, f = x => x) => { const m = t.match(re); return m ? f(m[1]) : null; }, a = linksIn(r, u => /ms_sure_learner\?/i.test(u))[0];
    const dl = {}, num1 = s => s == null ? null : toNum((String(s).match(/[\d,]+(?:\.\d+)?/) || [])[0]);   // Mode 14 cards: dt/dd pairs
    r.querySelectorAll("dt").forEach(dt => { if (dt.nextElementSibling) dl[tx(dt).toLowerCase()] = tx(dt.nextElementSibling); });
    return {id: String(num1(tx(r.querySelector(".ms-ecm-id"))) ?? (g(/\bID\s*:?\s*(\d+)/) || r.id.slice(3))), kind: tx(r.querySelector(".ms-ecm-type, h6")),
      product: tx(r.querySelector(".ms-ecm-product")) || tx(r.querySelector("ol li b")).replace(/\s*Price\s*:.*$/i, "") || g(/\bID\s*:?\s*\d+\s*(.+?)\s+Price\s*:/i),
      price: dl.price != null ? num1(dl.price) : g(/Price\s*:\s*([\d,.]+)/i, toNum), qty: dl.quantity != null ? num1(dl.quantity) : g(/Quantity\s*:\s*([\d,]+)/i, toNum),
      days: dl.delivery != null ? num1(dl.delivery) : g(/Shipment\s*:\s*(\d+)/i, Number), seller: dl.seller || dl.buyer || g(/(?:Seller|Buyer)\s*:\s*(.+?)(?:\s*Rating\s*:|\s*We (?:buy|sell)\b|$)/i), url: a ? a.url : null, cmd: a ? arg(a.url, "cmd") : null,
      sellUrl: (linksIn(r, u => /ms_sure_learner\?/i.test(u) && !/TOBUY/i.test(u)).find(x => /we sell/i.test(tx(x.el))) || {}).url || null};
  };
  const orderRows = h => listRows(dom(h)).map(r => { const t = tx(r), a = linksIn(r, u => /cmd=B2BECM_SOS_ALLOC/i.test(u))[0];
    return {id: r.id.slice(3), text: t.slice(0, 240), product: (t.match(/Product\s*:\s*(.+?)\s+([\d,]+)/i) || [])[1] || null, qty: toNum((t.match(/Product\s*:\s*.+?\s+([\d,]+)/i) || [])[1]),
      status: statusOf(r) || null, allocUrl: a ? a.url : null}; });
  const readWeb = async deep => {
    const h = await page("MENU2_web1"), d = dom(h), post = linksIn(d, u => /cmd=WEB_POST/i.test(u))[0];
    WEB.rows = listRows(d).map(webRow).filter(x => x.id); WEB.at = Date.now(); if (post) WEB.post = post.url;
    D.web = {...(D.web || {}), day: today(), listings: WEB.rows.map(({url, cmd, ...x}) => x)};
    if (deep && $id("MENU2_web_pos")) D.web.pos = orderRows(await page("MENU2_web_pos")).map(({allocUrl, ...x}) => x);
    if (deep && $id("MENU2_web_sos")) D.web.sos = orderRows(await page("MENU2_web_sos")).map(({allocUrl, ...x}) => ({...x, toShip: !!allocUrl}));
    return WEB.rows;
  };
  const paneDeals = () => paneB2B().replace('style="margin-top:12px"', "");
  const paneBids = () => {   // one setting for the whole bot: bid this much over each item's cost price (read from retail)
    const costs = costsNow(), prods = Object.keys(costs);
    const over = c => B2B.bidUnit === "usd" ? c + B2B.bidFrom : c * (1 + B2B.bidFrom / 100);
    const fb = B2B.under > 0 ? "$" + B2B.under + " under the max" : "3% under the max";
    return `<div class="sec" style="margin-top:12px">
      <p class="r"><label>Bid <input type="number" min="0" step="0.01" value="${B2B.bidFrom || ""}" placeholder="off" data-b2b="bidfrom" style="width:4.5em" ${B2B.bidMax ? "disabled" : ""}></label>
      <label><select data-b2b="bidunit" ${B2B.bidMax ? "disabled" : ""}><option value="pct" ${B2B.bidUnit === "pct" ? "selected" : ""}>% over cost</option><option value="usd" ${B2B.bidUnit === "usd" ? "selected" : ""}>$ over cost</option></select></label></p>
      <p class="r"><label><input type="checkbox" data-b2b="bidmax" ${B2B.bidMax ? "checked" : ""}> Max bid (bid the highest the offer allows)</label></p>
      <p class="k">On a bid offer the bot bids this much over the item's cost price (from the retail screen), never over the offer's own max. Fixed-price deals are still taken at their listed price. Blank = ${fb} (Deals tab).</p>
      ${prods.length ? `<table><tr><th>Item</th><th class="n">Cost</th><th class="n">Would bid</th></tr>${prods.map(p => `<tr><td>${esc(p)}</td><td class="n">${n(costs[p])}</td><td class="n">${B2B.bidMax ? "the max" : B2B.bidFrom > 0 ? n(+over(costs[p]).toFixed(2)) : "—"}</td></tr>`).join("")}</table>` : '<p class="m">No item costs read yet. Open a game and press Update setup.</p>'}</div>`;
  };
  const SECTIONS = [["b2b", "B2B deals"], ["machine", "Machines"], ["rent_wh", "Warehouse space"], ["rent_shop", "Shop space"],
    ["buy_store", "Store stock"], ["buy_raw", "Raw materials"], ["buy_wh_goods", "Stock for B2B"], ["ecom", "E-commerce"], ["price", "Prices"], ["marketing", "Marketing"], ["other", "Not known"]];
  const secName = k => (SECTIONS.find(x => x[0] === k) || [k, k])[1];
  const ACTS = {b2b: ["accept", "bid", "ship"], rent_shop: ["rent", "release"], rent_wh: ["rent", "release"], buy_store: ["buy"], buy_raw: ["buy"], buy_wh_goods: ["buy"],
    marketing: ["set", "pause"], machine: ["buy", "priority"], ecom: ["buy", "sell", "sellto"], price: null};
  // team roles: each teammate's bot runs only its part of the plan, so two bots never do the same step
  const ROLES = {all: ["Everything", null], orders: ["Orders and space", ["rent_shop", "rent_wh", "buy_store", "buy_raw", "buy_wh_goods", "machine", "price", "other"]],
    deals: ["B2B deals", ["b2b"]], market: ["Marketing and Web Market", ["marketing", "ecom"]]};
  const roleOwn = (role, sec) => { const r = (ROLES[role] || ROLES.all)[1]; return !r || r.includes(sec); };
  // team note: one shared doc per team (the team code, mem.team), hosted on our own ff-tech
  // Cloudflare Pages (/team/<code>). ntfy.sh started refusing browser writes (403, no CORS),
  // so we host it ourselves: GET returns {bots, plan, planBy, planAt}, POST a JSON body
  // {title, ...} stores the leader's plan or a bot's heartbeat. POST uses no custom headers
  // (a simple request, no preflight) so the write always goes through.
  const TEAMURL = () => window.__FF_TEAM || "https://ff-tech.pages.dev/team", TEAM = {data: null, at: 0, err: "", mine: {}, sentPlan: "", sentAt: 0};
  const botId = () => { if (!mem.botId) { mem.botId = Math.random().toString(36).slice(2, 10); save(); } return mem.botId; };
  const teamGet = async () => {
    if (!mem.team) return null;
    try {
      const r = await fetch(`${TEAMURL()}/${encodeURIComponent(mem.team)}`, {cache: "no-store"}); if (!r.ok) throw new Error("the team note answered " + r.status);
      const d = await r.json();
      TEAM.data = {bots: d.bots || {}, plan: d.plan || null, planBy: d.planBy, planAt: d.planAt}; TEAM.at = Date.now(); TEAM.err = "";
    } catch (e) { TEAM.err = e.message; }
    return TEAM.data;
  };
  const teamSend = async (title, x) => {
    if (!mem.team) return;
    try { const r = await fetch(`${TEAMURL()}/${encodeURIComponent(mem.team)}`, {method: "POST", body: JSON.stringify({title, ...x})}); if (!r.ok) throw new Error("the team note answered " + r.status); TEAM.err = ""; }
    catch (e) { TEAM.err = e.message; } paint();
  };
  const teamPlan = p => {   // post the leader's plan when it changed, at most every 5 s, and always the latest one
    TEAM.next = p; if (TEAM.timer) return;
    const go = () => { TEAM.timer = 0; const q = TEAM.next, sig = JSON.stringify(q.steps) + q.day; if (sig === TEAM.sentPlan) return; TEAM.sentPlan = sig; TEAM.sentAt = Date.now(); teamSend("plan", {plan: q, by: botId(), at: Date.now()}); };
    const wait = TEAM.sentAt + 5000 - Date.now(); if (wait <= 0) go(); else TEAM.timer = setTimeout(go, wait);
  };
  const teamNew = async () => { mem.team = "ff-" + [...crypto.getRandomValues(new Uint8Array(12))].map(v => "abcdefghijkmnpqrstuvwxyz23456789"[v % 32]).join(""); mem.teamLead = true; save(); return mem.team; };
  const teamHi = (day, k) => { TEAM.mine = {...TEAM.mine, ...(k || {}), id: botId(), name: mem.me || "", role: mem.role || "all", lead: !!mem.teamLead, day, at: Date.now()}; if (!k) for (const f of ["done", "skipped", "failed", "why"]) delete TEAM.mine[f]; return teamSend("bot", TEAM.mine); };
  const teamWho = sec => Object.entries((TEAM.data || {}).bots || {}).filter(([id, x]) => id !== botId() && x && Date.now() - x.at < 180000 && roleOwn(x.role, sec)).map(([, x]) => x.name || ROLES[x.role] && ROLES[x.role][0] || "a teammate")[0];
  // a part outside this bot's role is left to teammates; with a team note the leader's bot does the parts no teammate's bot covers
  const roleHas = sec => roleOwn(mem.role, sec) || (!!mem.team && !!mem.teamLead && !teamWho(sec));
  const BOT = {on: false, busy: false, prepping: false, cut: false, loop: null, say: "", note: "", warn: "", plans: {}, run: null, days: {},
    pages: {}, forms: {}, expect: [], fails: 0, prepDay: 0, startAt: 0, dry: false, checking: false, check: [], checkAt: 0, askAt: 0};
  const dayKey = d => BOT.dry ? "p" + d : d;
  const today = () => (D && D.day) || 0, live = day => BOT.on && !stopped && today() === day;
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k), reEsc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const num = v => v == null || v === "" || typeof v === "boolean" || !isFinite(+v) ? null : +v;
  const tx = el => (el && el.textContent || "").replace(/\s+/g, " ").trim();
  const nm = s => norm(s).replace(/(retail|warehouse|whs|store|shop)$/, ""), same = (a, b) => !!nm(a) && nm(a) === nm(b);
  const prodIs = (a, b) => same(a, b) || (nm(a).length >= 5 && nm(b).length >= 5 && (nm(a).startsWith(nm(b)) || nm(b).startsWith(nm(a))));
  const pick1 = (list, name, f) => {
    const b = nm(name); if (!b) return null;
    const ex = list.filter(x => nm(f(x)) === b); if (ex.length) return ex.length === 1 ? ex[0] : null;
    const pre = list.filter(x => { const a = nm(f(x)); return a && (a.startsWith(b) || b.startsWith(a)); });
    return pre.length === 1 ? pre[0] : null;
  };
  const stepText = s => s.text || [s.act, s.offer ? "offer " + s.offer : s.where || (s.target !== s.product ? s.target : ""), s.product, s.qty != null ? n(s.qty) : "", s.price != null ? "at " + s.price : ""].filter(Boolean).join(" ");

  const toStep = (c, i) => {
    const t = c.target, o = t && typeof t === "object" && !Array.isArray(t) ? t : {}, sec = own(ACTS, c.section) ? c.section : "other", act = String(c.action || "").toLowerCase();
    const tgt = String(t != null && typeof t !== "object" ? t : o.city || o.store || o.warehouse || o.order || o.offer || o.listing || "").trim();
    return {...c, id: String(c.id ?? [sec, act, tgt, c.product || o.product, c.agency].join("|")), sec, act, target: tgt,
      where: /^(b2b|machine|price|ecom)$/.test(sec) ? String(c.dest ?? c.where ?? c.warehouse ?? o.dest ?? o.warehouse ?? "").trim() : tgt.replace(/\s+(retail|store|shop)$/i, ""),
      order: Array.isArray(c.order) ? c.order.map(String) : Array.isArray(t) ? t.map(String) : null, days: num(c.days), repeat: c.repeat === true || /^REP$/i.test(String(c.type ?? "")),
      offer: /^(b2b|ecom)$/.test(sec) ? tgt : "", product: c.product || o.product || (sec === "price" ? tgt : null), qty: num(c.qty), qtyMin: num(c.qtyMin), qtyMax: num(c.qtyMax), qtyStep: num(c.qtyStep),
      price: num(c.price), floor: num(c.floor), unitPrice: num(c.unitPrice), unitPriceMax: num(c.unitPriceMax), cost: num(c.cost) ?? num(c.budget) ?? 0, key: c.budgetKey || sec,
      must: !!c.must, deps: Array.isArray(c.deps) ? c.deps.map(String) : [], slot: c.slot === "later" ? "later" : "now", seq: num(c.seq) ?? i, text: typeof c.text === "string" ? c.text : "",
      term: c.term ?? c.terms ?? null, state: "", why: ""};
  };
  const headsSaid = new Set();
  const headsOf = p => (p && Array.isArray(p.alerts) ? p.alerts : []).filter(a => a && typeof a.text === "string" && a.text.trim()).map(a => ({...a, id: String(a.id ?? a.text)}));
  const headsNow = () => { const p = BOT.plans[today()] || Object.values(BOT.plans).sort((a, b) => b.got - a.got)[0], hush = new Set(mem.hushed || []); return headsOf(p).filter(a => !hush.has(a.id)); };
  const takePlan = (p, from) => {
    if (!p || typeof p !== "object" || !Array.isArray(p.steps) || !(+p.day > 0)) return "That isn't a plan: it needs a day and a list of steps.";
    if (p.v != null && +p.v !== 1) return `Plan version ${p.v} isn't known to this reader.`;
    if (p.mode && TAG && String(p.mode) !== TAG) return `That plan is for Mode ${p.mode}, this game is Mode ${TAG}.`;
    if (from !== "pasted" && p.source != null && p.source !== "game") return "";
    if (from === "calculator" && mem.team && !mem.teamLead && !TEAM.err) return "";   // on a team, a teammate's bot runs the leader's plan, not its own calculator's
    const seen = {}, steps = p.steps.filter(s => s && typeof s === "object" && !s.notSentToBot).map(toStep).map(s => { const k = seen[s.id] = (seen[s.id] || 0) + 1; if (k > 1) s.id += "#" + k; return s; })
      .sort((a, b) => (a.slot === "later") - (b.slot === "later") || a.seq - b.seq);
    const day = +p.day; BOT.plans[day] = {...p, day, steps, got: Date.now(), from};
    for (const a of headsOf(BOT.plans[day])) if (!headsSaid.has(a.id)) { headsSaid.add(a.id); log("Heads-up from the calculator: " + a.text); }
    for (const d of Object.keys(BOT.plans)) if (+d < day - 2) delete BOT.plans[d];
    if (mem.team && mem.teamLead && from !== "team") teamPlan(p);
    paint(); return "";
  };

  const urlOf = el => { const h = hrefOf(el); if (h) return h; const m = ((el.getAttribute("href") || "") + " " + (el.getAttribute("onclick") || "")).match(/['"]([^'"]*ms_sure_learner\?[^'"]*)['"]/); return m ? m[1] : null; };
  const abs = u => new URL(u, location.href).href, arg = (u, k) => new URL(u, location.href).searchParams.get(k);
  const linksIn = (el, test) => [...el.querySelectorAll("a,button,input,[onclick]")].map(e => ({el: e, url: urlOf(e)})).filter(x => x.url && test(x.url)).map(x => ({el: x.el, url: abs(x.url)}));
  const blocks = (h, test, key) => {
    const doc = dom(h), out = [], keys = el => new Set(linksIn(el, test).map(x => key(x.url)));
    for (const {el, url} of linksIn(doc, test)) {
      let c = el; while (c.parentElement && c.parentElement !== doc.body && keys(c.parentElement).size <= 1) c = c.parentElement;
      const b = out.find(b => b.key === key(url)); if (b) b.urls.push(url); else out.push({key: key(url), url, urls: [url], text: tx(c)});
    }
    return out;
  };
  const AREA = /Current Area\s*:?\s*(?:Current\s*:?\s*)?([\d,]+)/i;
  const locs = h => blocks(h, u => /cmd=SPACE_MANAGE/i.test(u), u => arg(u, "ac")).map(b => ({...b, ac: b.key,
    name: ((b.text.match(/Location\s*:\s*(.+?)\s*(?:\$\(|Specification|Retail Rental|Warehouse Rental|Rental\b|Current Area|Seniors|Population|$)/i) || [])[1] || "").trim(),
    rate: toNum((b.text.match(/Rental\s*:\s*([\d.]+)/i) || [])[1]), area: toNum((b.text.match(AREA) || [])[1]) || 0, known: AREA.test(b.text), rented: /Rental Manage|Auto Renew|Contract\s*:/i.test(b.text) || b.urls.some(u => /SPACE_CANCEL|[?&]edit=1/i.test(u)),
    link: b.urls.find(u => /[?&](edit=1|id=)/i.test(u)) || b.url}));
  const locOf = (rows, name) => pick1(rows.filter(r => r.name), name, r => r.name) || (x => x.length === 1 ? x[0] : null)(rows.filter(r => nm(name) && norm(r.text).includes(nm(name))));
  const formData = fe => {
    const fields = [], opts = {}, labels = {}, types = {}, els = [...fe.elements];
    for (const el of els) {
      const k = el.name, t = (el.type || "").toLowerCase();
      if (!k || el.disabled || !/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) || /^(submit|button|image|reset|file)$/.test(t) || (/^(checkbox|radio)$/.test(t) && !el.checked)) continue;
      if (el.tagName === "SELECT") opts[k] = [...el.options].map(o => ({v: o.value, t: tx(o)}));
      fields.push([k, el.value]); types[k] = t;
      if (t !== "hidden") labels[k] = tx(el.closest("tr,li,p,label") || el.parentElement).slice(0, 120);
    }
    const b = fe.querySelector("#dbutton,#submit_button") || els.find(e => e.id === "dbutton" || e.id === "submit_button");
    return {action: abs(fe.getAttribute("action") || location.href), fields, opts, labels, types, ok: !!b, btn: b && b.type === "submit" && b.name ? [b.name, b.value] : null,
      has: k => fields.some(x => x[0] === k), val: k => (fields.find(x => x[0] === k) || [])[1]};
  };
  const formOf = h => { const fs = [...dom(h).forms].map(formData); return fs.find(f => f.ok) || (fs.length === 1 ? fs[0] : null); };
  const cmdOf = f => arg(f.action, "cmd") || f.val("cmd") || "";
  const sameForm = (a, b) => a.action === b.action && a.fields.map(x => x[0]).sort().join() === b.fields.map(x => x[0]).sort().join();
  const pageAt = async (id, fresh) => { const c = BOT.pages[id]; if (c && !fresh && c.day >= today()) return c.html; const html = await page(id); BOT.pages[id] = {day: today(), html}; return html; };
  const formAt = async (url, fresh) => {
    const c = BOT.forms[url]; if (c && !fresh && c.day >= today()) return c;
    const html = await get(url), f = formOf(html); if (!f) throw new Error("no form on that screen");
    return (BOT.forms[url] = {day: today(), html, f});
  };

  const ERR = /not enough|not have enough|do(?:es)? not have|don't have|insufficient|cannot|can not|can't|unable|error|failed|failure|exceed|invalid|not allowed|already have|rejected|denied|no longer|not available|limit reached|please (?:select|choose)/gi;
  const plain = h => { const d = dom(h); d.querySelectorAll("script,style,noscript,select").forEach(e => e.remove()); return tx(d.body); };
  const errIn = (h, before) => {
    const t = plain(h), b = before ? plain(before) : "";
    for (const m of t.matchAll(ERR)) {
      const from = Math.max(0, m.index - 80), to = Math.min(t.length, m.index + m[0].length + 80), pre = t.slice(from, m.index), post = t.slice(m.index);
      const s0 = from + Math.max(pre.lastIndexOf(". "), pre.lastIndexOf("! "), pre.lastIndexOf("? ")) + 1, e0 = post.search(/[.!?](\s|$)/), end = e0 < 0 ? to : Math.min(to, m.index + e0 + 1);
      const bit = t.slice(s0 > from ? s0 : from, end).trim(); if (!b.includes(bit)) return bit;
    }
    return "";
  };
  const verdict = (h, before) => /similar transaction/i.test(plain(h)) ? {skip: "the game takes one similar deal a day"} : (b => b ? {err: `the game said “${b}”`} : null)(errIn(h, before));
  const fill = (f, set) => { const q = new URLSearchParams(); for (const [k, v] of f.fields) q.append(k, own(set, k) ? set[k] : v); if (f.btn) q.append(f.btn[0], f.btn[1]); return q.toString(); };
  const submit = async (f, set, before, day = BOT.run && BOT.run.day) => {
    for (const k in set) if (!f.has(k)) return {err: `the form has no ${k} box`};
    if (!BOT.on || stopped) return {skip: "the bot was stopped", wait: true};
    if (day && today() !== day) return {skip: "the day ended first", wait: true};
    if (BOT.dry) return {ok: true, note: "practice, not sent"};
    const send = async (g, s) => { try { return await post(g.action, fill(g, s)); } catch (e) { return {err: `no clear answer from the game (${e.message}): check whether it went through`, unsure: true}; } };
    const h = await send(f, set); if (typeof h !== "string") return h;
    const v = verdict(h, before); if (v) return v;
    const c = formOf(h);
    if (!c || !c.ok || sameForm(c, f) || cmdOf(c) !== cmdOf(f)) return {ok: true};
    const h2 = await send(c, {}); if (typeof h2 !== "string") return h2;
    const v2 = verdict(h2, h); if (v2) return {...v2, unsure: true};
    const c2 = formOf(h2);
    return c2 && c2.ok && !sameForm(c2, f) && cmdOf(c2) === cmdOf(f) ? {err: "the game asked to confirm again", unsure: true} : {ok: true};
  };

  const capOf = (plan, key) => { const b = (plan.budgets || {})[key]; return b == null || b === "" ? null : typeof b === "object" ? num(b.cap) : num(b); };
  const cashToday = () => dash().cash ?? (D.cashDay === today() ? D.cash : null);
  const cashNow = run => { const c = cashToday(); return run.cash0 == null ? c : c == null ? run.cash0 - run.spent : Math.min(c, run.cash0 - run.spent); };
  const floorOf = p => num(p.reserve) ?? (c => num(c.spendable) != null && num(c.net0 ?? c.cash) != null ? num(c.net0 ?? c.cash) - num(c.spendable) : null)(p.cash || {});
  const room = (run, s, pend = 0) => {
    const cap = s.user ? Infinity : capOf(run.plan, s.key), used = (run.used[s.key] || 0) + pend;
    if (cap == null) return {eur: 0, why: `the plan has no ${s.key} budget`};
    let eur = cap - used, why = `the ${s.key} budget (${n(Math.round(used))} of ${n(Math.round(cap))} used)`;
    const fl = run.floor ?? (s.user ? 0 : null);
    if (fl == null) return {eur: 0, why: "the plan has no cash reserve"};
    const c = cashNow(run); if (c == null) return {eur: 0, why: "can't read the cash on the dashboard"};
    const left = c - pend - fl; if (left < eur) { eur = left; why = `the cash reserve (${n(Math.round(fl))}, cash ${n(Math.round(c - pend))})`; }
    return {eur: Math.max(0, eur), why};
  };
  const refuse = (run, s, cost, pend = 0) => { if (!(cost > 0)) return ""; const r = room(run, s, pend); return cost > r.eur + 0.5 ? `over ${r.why}: ${n(Math.round(cost))} more is too much` : ""; };
  const report = s => {
    const r = s.$run || BOT.run; if (!r || BOT.dry || s.auto || !s.final || !/^(done|skipped|failed)$/.test(s.state)) return;
    const m = {ff: "step", planId: r.plan.planId ?? null, id: s.id, status: {done: "done", skipped: "skip", failed: "fail"}[s.state], qty: s.qtyDone ?? null, price: s.priceDone ?? null,
      amount: s.amount ?? null, orderId: s.orderId ?? null, due: s.due ?? null, unsure: !!s.unsure, note: s.why || ""};
    if (r.rec) { r.rec.reports[s.id] = m; botSave(); }
    toCalc(m);
  };
  const mark = (s, state, why = "", final = true) => { s.state = state; s.why = why; s.final = final; log(`Bot · ${secName(s.sec)} · ${stepText(s)}: ${state}${why ? " (" + why + ")" : ""}`); report(s); paint(); };
  const oops = run => {
    run.failed++; const pct = num((run.plan.limits || {}).errorBudgetPct) ?? 10, allowed = Math.max(1, Math.floor(run.steps.length*pct/100));
    if (++BOT.fails >= 2) botStop("Stopped after 2 failures in a row. Check the game, then press Start.", false, "2 failures in a row");
    else if (run.failed > allowed) botStop(`Stopped: ${run.failed} failed steps today is more than the plan allows (${pct}%). Check the game, then press Start.`, false, "over the error budget");
  };
  const book = (run, s, cost) => {
    run.used[s.key] = (run.used[s.key] || 0) + cost; run.spent += cost; run.paid[s.sec] = (run.paid[s.sec] || 0) + cost;
    if (run.rec) { run.rec.cost[s.id] = (run.rec.cost[s.id] || 0) + cost; run.rec.spent = run.spent; }
  };
  const spend = (run, s, cost) => { BOT.fails = 0; book(run, s, cost); };
  const clock = (run, s) => {
    if (!s.late && Date.now() - run.t0 > run.limit) { s.late = true; const m = `Past ${sec(run.limit)}: ${secName(s.sec)} · ${stepText(s)} still runs.`; run.notes.push(m); log("Bot warning: " + m); }
    s.state = "running"; paint();
  };
  const settle = (run, s, r, cost, ok) => {
    if (r.skip) { mark(s, "skipped", r.skip, !r.wait); return false; }
    if (r.err) { s.unsure = !!r.unsure; if (s.unsure && cost) book(run, s, cost); mark(s, "failed", r.err); oops(run); return false; }
    spend(run, s, cost); if (s.amount == null && cost) s.amount = cost; mark(s, "done", r.note ? `${ok}: ${r.note}` : ok); return true;
  };
  const pre = async (run, s, f) => {
    try { await f(); } catch (e) { if (!s.state || s.state === "running") { mark(s, "failed", e.message); oops(run); } }
  };

  const preCheck = (run, rec) => {
    const v = run.plan.verify || {}, day = dash().day ?? D.day, cash = cashToday(), want = num(v.cash), tol = num(v.tol) ?? 0;
    if (num(v.day) != null && day !== num(v.day)) return `the game is on day ${day}, the plan is for day ${v.day}`;
    if (want == null) return "";
    if (cash == null) return "can't read the cash on the dashboard";
    return Math.min(Math.abs(cash - want), Math.abs(cash - (want - rec.spent))) > tol ? `cash is ${n(cash)}, the plan expected about ${n(want)}` : "";
  };
  const postCheck = run => {
    const min = num((run.plan.verify || {}).cashMin), cash = cashToday(); if (min == null || cash == null || cash >= min) return;
    const m = `Cash is ${n(cash)} after the steps, the plan expected at least ${n(min)}.`; run.notes.push(m); BOT.warn = `Day ${run.day}: ${m}`; log("Bot warning: " + m);
  };

  const ctl = (card, re) => [...card.querySelectorAll("a,button,input[type=button],input[type=submit]")].find(b => re.test(((b.textContent || "") + " " + (b.getAttribute("value") || "")).trim()));
  const forOffer = (f, id) => /B2B/i.test(cmdOf(f) + " " + f.action) && new RegExp(`(^|\\D)${reEsc(id)}(\\D|$)`).test(f.action + " " + f.fields.map(x => x[1]).join(" "));
  const strange = what => ({err: `an unexpected screen came up after ${what}, so nothing more was sent: check the offer in the game`, unsure: true});
  const acceptOn = async (card, list, id, day) => {
    const c = ctl(card, /^(deal|accept|take|confirm)\b/i); if (!c) return {err: "no Deal button on the offer card"};
    const fe = c.closest("form");
    if (fe) { const f = formData(fe); if (c.type === "submit" && c.name) f.btn = [c.name, c.value]; return submit(f, {}, list, day); }
    const u = urlOf(c); if (!u) return {err: "the Accept button has no link the bot can follow"};
    const h = await get(abs(u)), f = formOf(h);
    if (/similar transaction/i.test(plain(h))) return {skip: "the game takes one similar deal a day"};
    if (!f) { const b = errIn(h, list); return b ? {err: `the game said “${b}”`} : {ok: true, note: "no form came up after Accept"}; }
    return forOffer(f, id) ? submit(f, {}, h, day) : strange("Accept");
  };
  const bidOn = async (card, o, price, day) => {
    const c = ctl(card, /^bid$/i), u = c && urlOf(c); if (!u) return {err: "no Bid link on the offer card"};
    const h = await get(abs(u)), f = formOf(h);
    if (/similar transaction/i.test(plain(h))) return {skip: "the game takes one similar deal a day"};
    if (!f) { const b = errIn(h, ""); return {err: b ? `the game said “${b}”` : "no bid form came up"}; }
    const boxes = Object.keys(f.types).filter(k => /^(text|number|tel)$/.test(f.types[k])), one = x => x.length === 1 ? x[0] : null;
    if (!forOffer(f, o.id)) return strange("Bid");
    const pk = one(boxes.filter(k => /price/i.test(k))) || one(boxes.filter(k => /bid/i.test(k) && !/qty|quant|max|id/i.test(k))) || one(boxes.filter(k => /price/i.test(f.labels[k] || ""))) || one(boxes);
    if (!pk) return {err: "couldn't tell which box takes the bid price"};
    const set = {[pk]: String(price)}, qk = boxes.find(k => k !== pk && /qty|quant/i.test(k));
    if (qk) set[qk] = String(o.qty);
    return submit(f, set, h, day);
  };
  const snapFrom = () => D && D.maxDay ? Math.ceil(D.maxDay*0.4) : 0;
  const snapOn = day => roleHas("b2b") && (B2B.mode === "all" || mem.snap !== false && snapFrom() > 0 && day >= snapFrom());
  const owedOf = prod => Object.values(BIDS.rows).map(fin).filter(o => o.so && o.result === "won" && !o.deliveredDay && prodIs(o.product, prod)).reduce((t, o) => t + Math.max(0, (o.qty || 0) - (o.allocated || 0)), 0);
  const snapSaid = new Set(), snapIds = new Set();
  const snap = async (day, {h, cards}) => {
    const rec = BOT.days[dayKey(day)] = BOT.days[dayKey(day)] || newRec(), t0 = seenDay === day && dayAt ? dayAt : Date.now(), costs = costsNow();
    const p = BOT.plans[day] || BOT.plans[day - 1] || {}, floors = p.floors || p.b2bBidFloor || {}, used = {}, go = [];
    for (const x of cards) {
      const o = x.o, all = B2B.mode === "all"; if (o.state !== "open" || all && snapIds.has(day + ":" + o.id)) continue;
      if (!all && (o.kind !== "fixed" || rec.b2bProd.has(nm(o.product)) || go.some(y => prodIs(y.o.product, o.product)))) continue;
      used[o.product] = owedOf(o.product);
      const v = judge(o, costs, used), fk = Object.keys(floors).find(k => prodIs(o.product, k)), floor = fk ? num(floors[fk]) : null;
      if (all && o.kind === "bid") o.each = v.price;   // our bid
      if (v.go && !all && floor != null && o.each < floor - 1e-9) { v.go = false; v.why = `${o.each} is under the plan's floor ${floor}`; }
      if (v.go) { go.push(x); rec.b2bProd.add(nm(o.product)); snapIds.add(day + ":" + o.id); }
      else if (!snapSaid.has(o.id)) { snapSaid.add(o.id); log(`Bot: day ${day}, offer ${o.id} (${n(o.qty)} ${o.product} at ${o.each}) left for the plan: ${v.why}.`); }
    }
    if (!go.length) return;
    const what = o => `offer ${o.id}: ${n(o.qty)} ${o.product} at ${o.each}`;
    if (BOT.dry) { for (const {o} of go) log(`Bot: practice, day ${day}: would take ${what(o)} at once.`); return; }
    const srun = {day, notes: [], apr: {}}, ax = aprStart(srun, "b2b");
    const res = await Promise.all(go.map(x => (x.o.kind === "bid" ? bidOn(x.c, x.o, x.o.each, day) : acceptOn(x.c, h, x.o.id, day)).catch(e => ({err: e.message, unsure: true}))));
    const ms = Date.now() - t0, took = [];
    go.forEach(({o}, i) => {
      const r = res[i];
      if (r.ok) {
        took.push(o); B2B.taken[o.product] = day; (rec.snap = rec.snap || {})[o.id] = {qty: o.qty, price: o.each, product: o.product, due: o.due ?? null, ms};
        const d = (D.b2bOffers || []).find(d => String(d.id) === String(o.id)); if (d) d.state = "done";
        log(`Bot: day ${day}: took ${what(o)}, ${ms < 1000 ? Math.round(ms) + " ms" : sec(ms)} into the day${r.note ? ` (${r.note})` : ""}.`);
      } else {
        if ((r.err && !r.unsure) || r.wait) { rec.b2bProd.delete(nm(o.product)); snapIds.delete(day + ":" + o.id); }
        const m = `Day ${day}: ${what(o)} didn't go through: ${r.skip || r.err}.`; log("Bot: " + m); if (r.unsure) BOT.warn = m;
      }
    });
    if (took.length) { BOT.say = `Day ${day}: took ${took.length} B2B deal${took.length > 1 ? "s" : ""} ${ms < 1000 ? Math.round(ms) + " ms" : sec(ms)} into the day.`; mergeOffers(D.b2bOffers); }
    botSave(); paint();
    if (ax) { ax.sent = res.some(r => r.ok || r.unsure); aprEnd(ax, took.map(o => ({state: "done", product: o.product, qty: o.qty, qtyDone: o.qty}))); if (ax.sent) aprQueue(() => aprAfter(srun, ax)); }
  };
  const b2bRun = async (run, list) => {
    const deals = list.filter(s => s.act !== "ship"), ships = list.filter(s => s.act === "ship");
    if (deals.length) await dealRun(run, deals);
    for (const s of ships) { if (!live(run.day)) return; clock(run, s); await pre(run, s, () => shipStep(run, s)); }
  };
  const dealRun = async (run, list) => {
    const h = await page("MENU2_B2Bincm", 4000), cards = offerCards(dom(h)).map(c => ({c, o: parseOffer(c)})).filter(x => x.o.id);
    const rules = (run.plan.b2b || {}).rules || {}, floors = run.plan.floors || run.plan.b2bBidFloor || {}, sent = [];
    for (const s of list) {
      if (!live(run.day)) return;
      clock(run, s);
      const bid = s.act === "bid", x = cards.find(x => String(x.o.id) === s.offer), o = x ? x.o : {}, most = s.qtyMax ?? s.qty, floor = s.floor ?? num(floors[s.product] ?? floors[o.product]);
      const sn = !bid && run.rec.snap && run.rec.snap[s.offer];
      if (sn) { Object.assign(s, {qtyDone: sn.qty, priceDone: sn.price, amount: Math.round(sn.qty*sn.price*100)/100, orderId: s.offer, due: sn.due}); mark(s, "done", `taken the moment the day began, ${sn.ms < 1000 ? Math.round(sn.ms) + " ms" : sec(sn.ms)} in`); continue; }
      const no = !s.offer ? "the plan gives no offer number" : !x ? `offer ${s.offer} isn't on the B2B list now` : o.state !== "open" ? `offer ${s.offer} is ${o.state === "gone" ? "taken by others" : "already done or closed"}`
        : o.kind !== (bid ? "bid" : "fixed") ? `offer ${s.offer} is a ${o.kind === "bid" ? "bid" : "fixed-price"} offer, the plan says ${s.act}`
        : s.product && !prodIs(o.product, s.product) ? `offer ${s.offer} is for ${o.product}, the plan says ${s.product}`
        : most != null && o.qty > most ? `offer ${s.offer} wants ${n(o.qty)}, more than the ${n(most)} the plan can deliver`
        : B2B.mode !== "all" && rules.onePerProductPerDay !== false && run.b2bProd.has(nm(o.product)) ? `already a deal for ${o.product} today: the game takes one a day` : "";
      if (no) { mark(s, "skipped", no); continue; }
      const price = bid ? s.price ?? (o.maxBid != null ? Math.floor(o.maxBid*(1 - (num(rules.bidCut) ?? 0.03))*100)/100 : null) : o.each;
      const bad = price == null ? "the plan gives no bid price" : floor != null && price < floor - 1e-9 ? `${price} is under the floor ${floor}`
        : bid && o.maxBid != null && price > o.maxBid + 1e-9 ? `the plan's bid ${price} is over the offer's max ${o.maxBid}`
        : !bid && s.price != null && price < s.price - 0.005 ? `the offer pays ${price} now, the plan counted on ${s.price}` : "";
      if (bad) { mark(s, "skipped", bad); continue; }
      const cost = s.cost || 0, why = refuse(run, s, cost); if (why) { mark(s, "skipped", why); continue; }
      run.b2bProd.add(nm(o.product)); Object.assign(s, {qtyDone: o.qty, priceDone: price, amount: Math.round(o.qty*price*100)/100, orderId: o.id, due: o.due ?? null});
      const what = `offer ${o.id}: ${n(o.qty)} ${o.product} at ${price}`;
      if (BOT.dry) { settle(run, s, {ok: true, note: "practice, the offer screen isn't opened"}, cost, `would ${bid ? "bid on" : "accept"} ${what}`); continue; }
      const r = bid ? await bidOn(x.c, o, price) : await acceptOn(x.c, h, o.id);
      if (r.skip || (r.err && !r.unsure)) { if (!settle(run, s, r, cost, what) && r.err) break; continue; }
      sent.push({s, r, what, cost});
      if (r.err) break;
    }
    if (!sent.length) return;
    const check = async () => {
      for (let t = 0; late && dayRead !== run.day && t < 80 && live(run.day); t++) await sleep(100);
      let after = null; try { after = offerCards(dom(await page("MENU2_B2Bincm"))).map(parseOffer); } catch (e) {}
      for (const {s, r, what, cost} of sent) {
        const o = after && after.find(o => String(o.id) === s.offer);
        if (o && o.state === "done") { s.unsure = false; settle(run, s, {ok: true}, cost, `${what}: the offer card shows it`); }
        else if (o && o.state === "gone") mark(s, "skipped", `${what}: another team took it first`);
        else if (after) { s.unsure = true; mark(s, "failed", r.err || (o ? `${what}: the offer still shows open after the bot's answer` : `${what}: the offer left the list, check it in the game`)); oops(run); }
        else settle(run, s, r, cost, `${what} (the list couldn't be read again to check)`);
        if (late) { const rec = run.rec; if (s.state === "done") rec.done.add(s.id); if (s.state !== "done" && s.state !== "failed") rec.skipped.add(s.id); }
      }
      if (late) { botSave(); paint(); }
      if (after) { mergeOffers(after.filter(o => o.id).map(offerData)); if ($id("MENU2_B2Bsoxx") && !(ordersAt > sentAt)) await quiet(() => readOrders(false)); deliver(); }
    };
    const sentAt = Date.now();
    const ids = new Set(sent.map(x => x.s.id)), late = !run.steps.some(x => !x.state && x.deps.some(d => ids.has(d)));
    if (!late) return check();
    for (const {s} of sent) { s.state = "checking"; s.why = "sent: checking the B2B list"; run.rec.tried.add(s.id); }
    paint(); aprQueue(check);
  };

  const jsLit = s => {
    const strs = [], k = s.replace(/'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"/g, (m, a, b) => { strs.push((a ?? b).replace(/\\(.)/g, "$1")); return "\u0001" + (strs.length - 1) + "\u0001"; });
    return JSON.parse(k.replace(/([{,]\s*)([A-Za-z_$][\w$]*)\s*:/g, '$1"$2":').replace(/,\s*([}\]])/g, "$1").replace(/\u0001(\d+)\u0001/g, (m, i) => JSON.stringify(strs[+i])));
  };
  const scriptVal = (sc, name) => {
    const m = sc.match(new RegExp(`\\b(?:const|let|var)\\s+${name}\\s*=\\s*`)); if (!m) return null;
    const i = m.index + m[0].length, open = sc[i], close = open === "[" ? "]" : open === "{" ? "}" : null; if (!close) return null;
    for (let j = i, depth = 0, q = null; j < sc.length; j++) {
      const ch = sc[j];
      if (q) { if (ch === "\\") j++; else if (ch === q) q = null; }
      else if (ch === "'" || ch === '"') q = ch;
      else if (ch === open) depth++;
      else if (ch === close && --depth === 0) return jsLit(sc.slice(i, j + 1));
    }
    return null;
  };
  const rulesOf = run => ({...(run.plan.rules || {}), ...((run.plan.b2b || {}).rules || {})});
  const shipOne = async (run, s, url) => {
    const rules = rulesOf(run), h = await get(url), d = dom(h), sc = [...d.querySelectorAll("script")].map(x => x.textContent).join("\n"), f = formOf(h);
    const val = k => { try { return scriptVal(sc, k); } catch (e) { return null; } };   // Mode 14 (2026-12): prodData = {...prodDataOri}, so read prodDataOri then
    const pd = val("prodData") || val("prodDataOri"), ori = val("oriData"), toArg = (sc.match(/addBatchData\(\s*\w+\s*,\s*\w+\s*,\s*\w+\s*,\s*\w+\s*,\s*(['"]\w+['"]|\w+)\s*,/g) || []).map(m => m.match(/,\s*(['"]?\w+['"]?)\s*,$/)[1]).find(a => a !== "to");
    const to = !toArg ? null : /^['"]/.test(toArg) ? toArg.slice(1, -1) : (sc.match(new RegExp(`\\b(?:const|let|var)\\s+${toArg}\\s*=\\s*['"](\\w+)['"]`)) || [])[1];   // the place may be a variable: const orderType = "B2B"
    if (!f || !f.has("hidBatchData") || !/ALLOC/i.test(cmdOf(f)) || !pd || !Array.isArray(ori) || !to) { try { localStorage.setItem(KEY + ":alloc", h); } catch (e) {} return {skip: "the allocate screen isn't as the bot knows it (a copy is kept to map it), so nothing was sent: ship it in the game", odd: true}; }
    const need = Math.max(0, (num(pd.qntNeed) || 0) - (num(pd.qntAlloc) || 0)), most = s.qty != null ? Math.min(need, s.qty) : need;
    s.product = s.product || pd.name;
    if (!(need > 0)) return {skip: "it's all allocated already"};
    const docks = {}; for (const e of d.querySelectorAll('[id^="sourceDock"]')) docks[String(e.getAttribute("lc") || e.id.replace(/^sourceDock/, ""))] = tx(e.firstElementChild || e);
    const stores = rules.shipFromStores === true || s.fromStores === true, isWh = b => /warehouse/i.test(docks[String(b.lc)] || "") || (!docks[String(b.lc)] && +b.priority === 0);
    const bs = ori.filter(b => b && parseInt(b.qnt) > 0 && String(b.pc) === String(pd.pc) && (stores || isWh(b)))
      .sort((a, b) => isWh(b) - isWh(a) || (+a.exp || 0) - (+b.exp || 0) || (+a.dayIn || 0) - (+b.dayIn || 0) || parseInt(b.qnt) - parseInt(a.qnt));
    const pick = []; let tot = 0;
    for (const b of bs) {
      if (tot >= most) break;
      const q = Math.min(parseInt(b.qnt), most - tot);
      pick.push({id: String(b.id), batchid: b.batch, productCode: String(b.pc), from: String(b.lc), to, qnt: parseInt(b.qnt), qntAlloc: q, dayIn: b.dayIn, priority: String(b.priority), exp: b.exp, status: parseInt(b.status)});
      tot += q;
    }
    const partial = /allowPartialMove\s*=\s*1\b/.test(sc), where = stores ? "the warehouses and stores" : "the warehouses";
    if (!tot) return {skip: `no ${pd.name || "stock"} in ${where} yet`};
    if (tot < need && !(partial && rules.partialShip !== false && s.partial !== false)) return {skip: `only ${n(tot)} of the ${n(need)} still needed in ${where}${partial ? "" : ", and the game wants it all at once"}`};
    Object.assign(s, {qtyDone: tot, need, priceDone: null, amount: 0});
    return {...await submit(f, {hidBatchData: JSON.stringify(pick)}, h), qty: tot, need};
  };
  const orderOf = id => Object.values(BIDS.rows).map(fin).find(r => r.so && (String(r.so) === String(id) || String(r.id) === String(id)));
  const shipped = (s, o, r) => `${n(r.qty)} ${o.product} allocated to order ${o.so}${r.qty < r.need ? `, ${n(r.need - r.qty)} still to go` : ", all of it"} (due day ${o.due ?? "?"})`;
  const shipStep = async (run, s) => {
    let o = s.offer && orderOf(s.offer);
    if (s.offer && (!o || !o.allocUrl)) { await quiet(() => readOrders(false)); o = orderOf(s.offer); }
    const no = !s.offer ? "the plan gives no sales order number" : !o ? `order ${s.offer} isn't on the B2B Sales Order list` : o.result !== "won" ? `order ${o.so} is ${o.status || o.result}`
      : !o.allocUrl ? `order ${o.so} has nothing left to allocate (${o.status || "?"})` : s.product && !prodIs(o.product, s.product) ? `order ${o.so} is for ${o.product}, the plan says ${s.product}` : "";
    if (no) { mark(s, "skipped", no); return; }
    Object.assign(s, {so: o.so, orderId: o.so, due: o.due ?? null}); if (run.rec) run.rec.shipSO.add(String(o.so));
    const r = await shipOne(run, s, o.allocUrl);
    settle(run, s, r, 0, r.qty ? shipped(s, o, r) : "");
    if (r.ok && !BOT.dry) { await quiet(() => readOrders(false)); deliver(); }
  };
  const autoShip = async (run, rec) => {
    const rules = rulesOf(run); if (rules.autoShip === false) return;
    const max = num(rules.maxShipsPerDay) ?? 4, stores = rules.shipFromStores === true, known = (D.warehouses || []).length > 0, out = [];
    const planned = new Set([...rec.shipSO, ...run.steps.filter(s => s.sec === "b2b" && s.act === "ship" && !s.auto).map(s => String(s.so || (orderOf(s.offer) || {}).so || s.offer))]);
    const todo = $id("MENU2_B2Bsoxx") && roleHas("b2b") ? Object.values(BIDS.rows).map(fin).filter(o => o.so && o.result === "won" && o.allocUrl && !o.deliveredDay && !planned.has(String(o.so)))
      .sort((a, b) => (a.due ?? 1e9) - (b.due ?? 1e9) || +a.so - +b.so).map(o => ({o, id: `auto:ship:${o.so}`, url: o.allocUrl, text: `ship order ${o.so}: ${o.product}, due day ${o.due ?? "?"}`})) : [];
    if (rules.shipWeb !== false && roleHas("ecom") && $id("MENU2_web_sos") && (mem.webPosted || ((D.web || {}).sos || []).some(w => w.toShip))) try {
      const ws = orderRows(await page("MENU2_web_sos")).filter(w => w.allocUrl);
      todo.unshift(...ws.map(w => ({o: {so: w.id, product: w.product, qty: w.qty, due: null}, id: `auto:webship:${w.id}`, url: w.allocUrl, text: `ship web order ${w.id}${w.product ? ": " + w.product : ""}`})));
    } catch (e) { run.notes.push("Web sales orders: " + e.message); }
    let sent = [...rec.tried].filter(id => /^auto:(web)?ship:/.test(id)).length;
    for (const x of todo) {
      if (!live(run.day) || sent >= max) break;
      if (rec.tried.has(x.id)) continue;
      const s = {...toStep({id: x.id, section: "b2b", action: "ship", target: x.o.so, product: x.o.product}, 9999), auto: true, so: x.o.so, orderId: x.o.so, text: x.text};
      run.steps.push(s); clock(run, s);
      if (!stores && known && x.o.product && whStock(x.o.product) <= 0) { mark(s, "skipped", `no ${x.o.product} in the warehouses yet`); continue; }
      const r = await shipOne(run, s, x.url);
      if (r.skip) { mark(s, "skipped", r.skip); if (r.odd) BOT.warn = `Day ${run.day}: couldn't ship order ${x.o.so}: ${r.skip}`; continue; }
      sent++;
      if (r.err) { s.unsure = !!r.unsure; mark(s, "failed", r.err); BOT.warn = `Day ${run.day}: couldn't ship order ${x.o.so}: ${r.err}`; oops(run); continue; }
      BOT.fails = 0; mark(s, "done", `${BOT.dry ? "practice, not sent: " : ""}${shipped(s, {...x.o, product: s.product}, r)}`); out.push(s);
    }
    if (out.length && !BOT.dry && $id("MENU2_B2Bsoxx")) { await quiet(() => readOrders(false)); deliver(); }
    if (out.length) run.sec.b2b = `shipped ${out.length} order${out.length > 1 ? "s" : ""}`;
  };

  const lcKey = f => Object.keys(f.opts).find(k => /^lc$/i.test(k)) || destOf(f) || (x => x.length === 1 ? x[0] : null)(Object.keys(f.opts));
  const whFree = (run, where) => {
    const X = dash(), ws = (X.warehouses || []).length ? X.warehouses : D.warehouses || [], w = where ? pick1(ws, where, x => x.name) : ws.length === 1 ? ws[0] : null;
    const day = run.rec || run, base = day.whBase = day.whBase || {}, k = nm(w ? w.name : where || "");
    if (base[k] == null) {
      const r = run.steps.filter(x => x.sec === "rent_wh" && x.act === "rent" && x.state === "done" && x.qtyDone > 0 && same(x.where, w ? w.name : where)).pop();
      if (w && w.area != null && w.used != null) base[k] = Math.max(w.area, r ? r.qtyDone : 0) - w.used;
      else if (!w && r) base[k] = r.qtyDone;
      else return undefined;
    }
    return base[k] - ((day.machineM2 || {})[k] || 0);
  };
  const addM2 = (run, where, m2) => { const day = run.rec || run, mk = nm(where); day.machineM2 = day.machineM2 || {}; day.machineM2[mk] = (day.machineM2[mk] || 0) + (m2 || 0); };
  const machineRun = async (run, list) => {
    for (const s of list) {
      if (!live(run.day)) return;
      clock(run, s);
      await pre(run, s, () => s.act === "priority" ? machineOrder(run, s) : machineBuy(run, s));
      if (s.state === "failed" && !s.unsure && !BOT.on) return;
    }
  };
  const machineBuy = async (run, s) => {
    const types = machineTypes(await pageAt("MENU2_PRDbuymach")); D.machineTypes = types.map(({url, ...t}) => t);
    const t = pick1(types, s.target || s.product, x => x.name);
    if (!t) { mark(s, "failed", `no machine “${s.target || "?"}” on the Buy Machine page${types.length ? ` (${types.map(x => x.name).join(", ")})` : ""}`); oops(run); return; }
    let count = Math.floor(s.qty ?? 1); const each = t.price ?? (s.cost > 0 && count > 0 ? s.cost/count : null), cap = s.unitPriceMax ?? s.unitPrice;
    if (!(count > 0)) { mark(s, "skipped", "the plan asks for 0 machines"); return; }
    if (each == null) { mark(s, "skipped", `no price for ${t.name} on the page`); return; }
    if (cap != null && each > cap + 1e-9) { mark(s, "skipped", `${t.name} costs ${n(each)}, the plan allows up to ${n(cap)}`); return; }
    const F = await formAt(t.url), f = F.f, lk = lcKey(f), os = lk ? (f.opts[lk] || []).filter(o => o.v !== "") : [];
    const at = s.where ? pick1(os, s.where, o => placeOf(o.t)) : os.length === 1 ? os[0] : null;
    if (!at) { mark(s, "failed", lk ? `no single warehouse “${s.where || "?"}” on the buy form (${os.map(o => o.t).join(", ")})` : "the buy form has no warehouse list"); oops(run); return; }
    let note = "";
    const chk = rulesOf(run).machineSpaceCheck !== false && t.m2 > 0, free = chk ? whFree(run, placeOf(at.t)) : null;
    if (free === undefined) { mark(s, "skipped", `can't read ${placeOf(at.t)}'s free floor space on the dashboard (plan rules.machineSpaceCheck false: buy without the check)`); return; }
    if (free != null && Math.floor(free/t.m2) < count) {
      const fit = Math.max(0, Math.floor(free/t.m2));
      if (!fit) { mark(s, "skipped", `${placeOf(at.t)} has ${n(Math.round(free))} m² free, a ${t.name} needs ${n(t.m2)} m²`); return; }
      note = `; only ${fit} fit in the ${n(Math.round(free))} m² free`; count = fit;
    }
    let got = 0, res = {ok: true};
    for (let i = 0; i < count; i++) {
      if (!live(run.day)) { res = {skip: BOT.on ? "the day ended" : "the bot was stopped", wait: true}; break; }
      const why = refuse(run, s, each); if (why) { res = {skip: why}; break; }
      res = await submit(f, {[lk]: at.v}, F.html);
      if (!res.ok) { if (res.unsure) { book(run, s, each); got++; addM2(run, placeOf(at.t), t.m2); } break; }
      spend(run, s, each); got++; addM2(run, placeOf(at.t), t.m2);
    }
    delete BOT.forms[t.url];
    Object.assign(s, {qtyDone: got, priceDone: each, amount: got*each});
    const what = `${got} ${t.name} at ${n(each)} for ${placeOf(at.t)}${got < count ? ` (of ${count})` : ""}${note}${BOT.dry ? ", practice, not sent" : ""}`;
    if (res.ok || (got && res.skip)) { mark(s, "done", what + (res.skip ? `, then ${res.skip}` : "")); return; }
    if (res.skip) { mark(s, "skipped", res.skip, !res.wait); return; }
    s.unsure = !!res.unsure; mark(s, "failed", got ? `${what}, then ${res.err}` : res.err); oops(run);
  };
  const machineOrder = async (run, s) => {
    const link = blocks(await pageAt("MENU2_PRDpord"), u => /cmd=PRD_PRODUCT_ORDER/i.test(u), u => u)[0];
    if (!link) { mark(s, "failed", "no Production Priority link"); oops(run); return; }
    const F = await formAt(link.url), f = F.f, k = Object.keys(f.opts).find(k => /PRDLINE/i.test(k)) || (x => x.length === 1 ? x[0] : null)(Object.keys(f.opts));
    const want = s.order || String(s.target || "").split(/\s*(?:,|>|\s-\s)\s*/).filter(Boolean), os = k ? f.opts[k].filter(o => o.v !== "") : [];
    const o = os.find(o => o.v === String(s.target)) || os.find(o => { const p = o.t.split(/\s+-\s+/); return p.length === want.length && p.every((x, i) => prodIs(x, want[i])); });
    if (!o) { mark(s, "failed", `no “${want.join(" - ") || "?"}” among the production orders`); oops(run); return; }
    const res = await submit(f, {[k]: o.v}, F.html); delete BOT.forms[link.url];
    settle(run, s, res, 0, `made in this order: ${o.t}`);
  };

  const destPick = (os, want) => {
    const list = os.filter(o => o.v !== ""), wh = list.filter(o => /warehouse/i.test(o.t)), w = String(want || "").trim();
    if (!w || /^(wh|whs|warehouse)$/i.test(w)) return wh.length === 1 ? wh[0] : null;
    return pick1(/warehouse/i.test(w) ? wh : list.filter(o => !/warehouse/i.test(o.t)), w, o => placeOf(o.t));
  };
  const shopPrice = name => {
    const X = dash(), st = (X.stores || []).length ? X.stores : D.stores || [], ps = st.flatMap(x => x.items || []).filter(it => prodIs(it.name, name) && it.price > 0).map(it => it.price), c = {};
    for (const p of ps) c[p] = (c[p] || 0) + 1;
    const top = Object.entries(c).sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]; return top ? +top[0] : null;
  };
  const sendForm = async (f, set, before) => {
    for (const k in set) if (!f.has(k)) return {err: `the form has no ${k} box`};
    if (!BOT.on || stopped) return {skip: "the bot was stopped", wait: true};
    if (BOT.run && today() !== BOT.run.day) return {skip: "the day ended first", wait: true};
    let h; try { h = await post(f.action, fill(f, set)); } catch (e) { return {err: `no clear answer from the game (${e.message}): check whether it went through`, unsure: true}; }
    return verdict(h, before) || {h};
  };
  const ecomRun = async (run, list) => {
    let rows = null;
    for (const s of list) {
      if (!live(run.day)) return;
      clock(run, s);
      await pre(run, s, async () => {
        if (s.act === "sell") return ecomSell(run, s);
        if (s.act !== "sellto") { mark(s, "skipped", "the team never buys on the Web Market"); return; }
        rows = rows || await readWeb(false);
        rows = await ecomSellTo(run, s, rows);
      });
    }
  };
  const ecomSellTo = async (run, s, rows) => {   // We sell on a buyer's (red) listing, from the warehouse stock won B2B orders don't need
    const L = rows.find(x => String(x.id) === s.offer), floor = s.priceMin ?? s.price, X = dash();
    const stock = X.cash != null && s.product ? whStock(s.product, X.warehouses || []) : null, have = stock == null ? null : Math.max(0, stock - owedOf(s.product));
    const no = !s.offer ? "the plan gives no listing number" : !L ? `listing ${s.offer} isn't on the Web Market now` : !L.sellUrl ? `listing ${s.offer} has no We sell button`
      : s.product && !prodIs(L.product, s.product) ? `listing ${s.offer} is ${L.product}, the plan says ${s.product}` : L.qty == null || L.price == null ? `can't read listing ${s.offer}'s amount or price`
      : floor == null ? "the plan gives no lowest price" : L.price < floor - 1e-9 ? `listing ${s.offer} pays ${L.price} a unit, the plan's lowest is ${floor}`
      : have == null ? "can't read today's warehouse stock (the dashboard isn't on screen)" : have < L.qty ? `only ${n(have)} ${s.product} free in the warehouses for ${n(L.qty)}` : "";
    if (no) { mark(s, "skipped", no); return rows; }
    const F = await formAt(L.sellUrl, true), f = F.f;
    if (!f || !new RegExp(`[?&]id=${reEsc(L.id)}(&|$)`).test(f.action)) { mark(s, "failed", "an unexpected screen came up after We sell, so nothing was sent"); oops(run); return rows; }
    const dk = destOf(f), src = dk && destPick(f.opts[dk] || [], "warehouse");   // Mode 14: only a Sell button
    if (dk && !src) { mark(s, "failed", "no single warehouse to ship from on the sell form"); oops(run); return rows; }
    Object.assign(s, {qtyDone: L.qty, priceDone: L.price, amount: 0, orderId: L.id});
    let res = await submit(f, src ? {[dk]: src.v} : {}, F.html);
    if (res.ok && !BOT.dry) { const again = await readWeb(false).catch(() => null); if (again) { rows = again; if (again.some(x => String(x.id) === L.id)) res = {err: `listing ${L.id} is still on the Web Market after We sell: check it in the game`, unsure: true}; } }
    settle(run, s, res, 0, `listing ${L.id}: sold ${n(L.qty)} ${L.product} at ${L.price} to ${L.seller || "?"}`);
    return rows;
  };
  const ecomSell = async (run, s) => {
    const X = dash(), prod = s.product, price = s.price > 0 ? s.price : prod ? shopPrice(prod) : null, stock = X.cash != null ? whStock(prod, X.warehouses || []) : null, owed = owedOf(prod);
    const have = stock == null ? null : Math.max(0, stock - owed);
    let qty = Math.floor(s.qty ?? s.qtyMax ?? 0);
    if (have != null && have < qty && have >= (s.qtyMin ?? qty)) qty = Math.floor(have);
    const no = !prod ? "the plan doesn't say which product" : price == null ? `no price for ${prod}: the plan gives none and the dashboard shows no shop price` : !(qty > 0) ? "the plan gives no amount"
      : have == null ? "can't read today's warehouse stock (the dashboard isn't on screen)" : have < qty ? `only ${n(have)} ${prod} in the warehouses${owed ? ` after the ${n(owed)} won B2B orders still need` : ""}` : "";
    if (no) { mark(s, "skipped", no); return; }
    if (!WEB.post && $id("MENU2_web1")) await readWeb(false);
    if (!WEB.post) { mark(s, "failed", "no + Post link on the Web Market"); oops(run); return; }
    const F = await formAt(WEB.post), f1 = F.f, bk = Object.keys(f1.opts).find(k => f1.opts[k].some(o => /post to sell/i.test(o.t))), pk = Object.keys(f1.opts).find(k => k !== bk && pick1(f1.opts[k].filter(o => o.v), prod, o => o.t));
    const sell = bk && f1.opts[bk].find(o => /post to sell/i.test(o.t)), po = pk && pick1(f1.opts[pk].filter(o => o.v), prod, o => o.t);
    if (!sell || !po) { mark(s, "failed", !sell ? "no Post to Sell choice on the post form" : `no ${prod} on the post form`); oops(run); return; }
    const days = String(Math.max(1, Math.round(s.days ?? 2))), type = s.repeat ? "REP" : "ONE";
    const what = `${n(qty)} ${prod} at ${price}${s.price > 0 ? "" : " (the shop price)"}, ${days}-day shipping, ${s.repeat ? "until paused" : "once"}`;
    Object.assign(s, {qtyDone: qty, priceDone: price, amount: 0});
    if (BOT.dry) { settle(run, s, {ok: true, note: "practice, not sent"}, 0, "would post " + what); return; }
    const r1 = await sendForm(f1, {[bk]: sell.v, [pk]: po.v}, F.html); delete BOT.forms[WEB.post];
    if (!r1.h) { settle(run, s, r1, 0, what); return; }
    const f2 = formOf(r1.h);
    if (!f2 || cmdOf(f2) !== cmdOf(f1) || !f2.has("qnt") || !f2.has("PRC____")) { s.unsure = true; mark(s, "failed", "the post's second screen isn't as the bot knows it: check the Web Market in the game"); oops(run); return; }
    const set = {qnt: String(qty), PRC____: String(price)};
    if (f2.has("VD__DVT")) set.VD__DVT = days;
    if (f2.has("TPE____")) { if (!(f2.opts.TPE____ || []).some(o => o.v === type)) { mark(s, "failed", `no ${type} choice on the post form`); oops(run); return; } set.TPE____ = type; }
    let r2 = await sendForm(f2, set, r1.h);
    if (r2.h) { const c = formOf(r2.h); if (c && c.ok && cmdOf(c) === cmdOf(f1) && !sameForm(c, f2) && !sameForm(c, f1))
      r2 = Object.keys(c.types).some(k => /^(text|number|tel)$/.test(c.types[k])) ? {err: "the game asked for more after the post: check the Web Market in the game", unsure: true} : await sendForm(c, {}, r2.h); }
    if (settle(run, s, r2.h ? {ok: true} : r2, 0, "posted " + what) || s.unsure) { mem.webPosted = true; save(); }
    if (r2.h) await quiet(() => readWeb(false));
  };
  const priceLocked = async (run, list) => list.forEach(s => mark(s, "skipped", "selling prices are locked: the bot never changes them"));

  const SPACE = {rent_shop: {menu: "MENU2_retail_location", unit: 50, what: "shop"}, rent_wh: {menu: "MENU2_whs_location", unit: 500, what: "warehouse"}};
  const rentRun = part => async (run, list) => {
    const K = SPACE[part], h = await pageAt(K.menu), rows = locs(h); checkExpect(); if (part === "rent_wh") whSeen(h);
    for (const s of list) {
      if (!live(run.day)) return;
      clock(run, s);
      const r = locOf(rows, s.where);
      if (!r) { mark(s, "failed", `no location “${s.where || "?"}” on the ${K.what} space page`); oops(run); return; }
      if (r.rented && !r.known) { mark(s, "failed", `can't read how much ${K.what} space ${r.name || s.where} has now, so it was left alone`); continue; }
      const step = s.qtyStep > 0 ? s.qtyStep : K.unit;
      let want = s.qty == null ? null : Math.ceil(s.qty/step)*step;
      if (want != null && s.qtyMax != null && want > s.qtyMax) want = Math.floor(s.qtyMax/step)*step;
      if (!(want > 0)) { mark(s, "skipped", want === 0 ? "the plan asks for 0 m²: giving up a whole location is left to you" : "the plan gives no area"); continue; }
      if (s.qtyMin != null && want < s.qtyMin) { mark(s, "skipped", `no whole ${step} m² step between ${n(s.qtyMin)} and ${n(s.qtyMax)} m²`); continue; }
      const out = s.exact ? want < r.area : s.act === "release";
      if (want === r.area || (!s.exact && (out ? want > r.area : want < r.area))) { s.qtyDone = r.area; mark(s, "done", want === r.area ? `already ${n(want)} m²` : `already ${n(r.area)} m², ${out ? "under" : "over"} the plan's ${n(want)} m²`); continue; }
      const F = await formAt(r.link), f = F.f, rk = "rent" + r.ac, tk = "terms" + r.ac;
      if (!f.has(rk)) { delete BOT.forms[r.link]; mark(s, "failed", `the rent form has no ${rk} box`); oops(run); return; }
      const now = r.text.match(/Contract\s*:\s*(\d+)|:\s*(\d+)\s*-\s*Day/i), term = String(s.term ?? (s.user && now ? now[1] || now[2] : 1)), opt = (f.opts[tk] || []).find(o => o.v === term);
      if (f.has(tk) && !opt) { mark(s, "failed", `no ${term}-day choice on the rent form`); oops(run); return; }
      const off = opt ? +((opt.t.match(/(\d+(?:\.\d+)?)\s*%/) || [])[1] || 0)/100 : 0;
      const cost = out ? 0 : Math.max(s.cost || 0, (r.rate || 0)*Math.max(0, want - r.area)*(+term || 1)*(1 - off));
      const why = refuse(run, s, cost); if (why) { mark(s, "skipped", why); continue; }
      const set = {[rk]: String(want)}; if (f.has(tk)) set[tk] = term;
      const res = await submit(f, set, F.html);
      delete BOT.forms[r.link]; delete BOT.pages[K.menu];
      s.qtyDone = want; s.amount = cost;
      if (settle(run, s, res, cost, `${n(r.area)} → ${n(want)} m²${term ? `, ${term}-day` : ""}${BOT.dry ? "" : ": check the area tomorrow"}`) && !BOT.dry) {
        BOT.expect.push({day: run.day, menu: K.menu, name: r.name || s.where, area: want}); r.area = want;
        for (const u in BOT.forms) if (!/cmd=SPACE_/i.test(u)) delete BOT.forms[u];
      }
      else if (res.err) return;
    }
  };
  const checkExpect = () => {
    BOT.expect = BOT.expect.filter(e => {
      const c = BOT.pages[e.menu]; if (e.day >= today() || !c || c.day < today()) return true;
      const r = locOf(locs(c.html), e.name);
      if (r && r.area !== e.area) { BOT.warn = `${e.name}: asked for ${n(e.area)} m² on day ${e.day}, the game shows ${n(r.area)} m².`; log("Bot warning: " + BOT.warn); }
      else if (r) log(`Bot: ${e.name} has ${n(r.area)} m², as asked on day ${e.day}.`);
      return false;
    });
  };

  const BUY = {buy_store: {menu: "MENU2_retail_vendor", test: u => /cmd=BUY_FG/i.test(u) && /loctype=RTL/i.test(u), what: "store"},
    buy_raw: {menu: "MENU2_warehouse_vendor", test: u => /cmd=BUY_RM/i.test(u), what: "warehouse"},
    buy_wh_goods: {menu: ["MENU2_warehouse_vendor", "MENU2_retail_vendor"], test: u => /cmd=BUY_FG/i.test(u) && /loctype=WHS/i.test(u), what: "warehouse"}};
  const vendorsOf = async part => {
    for (const m of [].concat(BUY[part].menu)) { const vs = blocks(await pageAt(m), BUY[part].test, u => arg(u, "vc") || u); if (vs.length) return vs; }
    return [];
  };
  const destOf = f => Object.keys(f.opts).find(k => /^destination/i.test(k));
  const placeOf = t => String(t ?? "").replace(/^\s*(?:ship(?:ped)?\s*to|deliver(?:y)?\s*to|destination)\s*:?\s*/i, "");
  const priceIn = (t, name) => { const m = String(t).match(new RegExp(reEsc(name) + "\\s*[:@-]?\\s*(?:EUR|€)?\\s*(\\d+(?:\\.\\d+)?)(?![\\d+]|,\\d)", "i")); return m ? +m[1] : null; };
  const vendorFor = (vs, s) => {
    if (s.vendor) { const k = String(s.vendor).toLowerCase(), x = vs.filter(v => String(v.key).toLowerCase() === k || norm(v.text).includes(norm(s.vendor))); return x.length === 1 ? x[0] : null; }
    const u = s.unitPrice, priced = vs.map(v => ({v, p: priceIn(v.text, s.product)})).filter(x => x.p != null)
      .sort((a, b) => (u != null ? Math.abs(a.p - u) - Math.abs(b.p - u) : 0) || a.p - b.p);
    return priced.length ? priced[0].v : vs.length === 1 ? vs[0] : null;
  };
  const whSeen = h => { const rs = locs(h).filter(r => r.name); if (rs.length) D.whLocs = rs.map(r => ({name: r.name, area: r.area})); };
  const whCities = () => { const a = (D && D.whLocs) || [], names = [...a.filter(r => r.area > 0), ...a.filter(r => !(r.area > 0))].map(r => r.name);
    const m = new Map(); for (const c of [...names, ...((D && D.warehouses) || []).map(w => w.name)]) if (c && !m.has(nm(c))) m.set(nm(c), c); return [...m.values()]; };
  const rentedWh = async () => {
    const d = (D.warehouses || []).filter(w => w.name && w.area > 0).map(w => w.name);
    return d.length ? d : locs(await pageAt("MENU2_whs_location")).filter(r => r.area > 0 && r.name).map(r => r.name);
  };
  const fieldFor = (f, product, v) => {
    const ps = Object.keys(f.opts).filter(k => /^P\d+$/i.test(k)).sort((a, b) => a.slice(1) - b.slice(1));
    const hit = pick1(ps, product, k => (f.opts[k].find(o => o.v === "") || {}).t || ""); if (hit) return hit;
    const known = [...new Set((D.products || []).flatMap(p => [p.name, ...(p.bom || []).map(b => b.name)]))];
    const names = known.map(x => ({x, i: v.text.indexOf(x)})).filter(y => y.i >= 0).sort((a, b) => a.i - b.i).map(y => y.x), i = names.findIndex(x => same(x, product));
    return names.length === ps.length && i >= 0 ? ps[i] : null;
  };
  const shelfFor = (run, s) => {
    const none = {most: Infinity, why: ""}, m2 = num(s.m2Each); if (s.sec !== "buy_store" || !(m2 > 0)) return none;
    const r = run.steps.find(x => x.sec === "rent_shop" && x.act === "rent" && same(x.where, s.where)); if (!r || r.state === "done" || run.rec.done.has(r.id)) return none;
    const st = [...(dash().stores || []), ...(D.stores || [])].find(x => same(x.name, s.where)), free = st && st.area != null ? Math.max(0, st.area - (st.used || 0)) : 0;
    return {most: Math.floor(free/m2), why: `the shelf space: the ${s.where} rent didn't go through, ${n(Math.round(free))} m² free`};
  };
  const tiersOf = (f, k) => (f.opts[k] || []).map(o => ({v: o.v, q: toNum(o.v)})).filter(t => t.q > 0);
  const pickSizes = (want, lo, hi, tiers) => {
    const t = [...tiers].sort((a, b) => b.q - a.q); hi = Math.floor(hi); if (!t.length || !(hi > 0) || hi < lo) return [];
    const g = t.reduce((a, x) => { let b = x.q; while (b) [a, b] = [b, a % b]; return a; }, 0), top = Math.floor(hi/g), bot = Math.max(1, Math.ceil(lo/g));
    if (top > 200000) { const out = []; let r = Math.min(hi, want); for (const x of t) while (r >= x.q) { out.push(x); r -= x.q; } return out.reduce((a, x) => a + x.q, 0) >= lo ? out : []; }
    const cnt = new Array(top + 1).fill(Infinity), via = new Array(top + 1); cnt[0] = 0;
    for (let i = 1; i <= top; i++) for (const x of t) { const k = x.q/g; if (k <= i && cnt[i - k] + 1 < cnt[i]) { cnt[i] = cnt[i - k] + 1; via[i] = x; } }
    let best = 0; for (let i = bot; i <= top; i++) if (cnt[i] < Infinity && (!best || Math.abs(i*g - want) < Math.abs(best*g - want) || (Math.abs(i*g - want) === Math.abs(best*g - want) && cnt[i] < cnt[best]))) best = i;
    const out = []; for (let i = best; i > 0; i -= via[i].q/g) out.push(via[i]);
    return out.sort((a, b) => b.q - a.q);
  };
  // Mode 14 buys through a 3-step wizard (vendor card, then the place and quantities in 500s, then confirm); each vendor can be asked for a discount
  const WIZ = {buy_store: "RTL", buy_wh_goods: "WHS"}, LOT = 500;
  const NEGTEXT = "We order thousands of packs every day for all our stores. Please give us a volume discount and we will make you our main supplier.";
  const wizOf = async part => { for (const m of [].concat(BUY[part].menu)) { const l = linksIn(dom(await pageAt(m)), u => /ms_sure_wizard/i.test(u) && /cmd=procurement/i.test(u) && arg(u, "locType") === WIZ[part]); if (l.length) return l[0].url; } return null; };
  const fxRead = async () => {   // Configuration's costs can be in another currency than the vendors' (HKD game 2026-12-04: 4.28 vs 32.59): use the vendor's money then
    const url = await wizOf("buy_store"); if (!url) return;
    const cards = [...dom(await get(url)).querySelectorAll("[data-action^='vendor']")].map(tx), ps = mem.setup.products || [];
    const r = ps.map(p => { const v = cards.map(t => priceIn(t, p.name)).filter(x => x > 0); return v.length && p.cost > 0 ? {p, v: Math.min(...v), f: Math.min(...v)/p.cost} : null; }).filter(Boolean);
    if (!r.length) return;
    const f = r.map(x => x.f).sort((a, b) => a - b)[Math.floor(r.length/2)], first = mem.setup.fx == null; if (first) mem.setup.fx = f > 2 || f < 0.5 ? +f.toFixed(4) : 1;
    const moved = r.filter(x => x.p.cost !== x.v);   // the vendor's price is the real cost of finished goods, also in the same money (2026-12-08: 5.59 vs Configuration 4.2)
    if (!first || mem.setup.fx === 1) { for (const x of moved) x.p.cost = x.v; if (moved.length) { D.products = ps; log(`Vendor prices: the bot and calculator now use what the vendor asks (${moved.map(x => x.p.name + " " + x.v).join(", ")}).`); } }
    else {
      for (const p of ps) { const x = r.find(x => x.p === p), k = x ? x.f : f; if (p.price) p.price = +(p.price*k).toFixed(2); if (p.cost) p.cost = x ? x.v : +(p.cost*k).toFixed(2); }
      D.products = ps; log(`Vendor prices: Configuration's costs are in another currency (about ${n(f)}× smaller): the bot and calculator now use the vendor's prices (${r.map(x => x.p.name + " " + x.v).join(", ")}).`);
    }
    save();
  };
  const wizSend = async (f, set) => {   // the form's fields with set on top; null when the bot may not send now
    if (!BOT.on || stopped || BOT.dry) return null;
    const q = new URLSearchParams(); for (const [k, v] of f.fields) if (!own(set, k)) q.append(k, v); for (const k in set) q.append(k, set[k]);
    try { return await post(f.action, q.toString()); } catch (e) { return {err: `no clear answer from the game (${e.message}): check whether it went through`, unsure: true}; }
  };
  const negotiate = async cards => {   // once a day for each vendor still on "No Discount", after buying
    mem.neg = mem.neg || {};
    for (const c of cards) {
      const a = linksIn(c.el, u => /cmd=REQUEST_VENDOR_DISCOUNT/i.test(u))[0]; if (!a || !/No Discount/i.test(c.text)) continue;
      const k = arg(a.url, "vc"); if (mem.neg[k] === today()) continue;
      if (BOT.dry) { log(`Bot · practice: would ask ${c.name} for a discount`); continue; }
      const h0 = await get(a.url), f = formOf(h0), h = f && f.has("content") ? await wizSend(f, {content: NEGTEXT}) : null; if (typeof h !== "string") continue;
      mem.neg[k] = today(); save(); log(`Bot · asked ${c.name} for a discount${(e => e ? `: the game said “${e}”` : "")(errIn(h, h0))}`);
    }
  };
  const wizField = (h, product) => {   // the quantity box (P1, P2...) of a product on the wizard's second screen
    const d = dom(h), all = (D.products || []).map(p => p.name), ps = [...d.querySelectorAll("input[type=hidden]")].map(e => e.name).filter(k => /^P\d+$/.test(k));
    const names = all.filter(x => !all.some(y => y !== x && y.includes(x) && tx(d.body).includes(y)));   // "Apple" (raw) inside "Apple Juice" isn't a name of its own here
    const by = ps.find(k => { let e = d.getElementById(k + "_display"); while (e && !names.some(x => tx(e).includes(x))) e = e.parentElement; const hit = e ? names.filter(x => tx(e).includes(x)) : []; return hit.length === 1 && prodIs(hit[0], product); });
    const order = names.filter(x => tx(d.body).includes(x)).sort((a, b) => tx(d.body).indexOf(a) - tx(d.body).indexOf(b));
    return by || (order.length === ps.length ? ps[order.findIndex(x => prodIs(x, product))] : null);
  };
  const wizBuy = async (h1, g, lines) => {   // vendor, then place and quantities, then confirm
    const step = async (h, set, next) => {
      const r = await wizSend(formOf(h), set); if (r == null) return {skip: "the bot was stopped", wait: true}; if (typeof r !== "string") return r;
      const e = errIn(r, h); if (e) return {err: `the game said “${e}”`};
      return !next || dom(r).querySelector(`[data-action='${next}']`) ? {h: r} : {err: "the order screen didn't move on"};
    };
    const a = await step(h1, {nextAction: g.c.act}, "ImmediateCash"); if (!a.h) return a;
    const places = [...dom(a.h).querySelectorAll("input[type=radio][name^='destination']")].map(e => ({k: e.name, v: e.value, t: tx(e.closest("label,li,tr") || e.parentElement)}));
    const dest = pick1(places, g.where, x => placeOf(x.t)); if (!dest) return {err: `no “${g.where}” among the places to ship to`};
    const set = {[dest.k]: dest.v, nextAction: "ImmediateCash"};
    for (const l of lines) { const k = wizField(a.h, l.s.product); if (!k) return {err: `no ${l.s.product} on the order screen`}; set[k] = l.q; }
    const b = await step(a.h, set, "PurchaseExecute"); if (!b.h) return b;
    const c = await step(b.h, {nextAction: "PurchaseExecute"}); return c.h ? {ok: true} : {...c, unsure: !c.skip};
  };
  const wizRun = async (part, url, run, list) => {
    const h1 = await get(url), cards = [...dom(h1).querySelectorAll("[data-action^='vendor']")].map(el => ({el, act: el.getAttribute("data-action"), text: tx(el), name: (tx(el).match(/^\S+/) || ["the vendor"])[0]}));
    if (CUR) CUR.wiz = true;
    try {   // discounts are asked after the orders, so a slow request never makes an order miss the day (user, 2026-12-08)
    const groups = [];
    for (const s of list) {
      const best = cards.map(c => ({c, p: priceIn(c.text, s.product)})).filter(x => x.p != null).sort((a, b) => a.p - b.p)[0];
      if (!best) { mark(s, "failed", `no vendor price for ${s.product} on the order screen`); oops(run); continue; }
      let where = s.where;
      if (!where && WIZ[part] === "WHS") { const w = await rentedWh(); if (w.length === 1) where = w[0]; else { mark(s, "failed", "the plan doesn't say which warehouse"); oops(run); continue; } }
      const g = groups.find(g => g.c === best.c && same(g.where, where) && !g.lines.some(l => prodIs(l.s.product, s.product)));
      if (g) g.lines.push({s, unit: best.p}); else groups.push({c: best.c, where, lines: [{s, unit: best.p}]});
    }
    for (const g of groups) {
      if (!live(run.day)) return;
      let pend = 0; const lines = [];
      for (const l of g.lines) {
        const s = l.s; clock(run, s);
        const cap = s.unitPriceMax ?? (s.unitPrice != null ? s.unitPrice*(1 + (num((run.plan.limits || {}).priceTolPct) ?? 2)/100) : null);
        if (cap != null && l.unit > cap + 1e-9) { mark(s, "skipped", `the vendor asks ${l.unit} a unit, the plan allows up to ${Math.round(cap*100)/100}`); continue; }
        const free = room(run, s, pend), lo = s.qtyMin ?? 1, top = Math.floor(Math.min(s.qtyMax ?? s.qty ?? 0, free.eur/l.unit)/LOT);
        const q = Math.min(top, Math.max(Math.ceil(lo/LOT), Math.round((s.qty ?? top*LOT)/LOT)))*LOT;
        if (!(q > 0) || q < lo) { mark(s, "skipped", `${n(lo)} at least would be over ${free.why}`); continue; }
        pend += q*l.unit; lines.push({...l, q});
      }
      if (!lines.length) continue;
      const c = cashNow(run);
      if (run.floor == null || c == null || c - pend < run.floor) { lines.forEach(l => mark(l.s, "skipped", "cash would go under the plan's floor")); return; }
      const res = BOT.dry ? {ok: true} : await wizBuy(h1, g, lines);
      if (res.skip) { lines.forEach(l => mark(l.s, "skipped", res.skip, !res.wait)); return; }
      if (res.err) { lines.forEach(l => { l.s.unsure = !!res.unsure; if (res.unsure) book(run, l.s, l.q*l.unit); mark(l.s, "failed", res.err); }); oops(run); return; }
      lines.forEach(l => { spend(run, l.s, l.q*l.unit); Object.assign(l.s, {qtyDone: l.q, priceDone: l.unit, amount: l.q*l.unit});
        mark(l.s, "done", `${BOT.dry ? "practice, not sent: " : ""}${n(l.q)} at ${l.unit} from ${g.c.name}${l.s.qty != null && l.q !== l.s.qty ? `, plan ${n(l.s.qty)}` : ""}`); });
    }
    } finally { await negotiate(cards); }
  };
  const buyRun = part => async (run, list) => {
    const K = BUY[part], vs = await vendorsOf(part), groups = [];
    if (!vs.length && WIZ[part]) { const w = await wizOf(part); if (w) return wizRun(part, w, run, list); }
    if (!vs.length) { list.forEach(s => mark(s, "failed", "no order link on the vendor page")); oops(run); return; }
    let whs = null;
    for (const s of list) {
      const v = vendorFor(vs, s); if (!v) { mark(s, "failed", s.vendor ? `no single vendor “${s.vendor}” on the page` : `no vendor price for ${s.product} on the vendor page`); oops(run); continue; }
      let where = s.where;
      if (!where && K.what === "warehouse") { whs = whs || await rentedWh(); if (whs.length === 1) where = whs[0]; else { mark(s, "failed", whs.length ? `the plan doesn't say which warehouse (${whs.join(", ")})` : "no rented warehouse found"); oops(run); continue; } }
      const g = groups.find(g => g.v === v && same(g.where, where) && !g.steps.some(x => prodIs(x.product, s.product))); if (g) g.steps.push(s); else groups.push({v, where, steps: [s]});
    }
    for (const g of groups) {
      if (!live(run.day)) return;
      const at = F => { const dk = destOf(F.f); return {dk, dest: dk && pick1((F.f.opts[dk] || []).filter(o => o.v !== ""), g.where, o => placeOf(o.t))}; };
      let F = await formAt(g.v.url); if (!at(F).dest) F = await formAt(g.v.url, true);
      const f = F.f, {dk, dest} = at(F);
      if (!dest) { g.steps.forEach(s => mark(s, "failed", `no “${g.where}” among the order form's destinations`)); oops(run); continue; }
      const ps = Object.keys(f.opts).filter(k => /^P\d+$/i.test(k)), stuck = ps.find(k => !f.opts[k].some(o => o.v === ""));
      if (stuck) { g.steps.forEach(s => mark(s, "failed", `the order form has no "none" choice for ${stuck}`)); oops(run); continue; }
      const lines = []; let pend = 0;
      for (const s of g.steps) {
        clock(run, s);
        const k = fieldFor(f, s.product, g.v), tiers = k ? tiersOf(f, k) : [];
        if (!tiers.length) { mark(s, "failed", k ? `no order sizes for ${s.product} on the form` : `no ${s.product} on the order form`); oops(run); continue; }
        const unit = priceIn(g.v.text, s.product) ?? num(s.unitPrice) ?? (s.cost > 0 && s.qty > 0 ? s.cost/s.qty : null);
        if (unit == null) { mark(s, "skipped", `no price for ${s.product}`); continue; }
        const want = s.qty ?? s.qtyMax ?? 0, hi = s.qtyMax ?? want, lo = s.qtyMin ?? 1, free = room(run, s, pend), fit = shelfFor(run, s);
        const size = u => { const most = Math.min(hi, fit.most, Math.floor(free.eur/u)), ts = pickSizes(want, lo, most, tiers); return {u, most, ts, sum: ts.reduce((a, t) => a + t.q, 0), why: fit.most < Math.floor(free.eur/u) ? fit.why : free.why}; };
        let z = size(unit), cap = s.unitPriceMax ?? (s.unitPrice != null ? s.unitPrice*(1 + (num((run.plan.limits || {}).priceTolPct) ?? 2)/100) : null);
        if (s.tierQty > 0 && z.ts.length && z.sum < s.tierQty) {
          if (s.unitPriceMaxBelowTier == null) { mark(s, "skipped", `${n(z.sum)} is under the bulk lot of ${n(s.tierQty)}, and the plan gives no price for less`); continue; }
          cap = s.unitPriceMaxBelowTier; z = size(Math.max(unit, cap));
        }
        if (cap != null && unit > cap + 1e-9) { mark(s, "skipped", `the vendor asks ${unit} a unit, the plan allows up to ${Math.round(cap*100)/100}`); continue; }
        const {u, most, ts, sum} = z, extra = sum < want && pickSizes(want, lo, hi, tiers).reduce((a, t) => a + t.q, 0) > sum ? `less to stay within ${z.why}` : "";
        if (!ts.length) { mark(s, "skipped", most < lo ? `${n(lo)} at least would be over ${z.why}` : `no order sizes add up to ${n(lo)}–${n(Math.floor(hi))} (sizes: ${tiers.map(t => n(t.q)).join(", ")})`); continue; }
        if (sum*u > free.eur + 0.5) { mark(s, "skipped", `over ${free.why}`); continue; }
        pend += sum*u; lines.push({s, k, ts, unit: u, total: sum, got: 0, extra});
      }
      const orders = [], blank = Object.fromEntries(ps.map(k => [k, ""]));
      for (const l of lines) l.ts.forEach((t, i) => { const o = orders[i] = orders[i] || {set: {...blank, [dk]: dest.v}, cost: 0, lines: []}; o.set[l.k] = t.v; o.cost += t.q*l.unit; o.lines.push([l, t.q]); });
      const partly = why => { for (const l of lines) if (l.s.state === "running" && l.got) { Object.assign(l.s, {qtyDone: l.got, priceDone: l.unit, amount: l.got*l.unit}); mark(l.s, "done", `${n(l.got)} of ${n(l.total)} bought, then ${why}`); } };
      for (const o of orders) {
        if (!live(run.day)) { partly(BOT.on ? "the day ended" : "the bot was stopped"); return; }
        lines.forEach(l => l.s.state === "running" && clock(run, l.s));
        const c = cashNow(run);
        if (run.floor == null || c == null || c - o.cost < run.floor) { partly("cash would go under the plan's floor"); for (const l of lines) if (l.s.state === "running") mark(l.s, "skipped", "cash would go under the plan's floor"); return; }
        const res = await submit(f, o.set, F.html);
        if (res.skip) { partly(res.skip); for (const l of lines) if (l.s.state === "running") mark(l.s, "skipped", res.skip, !res.wait); break; }
        if (res.err) {
          delete BOT.forms[g.v.url];
          if (res.unsure) for (const [l, q] of o.lines) { l.got += q; l.s.unsure = true; book(run, l.s, q*l.unit); }
          partly(res.err); for (const l of lines) if (l.s.state === "running") { l.s.unsure = !!res.unsure; mark(l.s, "failed", res.err); } oops(run); return;
        }
        for (const [l, q] of o.lines) { l.got += q; spend(run, l.s, q*l.unit); }
      }
      for (const l of lines) if (l.s.state === "running") {
        Object.assign(l.s, {qtyDone: l.got, priceDone: l.unit, amount: l.got*l.unit});
        mark(l.s, "done", `${BOT.dry ? "practice, not sent: " : ""}${n(l.got)} at ${l.unit} in ${l.ts.length} order${l.ts.length > 1 ? "s" : ""} (${l.ts.map(t => n(t.q)).join(" + ")})${l.s.qty != null && l.got !== l.s.qty ? `, plan ${n(l.s.qty)}` : ""}${l.extra ? "; " + l.extra : ""}`);
      }
    }
  };

  const storeIdOf = (name, f) => {
    for (const c of Object.values(BOT.forms)) { const o = c.f.opts.destination_rtl, hit = o && pick1(o.filter(x => x.v !== ""), name, x => placeOf(x.t)); if (hit) return hit.v; }
    const hit = f.fields.map(x => x[0]).filter(k => /^invest\d+$/i.test(k) && nm(name) && norm(f.labels[k] || "").includes(nm(name)));
    return hit.length === 1 ? hit[0].replace(/^invest/i, "") : null;
  };
  const mkRatio = (pop, mode) => {   // a city's population by age -> A(elderly) : B(adult) : C(kids) as whole percents summing to 100
    const e = +pop.e || 0, a = +pop.a || 0, k = +pop.k || 0, tot = e + a + k; if (!(tot > 0)) return null;
    const keys = ["A", "B", "C"], raw = {A: e / tot * 100, B: a / tot * 100, C: k / tot * 100}, r = {};
    for (const x of keys) r[x] = Math.round(raw[x] / 5) * 5;   // nearest 5%
    const s = r.A + r.B + r.C; if (s !== 100) r[keys.slice().sort((x, y) => raw[y] - raw[x])[0]] += 100 - s;   // rounding slack goes on the biggest share, so they total 100
    if (mode === 10) { const five = keys.filter(x => r[x] % 10 !== 0); if (five.length === 2) { const [lo, hi] = five.sort((x, y) => r[x] - r[y]); r[lo] -= 5; r[hi] += 5; } }   // 10% mode: merge the two 5s into clean 10s — smaller rounds down, bigger takes the spare 5
    return r;
  };
  const mktWiz = async (run, list, url) => {   // Mode 14: Media A/B/C card, then every store's GBP/day on one screen, then confirm
    const h1 = await get(url), cards = [...dom(h1).querySelectorAll("[data-action^='marketing']")].map(el => ({act: el.getAttribute("data-action"), text: tx(el)}));
    const agOf = name => { const k = String(name || "").trim(), m = k.match(/^M([A-Z])$/i), t = (m ? "Media " + m[1] : k).toLowerCase(), hit = cards.filter(c => c.text.toLowerCase() === t);
      return hit.length === 1 ? hit[0] : m && cards.length === 3 ? cards["ABC".indexOf(m[1].toUpperCase())] || null : null; };
    const by = new Map(), mode = (mem.mkMode === "5" || mem.mkMode === "10") ? +mem.mkMode : 0, mul = +mem.mkMul > 0 ? +mem.mkMul : 1;
    const queue = (s, got) => {   // got: [[card, amount], ...]; book the cost, check the budget, add to each media's screen
      const cost = got.reduce((t, [, v]) => t + v, 0), why = refuse(run, s, cost, list.filter(x => x !== s && x.queued).reduce((t, x) => t + x.cost, 0));
      if (why) { mark(s, "skipped", why); return; }
      s.queued = true; s.cost = cost; s.parts = got.length; s.okParts = 0; s.amount = cost; s.qtyDone = cost; s.priceDone = cost;
      for (const [c, v] of got) by.set(c, [...(by.get(c) || []), {s, val: v}]);
    };
    if (mode) {   // marketing by age (2026-12-18): split each city across Media A/B/C by its population, in multiples of the game's own increment
      const A = agOf("MA"), B = agOf("MB"), C = agOf("MC");
      if (!A || !B || !C) { for (const s of list) mark(s, "failed", "the marketing screen doesn't show Media A, B and C"); }
      else {
        const a0 = await wizSend(formOf(h1), {nextAction: A.act}), m0 = typeof a0 === "string" ? a0.match(/\bincrement\s*=\s*(\d+)/) : null, INC = m0 ? +m0[1] : 0;   // the wizard sets "var increment = N" (e.g. 388); every valid amount is a multiple of it
        if (!INC) { for (const s of list) mark(s, "skipped", "couldn't read the game's marketing increment"); }
        else { const seen = new Set(); for (const s of list) {   // the calculator sends one step per store+media; in age mode one step covers all three media for its store
          const key = nm(s.where);
          if (seen.has(key)) { mark(s, "done", `covered by the ${s.where} marketing`); continue; }
          if (s.act === "pause") { mark(s, "skipped", "marketing by age doesn't pause a store"); continue; }
          const pop = mem.mkPop && mem.mkPop[key], r = pop ? mkRatio(pop, mode) : null;
          if (!r) { mark(s, "skipped", `type ${s.where}'s population (elderly/adult/kids) in the bot's Marketing by age box`); continue; }
          seen.add(key); s.ratio = r; queue(s, [[A, r.A], [B, r.B], [C, r.C]].map(([c, pct]) => [c, Math.round(pct / mode * mul) * INC]));   // amount = (percent ÷ step) × multiplier, snapped to a whole increment
        } }
      }
    } else for (const s of list) {   // the calculator's own amounts
      const parts = s.media && typeof s.media === "object" && Object.keys(s.media).length ? Object.entries(s.media) : [[s.agency || "", s.act === "pause" ? 0 : s.price ?? s.qty]], got = [];
      for (const [name, v] of parts) { const c = agOf(name); if (!c) { mark(s, "failed", `no single media “${name}” on the marketing screen`); break; } got.push([c, Math.round(+v)]); }
      if (s.state === "failed") { oops(run); continue; }
      if (got.some(([, v]) => !(v >= 0))) { mark(s, "failed", "the plan has no GBP/day for it"); oops(run); continue; }
      queue(s, got);
    }
    const boxes = h => {   // every store's box sits in one block, each after its "<store> Retail (GBP)" label
      const d = dom(h); d.querySelectorAll("script,style").forEach(e => e.remove());
      const ins = [...d.querySelectorAll("input[name^='invest']")], seg = tx(d.body).split(/\(\s*[A-Z]{3}\s*\)/).slice(0, -1);
      return ins.map((e, i) => ({k: e.name, v: e.value, t: seg.length === ins.length ? seg[i] : ""}));
    };
    for (const [c, xs] of by) {
      if (!live(run.day)) return;
      for (const x of xs) clock(run, x.s);
      if (BOT.dry) { for (const x of xs) if (++x.s.okParts === x.s.parts) { spend(run, x.s, x.s.cost); mark(x.s, "done", `${n(x.s.cost)}/day, practice, not sent`); } continue; }
      const a = await wizSend(formOf(h1), {nextAction: c.act}); if (typeof a !== "string") { xs.forEach(x => mark(x.s, "skipped", a ? a.err : "the bot was stopped", !!a)); continue; }
      const bx = boxes(a), set = {nextAction: "MarketingExecute"}; let changed = 0;
      for (const x of xs) { const hit = bx.filter(y => nm(x.s.where) && nm(y.t).endsWith(nm(x.s.where))), b = hit.length === 1 ? hit[0] : null; if (!b) { mark(x.s, "failed", `no marketing box for ${x.s.where} on the ${c.text} screen`); oops(run); continue; } x.k = b.k;
        if (x.val > 0 && toNum(b.v) === x.val) { x.same = true; if (++x.s.okParts === x.s.parts) { spend(run, x.s, x.s.cost); mark(x.s, "done", `${c.text} already ${b.v}/day for ${x.s.where}`); } continue; }   // already exactly at the amount: don't re-send (fewer round-trips so 7 stores fit the day)
        set[b.k] = String(x.val); changed++; }
      if (!changed) continue;
      const r = await wizSend(formOf(a), set), e = typeof r === "string" && errIn(r, a);
      if (typeof r !== "string" || e) { xs.forEach(x => { if (x.s.state === "failed") return; x.s.unsure = typeof r !== "string" && !!r && !!r.unsure; mark(x.s, "failed", e ? `the game said “${e}”` : r ? r.err : "the bot was stopped"); }); oops(run); continue; }
      const g = await wizSend(formOf(await get(url)), {nextAction: c.act}), now = typeof g === "string" ? boxes(g) : null;   // read back what the game holds now
      for (const x of xs) { if (x.same || !x.k || x.s.state === "failed") continue; const b = now && now.find(y => y.k === x.k);
        if (b && toNum(b.v) > x.val && x.val > 0) { if (++x.s.okParts === x.s.parts) { spend(run, x.s, x.s.cost); mark(x.s, "done", `the game keeps ${c.text} at ${b.v} for ${x.s.where}, its lowest amount, not ${x.val}`); } continue; }   // HKD game 2026-12-11: 374 asked, 1,552 kept
        if (b && toNum(b.v) !== x.val) { mark(x.s, "failed", `${c.text} shows ${b.v} for ${x.s.where} after the change, not ${x.val}`); oops(run); continue; }
        if (++x.s.okParts === x.s.parts) { spend(run, x.s, x.s.cost); mark(x.s, "done", `${n(x.s.cost)}/day${b ? ", the game shows it" : ""}`); } }
    }
    run.sec.marketing = BOT.dry ? "practice" : "checked on the marketing screen";
  };
  const mktRun = async (run, list) => {
    if (!$id("MENU2_retail_media") && $id("MENU2_MODE_TRANSACTION_MKT")) {   // Mode 14
      const w = linksIn(dom(await pageAt("MENU2_MODE_TRANSACTION_MKT")), u => /cmd=marketingInvest/i.test(u) && !/VIEW_MKTRPT/i.test(u))[0];
      if (w) return mktWiz(run, list, w.url);
    }
    const ags = blocks(await pageAt("MENU2_retail_media"), u => /cmd=INVEST_MKT/i.test(u), u => u), by = new Map();
    const agOf = name => {
      const k = String(name || "").toLowerCase(); if (!k) return ags.length === 1 ? ags[0] : null;
      const byLink = ags.filter(a => [...new URL(a.url).searchParams.values()].some(x => x.toLowerCase() === k));
      const hit = byLink.length ? byLink : ags.filter(a => new RegExp(`(^|[^a-z0-9])${reEsc(k)}([^a-z0-9]|$)`, "i").test(a.text));
      return hit.length === 1 ? hit[0] : null;
    };
    for (const s of list) {
      const parts = s.media && typeof s.media === "object" && Object.keys(s.media).length ? Object.entries(s.media) : [[s.agency || "", s.act === "pause" ? 0 : s.price ?? s.qty]], got = [];
      for (const [name, v] of parts) { const a = agOf(name); if (!a) { got.length = 0; mark(s, "failed", name ? `no single media agency “${name}” on the page` : "the plan doesn't say which media agency"); break; } got.push([a, Math.round(+v)]); }
      if (s.state === "failed") { oops(run); continue; }
      if (got.some(([, v]) => !(v >= 0))) { mark(s, "failed", "the plan has no EUR/day for it"); oops(run); continue; }
      const cost = s.cost > 0 ? s.cost : got.reduce((a, [, v]) => a + v, 0);
      const why = refuse(run, s, cost, list.filter(x => x !== s && x.queued).reduce((a, x) => a + x.cost, 0)); if (why) { mark(s, "skipped", why); continue; }
      s.queued = true; s.cost = cost; s.parts = got.length; s.okParts = 0; s.amount = cost; s.qtyDone = cost; s.priceDone = cost;
      for (const [a, v] of got) by.set(a, [...(by.get(a) || []), {s, val: v}]);
    }
    for (const [a, xs] of by) {
      if (!live(run.day)) return;
      const F = await formAt(a.url), f = F.f, set = {}, sent = [];
      for (const x of xs) {
        if (x.s.state === "failed") continue;
        clock(run, x.s);
        let id = storeIdOf(x.s.where, f);
        if (!id && !Object.values(BOT.forms).some(c => c.f.opts.destination_rtl)) { const v = (await vendorsOf("buy_store"))[0]; if (v) { await formAt(v.url); id = storeIdOf(x.s.where, f); } }
        const k = id && "invest" + id;
        if (!k || !f.has(k)) { mark(x.s, "failed", `no marketing box for ${x.s.where} on the form`); oops(run); continue; }
        x.k = k; if (toNum(f.val(k)) === x.val) { x.same = true; continue; }
        set[k] = String(x.val); sent.push(x);
      }
      const res = sent.length ? await submit(f, set, F.html) : {ok: true};
      if (res.skip) { sent.forEach(x => mark(x.s, "skipped", res.skip, !res.wait)); continue; }
      if (res.err) { delete BOT.forms[a.url]; sent.forEach(x => { x.s.unsure = !!res.unsure; if (x.s.unsure) book(run, x.s, x.s.cost/x.s.parts); mark(x.s, "failed", res.err); }); oops(run); continue; }
      const G = BOT.dry || !sent.length ? null : await formAt(a.url, true).catch(() => null);
      for (const x of xs) {
        if (!x.k || x.s.state === "failed") continue;
        if (G && toNum(G.f.val(x.k)) !== x.val) { mark(x.s, "failed", `${a.key.match(/[?&]\w+=(\w+)/)?.[1] || "the agency"}'s form shows ${G.f.val(x.k)} after the change, not ${x.val}`); oops(run); continue; }
        if (++x.s.okParts === x.s.parts) { spend(run, x.s, x.s.cost); mark(x.s, "done", `${n(x.s.cost)}/day${BOT.dry ? ", practice, not sent" : x.same && !sent.length ? ", already set" : G ? ", the forms show it" : ""}`); }
      }
    }
    run.sec.marketing = BOT.dry ? "practice" : "checked on the forms";
  };
  const RUN = {b2b: b2bRun, rent_shop: rentRun("rent_shop"), rent_wh: rentRun("rent_wh"), machine: machineRun, buy_raw: buyRun("buy_raw"), buy_store: buyRun("buy_store"),
    buy_wh_goods: buyRun("buy_wh_goods"), marketing: mktRun, ecom: ecomRun, price: priceLocked};

  const verify = async (run, part, before, end) => {
    const paid = run.paid[part] || 0; if (!(paid > 0)) return;
    let moved = 0;
    for (;;) {
      const X = dash(); if (X.cash != null && before.cash != null) moved = (before.cash - X.cash) + ((X.odUsed || 0) - (before.od || 0));
      if (moved >= 0.5*paid || Date.now() > end || stopped) break;
      await sleep(250);
    }
    if (moved >= 0.5*paid) { run.sec[part] = `cash went down ${n(Math.round(moved))} (orders ${n(Math.round(paid))})`; return; }
    run.sec[part] = "the game took the orders; cash not down yet";
    run.notes.push(`${secName(part)}: orders for ${n(Math.round(paid))} went through, the dashboard cash hasn't moved yet${before.cash == null ? " (is the dashboard on screen?)" : " (paid on delivery?)"}.`);
  };

  const APRQ = {p: Promise.resolve(), busy: 0};
  const aprQueue = job => { APRQ.busy++; APRQ.p = APRQ.p.then(job).catch(e => log("Approvals: " + e.message)).finally(() => { APRQ.busy--; }); };
  const APRMAP = {rent_shop: ["RTL"], buy_store: ["RTL"], marketing: ["MKT"], rent_wh: ["WHS"], buy_raw: ["WHS", "MRP"], buy_wh_goods: ["WHS"], ecom: ["ECM"], machine: ["PRD"], ship: ["LOG"], b2b: ["B2B"]};
  const TXM = () => menus().map(a => a.id).filter(id => /^MENU2_MODE_TRANSACTION_/i.test(id));
  const isTX = id => /^MENU2_MODE_TRANSACTION_/i.test(id);
  const txName = id => id === "MENU2_B2Bsoxx" ? "B2B Sales Order" : id.replace(/^MENU2_MODE_TRANSACTION_/i, "") + " Transactions";
  const learnt = part => !!(mem.aprMap && own(mem.aprMap, part));
  const aprMenus = part => (learnt(part) ? mem.aprMap[part] : (APRMAP[part] || []).map(c => c === "B2B" ? "MENU2_B2Bsoxx" : "MENU2_MODE_TRANSACTION_" + c)).filter(id => $id(id));
  const AKEY = KEY + ":apr";
  let APR = {day: 0}, APRX = [];
  const aprLeft = new Set();
  try { APR = JSON.parse(localStorage.getItem(AKEY)) || APR; } catch (e) {}
  const aprFresh = () => {
    const d = today();
    if (!APR.max || !APR.readAt || d < (APR.day || 0) || Date.now() - (APR.at || 0) > 6*3600e3) APR = {day: 0, max: {}, readAt: {}};
    if (APR.day !== d) { Object.assign(APR, {day: d, done: {}, wait: {}, tries: {}, sentAt: {}, swept: {}, bad: {}, n: 0}); APRX = []; aprLeft.clear(); }
  };
  const aprSave = () => { APR.at = Date.now(); try { localStorage.setItem(AKEY, JSON.stringify(APR)); } catch (e) {} };
  const aprFloor = () => Math.max(0, ...Object.entries(APR.max).filter(([k]) => isTX(k)).map(([, v]) => v));
  const aprSig = s => ({
    names: [...new Map([s.product, s.where, s.target, ...(s.order || [])].filter(w => typeof w === "string" && w.trim().length >= 3)
      .map(w => w.trim().toLowerCase()).map(w => [w.replace(/\s+(warehouse|retail|store|shop)$/i, ""), w])).entries()].map(([a, b]) => [...new Set([a, b])].filter(w => w.length >= 3)).filter(ws => ws.length),
    qtys: [...new Set([s.qtyDone, s.qty].map(Number).filter(v => Number.isFinite(v) && v >= 2).map(v => String(Math.round(v))))]});
  const aprHints = list => list.filter(s => s.state === "done" || s.state === "checking" || s.unsure).map(aprSig);
  const numsOf = r => r.nums || (r.nums = new Set(r.text.replace(/(\d),(?=\d{3}(?!\d))/g, "$1").match(/\d+(?:\.\d+)?/g) || []));
  const sigHit = (g, r) => { const h = g.names.filter(ws => ws.some(w => r.text.includes(w))).length; return h >= 2 || (h && g.qtys.some(q => numsOf(r).has(q))) ? 2 : h ? 1 : 0; };
  const matchOf = (xs, r) => Math.max(0, ...xs.flatMap(x => x.sigs.map(g => sigHit(g, r))));
  const aprStart = (run, part) => {
    if (BOT.dry || (learnt(part) && !mem.aprMap[part].length) || (mem.selfApr || {})[part]) return null;   // selfApr: Mode 14 issues these orders at once
    aprFresh(); run.apr = run.apr || {};
    const x = {run, part, menus: aprMenus(part), base: {...APR.max}, floor0: aprFloor(), end: 0, sent: false, sigs: [], hit: 0, seen: new Set()}; APRX.push(x); return x;
  };
  const aprEnd = (x, list) => {
    if (!x) return false; x.end = Date.now(); x.sigs = aprHints(list); return x.sent;
  };
  const txRows = h => {
    const acts = {};
    for (const m of h.matchAll(/url\s*:\s*(["'])([^"']*ACTION_ON_ROW[^"']*)\1[\s\S]{0,400}?data\s*:\s*\(?\s*\{([^}]*)\}/g)) {
      const data = {}; for (const kv of m[3].matchAll(/(\w+)\s*:\s*(?:(["'])([^"']*)\2|([\w.-]+))/g)) data[kv[1]] = kv[3] ?? kv[4];
      if (data.action === "approve" && data.id) acts[data.id] = {url: m[2], data};
    }
    const d = dom(h); d.querySelectorAll("script,style").forEach(e => e.remove());
    const rows = listRows(d).map(r => {
      const id = r.id.slice(3), t1 = tx(r.querySelector(".mcl_row_record") || r).replace(/^Items\s*:\s*/i, ""), at = t1.indexOf(id), what = at < 0 ? t1 : t1.slice(at + id.length).trim();
      const bits = what.split(/\s+:\s+/), kind = bits.length > 1 ? bits[0].replace(/\s+\S+$/, "") : what;
      const btn = !!r.querySelector(`[id="buttonapprove${id}"]`), cols = r.querySelectorAll(".mcl_row_record");
      return {id: +id, type: at > 0 ? t1.slice(0, at).trim() : "", kind: kind.slice(0, 80), text: what.slice(0, 300).toLowerCase(), who: ((t1.match(/Triggered By\s*:\s*(.+?)(?=\s+Approved By\b|\s+Timetable\b|$)/i) || [])[1] || "").trim(),
        asked: +((tx(r).match(/Requested\s*(\d+)/i) || [])[1] || 0), status: statusOf(r) || (cols.length > 1 ? tx(cols[cols.length - 1]).replace(/^Status\s*:\s*/i, "") : ""),
        act: acts[id] || (btn ? {url: "ajax.php?cmd=ACTION_ON_ROW", data: {id, mode: "MODE_TRANSACTION", unique: id, action: "approve"}, guess: true} : null)};
    });
    return {rows, more: (d.querySelector("#loadmore") || {getAttribute: () => null}).getAttribute("href")};
  };
  const txRead = async (id, base, meta) => {
    let h = await page(id, 3000, meta); const out = [];
    for (let p = 0; ; p++) {
      const {rows, more} = txRows(h); out.push(...rows);
      if (base == null || !rows.length || !more || rows.some(r => r.id <= base) || p >= 3) return out;
      h = await get(abs(more));
    }
  };
  const txText = r => `${r.type ? r.type + " " : ""}${r.id} ${r.kind}`.trim();
  const waiting = r => /^requested\b/i.test(r.status);
  const baseOf = (x, id) => x.base[id] != null ? {b: x.base[id], own: true} : isTX(id) && x.floor0 > 0 ? {b: x.floor0} : null;
  const newness = (r, id) => {
    let s = "old";
    for (const x of APRX) { const o = baseOf(x, id); if (o && r.id > o.b) return "fresh"; if (!o || !o.own) s = "unknown"; }
    return s;
  };
  const aprSend = async (run, id, r) => {
    const q = new URLSearchParams(); for (const [k, v] of Object.entries(r.act.data)) q.append(k, v); q.set("action", "approve");
    if (String(r.act.data.id) !== String(r.id)) throw new Error(`the approve button of ${txText(r)} is for another row`);
    for (;;) {
      const h = await post(r.act.url, q.toString()), bad = errIn(h);
      APR.tries[r.id] = (APR.tries[r.id] || 0) + 1; APR.done[r.id] = 1; APR.wait[r.id] = id; APR.sentAt[r.id] = Date.now();
      if (!bad) {
        delete APR.bad[r.id]; if (/\b(approved|under contract|issued)\b/i.test(plain(h))) { delete APR.wait[r.id]; mem.aprOk = (mem.aprOk || 0) + 1; }
        APR.n++; log(`Approvals: approved ${txText(r)} (${txName(id)})${r.act.guess ? ", the page had no approve script: sent the usual one" : ""}${h.trim() ? ": " + plain(h).slice(0, 80) : ""}.`); return true;
      }
      log(`Approvals: ${txText(r)} not approved: the game said “${bad}”.`);
      if (APR.tries[r.id] >= 2 || !live(run.day)) { APR.bad[r.id] = txText(r); run.notes.push(`Not approved: ${txText(r)}: the game said “${bad}”.`); return false; }
      await sleep(400);
    }
  };
  const KINDS = {rent_shop: /rental/, rent_wh: /rental/, buy_store: /finished goods/, buy_wh_goods: /finished goods/, buy_raw: /raw material/, marketing: /marketing/, machine: /machine/, ecom: /web market/, ship: /alloc|ship|deliver/};
  const aprOwner = (id, r, xs) => {
    let best = null, top = -1;
    for (const x of APRX) {
      if (!x.sent || !(o => !o || r.id > o.b)(baseOf(x, id))) continue;
      const v = 2*matchOf([x], r) + (KINDS[x.part] && KINDS[x.part].test(r.text) ? 1.5 : 0) + (x.menus.includes(id) ? 1 : 0) + (xs.includes(x) ? 0.5 : 0);
      if (v >= top) { top = v; best = x; }
    }
    return best;
  };
  const aprLook = async (run, id, xs = APRX) => {
    const meta = {}, d = run.day, bs = xs.map(x => baseOf(x, id)).filter(Boolean), base = bs.length ? Math.min(...bs.map(o => o.b)) : null;
    const rows = await txRead(id, base, meta), at = meta.at || Date.now();
    APR.readAt[id] = Math.max(APR.readAt[id] || 0, at); APR.max[id] = Math.max(APR.max[id] ?? 0, ...rows.map(r => r.id));
    for (const r of rows) if (APR.wait[r.id] === id && (APR.sentAt[r.id] || 0) < at && !waiting(r)) { delete APR.wait[r.id]; mem.aprOk = (mem.aprOk || 0) + 1; }
    const ts = rows.filter(r => r.asked === d).map(r => ({r, nw: newness(r, id), again: !!APR.done[r.id] && (APR.tries[r.id] || 0) < 2, m: matchOf(APRX, r)}));
    const ours = a => a.nw !== "old" && (waiting(a.r) || APR.done[a.r.id]), who = f => [...new Set(ts.filter(a => ours(a) && f(a)).map(a => a.r.who))];
    if (!mem.me) {
      const names = (x => x.length ? x : who(a => a.nw === "fresh" && a.m))(who(a => a.m === 2));
      if (names.length === 1 && names[0]) { mem.me = names[0]; save(); log(`Approvals: the bot's requests are by ${mem.me}.`); }
    }
    for (const a of ts) if (ours(a) && mem.me && a.r.who === mem.me && (a.nw === "fresh" || a.m)) { const o = a.o = aprOwner(id, a.r, xs); if (o) { o.hit++; o.seen.add(id); } }
    for (const {r, nw, again, m, o} of ts.filter(a => a.r.act && waiting(a.r) && (a.nw !== "old" || a.again)).sort((a, b) => a.r.id - b.r.id)) {
      if (!live(d)) { run.notes.push(`${txText(r)} wasn't approved: ${BOT.on ? "the day ended first" : "the bot was stopped"}.`); continue; }
      const no = mem.me && r.who !== mem.me ? `it's by ${r.who || "no name"}, not ${mem.me}` : !mem.me ? "can't tell yet which requests are the bot's"
        : nw === "unknown" && !again && !m ? "nothing on this screen was seen before the bot sent, and it names nothing the bot sent" : "";
      if (no) { if (!mem.me) aprLeft.add(id); log(`Approvals: left ${txText(r)} alone (${no}).`); continue; }
      if (/pric/i.test(r.kind)) { log(`Approvals: left ${txText(r)} alone: the bot never approves a price change.`); continue; }
      if (await aprSend(run, id, r)) { const by = o ? o.run : run, k = o ? o.part : "sweep"; by.apr = by.apr || {}; by.apr[k] = (by.apr[k] || 0) + 1; }
    }
    aprSave(); return ts;
  };
  const aprPrime = async (day, parts) => {
    if (BOT.dry) return; aprFresh(); if (aprFloor() > 0) return;
    const id = ["rent_shop", ...[...parts]].flatMap(p => APRMAP[p] ? aprMenus(p) : []).find(isTX) || TXM()[0];
    const go = () => BOT.on && !stopped && today() === day; if (!id) return;
    for (let t = 0; dayRead !== day && t < 150 && go(); t++) await sleep(100);
    if (!go() || aprFloor() > 0) return;
    const rows = await txRead(id); APR.max[id] = Math.max(APR.max[id] ?? 0, ...rows.map(r => r.id)); aprSave();
  };
  const aprAfter = async (run, x) => {
    if (!x) return;
    const n0 = APR.n, rows = []; for (const id of x.menus) if (!((APR.readAt[id] || 0) > x.end)) rows.push(...await aprLook(run, id));
    if (x.wiz && APR.n === n0 && !x.hit && rows.some(a => a.nw === "fresh" && matchOf([x], a.r) === 2 && !waiting(a.r))) { mem.selfApr = {...mem.selfApr, [x.part]: true}; save(); log(`Approvals: ${secName(x.part)} orders need no approval in this game, so their Transactions screen isn't read again.`); }
  };
  const aprSweep = async run => {
    if (BOT.dry) return;
    if (mem.me) for (const id of [...aprLeft]) { aprLeft.delete(id); await aprLook(run, id); }
    const parts = APRX.filter(x => x.run === run && x.sent), todo = parts.filter(x => !x.hit && !learnt(x.part) && !APR.swept[x.part]); if (!todo.length) return;
    todo.forEach(x => { APR.swept[x.part] = 1; });
    const last = Math.max(...todo.map(x => x.end));
    let ok = true;
    for (const id of TXM().filter(id => !((APR.readAt[id] || 0) > last))) {
      try { await aprLook(run, id, todo); } catch (e) { ok = false; log(`Approvals: couldn't read ${txName(id)}: ${e.message}`); }
    }
    if ((run.apr || {}).sweep) run.notes.push(`Approved ${run.apr.sweep} request${run.apr.sweep > 1 ? "s" : ""} found on other Transactions screens.`);
    if (ok && mem.me) {
      for (const x of parts) {
        const ms = [...new Set([...(x.hit && !todo.includes(x) ? x.menus : []), ...x.seen])];
        if (!todo.includes(x) && ms.every(id => x.menus.includes(id))) continue;
        if (!ms.length && !(x.floor0 > 0)) continue;
        mem.aprMap = {...mem.aprMap, [x.part]: ms}; log(ms.length ? `Approvals: ${secName(x.part)} requests go to ${ms.map(txName).join(", ")} (kept for this game).` : `Approvals: ${secName(x.part)} makes no requests to approve (kept for this game).`);
      }
      save();
    }
    aprSave();
  };
  const aprCheck = async run => {
    if (BOT.dry || !APR.wait || !Object.keys(APR.wait).length) return;
    const left = [];
    if (mem.aprOk >= 3) { left.push(...Object.values(APR.bad || {})); APR.wait = {}; }
    const by = {}; for (const [rid, id] of Object.entries(APR.wait)) (by[id] = by[id] || []).push(+rid);
    for (const [id, rids] of Object.entries(by)) {
      const rows = await txRead(id, Math.min(...rids) - 1);
      for (const rid of rids) {
        const r = rows.find(x => x.id === rid);
        if (!r) { delete APR.wait[rid]; continue; }
        if (!waiting(r)) { delete APR.wait[rid]; mem.aprOk = (mem.aprOk || 0) + 1; continue; }
        mem.aprOk = 0;
        if (r.act && (APR.tries[rid] || 0) < 2 && live(run.day)) { if (await aprSend(run, id, r)) continue; }
        left.push(txText(r)); delete APR.wait[rid];
      }
    }
    APR.bad = {};
    if (left.length) { const m = `${left.length} request${left.length > 1 ? "s" : ""} still wait${left.length > 1 ? "" : "s"} for approval (${left.slice(0, 3).join(", ")}${left.length > 3 ? ", …" : ""}): approve ${left.length > 1 ? "them" : "it"} on the game's Transactions screen.`;
      run.notes.push(m); BOT.warn = `Day ${run.day}: ${m}`; log("Approvals: " + m); }
    save(); aprSave();
  };

  const newRec = () => ({done: new Set(), tried: new Set(), skipped: new Set(), b2bProd: new Set(), shipSO: new Set(), cost: {}, reports: {}, at: 0, t0: 0, cash0: null, spent: 0, complete: false, stale: 0, staleAt: 0, pass: 0});
  const botSave = () => {
    try { const d = today(), r = BOT.days[d]; if (d && r) localStorage.setItem(KEY + ":bot", JSON.stringify({day: d, at: Date.now(), done: [...r.done], tried: [...r.tried], b2bProd: [...r.b2bProd], shipSO: [...r.shipSO], cost: r.cost, reports: r.reports, cash0: r.cash0, spent: r.spent})); } catch (e) {}
  };
  try {
    const q = JSON.parse(localStorage.getItem(KEY + ":bot"));
    if (q && q.day && Date.now() - q.at < 600000) BOT.days[q.day] = Object.assign(newRec(), {done: new Set(q.done), tried: new Set(q.tried), b2bProd: new Set(q.b2bProd || []), shipSO: new Set(q.shipSO || []), cost: q.cost || {}, reports: q.reports || {}, cash0: q.cash0 ?? null, spent: +q.spent || 0});
  } catch (e) {}
  const whSig = () => JSON.stringify(mem.whUser || null);
  const whMine = steps => {
    const gone = [], at = SECTIONS.findIndex(x => x[0] === "rent_wh");
    for (const [name, u] of Object.entries(mem.whUser || {})) {
      if (!(u && u.m2 > 0)) continue;
      const theirs = steps.filter(s => s.sec === "rent_wh" && same(s.where, name)), ids = new Set(theirs.map(s => s.id));
      const s = {...toStep({id: `you:wh:${nm(name)}:${u.m2}:${u.term || ""}`, section: "rent_wh", action: "rent", target: name, qty: u.m2, term: u.term || null}, -1),
        auto: true, user: true, exact: true, text: `keep the ${name} warehouse at ${n(u.m2)} m² (you set it)`};
      for (const x of steps) x.deps = x.deps.map(d => ids.has(d) ? s.id : d);
      for (const x of theirs) { x.$why = `you set the ${name} warehouse to ${n(u.m2)} m² in the Bot tab`; gone.push(x); }
      let i = theirs.length ? steps.indexOf(theirs[0]) : steps.findIndex(x => x.slot === "later" || SECTIONS.findIndex(y => y[0] === x.sec) > at);
      steps.splice(i < 0 ? steps.length : i, 0, s);
    }
    return gone;
  };
  const botDay = async (day, plan, fast) => {
    const key = dayKey(day), rec = BOT.days[key] = BOT.days[key] || newRec();
    if (mem.team && !BOT.dry) await teamGet();   // who covers what, fresh, before the role decides the skips
    if (!rec.pass) rec.t0 = Math.max(seenDay === day ? dayAt : 0, BOT.startAt);
    if (rec.cash0 == null) rec.cash0 = cashToday();
    const steps = plan.steps.filter(s => !fast || (fast === "stock" ? s.sec === "buy_store" : s.sec === "b2b" && s.act !== "ship")).map(s => ({...s, state: "", why: "", deps: [...s.deps]})), used = {}, mine = fast ? [] : whMine(steps);
    for (const s of steps) if (rec.cost[s.id]) used[s.key] = (used[s.key] || 0) + rec.cost[s.id];
    const run = BOT.run = {day, plan, steps, rec, t0: rec.pass ? Date.now() : rec.t0, used, paid: {}, sec: {}, apr: {}, spent: rec.spent, cash0: rec.cash0, floor: floorOf(plan), failed: 0,
      notes: [], took: null, b2bProd: rec.b2bProd, stale: "", limit: (num((plan.limits || {}).botSec) ?? (plan.stage === "prep" ? 150 : 30))*1000};
    for (const s of steps) Object.defineProperty(s, "$run", {value: run});
    rec.pass++; rec.at = Date.now(); rec.complete = false; if (!fast) rec.whSig = whSig();
    run.stale = fast ? "" : preCheck(run, rec);
    if (run.stale) { run.notes.push(run.stale); log(`Bot: day ${day}: ${run.stale}, so the plan waits${link.state === "linked" ? ": asking the calculator for a fresh one" : ""}.`); ask(); }
    else {
      const only = plan.rescue === true || plan.ok === false;
      if (plan.ok === false && plan.rescue !== true) BOT.warn = `Day ${day}: the calculator's plan failed its own checks (${(plan.checks || []).filter(c => !c.ok && c.id !== "time").map(c => c.msg).join("; ") || "no detail"}), so only must-do steps run. Check the calculator.`;
      for (const s of mine) if (!rec.tried.has(s.id)) mark(s, "skipped", s.$why);
      for (const s of steps) {
        if (s.state) continue;
        if (rec.tried.has(s.id)) { Object.assign(s, {state: "skipped", why: rec.done.has(s.id) ? "done earlier today" : "tried earlier today"}); if (!BOT.dry && rec.reports[s.id]) toCalc(rec.reports[s.id]); }
        else if (!RUN[s.sec]) mark(s, "skipped", `the bot doesn't know “${s.section || "?"}” steps`);
        else if (ACTS[s.sec] && !ACTS[s.sec].includes(s.act)) mark(s, "skipped", s.sec === "machine" && /^(set|switch|pause)$/.test(s.act) ? "setting what a machine makes isn't mapped yet (no game with a machine seen so far): do it in the game"
          : `the bot doesn't know “${s.act || "?"}” for ${secName(s.sec).toLowerCase()}`);
        else if (!roleHas(s.sec)) mark(s, "skipped", `a teammate's bot does this part (${teamWho(s.sec) ? teamWho(s.sec) + ", " : ""}this bot's role: ${ROLES[mem.role][0]})`);
        else if (only && !s.must) mark(s, "skipped", plan.rescue === true ? "cash is short today: only the must-do steps" : "the plan's own checks didn't all pass: only the must-do steps");
      }
    }
    const left = steps.filter(s => s.state === "skipped" && /^a teammate's bot/.test(s.why || "") && !(mem.team && (teamWho(s.sec) || !mem.teamLead)));   // say it loudly: with no teammate on those parts, nothing gets bought
    if (left.length) BOT.warn = `Day ${day}: role “${ROLES[mem.role][0]}” left ${left.length} steps (${[...new Set(left.map(s => secName(s.sec)))].join(", ")}) to teammates' bots. If no teammate runs them, set Role to Everything.`;
    log(`Bot: ${BOT.dry ? "practice, " : ""}day ${day}${rec.pass > 1 ? ` (pass ${rec.pass})` : ""}, ${steps.filter(s => !s.state).length} steps from ${plan.from === "pasted" ? "a pasted plan" : "the calculator"}.`);
    const todo = run.stale ? [] : steps.filter(s => !s.state), isDone = id => rec.done.has(id) || steps.some(x => x.id === id && x.state === "done");
    for (let i = 0; i < todo.length;) {
      let j = i; while (j < todo.length && todo[j].sec === todo[i].sec && todo[j].slot === todo[i].slot) j++;
      const part = todo[i].sec, all = todo.slice(i, j); i = j;
      if (!live(day)) break;
      if (all[0].slot === "later" && Date.now() - rec.t0 > run.limit*0.8) { all.forEach(s => mark(s, "skipped", "no time left today for the later steps", false)); continue; }
      const list = all.filter(s => {
        const wait = s.deps.filter(d => steps.some(x => x.id === d) && !isDone(d)); if (!wait.length) return true;
        const dead = wait.filter(d => rec.tried.has(d) || steps.some(x => x.id === d && x.final && x.state !== "done"));
        const nm = ids => ids.map(d => { const x = steps.find(x => x.id === d); return x ? `“${stepText(x)}”` : d; }).join(", ");
        mark(s, "skipped", dead.length ? `needs ${nm(dead)}, which didn't go through` : `waits for ${nm(wait)}`, !!dead.length); return false;
      });
      if (!list.length) continue;
      BOT.say = `Day ${day}: ${secName(part).toLowerCase()}…`; paint();
      const Y = dash(), before = {cash: Y.cash, od: Y.odUsed}, x = CUR = aprStart(run, part);
      try { await RUN[part](run, list); }
      catch (e) { for (const s of list) if (s.state === "running") { s.unsure = true; mark(s, "failed", e.message); } oops(run); }
      finally { CUR = null; }
      const why = !BOT.on || stopped ? "the bot was stopped" : today() !== day ? "the day ended first" : "the section stopped after an error";
      for (const s of list) if (!s.state || s.state === "running") mark(s, "skipped", why, false);
      if (aprEnd(x, list)) aprQueue(() => aprAfter(run, x));
      if (BUY[part] && !BOT.dry) (run.vf = run.vf || []).push({part, before});
    }
    if (!run.stale && !fast && live(day)) {
      botSay(`Day ${day}: shipping B2B orders…`);
      const x = CUR = aprStart(run, "ship");
      try { await autoShip(run, rec); } catch (e) { let f = 0; for (const s of run.steps) if (s.state === "running") { s.unsure = true; mark(s, "failed", e.message); f++; } if (f) oops(run); run.notes.push("Shipping: " + e.message); log("Bot shipping: " + e.message); }
      finally { CUR = null; }
      if (aprEnd(x, run.steps.filter(s => s.auto))) aprQueue(() => aprAfter(run, x));
    }
    run.out = Date.now() - run.t0;
    if (!fast && APRQ.busy) { botSay(`Day ${day}: orders out in ${sec(run.out)}, approving the requests…`); await APRQ.p; }
    if (!run.stale && !fast) { await quiet(() => aprSweep(run), "Approvals"); await quiet(() => aprCheck(run), "Approvals"); }
    if (run.vf) { const end = Date.now() + 1500; for (const v of run.vf) await verify(run, v.part, v.before, end); }
    for (const s of steps) {
      if (!s.state) mark(s, "skipped", run.stale ? "waiting for a plan that matches the game" : today() !== day ? "the day ended first" : "the bot was stopped", false);
      if (s.final) { if (s.state === "done") rec.done.add(s.id); if (s.state === "done" || s.state === "failed") rec.tried.add(s.id); else rec.skipped.add(s.id); }
    }
    rec.spent = run.spent; rec.waitFresh = !!run.stale; run.took = Date.now() - run.t0;
    rec.complete = !fast && !run.stale && (live(day) || today() !== day);
    if (!run.stale && !BOT.dry) postCheck(run);
    if (!run.stale) rec.stale = 0;
    else if (Date.now() - rec.staleAt > 3000 && (rec.staleAt = Date.now()) && ++rec.stale >= 3) botStop(`Stopped: 3 plans in a row didn't match the game (${run.stale}). Check the calculator, then press Start.`, true, "plans don't match the game");
    const k = steps.filter(s => s.why !== "done earlier today" && s.why !== "tried earlier today").reduce((a, s) => (a[s.state] = (a[s.state] || 0) + 1, a), {}), ran = steps.some(s => s.final || s.state === "checking");
    const sum = run.stale ? `Day ${day}: the plan doesn't match the game (${run.stale}). ${plan.from === "pasted" ? "Paste a fresh plan." : "Waiting for a fresh plan from the calculator…"}`
      : fast ? `Day ${day}: ${fast === "stock" ? "store stock" : "B2B deals"} out in ${sec(run.out)} (${[k.checking && `${k.checking} sent, being checked`, `${k.done || 0} done`, `${k.skipped || 0} skipped`, `${k.failed || 0} failed`].filter(Boolean).join(", ")}). The rest of the plan next…`
      : `Day ${day} ${rec.complete ? "done" : "stopped"}: orders out in ${sec(run.out)}, all done in ${sec(run.took)}${run.took > run.limit ? ` (over the ${sec(run.limit)} target)` : ""}: ${k.done || 0} done, ${k.skipped || 0} skipped, ${k.failed || 0} failed.${topWhy(steps)}`;
    if (mem.team && !BOT.dry && !run.stale && !fast) teamHi(day, {done: k.done || 0, skipped: k.skipped || 0, failed: k.failed || 0, why: topWhy(steps).replace(/^ Skipped mostly because: /, "").replace(/\.$/, "")});
    if (!BOT.dry && !run.stale && ran && !fast) toCalc({ff: "runEnd", day, done: k.done || 0, skip: k.skipped || 0, fail: k.failed || 0, sec: Math.round(run.took/100)/10, out: Math.round(run.out/100)/10, approved: Object.values(run.apr || {}).reduce((a, b) => a + b, 0)});
    if (ran || run.stale || rec.pass === 1) { log("Bot: " + sum); if (BOT.on) BOT.say = sum + (rec.complete ? ` Waiting for day ${day + 1}…` : ""); }
    if (!BOT.dry) botSave(); paint();
  };

  const topWhy = steps => {   // so a day of skips says why in the log, not only how many
    const c = {}; for (const s of steps) if (s.state === "skipped" && s.why && !/earlier today$/.test(s.why)) { const w = s.why.replace(/\d[\d,.]*/g, "#"); c[w] = c[w] || [0, s.why]; c[w][0]++; }
    const t = Object.values(c).sort((a, b) => b[0] - a[0])[0]; return t ? ` Skipped mostly because: ${t[1]} (${t[0]}).` : "";
  };
  const botPrep = async day => {
    BOT.prepping = true;
    const p = BOT.plans[day] || Object.values(BOT.plans).sort((a, b) => b.day - a.day)[0], parts = new Set(p ? p.steps.map(s => s.sec) : SECTIONS.map(x => x[0]));
    const go = () => BOT.on && !stopped && !BOT.cut && today() === day, jobs = [];
    for (const part of ["rent_shop", "rent_wh"]) if (parts.has(part)) jobs.push(async () => {
      const K = SPACE[part], rows = locs(await pageAt(K.menu));
      if (p && p.day === day) for (const s of p.steps.filter(s => s.sec === part)) { const r = locOf(rows, s.where); if (go() && r && s.qty != null && Math.ceil(s.qty/(s.qtyStep || K.unit))*(s.qtyStep || K.unit) !== r.area) await formAt(r.link); }
    });
    for (const part of ["buy_raw", "buy_store", "buy_wh_goods"]) if (parts.has(part)) jobs.push(async () => { for (const v of await vendorsOf(part)) if (go()) await formAt(v.url); });
    if (parts.has("marketing") && $id("MENU2_retail_media")) jobs.push(async () => { for (const a of blocks(await pageAt("MENU2_retail_media"), u => /cmd=INVEST_MKT/i.test(u), u => u)) if (go()) await formAt(a.url); });
    const prime = quiet(() => aprPrime(day, parts), "Approvals");
    for (const j of jobs) { if (!go()) break; botSay(`Day ${day}: reading the game's order screens…`); await quiet(j, "Bot prep"); }
    await prime; checkExpect(); BOT.prepDay = day; BOT.prepping = false; paint();
  };
  const botSay = m => { if (BOT.say !== m) { BOT.say = m; if (/^Waiting for the calculator plan for day \d+\. /.test(m)) log("Bot: " + m); paint(); } };
  const canRun = s => !!RUN[s.sec] && !!ACTS[s.sec] && ACTS[s.sec].includes(s.act);
  const ask = () => { if (link.state === "linked" && Date.now() - BOT.askAt > 5000) { BOT.askAt = Date.now(); toCalc({ff: "getPlan"}); } };
  const botLoop = async () => {
    let readyDay = 0, readyAt = 0, prep = null, oldAt = 0;
    while (BOT.on && !stopped) {
      const day = today(), rec = BOT.days[dayKey(day)]; let p = BOT.plans[day];
      if (!ready || !day) { botSay("Waiting for the first read of the game…"); await sleep(250); continue; }
      if (p && p.from !== "pasted" && !BOT.dry && lap.day === day && lap.offers && p.got > lap.offers && !(rec && rec.fast)
        && p.steps.some(s => s.sec === "b2b" && s.act !== "ship" && canRun(s) && !(rec && rec.tried.has(s.id)))) {
        (BOT.days[dayKey(day)] = rec || newRec()).fast = true; BOT.busy = true; paint();
        try { await botDay(day, p, true); } catch (e) { botSay("Problem: " + e.message); log("Bot: " + e.message); } finally { BOT.busy = false; }
        paint(); continue;
      }
      if (p && p.from !== "pasted" && !BOT.dry && dayRead !== day && lap.day === day && lap.sales && p.got > lap.sales && !(rec && rec.early)   // store stock goes out once sales and stock are read, not after the whole day's read (user, 2026-12-08)
        && p.steps.some(s => s.sec === "buy_store" && canRun(s) && !(rec && rec.tried.has(s.id)))) {
        (BOT.days[dayKey(day)] = rec || newRec()).early = true; BOT.busy = true; paint();
        try { await botDay(day, p, "stock"); } catch (e) { botSay("Problem: " + e.message); log("Bot: " + e.message); } finally { BOT.busy = false; }
        paint(); continue;
      }
      if (rec && rec.complete) {
        const fresh = p && ((p.got > rec.at && p.steps.some(s => canRun(s) && !rec.tried.has(s.id) && (!rec.skipped.has(s.id) || Date.now() - rec.at > 15000))) || rec.whSig !== whSig());
        if (!fresh) { await sleep(250); continue; }
      }
      if (rec && rec.waitFresh && !(p && p.got > rec.at)) { ask(); await sleep(250); continue; }
      if (BOT.prepDay !== day && !prep) { BOT.cut = false; prep = botPrep(day).finally(() => { prep = null; }); }
      if (dayRead !== day || (salesWait && salesWait.day === day && Date.now() - dayAt < 8000)) { if (!BOT.prepping) botSay(`Day ${day}: waiting for the day's data…`); await sleep(150); continue; }
      if (readyDay !== day) { readyDay = day; readyAt = Date.now(); }
      const since = lap.day === day ? Math.max(lap.full || 0, lap.sales || 0, lap.read || 0) : 0, waited = Date.now() - readyAt;
      if (!p && mem.team && !mem.teamLead && Date.now() - TEAM.at > 5000) { const d = await teamGet(); if (d && d.plan && +d.plan.day === day && d.planBy !== botId()) { const bad = takePlan(d.plan, "team"); if (bad) log("Bot: team plan: " + bad); continue; } }
      if (!p || (p.from !== "pasted" && p.got < since && waited < 8000)) {
        if (mem.team && !mem.teamLead && !TEAM.err) { botSay(`Waiting for the leader's plan for day ${day} on the team note.`); await sleep(150); continue; }   // the note can't be reached: this bot's own calculator plans instead
        if (waited > 3000) ask();
        if (!BOT.prepping || waited >= 8000) { const why = link.state === "linked" ? waited < 30000 ? "" : `the calculator is linked but sent no plan for today: ${link.via === "frame" ? "show it (bottom left)" : "open its tab"} to see why` : waited < 8000 && !link.locked ? "" : calcWhy();
          botSay(`Waiting for the calculator plan for day ${day}.${why ? " " + why[0].toUpperCase() + why.slice(1) + "." : ""}`); }
        await sleep(150); continue;
      }
      const maxAge = (num((p.limits || {}).maxPlanAgeSec) ?? 90)*1000;
      if (p.from !== "pasted" && link.state === "linked" && Date.now() - p.got > maxAge && (oldAt = oldAt || Date.now()) > Date.now() - 6000) {
        ask(); botSay(`Day ${day}: the plan is over ${Math.round(maxAge/1000)} s old: asking the calculator for a fresh one…`); await sleep(150); continue;
      }
      oldAt = 0; BOT.cut = true; if (prep) await prep;
      if (!BOT.on || stopped || today() !== day) continue;
      if (BOT.plans[day] && BOT.plans[day].got > p.got) p = BOT.plans[day];
      BOT.busy = true; paint();
      try { await botDay(day, p); } catch (e) { botSay("Problem: " + e.message); log("Bot: " + e.message); } finally { BOT.busy = false; }
      paint();
    }
  };
  const spin = () => { BOT.loop = botLoop().catch(e => botStop("Problem: " + e.message, false, e.message)).finally(() => { BOT.loop = null; if (BOT.on && !stopped) spin(); else paint(); }); };
  const botStart = click => {
    if (BOT.on || stopped) return;
    Object.assign(BOT, {on: true, fails: 0, cut: false, prepDay: 0, startAt: Date.now(), note: "", say: "Starting…", askAt: 0}); log(BOT.dry ? "Bot on, practice: nothing is sent." : "Bot on."); paint();
    if (ready && $id("MENU2_B2Bincm")) quiet(readOffers, "B2B offers").then(deliver);
    if (mem.team && !BOT.dry) teamHi(today() || 0);
    if (link.state === "linked") toCalc({ff: "botHello", v: 1});
    else if (link.win && calcWin() === link.win) hello();
    else if ((BOT.plans[today()] || {}).from !== "pasted" && linkCalc(!!click) && link.via === "tab") BOT.note = "Opened the calculator in its own tab: unlock it there if it asks. Its plan comes back here.";
    if (!BOT.loop) spin();
  };
  const botCheck = async () => {
    if (BOT.on || BOT.checking) return;
    BOT.checking = true; BOT.check = []; paint();
    const row = (name, ok, detail) => { BOT.check.push({name, ok, detail}); paint(); };
    const tryRow = async (name, job) => { try { row(name, true, await job()); } catch (e) { row(name, false, e.message); } };
    try {
      await tryRow("Day and cash", async () => { const X = dash(); if (!X.day) throw new Error("can't read the day: show the dashboard"); if (X.cash == null) throw new Error("can't read Cash in Bank: show the dashboard"); return `day ${X.day}/${X.maxDay || "?"}, cash ${n(X.cash)}`; });
      for (const part of ["rent_shop", "rent_wh"]) await tryRow(secName(part), async () => {
        const K = SPACE[part], rows = locs(await pageAt(K.menu, true)).filter(r => r.name);
        if (!rows.length) throw new Error("no locations with a rent link on the page");
        const lost = rows.filter(r => r.rented && !r.known); if (lost.length) throw new Error(`can't read the current area of ${lost.map(r => r.name).join(", ")}`);
        const had = rows.filter(r => r.area > 0).map(r => `${r.name} ${n(r.area)} m²`).join(", ");
        const r = rows.find(r => r.area > 0) || rows[0], F = await formAt(r.link, true), tk = "terms" + r.ac;
        if (!F.f.has("rent" + r.ac)) throw new Error(`the ${r.name} form has no rent${r.ac} box`);
        return `${rows.length} locations${had ? ` (rented: ${had})` : ""}, ${r.name} form ready${F.f.opts[tk] ? ` (terms ${F.f.opts[tk].map(o => o.v).join(" / ")} days)` : ""}`;
      });
      for (const part of ["buy_raw", "buy_store", "buy_wh_goods"]) await tryRow(secName(part), async () => {
        const vs = await vendorsOf(part); if (!vs.length) throw new Error("no order link on the vendor page");
        const f = (await formAt(vs[0].url, true)).f, dk = destOf(f), ps = Object.keys(f.opts).filter(k => /^P\d+$/i.test(k)), sizes = ps.length ? tiersOf(f, ps[0]).map(t => t.q) : [];
        if (!dk) throw new Error("the order form has no destination list");
        if (!sizes.length) throw new Error("no products with order sizes on the order form");
        return `${vs.length} vendor${vs.length > 1 ? "s" : ""}, ${ps.length} products, ${f.opts[dk].filter(o => o.v !== "").length} destinations (${f.opts[dk].filter(o => o.v !== "").map(o => placeOf(o.t).replace(/\s+(retail|warehouse)$/i, "")).join(", ")}), sizes ${n(Math.min(...sizes))} to ${n(Math.max(...sizes))}`;
      });
      await tryRow("Marketing", async () => {
        if (!$id("MENU2_retail_media") && $id("MENU2_MODE_TRANSACTION_MKT")) {   // Mode 14: the marketing wizard
          const w = linksIn(dom(await pageAt("MENU2_MODE_TRANSACTION_MKT", true)), u => /cmd=marketingInvest/i.test(u) && !/VIEW_MKTRPT/i.test(u))[0]; if (!w) throw new Error("no Invest in Retail Market link");
          const cs = [...dom(await get(w.url)).querySelectorAll("[data-action^='marketing']")].map(tx); if (!cs.length) throw new Error("no media on the marketing screen");
          return `${cs.join(", ")} (Mode 14 marketing screen)`;
        }
        const ags = blocks(await pageAt("MENU2_retail_media", true), u => /cmd=INVEST_MKT/i.test(u), u => u); if (!ags.length) throw new Error("no Set Marketing Expense link");
        const boxes = (await formAt(ags[0].url, true)).f.fields.map(x => x[0]).filter(k => /^invest\d+$/i.test(k));
        if (!boxes.length) throw new Error("no store boxes on the marketing form");
        return `${ags.length} media agenc${ags.length > 1 ? "ies" : "y"}, ${boxes.length} store boxes`;
      });
      await tryRow("B2B deals", async () => { const c = offerCards(dom(await page("MENU2_B2Bincm"))).length; return `${c} offer${c === 1 ? "" : "s"} on the list`; });
      await tryRow("B2B sales orders", async () => {
        if (!$id("MENU2_B2Bsoxx")) throw new Error("no B2B Sales Order menu in this game");
        await readOrders(false); const os = Object.values(BIDS.rows).map(fin).filter(r => r.so), won = os.filter(r => r.result === "won"), go = won.filter(r => r.allocUrl);
        return `${os.length} orders kept (${won.length} won, ${go.length} to ship), every team's bids read${BIDS.team ? `, our team is ${BIDS.team}` : ""}${BIDS.full ? "" : "; the older pages are read between days"}`;
      });
      await tryRow("Machines", async () => {
        if (!$id("MENU2_PRDbuymach")) throw new Error("no Buy Machine menu in this game");
        const ts = machineTypes(await pageAt("MENU2_PRDbuymach", true)); if (!ts.length) throw new Error("no machines with a buy link on the Buy Machine page");
        const f = (await formAt(ts[0].url, true)).f, lk = lcKey(f); if (!lk) throw new Error("the buy form has no warehouse list");
        return `${ts.map(t => `${t.name} ${n(t.price)} (${n(t.cap)}/day, ${n(t.m2)} m²)`).join(", ")}; buy form ready (${f.opts[lk].filter(o => o.v !== "").map(o => o.t).join(", ")})`;
      });
      await tryRow("E-commerce", async () => {
        if (!$id("MENU2_web1")) throw new Error("no Web Market menu in this game");
        const rows = await readWeb(false); if (!WEB.post) throw new Error("no + Post link on the Web Market");
        const f = (await formAt(WEB.post, true)).f; if (!Object.values(f.opts).some(os => os.some(o => /post to sell/i.test(o.t)))) throw new Error("no Post to Sell choice on the post form");
        return `${rows.length} listing${rows.length === 1 ? "" : "s"} for sale, post form ready`;
      });
      await tryRow("Approvals", async () => {
        const ids = TXM(); if (!ids.length) throw new Error("no Transactions screens in this game");
        let rows = 0, wait = 0, acts = 0, guess = 0;
        for (const id of ids) for (const r of await txRead(id)) { rows++; if (waiting(r)) { wait++; if (r.act) { acts++; if (r.act.guess) guess++; } } }
        return `${ids.length} Transactions screens, ${rows} newest rows, ${wait} waiting for approval (${acts} with a ✓${guess ? `, ${guess} with no approve script on the page` : ""})${mem.me ? `; the bot's requests are by ${mem.me}` : ""}. The check approves nothing`;
      });
      row("Prices", true, "locked: the bot never changes a selling price");
      row("Calculator", link.state === "linked", link.state === "linked" ? "linked" : CALC ? "not linked yet: Start opens it" : "not linked: open the game with Go live in the calculator");
    } finally { BOT.checking = false; BOT.checkAt = Date.now(); paint(); }
  };
  const botStop = (why, force, abort) => {
    if (!BOT.on && !force) return;
    BOT.on = false; BOT.cut = true; BOT.say = why || "Stopped."; log("Bot: " + BOT.say);
    if (abort && !BOT.dry) toCalc({ff: "abort", reason: abort, day: today()});
    paint();
  };
  const loadPaste = () => {
    const ta = root.querySelector('[data-bot="paste"]'); let p;
    try { p = JSON.parse(ta.value); } catch (e) { BOT.note = "That isn't valid JSON."; return; }
    const bad = takePlan(p, "pasted");
    BOT.note = bad || (+p.day === today() ? `Loaded the plan for day ${p.day}: it runs ${BOT.on ? "now" : "when you press Start"}.` : `Loaded the plan for day ${p.day}. The game is on day ${today() || "?"}, so it waits for its day.`);
  };
  const paneBot = () => {
    const d = today(), last = Object.values(BOT.plans).sort((a, b) => b.day - a.day || b.got - a.got)[0];
    const r = BOT.run && BOT.run.day === d ? BOT.run : null, p = r ? r.plan : BOT.plans[d] || last || null, steps = r ? r.steps : p ? p.steps : [];
    const top = `<p class="m">${esc(BOT.say || "Off. Press Start: each day it carries out the calculator's plan.")}</p>${BOT.note ? `<p class="w">${esc(BOT.note)}</p>` : ""}${BOT.warn ? `<p class="w">${esc(BOT.warn)}</p>` : ""}`
      + (BOT.check.length ? `<p style="margin-top:6px"><b>Screen check</b>${BOT.checkAt && !BOT.checking ? ` <span class="k">${esc(new Date(BOT.checkAt).toLocaleTimeString())}</span>` : ""}</p><table>${BOT.check.map(c => `<tr><td>${esc(c.name)}<div class="k">${esc(c.detail)}</div></td><td class="st ${c.ok ? "done" : "failed"}">${c.ok ? "ready" : "no"}</td></tr>`).join("")}</table>` : "");
    if (!p) return top + `<p class="m">No plan yet. ${link.state === "linked" ? "The calculator sends one after each update." : CALC ? "Start opens the calculator at the bottom left of this tab and links it (or paste a plan below)." : "Open the game with Go live in the calculator, or paste a plan below."}</p>`;
    const limit = r ? r.limit : (num((p.limits || {}).botSec) ?? (p.stage === "prep" ? 150 : 30))*1000;
    const time = !r ? "" : r.took != null ? `Day ${r.day} took ${sec(r.took)}${r.took > limit ? ` (over the ${sec(limit)} target)` : ""}.` : `Day ${r.day}: ${sec(Date.now() - r.t0)} so far.`;
    const money = k => { const cap = capOf(p, k); return `${esc(k)} ${n(Math.round((r && r.used[k]) || 0))} of ${cap == null ? "no budget" : n(Math.round(cap))}`; };
    const box = (k, ss) => `<p style="margin-top:8px"><b>${esc(secName(k))}</b> <span class="k">${[...new Set(ss.map(s => s.key).filter(Boolean))].map(money).join(" · ")}${r && r.sec[k] ? ` · ${esc(r.sec[k])}` : ""}${r && r.apr && r.apr[k] ? ` · ${r.apr[k]} approved` : ""}</span></p>
      <table>${ss.map(s => `<tr><td>${esc(stepText(s))}${s.why ? `<div class="k">${esc(s.why)}</div>` : ""}</td><td class="n">${s.cost ? n(Math.round(s.cost)) : ""}</td><td class="st ${esc(s.state || "")}">${esc(s.state || "to do")}${s.must ? " · must" : ""}${s.late ? " · late" : ""}</td></tr>`).join("")}</table>`;
    const groups = []; for (const s of steps) { const g = groups[groups.length - 1]; if (g && g.k === s.sec) g.ss.push(s); else groups.push({k: s.sec, ss: [s]}); }
    return top + `<p><b>Plan for day ${n(p.day)}</b>${p.stage === "prep" ? " · prep stage" : ""}${p.day !== d ? ` <span class="w">(the game is on day ${n(d)})</span>` : ""} <span class="k">${p.from === "pasted" ? "pasted" : "from the calculator"} ${esc(new Date(p.got).toLocaleTimeString())}${floorOf(p) != null ? ` · cash stays above ${n(Math.round(floorOf(p)))}` : ""}${p.rescue ? " · rescue day" : ""}</span></p>
      ${(p.warnings || []).length ? `<p class="w">${esc(p.warnings.slice(0, 2).join(" "))}</p>` : ""}${time ? `<p class="m">${esc(time)}</p>` : ""}${groups.map(g => box(g.k, g.ss)).join("")}
      ${r && r.notes.length ? `<ul>${r.notes.slice(-6).map(x => `<li class="k">${esc(x)}</li>`).join("")}</ul>` : ""}`;
  };
  const n = v => v == null || isNaN(v) ? "–" : Number(v).toLocaleString();
  const none = '<p class="m">Nothing read yet. Wait for the first read, or press Read now.</p>';
  const paneToday = () => !D ? none : `<table>
      <tr><td>Day</td><td class="n">${n(D.day)}${D.maxDay ? " / " + n(D.maxDay) : ""}</td></tr>
      ${D.maxDay ? `<tr><td>Days left</td><td class="n">${n(D.maxDay - D.day)}</td></tr>` : ""}
      <tr><td>Cash in bank</td><td class="n">${n(D.cash)}</td></tr>
      <tr><td>Overdraft used</td><td class="n">${n(D.odUsed)}</td></tr>
      <tr><td>Delinquent payouts</td><td class="n">${n(D.delinq)}</td></tr>
      <tr><td>Stores · warehouses</td><td class="n">${(D.stores || []).length} · ${(D.warehouses || []).length}</td></tr></table>
      <p class="k">The full plan for today is on the FF calculator.</p>`;
  const paneStores = () => !D || !(D.stores || []).length ? none : D.stores.map(st => {
      const pc = st.area ? Math.round(100 * st.used / st.area) : null;
      return `<p><b>${esc(st.name)}</b> <span class="k">${pc == null ? "" : pc + "% full · " + n(st.used) + " / " + n(st.area)}</span></p>
        ${pc == null ? "" : `<div class="bar"><i class="${pc >= 90 ? "hi" : ""}" style="width:${Math.min(100, pc)}%"></i></div>`}
        <table><tr><th>Item</th><th class="n">Price</th><th class="n">Qty</th></tr>${(st.items || []).map(it => `<tr><td>${esc(it.name)}</td><td class="n">${n(it.price)}</td><td class="n">${n(it.qty)}</td></tr>`).join("")}</table>`;
    }).join("");
  const paneStock = () => !D || !(D.warehouses || []).length ? none : D.warehouses.map(w =>
      `<p><b>${esc(w.name)}</b> <span class="k">${n(w.machines)} machines</span></p>
      <table><tr><th>Item</th><th class="n">Qty</th></tr>${(w.items || []).map(it => `<tr><td>${esc(it.name)}</td><td class="n">${n(it.qty)}</td></tr>`).join("")}</table>`).join("");
  const paneChecks = () => {
    if (!D) return none;
    const c = [];
    if (D.delinq > 0) c.push(`Delinquent payouts: <b>${n(D.delinq)}</b>. These cost you; pay them first.`);
    if (D.odUsed > 0) c.push(`Overdraft in use: <b>${n(D.odUsed)}</b>.`);
    for (const st of D.stores || []) {
      const pc = st.area ? Math.round(100 * st.used / st.area) : 0;
      if (pc >= 90) c.push(`<b>${esc(st.name)}</b> is ${pc}% full.`);
      for (const it of st.items || []) if (it.qty === 0) c.push(`<b>${esc(st.name)}</b> is out of ${esc(it.name)}.`);
    }
    if (D.maxDay && D.maxDay - D.day <= 5) c.push(`Only ${n(D.maxDay - D.day)} days left.`);
    return (c.length ? `<ul>${c.map(x => `<li>${x}</li>`).join("")}</ul>` : '<p class="ok">Nothing flagged right now.</p>') + '<p class="k">Quick checks only. The FF calculator has the full plan.</p>';
  };
  let drag = null;
  root.addEventListener("pointerdown", e => {
    const h = e.target.closest(".h"); if (!h || e.target.closest("button")) return;
    const r = host.getBoundingClientRect(); drag = {dx: e.clientX - r.left, dy: e.clientY - r.top};
    try { h.setPointerCapture(e.pointerId); } catch (_) {} e.preventDefault();
  });
  root.addEventListener("pointermove", e => { if (drag) place(e.clientX - drag.dx, e.clientY - drag.dy); });
  const endDrag = () => { if (drag) { drag = null; keep(); } };
  root.addEventListener("pointerup", endDrag); root.addEventListener("pointercancel", endDrag);
  const onKey = e => {
    if (e.key === "Escape" && BOT.on) { botStop("Stopped with Esc."); return; } if (e.altKey && !e.ctrlKey && !e.metaKey && (e.code === "KeyF")) { e.preventDefault(); hidden = !hidden; paint(); } };
  document.addEventListener("keydown", onKey, true);
  let shape = "";
  function paint(){
    if (!host) return;
    const ok = link.state === "linked", day = esc((D && D.day) || seenDay || "…");
    if (shape !== (mini ? "mini" : "box")) {
      shape = mini ? "mini" : "box";
      root.innerHTML = CSS + (mini ? `<button class="pill" data-a="max"></button>` : `<div class="b"><div class="h"><b data-f="title"></b><button class="x" data-a="min" title="Minimise (Alt+F hides)">–</button><button class="x" data-a="stop" title="Stop reading">×</button></div>
      <div class="tabs" role="tablist">${TABS.map(([k, n]) => `<button role="tab" data-tab="${k}">${n}</button>`).join("")}</div><div class="heads" role="alert" data-f="heads"></div>
      <div class="pane" data-t="live"><p data-f="link"></p><p class="m" data-f="speed"></p><p class="m" data-f="info"></p><p class="w" data-f="stale"></p></div>
      <div class="stopbar" data-f="stopbar"></div>
      <div class="pane" data-t="today" data-f="today"></div><div class="pane" data-t="deals" data-f="deals"></div><div class="pane" data-t="bids" data-f="bids"></div><div class="pane" data-t="stores" data-f="stores"></div><div class="pane" data-t="stock" data-f="stock"></div><div class="pane" data-t="checks" data-f="checks"></div>
      <div class="pane" data-t="bot"><button class="a big go" data-bot="go" data-f="botgo"></button>
      <div class="r"><button class="a" data-bot="check" data-f="botcheck">Check the screens</button><button class="a" data-bot="report">Copy report</button><label class="k"><input type="checkbox" data-bot="dry" data-f="botdry"> Practice: do everything but send</label></div><div class="r"><label class="k"><input type="checkbox" data-bot="auto" data-f="botauto"> Run by itself: start now and every time the game opens (this computer)</label></div>
      <div class="r"><label class="k">Role <select data-bot="role" data-f="botrole">${Object.entries(ROLES).map(([k, r]) => `<option value="${k}">${r[0]}</option>`).join("")}</select></label></div>
      <div class="r"><label class="k">Team code <input data-bot="team" data-f="botteam" placeholder="paste the leader's code" style="width:11em"></label><button class="a" data-bot="teamnew">New code (I lead)</button></div><p class="k" data-f="team"></p>
      <div class="r"><label class="k"><input type="checkbox" data-bot="snap" data-f="botsnap"> <span data-f="snaptext">Take fixed-price B2B deals the moment a day starts, from 4/10 of the game</span></label></div>
      <details><summary class="k">Marketing by age <span data-f="mksum"></span></summary>
      <div class="r"><label class="k">Mode <select data-bot="mkmode" data-f="botmkmode"><option value="">off — use the calculator</option><option value="10">10% steps</option><option value="5">5% steps (spends double)</option></select></label> <label class="k">multiplier <input data-bot="mkmul" data-f="botmkmul" inputmode="decimal" placeholder="1" style="width:3.2em"></label></div>
      <div data-f="mkpop"></div>
      <p class="k">Type each city's population (elderly / adult / kids). The bot splits that city's marketing across Media A (elderly), B (adult), C (kids) by those shares, in whole steps of the game's own increment. 5% mode spends double 10% mode; the multiplier scales both.</p></details>
      <details><summary class="k">Warehouse space: <span data-f="whsum">the calculator decides</span></summary><div class="r"><select data-wh="city" data-f="whcity" aria-label="Warehouse"></select>
      <input type="number" min="500" step="500" data-wh="m2" placeholder="m²" aria-label="Square metres" style="width:7em"><select data-wh="term" aria-label="Contract"><option value="">its contract now</option><option value="1">1-day contract</option><option value="7">7-day contract</option><option value="30">30-day contract</option></select>
      <button class="a" data-wh="set">Set</button></div><div data-f="whlist"></div><p class="k">The bot keeps that warehouse at this size every day: it rents more, or gives space back (never all of it), in place of the calculator's warehouse steps.</p></details>
      <div role="status" data-f="bot"></div>
      <details><summary class="k">Paste a plan (for testing)</summary><textarea data-bot="paste" spellcheck="false" placeholder="{&quot;ff&quot;:&quot;plan&quot;,&quot;v&quot;:1,&quot;day&quot;:1,&quot;reserve&quot;:0,&quot;budgets&quot;:{&quot;marketing&quot;:5000},&quot;steps&quot;:[{&quot;id&quot;:&quot;d1:mkt&quot;,&quot;section&quot;:&quot;marketing&quot;,&quot;action&quot;:&quot;set&quot;,&quot;target&quot;:&quot;Berlin&quot;,&quot;price&quot;:5000,&quot;agency&quot;:&quot;MA&quot;,&quot;cost&quot;:5000}]}"></textarea><div class="r"><button class="a" data-bot="load">Load</button></div></details></div>
      <p class="m" role="status" data-f="msg"></p>
      <div class="r"><button class="a p" data-a="copy">Copy data</button><button class="a" data-a="read">Read now</button><button class="a" data-a="setup">Update setup</button></div></div>`);
    }
    host.style.display = hidden ? "none" : "";
    const put = (f, html) => { const el = root.querySelector(f); if (el && el.__h !== html) { el.__h = html; el.innerHTML = html; } };
    const heads = headsNow();
    if (mini) { put(".pill", `FF day ${day}${ok ? " ✓" : ""}${BOT.on ? ", bot on" : ""}${heads.length ? ", ⚠ heads-up" : ""}`); return; }
    put('[data-f="heads"]', heads.length ? `<b>Heads-up</b> <span class="k">from the calculator: cancel it in the game if you want, the bot won't</span>${heads.map(a => `<p><span>${esc(a.text)}</span><button class="a" data-a="hush" data-id="${esc(a.id)}">Hide</button></p>`).join("")}` : "");
    put('[data-f="title"]', `FF live, day ${day}${D && D.maxDay ? " of " + esc(D.maxDay) : ""}${TAG ? " (Mode " + esc(TAG) + ")" : ""}`);
    put('[data-f="link"]', (ok ? `<span class="ok">Linked ✓</span> The calculator follows the game live${link.via === "frame" ? " (it's at the bottom left of this tab)" : ""}.`
      : link.state === "looking" ? esc(calcWhy().replace(/^./, c => c.toUpperCase())) + "…"
      : `Not linked. ${CALC ? '<button class="a" data-a="calc">Open the calculator</button> or click' : "Click"} <b>Copy data</b> and paste it in the calculator (or use <b>Go live</b> there).`)
      + (CALC && (link.via === "tab" || mem.calcTab === "you") ? ' <button class="a" data-a="calchere">Use it inside this tab</button>' : ""));
    put('[data-f="speed"]', !ready || !lap.day || lap.day !== (D && D.day) ? "" : ok && lap.sent ? `Day ${esc(lap.day)} was on the calculator ${after(lap.sent - lap.seen)}${lap.sales ? `, its sales ${after(lap.sales - lap.seen)}` : ""}.`
      : lap.read ? `Day ${esc(lap.day)}: sales read ${after(lap.read - lap.seen)}.` : "");
    put('[data-f="info"]', (D && D.at ? `Last change ${esc(new Date(D.at).toLocaleTimeString())} · ${(D.stores || []).length} stores · sales: ${esc(D.salesFrom || "not found yet")}` : "Starting…") + ` · reader ${BUILD}`);
    put('[data-f="stale"]', stale && busy !== "setup" ? `${esc(stale[0].toUpperCase() + stale.slice(1))}. The setup is read again when you stop clicking for 20 s, or now:` : "");
    for (const el of root.querySelectorAll("[data-tab]")) el.setAttribute("aria-selected", el.dataset.tab === tab);
    for (const el of root.querySelectorAll("[data-t]")) el.hidden = el.dataset.t !== tab;
    if (tab === "today") put('[data-f="today"]', paneToday());
    if (tab === "stores") put('[data-f="stores"]', paneStores());
    if (tab === "stock") put('[data-f="stock"]', paneStock());
    if (tab === "checks") put('[data-f="checks"]', paneChecks());
    if (tab === "deals" && !root.activeElement?.matches?.('input[type="number"],select')) put('[data-f="deals"]', paneDeals());
    if (tab === "bids" && !root.activeElement?.matches?.('input[type="number"],select')) put('[data-f="bids"]', paneBids());
    if (tab === "bot") put('[data-f="bot"]', paneBot());
    const bg = root.querySelector('[data-f="botgo"]'); put('[data-f="botgo"]', BOT.on ? "■ Stop the bot" : BOT.dry ? "▶ Start a practice run" : "▶ Start the bot"); bg.classList.toggle("go", !BOT.on); bg.classList.toggle("stop", BOT.on);
    const bd = root.querySelector('[data-f="botdry"]'); bd.checked = BOT.dry; bd.disabled = BOT.on || !!BOT.loop;
    const ba = root.querySelector('[data-f="botauto"]'); ba.checked = !!mem.auto; ba.disabled = BOT.dry;
    root.querySelector('[data-f="botsnap"]').checked = mem.snap !== false; root.querySelector('[data-f="botrole"]').value = ROLES[mem.role] ? mem.role : "all";
    const mkMode = mem.mkMode === "5" || mem.mkMode === "10" ? mem.mkMode : "", mkMul = +mem.mkMul > 0 ? +mem.mkMul : 1;
    root.querySelector('[data-f="botmkmode"]').value = mkMode;
    const mm = root.querySelector('[data-f="botmkmul"]'), mmv = mem.mkMul != null ? String(mem.mkMul) : ""; if (mm !== root.activeElement && mm.value !== mmv) mm.value = mmv;
    put('[data-f="mksum"]', mkMode ? `on: ${mkMode}% steps${mkMul !== 1 ? ` × ${mkMul}` : ""}` : "off");
    const mkCities = (D && D.cities || []).map(c => c.name);
    put('[data-f="mkpop"]', mkMode ? (mkCities.length ? `<table><tr><td></td><th class="k">elderly</th><th class="k">adult</th><th class="k">kids</th><th class="k">A : B : C</th></tr>${mkCities.map(c => `<tr><td class="k">${esc(c)}</td>${["e", "a", "k"].map(g => `<td><input type="number" min="0" data-pop="${esc(nm(c))}" data-age="${g}" style="width:5em" aria-label="${esc(c)} ${g}"></td>`).join("")}<td class="k n" data-ratio="${esc(nm(c))}"></td></tr>`).join("")}</table>` : '<p class="k">No cities read yet.</p>') : "");
    if (mkMode) for (const c of mkCities) { const key = nm(c), pop = (mem.mkPop || {})[key] || {};
      for (const g of ["e", "a", "k"]) { const i = root.querySelector(`[data-pop="${key}"][data-age="${g}"]`), v = pop[g] != null ? String(pop[g]) : ""; if (i && i !== root.activeElement && i.value !== v) i.value = v; }
      const r = mkRatio(pop, +mkMode), rc = root.querySelector(`[data-ratio="${key}"]`); if (rc) rc.textContent = r ? `${r.A} : ${r.B} : ${r.C}` : ""; }
    const tb = root.querySelector('[data-f="botteam"]'); if (tb !== root.activeElement && tb.value !== (mem.team || "")) tb.value = mem.team || "";
    put('[data-f="team"]', !mem.team ? "No team code: this bot plans with its own calculator. The leader presses New code and sends it to teammates; they paste it here."
      : esc(`${mem.teamLead ? "You lead: your calculator's plan goes to the team." : "Your bot runs the leader's plan."}${TEAM.err ? " Team note: " + TEAM.err + "." : ""} `) + Object.entries((TEAM.data || {}).bots || {}).sort((a, b) => b[1].at - a[1].at).map(([id, x]) =>
        `<br>${esc(`${id === botId() ? "This bot" : x.name || "A teammate"}${x.lead ? " (leader)" : ""}: ${(ROLES[x.role] || ROLES.all)[0]}, day ${x.day ?? "?"}${x.done != null ? `, ${x.done} done, ${x.skipped} skipped, ${x.failed} failed${x.why ? ". " + x.why : ""}` : ""}, ${Math.round((Date.now() - x.at)/1000)} s ago`)}`).join(""));
    put('[data-f="snaptext"]', `Take fixed-price B2B deals the moment a day starts, ${snapFrom() ? `from day ${n(snapFrom())} (4/10 of the game)` : "from 4/10 of the game"}`);
    const W = Object.entries(mem.whUser || {}), cities = whCities();
    put('[data-f="whsum"]', W.length ? esc(W.map(([k, u]) => `${k} ${n(u.m2)} m²`).join(", ")) : "the calculator decides");
    put('[data-f="whcity"]', cities.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join("") || '<option value="">no warehouse read yet</option>');
    put('[data-f="whlist"]', W.length ? `<table>${W.map(([k, u]) => `<tr><td>${esc(k)}</td><td class="n">${n(u.m2)} m²</td><td>${u.term ? esc(u.term) + "-day" : "its contract now"}</td><td><button class="a" data-wh="del" data-k="${esc(k)}">Let the calculator decide</button></td></tr>`).join("")}</table>` : "");
    const bc = root.querySelector('[data-f="botcheck"]'); bc.disabled = BOT.on || BOT.checking; put('[data-f="botcheck"]', BOT.checking ? "Checking…" : "Check the screens");
    put('[data-f="stopbar"]', BOT.on && tab !== "bot" ? `<button class="a stop" data-bot="stop">■ Stop the bot</button>` : "");
    put('[data-f="msg"]', esc(note && Date.now() - noteAt < 6000 ? note : msg));
    root.querySelector('[data-a="copy"]').disabled = !ready;
    for (const k of ["read", "setup"]) root.querySelector(`[data-a="${k}"]`).disabled = busy === "setup";
  }
  root.addEventListener("change", e => {
    if (e.target.dataset && e.target.dataset.bot === "auto") { mem.auto = !!e.target.checked; save(); log(mem.auto ? "Bot: runs by itself from now on, every time the game opens." : "Bot: starts only when you press Start."); if (mem.auto && !BOT.dry) botStart(true); paint(); return; }
    if (e.target.dataset && e.target.dataset.bot === "team") { const v = e.target.value.trim(); if (v) { mem.team = v; mem.teamLead = false; } else delete mem.team; save(); log(v ? `Bot: joined team note ${v}: runs the leader's plan.` : "Bot: left the team note."); if (v) teamGet().then(paint); paint(); return; }
    if (e.target.dataset && e.target.dataset.bot === "role") { mem.role = e.target.value; save(); log(`Bot: role ${ROLES[mem.role][0]}${mem.role === "all" ? "" : ": the other parts of the plan are left to teammates' bots"}.`); paint(); return; }
    if (e.target.dataset && e.target.dataset.bot === "snap") { mem.snap = !!e.target.checked; save(); log(mem.snap ? "Bot: takes fixed-price B2B deals the moment a day starts (from 4/10 of the game)." : "Bot: B2B deals only from the calculator's plan."); paint(); return; }
    if (e.target.dataset && e.target.dataset.bot === "mkmode") { const v = e.target.value; if (v === "5" || v === "10") mem.mkMode = v; else delete mem.mkMode; save(); log(mem.mkMode ? `Bot: marketing by age, ${mem.mkMode}% steps.` : "Bot: marketing uses the calculator's amounts."); paint(); return; }
    if (e.target.dataset && e.target.dataset.bot === "mkmul") { const v = parseFloat(e.target.value); if (v > 0) mem.mkMul = v; else delete mem.mkMul; save(); log(v > 0 ? `Bot: marketing multiplier ${v}.` : "Bot: marketing multiplier reset to 1."); paint(); return; }
    const pk = e.target.dataset && e.target.dataset.pop;
    if (pk) { const g = e.target.dataset.age, v = parseFloat(e.target.value); mem.mkPop = mem.mkPop || {}; mem.mkPop[pk] = mem.mkPop[pk] || {}; if (v >= 0) mem.mkPop[pk][g] = v; else delete mem.mkPop[pk][g]; if (!Object.keys(mem.mkPop[pk]).length) delete mem.mkPop[pk]; save(); paint(); return; }
    if (e.target.dataset && e.target.dataset.bot === "dry") { if (!BOT.on && !BOT.loop) BOT.dry = !!e.target.checked; paint(); return; }
    const bk = e.target.dataset && e.target.dataset.b2b;
    if (bk === "mode") { B2B.mode = e.target.value === "all" ? "all" : "smart"; b2bSave(); if (B2B.at) b2bCheck().catch(() => {}); paint(); return; }
    if (bk === "under") { B2B.under = Math.max(0, +e.target.value || 0); b2bSave(); paint(); return; }   // grab-all bids this many dollars under the max bid; empty = 3% under (user, 2026-12-14)
    if (bk === "margin") { B2B.margin = Math.min(3, Math.max(1, +e.target.value || 1.15)); b2bSave(); paint(); return; }
    if (bk === "bidfrom") { B2B.bidFrom = Math.max(0, +e.target.value || 0); b2bSave(); if (B2B.at) b2bCheck().catch(() => {}); paint(); return; }   // bid this much over the item's cost; $ or % by bidunit
    if (bk === "bidunit") { B2B.bidUnit = e.target.value === "usd" ? "usd" : "pct"; b2bSave(); if (B2B.at) b2bCheck().catch(() => {}); paint(); return; }
    if (bk === "bidmax") { B2B.bidMax = !!e.target.checked; b2bSave(); if (B2B.at) b2bCheck().catch(() => {}); paint(); return; }
  });
  root.addEventListener("click", async e => {
    const bb = e.target.closest("button[data-bot]");
    if (bb) { const k = bb.dataset.bot; if (k === "go") { if (BOT.on) botStop("Stopped."); else botStart(true); } if (k === "stop") botStop("Stopped."); if (k === "load") loadPaste(); if (k === "check") botCheck().catch(e => log("Bot check: " + e.message));
      if (k === "teamnew") { try { const id = await teamNew(); log(`Bot: new team code ${id}: send it to teammates; this bot leads.`); if (BOT.on) teamHi(today() || 0); } catch (err) { note = "Couldn't make a team code: " + err.message; noteAt = Date.now(); } }
      if (k === "report") { const okc = await copyText(ffReport()); note = okc ? "Copied the report: paste it in the FF project chat." : "Couldn't copy here. On a computer, type copy(__ff.report()) in the Console."; noteAt = Date.now(); }
      paint(); return; }
    const wb = e.target.closest("button[data-wh]");
    if (wb) {
      const W = mem.whUser = mem.whUser || {};
      if (wb.dataset.wh === "del") { delete W[wb.dataset.k]; log(`Bot: the calculator decides the ${wb.dataset.k} warehouse space again.`); }
      else {
        const box = k => root.querySelector(`[data-wh="${k}"]`), city = box("city").value, m2 = Math.ceil((+box("m2").value || 0)/500)*500, term = box("term").value;
        if (!city || !(m2 > 0)) { note = !city ? "No warehouse to pick yet: the bot reads them first." : "Type the warehouse size in m² (steps of 500)."; noteAt = Date.now(); paint(); return; }
        W[city] = {m2, term}; log(`Bot: keeps the ${city} warehouse at ${n(m2)} m²${term ? `, ${term}-day contract` : ""}, from the next pass (you set it).`);
      }
      if (!Object.keys(W).length) delete mem.whUser;
      save(); deliver(); paint(); return;
    }
    if (e.target.closest('button[data-b2b="demon"]')) { B2B.mode = B2B.mode === "all" ? "smart" : "all"; b2bSave(); log(B2B.mode === "all" ? "Bot: demon grab-all on: takes every B2B deal and bids on every bid offer from day 1." : "Bot: smart B2B again."); if (B2B.at) b2bCheck().catch(() => {}); paint(); return; }
    if (e.target.closest('button[data-b2b="check"]')) { b2bCheck().catch(err => { B2B.err = "Couldn't read the offers: " + err.message; paint(); }); return; }
    const a = e.target.closest("[data-a],[data-tab]"); if (!a) return;
    const k = a.dataset.a, tell = m => { note = m; noteAt = Date.now(); paint(); };
    if (a.dataset.tab) { tab = a.dataset.tab; keep(); paint(); return; }
    if (k === "min" || k === "max") { mini = k === "min"; paint(); return; }
    if (k === "hush") { mem.hushed = [...new Set([...(mem.hushed || []), a.dataset.id])].slice(-60); save(); paint(); return; }
    if (k === "stop") { stop(); log("Stopped. Paste the reader again to restart."); return; }
    if (k === "read") { wantFull = true; tell("Reading everything again…"); return; }
    if (k === "setup") { wantSetup = "asked"; tell("The game setup is read next…"); return; }
    if (k === "calc") { linkCalc(true); paint(); return; }
    if (k === "calchere") { mem.calcTab = 0; save(); log("The calculator opens inside this tab again."); embedCalc(); paint(); return; }
    if (k === "copy" && D) tell(await copyText(JSON.stringify(D)) ? "Copied. Paste it into the FF calculator." : "Couldn't copy here. Use Go live in the calculator instead, or on a computer type copy(__ffdata) in the Console.");
  });
  const copyText = async text => {
    try { await navigator.clipboard.writeText(text); return true; } catch (err) {}
    const ta = document.createElement("textarea"); ta.value = text; ta.readOnly = true; ta.style.cssText = "position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;font-size:16px"; document.body.appendChild(ta);
    ta.focus(); ta.select(); try { ta.setSelectionRange(0, text.length); } catch (_) {}
    let ok = false; try { ok = document.execCommand("copy"); } catch (_) {} ta.remove(); return ok;
  };
  const ffReport = () => {
    const t = x => x ? new Date(x).toLocaleTimeString() : "no", r = BOT.run, cnt = k => r.steps.filter(s => s.state === k).length;
    return [`FF report · reader ${BUILD} · Mode ${TAG || "?"} · ${new Date().toString()}`,
      `Page: ${location.host}${location.pathname} · ${document.visibilityState} · day ${today() || "?"}${D && D.maxDay ? "/" + D.maxDay : ""} · first read ${ready ? "done" : "not done yet"}`,
      `Calculator: ${link.state}${link.via ? " via " + link.via : ""}${link.locked ? ", locked" : ""}, last answer ${t(link.ackAt)}${CB.frame ? `, in this tab: loaded ${t(CB.loadAt)}, heard ${t(CB.heard)}` : ""}${wantTab() ? ", own tab preferred" : ""}${CALC ? "" : ", no calculator address"}`,
      `Bot: ${BOT.on ? "on" : "off"}${BOT.dry ? " (practice)" : ""}${mem.auto ? ", runs by itself" : ""} · ${BOT.say || "-"}${BOT.note ? " · " + BOT.note : ""}${BOT.warn ? " · " + BOT.warn : ""}`,
      `Plans: ${Object.values(BOT.plans).sort((a, b) => a.day - b.day || a.got - b.got).slice(-5).map(p => `day ${p.day} ${p.from} ${t(p.got)} (${(p.steps || []).length} steps)`).join(", ") || "none"}`,
      `Approvals: day ${APR.day || "-"}, ${APR.n || 0} approved${APR.wait && Object.keys(APR.wait).length ? `, ${Object.keys(APR.wait).length} to check` : ""}, requests by ${mem.me || "?"}${mem.aprMap ? ", learned " + Object.entries(mem.aprMap).map(([k, v]) => `${k}: ${v.map(txName).join("+") || "none"}`).join("; ") : ""}`,
      r ? `Last run: day ${r.day}${r.took != null ? ", took " + sec(r.took) : ", running"}: ${cnt("done")} done, ${cnt("skipped")} skipped, ${cnt("failed")} failed${r.steps.filter(s => s.state === "failed").map(s => ` · ${s.id}: ${s.why}`).join("")}` : "Last run: none",
      "", "Log:", ...LOG.slice(-150).map(([at, m, x]) => `${new Date(at).toLocaleString()}${m ? " [" + m + "]" : ""} ${x}`)].join("\n");
  };

  const touched = () => { lastInput = Date.now(); };
  const EVENTS = ["keydown", "mousedown", "wheel", "touchstart"];
  EVENTS.forEach(t => document.addEventListener(t, touched, true));
  const run = async job => {
    if (stopped) return; busy = busy || "yes"; paint();
    try { await job(); } catch (e) { msg = "Problem: " + e.message; log(msg); }
    busy = ""; paint();
  };
  async function next(){
    if (newGame) { newGame = false; mem = Object.fromEntries(["gapFloors", "auto", "calcTab", "snap", "role", "team", "teamLead", "botId", "mkMul", "mkMode", "mkPop"].filter(k => mem[k] != null).map(k => [k, mem[k]])); save();
      D = null; ready = false; dayRead = 0; sentBody = lastSig = ""; b2bSeries = salesWait = null; stale = ""; lap = {day: 0};
      BIDS = {rows: {}, team: ""}; bidsSave(); WEB.rows = []; WEB.post = null; APR = {day: 0}; APRX = []; aprSave(); log("A new game: starting over."); }
    if (!seenDay) return false;
    if (!mem.setup || wantSetup) {
      if (!wantSetup && Date.now() - setupFailAt < 60000) return false;
      const why = wantSetup || "first time"; wantSetup = "";
      await run(async () => { await readSetup(why); await readAll(); });
      if (!mem.setup) setupFailAt = Date.now();
      return true;
    }
    if (!D || wantFull || D.setupDay !== mem.setup.setupDay) { await run(readAll); return true; }
    if (D.day !== dayRead) { await run(daily); return true; }
    if (salesWait && (salesWait.day !== D.day ? (salesWait = null, false) : Date.now() - salesWait.at > 2500)) { await run(salesAgain); return true; }
    const botBusy = BOT.busy || BOT.prepping;
    if (stale && !botBusy && Date.now() - lastInput > 20000 && setupTried !== D.day) {
      setupTried = D.day;
      await run(async () => {
        const before = [...unseen];
        await readSetup(stale); await readAll();
        const still = unseen.filter(nm => before.includes(nm));
        if (still.length) { mem.ignored = [...new Set([...(mem.ignored || []), ...still])]; save(); unseen = unseen.filter(nm => !still.includes(nm)); if (!unseen.length) stale = ""; }
      });
      return true;
    }
    if (!botBusy && Date.now() - lastSlow > 20000 && (!dayLen || Date.now() - dayAt < dayLen/2)) {
      lastSlow = Date.now();
      const ks = Object.keys(SLOW), k = ks[slowNext++ % ks.length];
      await run(async () => { await quiet(SLOW[k]); deliver(); });
      return true;
    }
    return false;
  }
  async function work(){ while (!stopped) if (!await next().catch(e => (log("Problem: " + e.message), false))) await sleep(150); }

  const lagging = now => document.hidden && dayLen > 0 && now - dayAt > Math.max(2.5*dayLen, 45000) && !(D && D.maxDay && D.day >= D.maxDay);
  function look(now){
    lookAt = now;
    const X = dash();
    if (!X.day) { seenDay = 0; if (!D && !busy) say("Can't see the day counter: open your game's main page."); return; }
    if (!D && mem.setup && (mem.setup.setupDay > X.day + 1 || Object.keys(mem.stock || {}).some(d => +d > X.day + 1))) { newGame = true; return; }
    if (D && X.day < D.day - 1) { if (++backDays >= 3) { backDays = 0; newGame = true; } return; }
    backDays = 0;
    if (X.day !== seenDay) { if (seenDay && X.day === seenDay + 1 && dayAt) dayLen = now - dayAt; seenDay = X.day; dayAt = now; }
    if (!D || !ready) return;
    const lag = lagging(now), sig = JSON.stringify([X.day, X.cash, X.odUsed, X.delinq, X.stores, X.warehouses, lag]);
    if (sig === lastSig) return;
    lastSig = sig;
    const fresh = X.day !== D.day;
    if (fresh) lap = {day: X.day, seen: now};
    mergeDash(X); D.lag = lag;
    if (fresh) { b2bNow(); if (BOT.on && !BOT.dry && $id("MENU2_B2Bincm")) dayOffers(X.day); }
    rememberStock(); deliver();
  }
  let kpiEl = null, kpiObs = null;
  const kpiWatch = () => {
    const el = $id("KPI_DAY____"); if (el === kpiEl || typeof MutationObserver !== "function") return;
    kpiEl = el; try { if (kpiObs) kpiObs.disconnect(); if (el) { kpiObs = kpiObs || new MutationObserver(kpiSeen); kpiObs.observe(el.parentElement || el, {childList: true, subtree: true, characterData: true}); } } catch (e) {}
  };
  function kpiSeen(){ const m = (($id("KPI_DAY____") || {}).textContent || "").match(/(\d+)\s*\/\s*(\d+)/); if (m && +m[1] !== kpiDay) pulse(); }
  function pulse(){
    if (stopped) return;
    wake(); kpiWatch();
    const now = Date.now(), m = (($id("KPI_DAY____") || {}).textContent || "").match(/(\d+)\s*\/\s*(\d+)/), d = m ? +m[1] : 0;
    if ((d && d !== kpiDay) || now - lookAt >= 1000) { kpiDay = d || kpiDay; look(now); }
    if (sendDue && now - lastSent >= 300) send();
    if (link.state !== "none" && !calcWin()) { link.state = "none"; link.via = ""; link.locked = false; log("The calculator was closed."); paint(); }
    if (link.state === "looking" && now - link.helloAt > (link.via === "frame" && (CB.locked || !CB.heard) ? 1500 : 5000)) hello();
    if (link.via === "frame" && CB.frame && !CB.heard && now - (CB.loadAt || CB.at) > (CB.loadAt ? 2500 : 12000)) frameMute();
    if (link.via === "frame" && CB.frame && CB.heard && !CB.locked && link.state === "looking" && now - CB.heard > 20000 && now - CB.reloadAt > 60000) {
      Object.assign(CB, {reloadAt: now, at: now, loadAt: 0, heard: 0}); log("The calculator inside this tab stopped answering: loading it again."); CB.frame.src = FRAME; }
    if (link.state === "linked" && link.ackAt < link.sentAt && now - link.sentAt > 8000) { link.state = "looking"; hello(); paint(); }
    if (link.state === "linked" && ready && now - lastSent > 15000) send();
  }
  const timer = setInterval(pulse, 400);
  let beat = null, beatUrl = "";
  try { beatUrl = URL.createObjectURL(new Blob(["setInterval(() => postMessage(0), 100)"], {type: "text/javascript"})); beat = new Worker(beatUrl); beat.onmessage = pulse; beat.onerror = () => { beat = null; }; } catch (e) { beat = null; }
  function stop(){
    stopped = true; clearInterval(timer); try { beat?.terminate(); } catch (e) {} if (beatUrl) URL.revokeObjectURL(beatUrl); try { kpiObs?.disconnect(); } catch (e) {}
    window.removeEventListener("message", onMsg);
    EVENTS.forEach(t => document.removeEventListener(t, touched, true));
    document.removeEventListener("keydown", onKey, true);
    BOT.on = false; BOT.cut = true;
    for (const w of waits) w.go(); waits.clear();
    host?.remove(); host = null; CB.host?.remove(); if (window.__ff && window.__ff.timer === timer) delete window.__ff;
  }
  window.__ff = {timer, stop, read: () => { wantFull = true; }, data: () => D, bot: BOT, report: ffReport, link: () => ({...link, win: !!link.win, frame: !!CB.frame, heard: CB.heard, locked: CB.locked || link.locked}), plan: p => takePlan(p, "pasted"), orders: async () => { await readOrders(true); if ($id("MENU2_web1")) await readWeb(true); }, devCycle};
  if (window.opener) hello();
  if (self.origin === "null") msg = "This tab was opened in a sandbox, so it can't read the game. Open your game normally, run the reader there and use Copy data.";
  paint();
  log(mem.setup ? "Starting (setup remembered from before)…" : "Starting: the first read takes under half a minute…");
  pulse(); work();
  while (!ready && !stopped) await sleep(500);
  if (mem.auto && !stopped && !BOT.on) {
    for (let t = 0; window.opener && link.state === "looking" && t < 16 && !stopped; t++) await sleep(500);
    if (!stopped && !BOT.on) { BOT.dry = false; log("Bot: started by itself (Run by itself is on)."); botStart(false);
      if (BOT.on && link.state !== "linked" && !calcWin()) { BOT.note = "Started by itself, but couldn't open the calculator. Press Start once."; log(BOT.note); paint(); } }
  }
  return D;
})();
