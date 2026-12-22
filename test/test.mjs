//only i know
import { chromium } from "playwright";
const BASE = "http://localhost:" + (process.argv[2] || 8790), OUT = process.argv[3] || ".";
const PRODUCTS = [["Americano", "Coffee"], ["Hot Chocolate", "Chocolate"], ["Bubble Milk Tea", "Milk Tea"]].map(([name, ing]) =>
  ({name, price: 20, cost: 8, dim: 0.005, expire: 0, allow: "Yes", bom: [{q: 1, name: "Plastic Cup"}, {q: 2, name: "Straw"}, {q: 1, name: ing}]}));
const MEM = {setup: {setupDay: 1, modules: ["RTL", "B2B"], lead: 1, machines: [{name: "Machine A", price: 300000, cap: 10000, m2: 200, staff: 2}, {name: "Machine B", price: 200000, cap: 6000, m2: 150, staff: 1}],
  products: PRODUCTS}, ignored: ["Plastic Cup", "Straw", "Coffee", "Chocolate", "Milk Tea"]};
const PLAN = {ff: "plan", v: 1, mode: "14", day: 5, planId: "test-d5", reserve: 100000,
  budgets: {b2b: 0, rent_shop: 60000, rent_wh: 35000, machine: 0, buy_raw: 60000, buy_store: 150000, marketing: 20000, price: 0},
  floors: {Americano: 7.5, "Hot Chocolate": 13},
  steps: [
    {id: "d5:b2b:accept:12", seq: 1, section: "b2b", action: "accept", target: "12", product: "Americano", qty: 3000, price: 14, qtyMax: 5000, cost: 0},
    {id: "d5:b2b:bid:13", seq: 2, section: "b2b", action: "bid", target: "13", product: "Hot Chocolate", qty: 2000, price: 15.03, floor: 13, cost: 0},
    {id: "d5:space:Berlin", seq: 3, section: "rent_shop", action: "rent", target: "Berlin", qty: 280, term: 30, qtyStep: 50},
    {id: "d5:open:Hamburg", seq: 4, section: "rent_shop", action: "rent", target: "Hamburg", qty: 100, term: 7, qtyStep: 50, cost: 26880},
    {id: "d5:space:warehouse", seq: 5, section: "rent_wh", action: "rent", target: "Dusseldorf Warehouse", qty: 1200, term: 30, qtyStep: 500, cost: 30000},
    {id: "d5:buy:Machine A", seq: 6, section: "machine", action: "buy", target: "Machine A", qty: 1, cost: 300000},
    {id: "d5:raw:Plastic Cup", seq: 7, section: "buy_raw", action: "buy", target: "Dusseldorf", product: "Plastic Cup", qty: 20000, qtyMin: 20000, qtyMax: 21000, unitPrice: 1, cost: 20000, must: true},
    {id: "d5:raw:Straw", seq: 8, section: "buy_raw", action: "buy", target: "Dusseldorf", product: "Straw", qty: 40000, qtyMin: 40000, qtyMax: 40000, unitPrice: 0.6, cost: 24000},
    {id: "d5:raw:Coffee", seq: 9, section: "buy_raw", action: "buy", target: "Dusseldorf", product: "Coffee", qty: 3000, qtyMin: 3000, qtyMax: 3000, unitPrice: 3, cost: 9000, deps: ["d5:buy:Machine A"]},
    {id: "d5:vendor:Berlin:Americano", seq: 10, section: "buy_store", action: "buy", target: "Berlin", product: "Americano", qty: 6000, qtyMin: 5000, qtyMax: 7000, unitPrice: 10, unitPriceMax: 10.2, cost: 60000, must: true},
    {id: "d5:vendor:Berlin:Hot Chocolate", seq: 11, section: "buy_store", action: "buy", target: "Berlin", product: "Hot Chocolate", qty: 5000, qtyMin: 4000, qtyMax: 6000, unitPrice: 13, cost: 65000},
    {id: "d5:vendor:Cologne:Bubble Milk Tea", seq: 12, section: "buy_store", action: "buy", target: "Cologne", product: "Bubble Milk Tea", qty: 8000, qtyMin: 6000, qtyMax: 9000, unitPrice: 16, cost: 128000},
    {id: "d5:mkt:Berlin:MA", seq: 13, section: "marketing", action: "set", target: "Berlin", price: 6000, agency: "MA", cost: 6000},
    {id: "d5:mkt:Hamburg:MA", seq: 14, section: "marketing", action: "set", target: "Hamburg", price: 3000, agency: "MA", cost: 3000, deps: ["d5:open:Hamburg"]},
    {id: "d5:price:Americano", seq: 15, section: "price", action: "set", target: "Americano", price: 21, cost: 0},
    {id: "d5:b2b:deliver:1042", seq: 0, section: "b2b", op: "b2bDeliver", notSentToBot: true, target: {order: "1042"}}]};
const only = (f, extra = {}) => ({...PLAN, ...extra, steps: PLAN.steps.filter(f)});
const b = await chromium.launch(process.env.CHROMIUM ? {executablePath: process.env.CHROMIUM} : {});
const sh = s => `document.getElementById('ff-live').shadowRoot.querySelector('${s}')`;
let fails = 0;
const check = (name, ok, extra = "") => { console.log(`${ok ? "PASS" : "FAIL"} ${name}${extra ? " :: " + extra : ""}`); if (!ok) fails++; };
const open = async (fail = "", mem = MEM, extra = "", reset = true) => {   // extra: more of the stand-in game (&so=1 orders to ship, &wfg=1 goods in the warehouse, &mach=1 machines, &cash=)
  if (reset) await (await fetch(BASE + "/reset?fail=" + fail + extra)).text();
  const ctx = await b.newContext({viewport: {width: 1200, height: 900}});
  await ctx.addInitScript(m => { try { localStorage.setItem("ff-reader:" + location.host + ":14", m); } catch (e) {} window.__FF_TEAM = location.origin + "/team"; }, JSON.stringify(mem));
  const p = await ctx.newPage(), errs = [], logs = [];
  p.on("pageerror", e => errs.push(e.message)); p.on("console", m => logs.push(m.text()));
  await p.goto(BASE + "/game.html");
  await p.evaluate(() => { window.__FF_MODE = "14"; const s = document.createElement("script"); s.charset = "utf-8"; s.src = "/reader.js?t=" + Date.now(); document.head.appendChild(s); });
  await p.waitForFunction(() => window.__ff && window.__ff.data() && window.__ff.data().day === 5 && window.__ff.data().menus, null, {timeout: 60000});   
  await p.waitForTimeout(500);
  await p.evaluate(new Function(`${sh('[data-tab="bot"]')}.click()`));
  return {ctx, p, errs, logs};
};
const steps = p => p.evaluate(() => (window.__ff.bot.run || {steps: []}).steps.map(s => ({id: s.id, sec: s.sec, t: s.target, pr: s.product, st: s.state, why: s.why})));
const runDone = p => p.waitForFunction(() => window.__ff.bot.run && window.__ff.bot.run.took != null, null, {timeout: 90000});
const server = async () => (await fetch(BASE + "/log")).json();
const click = (p, sel) => p.evaluate(new Function(`${sh(sel)}.click()`));
const pane = p => p.evaluate(new Function(`return ${sh('[data-f="bot"]')}.innerText`));
const memOf = p => p.evaluate(() => JSON.parse(localStorage.getItem("ff-reader:" + location.host + ":14")) || {});
const ME = "FF Player", botTx = L => L.S.tx.filter(x => x.id >= 2000 && x.who === ME && !/Price/.test(x.what));
const txLine = L => L.S.tx.filter(x => x.id >= 1990).map(x => `${x.tpe} ${x.id} ${x.who === ME ? "us" : x.who} ${x.status}`).join(" | ");

{ 
  const {ctx, p, errs} = await open();
  console.log("A plan:", await p.evaluate(pl => window.__ff.plan(pl), PLAN) || "taken");
  const t = Date.now(); await click(p, '[data-bot="go"]'); await runDone(p);
  const S = await steps(p), L = await server(), took = await p.evaluate(() => window.__ff.bot.run.took), out = await p.evaluate(() => window.__ff.bot.run.out);
  console.log(`A took ${took} ms, orders out in ${out} ms (wall ${Date.now() - t} ms)`); for (const s of S) console.log("  ", s.sec, s.t, s.pr || "", "=>", s.st, "|", s.why);
  const posts = L.log.filter(x => x.m === "POST"); for (const x of posts) console.log("   POST", x.cmd, x.body, "->", x.r);
  console.log("   timeline:", L.log.filter(x => x.t >= t).map(x => `${((x.t - t)/1000).toFixed(1)}s ${x.m} ${x.cmd || x.x}`).join(" | "));
  const st = (sec, t, pr) => S.find(s => s.sec === sec && s.t === t && (!pr || s.pr === pr)) || {};
  check("A b2b accept done", st("b2b", "12").st === "done"); check("A b2b bid done at 15.03", st("b2b", "13").st === "done" && posts.some(x => x.cmd === "B2B_BID" && /bidprice=15.03/.test(x.body)));
  check("A Berlin shop 300 m2", L.S.shops[11].area === 300); check("A Hamburg shop 100 m2, 7-day", L.S.shops[13].area === 100 && posts.some(x => /rent13=100/.test(x.body) && /terms13=7/.test(x.body)));
  check("A warehouse 1500 m2", L.S.whs[26].area === 1500);
  check("A machine over its budget skipped", st("machine", "Machine A").st === "skipped" && /machine budget/.test(st("machine", "Machine A").why) && !posts.some(x => x.cmd === "PRD_MACHINE_BUY"));
  check("A price step skipped: prices locked", st("price", "Americano").st === "skipped" && /locked/.test(st("price", "Americano").why));
  check("A no price command ever sent", !L.log.some(x => x.m === "PRICE"));
  check("A deal taken with its Deal link", posts.some(x => x.cmd === "B2B_DEAL" && /id=12/.test(x.q)) && L.S.offers[12] === "in");
  check("A raw: one order cups 20000 + straws 40000", posts.filter(x => x.cmd === "BUY_RM").length === 1 && L.S.wstock[26].P4 === 20000 && L.S.wstock[26].P5 === 40000);
  check("A Berlin Americano 6000 (inside 5000-7000)", L.S.stock[11].P1 === 2000 + 6000, "stock " + L.S.stock[11].P1);
  check("A raw Coffee waits for the machine", st("buy_raw", "Dusseldorf", "Coffee").st === "skipped" && /needs “.*Machine A.*”, which didn.t go through/.test(st("buy_raw", "Dusseldorf", "Coffee").why) && !L.S.wstock[26].P6);
  check("A Hamburg marketing ran after its rent (deps)", st("marketing", "Hamburg").st === "done");
  check("A not-for-bot step left out", !S.some(s => /deliver/.test(s.t || "")));
  check("A rent cost from rate x m2 x term", L.S.cash === 500000 - 31200 - 26880 - 30000 - 44000 - 125000, "cash " + L.S.cash);
  check("A Berlin Hot Chocolate 5000", L.S.stock[11].P2 === 1000 + 5000);
  check("A Cologne Bubble over budget skipped", st("buy_store", "Cologne").st === "skipped" && /budget/.test(st("buy_store", "Cologne").why));
  check("A 2 store orders", posts.filter(x => x.cmd === "BUY_FG").length === 2);
  check("A marketing Berlin 6000 Hamburg 3000 Cologne kept", L.S.mkt.MA[11] === 6000 && L.S.mkt.MA[13] === 3000 && L.S.mkt.MA[17] === 2000);
  check("A never touched Cancel", !L.log.some(x => x.cmd === "SPACE_CANCEL"));
  check("A cash above reserve", L.S.cash >= 100000, "cash " + L.S.cash);
  check("A every order out under 5 s", out < 5000, out + " ms");
  check("A under 15 s, approvals included", took < 15000, took + " ms");
  check("A no list screen read too soon after another (the game refuses those)", !L.log.some(x => x.m === "SLOW"), L.log.filter(x => x.m === "SLOW").map(x => x.x).join(", "));
  const ajax = L.log.filter(x => x.m === "AJAX"), ours = botTx(L), txs = id => (L.S.tx.find(x => x.id === id) || {}).status;
  console.log("   transactions:", txLine(L));
  check("A every request of the bot approved", ours.length >= 7 && ours.every(x => x.status !== "Requested") && L.S.approved.length === ours.length, txLine(L));
  check("A on a row it only approves, as the game's own ✓ does", ajax.length === ours.length && ajax.every(x => /action=approve/.test(x.body) && /mode=MODE_TRANSACTION/.test(x.body) && x.xhr === "XMLHttpRequest" && !/^Error/.test(x.r)) && !L.log.some(x => x.m === "CANCEL") && !L.S.cancelled.length);
  check("A a teammate's requests left alone", txs(1991) === "Requested" && L.S.tx.filter(x => x.who !== ME && x.id >= 2000).every(x => x.status === "Requested"));
  check("A our requests from before the bot left alone", txs(1990) === "Requested" && txs(1700) === "Requested");
  check("A a price change never approved", L.S.tx.filter(x => /Price/.test(x.what)).every(x => x.status === "Requested"));
  const okOf = re => L.log.filter(x => x.m === "AJAX" && L.S.tx.some(t => re.test(t.what) && t.id >= 2000 && new URLSearchParams(x.body).get("id") === String(t.id)));
  const rentOk = okOf(/Retail Rental/), buyOk = okOf(/Finished Goods Purchase/);
  check("A the shop rentals approved before the store stock for them", rentOk.length === 2 && buyOk.length === 2 && rentOk.every(x => buyOk.every(y => x.t <= y.t)), `${rentOk.length} rentals, ${buyOk.length} store orders`);
  check("A the bot's player learnt from its own requests", (await memOf(p)).me === ME);
  check("A the pane shows the approvals", /approved/.test(await pane(p)));
  check("A no page errors", !errs.length, errs.join("; "));
  await p.screenshot({path: OUT + "/bot-run.png"}); await ctx.close();
}
{ 
  const {ctx, p, errs} = await open();
  await p.evaluate(pl => window.__ff.plan(pl), PLAN);
  await p.evaluate(new Function(`const c = ${sh('[data-bot="dry"]')}; c.checked = true; c.dispatchEvent(new Event("change", {bubbles: true, composed: true}));`));
  await click(p, '[data-bot="go"]'); await runDone(p);
  const S = await steps(p), L = await server();
  check("B practice sends no POST", !L.log.some(x => x.m === "POST"), JSON.stringify(L.log.filter(x => x.m === "POST")));
  check("B practice opens no deal link", !L.log.some(x => /B2B_/.test(x.cmd || "")));
  check("B practice approves nothing and reads no Transactions screen", !L.log.some(x => x.m === "AJAX") && !L.log.some(x => /^list:(RTL|MKT|ECM|WHS|LOG|PRD|MRP)$/.test(x.x || "")));
  check("B practice marks steps", S.filter(s => s.st === "done").length >= 8, S.map(s => s.st).join(","));
  check("B no page errors", !errs.length, errs.join("; "));
  await ctx.close();
}
{ 
  const {ctx, p, errs} = await open();
  await click(p, '[data-bot="check"]');
  await p.waitForFunction(() => !window.__ff.bot.checking && window.__ff.bot.check.length >= 13, null, {timeout: 60000});
  const rows = await p.evaluate(() => window.__ff.bot.check); for (const r of rows) console.log("  ", r.ok ? "ready" : "no   ", r.name, "|", r.detail);
  const L = await server();
  check("C sections ready", rows.filter(r => r.ok).length >= 11 && ["B2B sales orders", "Machines", "E-commerce", "Prices"].every(k => (rows.find(r => r.name === k) || {}).ok), rows.filter(r => !r.ok).map(r => r.name).join(", "));
  check("C sends nothing", !L.log.some(x => x.m === "POST") && !L.log.some(x => x.m === "PRICE") && !L.log.some(x => x.m === "AJAX"));
  const ap = rows.find(r => r.name === "Approvals") || {};
  check("C approvals: the Transactions screens read", ap.ok && /7 Transactions screens/.test(ap.detail) && /waiting for approval \(\d+ with a ✓\)/.test(ap.detail), ap.detail);
  const tabs = await p.evaluate(() => [...document.getElementById("ff-live").shadowRoot.querySelectorAll("[data-tab]")].map(b => b.dataset.tab));
  check("C no Auto-click tab: a Deals tab instead", !tabs.includes("auto") && tabs.includes("deals"), tabs.join(","));
  await click(p, '[data-tab="deals"]'); await click(p, '[data-b2b="check"]');
  await p.waitForFunction(() => /Checked/.test(document.getElementById("ff-live").shadowRoot.querySelector('[data-f="deals"]').innerText), null, {timeout: 20000}).catch(() => {});
  const deals = await p.evaluate(() => document.getElementById("ff-live").shadowRoot.querySelector('[data-f="deals"]').innerText);
  check("C the Deals tab checks the B2B offers", /Checked/.test(deals) && /Grab|Skip/.test(deals), deals.slice(0, 200));
  check("C no page errors", !errs.length, errs.join("; "));
  await p.screenshot({path: OUT + "/bot-check.png"}); await ctx.close();
}
{ 
  const {ctx, p, errs} = await open();
  let pops = 0; ctx.on("page", () => pops++);
  await click(p, '[data-bot="go"]');
  await runDone(p);
  const calc = p.frames().find(f => f.url().includes("/calc/"));
  const S = await steps(p), L = await server(), linked = await p.evaluate(() => document.getElementById("ff-live").shadowRoot.querySelector('[data-f="link"]').innerText);
  for (const s of S) console.log("  ", s.sec, s.t, s.pr || "", "=>", s.st, "|", s.why);
  check("D calculator inside the game tab, no pop-up", !!calc && /\/calc\/\?embed=1&mode=14$/.test(calc.url()) && pops === 0, calc && calc.url());
  const shown = await p.evaluate(() => { const r = document.getElementById("ff-calc").shadowRoot; return {t: r.querySelector('[data-f="t"]').textContent, folded: r.querySelector(".c").classList.contains("f")}; });
  check("D calculator box folded and says linked", shown.folded && /linked/.test(shown.t), JSON.stringify(shown));
  check("D linked", /Linked/.test(linked), linked);
  check("D plan ran", L.S.mkt.MA[17] === 2500 && L.S.stock[13].P3 === 3000 && L.S.offers[12] === "in", JSON.stringify({mkt: L.S.mkt.MA, st: L.S.stock[13], o: L.S.offers}));
  await p.waitForTimeout(1500);
  const got = await calc.evaluate(() => window.got), rep = got.filter(m => m.ff === "step"), r = id => rep.find(m => m.id === id) || {};
  console.log("   to the calculator:", got.map(m => m.ff + (m.ff === "step" ? ` ${m.id} ${m.status}` : "")).join(" | "));
  check("D botHello sent", got.some(m => m.ff === "botHello"));
  check("D data has the B2B offers", got.some(m => m.ff === "data" && (m.data.b2bOffers || []).some(o => o.id === "12" && o.price === 14 && o.kind === "fixed") && m.data.b2bOffers.some(o => o.id === "13" && o.maxBid === 15.5)));
  check("D reports: accept done 3000 at 14", r("d5:b2b:accept:12").status === "done" && r("d5:b2b:accept:12").qty === 3000 && r("d5:b2b:accept:12").price === 14 && r("d5:b2b:accept:12").planId === "stub-d5");
  check("D reports: machine skip", r("d5:buy:Machine A").status === "skip");
  check("D reports: stock done 3000, 48000", r("d5:vendor:Hamburg:Bubble Milk Tea").status === "done" && r("d5:vendor:Hamburg:Bubble Milk Tea").qty === 3000 && r("d5:vendor:Hamburg:Bubble Milk Tea").amount === 48000);
  check("D reports: marketing done 2500", r("d5:mkt:Cologne:MA").status === "done" && r("d5:mkt:Cologne:MA").amount === 2500);
  
  const pass1 = got.slice(0, got.findIndex(m => m.ff === "runEnd") + 1).filter(m => m.ff === "step" && m.status === "done"), took = await p.evaluate(() => window.__ff.bot.run.took);
  check("D each step reported once in a pass", pass1.length === new Set(pass1.map(m => m.id)).size, `pass took ${took} ms`);
  check("D runEnd sent", got.some(m => m.ff === "runEnd" && m.day === 5));
  check("D bought once", (await server()).log.filter(x => x.m === "POST" && x.cmd === "BUY_FG").length === 1);
  check("D no page errors", !errs.length, errs.join("; "));
  await ctx.close();
}
{ 
  const {ctx, p, errs} = await open("", MEM, "&stub=old");
  const pop = ctx.waitForEvent("page", {timeout: 20000});
  await click(p, '[data-bot="go"]');
  const calc = await pop; await calc.waitForLoadState();
  await runDone(p);
  const L = await server(), st = await p.evaluate(() => window.__ff.link()), box = await p.evaluate(() => !!document.getElementById("ff-calc"));
  check("D2 fell back to its own tab", calc.url().endsWith("/calc/") && st.via === "tab" && st.state === "linked" && !box, JSON.stringify(st));
  check("D2 plan ran", L.S.mkt.MA[17] === 2500 && L.S.stock[13].P3 === 3000, JSON.stringify({mkt: L.S.mkt.MA, st: L.S.stock[13]}));
  const mem = await p.evaluate(() => JSON.parse(localStorage.getItem("ff-reader:" + location.host + ":14")).calcTab);
  check("D2 own tab preferred for a while", typeof mem === "number" && mem > Date.now() + 3600e3, String(mem));
  const rep = await p.evaluate(() => window.__ff.report());
  check("D2 report has the link and the log", /reader v13\.31/.test(rep) && /Calculator: linked via tab/.test(rep) && /didn't answer/.test(rep) && /Linked to the FF calculator in its own tab/.test(rep), rep.split("\n").slice(0, 8).join(" | "));
  check("D2 no page errors", !errs.length, errs.join("; "));
  await ctx.close();
}
{ 
  const {ctx, p, errs} = await open("", MEM, "&stub=locked");
  let pops = 0; ctx.on("page", () => pops++);
  await click(p, '[data-bot="go"]');
  await p.waitForFunction(() => window.__ff.link().locked, null, {timeout: 15000});
  await p.waitForTimeout(9000);   
  const calc = p.frames().find(f => f.url().includes("/calc/"));
  const a = await p.evaluate(() => { const r = document.getElementById("ff-calc").shadowRoot; return {t: r.querySelector('[data-f="t"]').textContent, folded: r.querySelector(".c").classList.contains("f"), say: window.__ff.bot.say, run: !!window.__ff.bot.run}; });
  check("D3 locked: the calculator shows and asks for the passcode", !a.folded && /passcode/.test(a.t) && /passcode/.test(a.say) && !a.run && pops === 0, JSON.stringify(a));
  await calc.evaluate(() => window.unlock());
  await runDone(p);
  const L = await server(), st = await p.evaluate(() => window.__ff.link()), folded = await p.evaluate(() => document.getElementById("ff-calc").shadowRoot.querySelector(".c").classList.contains("f"));
  check("D3 unlocked: linked, folded away, plan ran", st.state === "linked" && st.via === "frame" && folded && L.S.mkt.MA[17] === 2500, JSON.stringify({st, mkt: L.S.mkt.MA}));
  check("D3 no page errors", !errs.length, errs.join("; "));
  await ctx.close();
}
{ 
  const {ctx, p, errs} = await open("BUY_FG");
  await p.evaluate(pl => window.__ff.plan(pl), only(s => s.section === "buy_store" && s.target !== "Cologne" || s.section === "marketing"));
  await click(p, '[data-bot="go"]'); await runDone(p);
  const S = await steps(p); for (const s of S) console.log("  ", s.sec, s.t, s.pr || "", "=>", s.st, "|", s.why);
  check("E store order failed with the game's words", S.filter(s => s.sec === "buy_store").every(s => s.st === "failed" && /not enough cash/.test(s.why)));
  check("E marketing still done", S.filter(s => s.sec === "marketing").every(s => s.st === "done"));
  check("E no page errors", !errs.length, errs.join("; "));
  console.log("E pane:", (await pane(p)).slice(0, 400).replace(/\s+/g, " "));
  await ctx.close();
}
{ 
  const {ctx, p, errs} = await open("COD");
  await p.evaluate(pl => window.__ff.plan(pl), only(s => s.section === "buy_store" && s.target !== "Cologne" || s.section === "marketing"));
  await click(p, '[data-bot="go"]'); await runDone(p);
  const S = await steps(p), on = await p.evaluate(() => window.__ff.bot.on), notes = await p.evaluate(() => window.__ff.bot.run.notes);
  check("F all steps done", S.every(s => s.st === "done"), S.map(s => s.st).join(","));
  check("F bot still on", on); console.log("F notes:", notes.join(" | "));
  check("F no page errors", !errs.length, errs.join("; "));
  await ctx.close();
}
{ 
  const {ctx, p, errs} = await open();
  await p.evaluate(pl => window.__ff.plan(pl), only(s => s.section === "marketing", {verify: {day: 5, cash: 900000, tol: 1000}}));
  await click(p, '[data-bot="go"]');
  await p.waitForFunction(() => window.__ff.bot.run && window.__ff.bot.run.took != null && window.__ff.bot.run.stale, null, {timeout: 60000});
  const say1 = await p.evaluate(() => window.__ff.bot.say), L1 = await server();
  check("G mismatch sends nothing", !L1.log.some(x => x.m === "POST")); check("G says why", /doesn't match/.test(say1), say1);
  await p.evaluate(pl => window.__ff.plan(pl), only(s => s.section === "marketing", {verify: {day: 5, cash: 500000, tol: 1000}}));
  await p.waitForFunction(() => window.__ff.bot.run && window.__ff.bot.run.plan.verify.cash === 500000 && window.__ff.bot.run.took != null, null, {timeout: 60000});
  const S = await steps(p), L = await server();
  check("G matching plan runs", S.every(s => s.st === "done") && L.S.mkt.MA[11] === 6000, S.map(s => s.st).join(","));
  check("G no page errors", !errs.length, errs.join("; "));
  await ctx.close();
}
{ 
  const {ctx, p, errs} = await open();
  await p.evaluate(pl => window.__ff.plan(pl), {...PLAN, steps: [
    {id: "h:rel", seq: 1, section: "rent_shop", action: "release", target: "Berlin", qty: 100, term: 30, qtyStep: 50, cost: 0},
    {id: "h:shrink", seq: 2, section: "rent_shop", action: "rent", target: "Cologne", qty: 50, term: 30, qtyStep: 50, cost: 0},
    {id: "h:rel0", seq: 3, section: "rent_wh", action: "release", target: "Dusseldorf", qty: 0, cost: 0},
    {id: "h:whshrink", seq: 3.5, section: "rent_wh", action: "rent", target: "Dusseldorf", qty: 500, term: 30, qtyStep: 500, cost: 0},
    {id: "h:dear", seq: 4, section: "buy_store", action: "buy", target: "Hamburg", product: "Americano", qty: 3000, qtyMin: 3000, qtyMax: 3000, unitPrice: 8.8, unitPriceMax: 9, cost: 27000},
    {id: "h:b2b1", seq: 5, section: "b2b", action: "accept", target: "12", product: "Americano", qty: 3000, price: 14, qtyMax: 5000, cost: 0},
    {id: "h:b2b2", seq: 6, section: "b2b", action: "accept", target: "14", product: "Americano", qty: 1000, price: 13, qtyMax: 5000, cost: 0},
    {id: "h:gone", seq: 7, section: "b2b", action: "accept", target: "99", product: "Hot Chocolate", qty: 1000, price: 13, cost: 0},
    {id: "h:big", seq: 8, section: "b2b", action: "bid", target: "13", product: "Hot Chocolate", qty: 2000, price: 15.03, qtyMax: 1500, cost: 0}]});
  await click(p, '[data-bot="go"]'); await runDone(p);
  const S = await steps(p), L = await server(), posts = L.log.filter(x => x.m === "POST"), st = id => (S.find(s => s.id === id) || {});
  for (const s of S) console.log("  ", s.id, "=>", s.st, "|", s.why);
  check("H release Berlin to 100 m2", L.S.shops[11].area === 100 && posts.some(x => /rent11=100/.test(x.body)));
  check("H rent never shrinks Cologne", L.S.shops[17].area === 100 && st("h:shrink").st === "done" && !posts.some(x => /rent17=/.test(x.body)));
  check("H release to 0 left to the user", st("h:rel0").st === "skipped" && L.S.whs[26].area === 1000);
  check("H warehouse area read (game format) and never shrunk", st("h:whshrink").st === "done" && /already 1,000/.test(st("h:whshrink").why) && !posts.some(x => /rent26=/.test(x.body)));
  check("H vendor over unitPriceMax skipped", st("h:dear").st === "skipped" && /allows up to 9/.test(st("h:dear").why) && L.S.stock[13].P1 === 0);
  check("H one B2B deal per product", st("h:b2b1").st === "done" && st("h:b2b2").st === "skipped" && L.S.offers[14] === "open");
  check("H gone offer skipped", st("h:gone").st === "skipped" && /isn't on the B2B list/.test(st("h:gone").why));
  check("H offer over qtyMax skipped", st("h:big").st === "skipped" && L.S.offers[13] === "open");
  check("H no page errors", !errs.length, errs.join("; "));
  await ctx.close();
}
{ 
  const {ctx, p, errs} = await open();
  await p.evaluate(pl => window.__ff.plan(pl), {...PLAN, budgets: {...PLAN.budgets, buy_store: 45000}, steps: [{id: "i:tier", seq: 1, section: "buy_store", action: "buy", target: "Hamburg", product: "Americano",
    qty: 5000, qtyMin: 3000, qtyMax: 5000, unitPrice: 10, unitPriceMax: 10.2, tierQty: 5000, unitPriceMaxBelowTier: 12, cost: 50000, must: true}]});
  await click(p, '[data-bot="go"]'); await runDone(p);
  const s1 = await p.evaluate(() => { const s = window.__ff.bot.run.steps[0]; return {st: s.state, q: s.qtyDone, a: s.amount, why: s.why}; }), L = await server();
  check("I below the bulk lot: 3000 booked at 12", s1.st === "done" && s1.q === 3000 && s1.a === 36000 && L.S.stock[13].P1 === 3000, JSON.stringify(s1));
  check("I no page errors", !errs.length, errs.join("; "));
  await ctx.close();
}
{ 
  const {ctx, p, errs} = await open("E500:BUY_FG");
  await p.evaluate(pl => window.__ff.plan(pl), only(s => s.section === "buy_store" && s.target === "Berlin" || s.section === "marketing" && s.target === "Berlin"));
  await click(p, '[data-bot="go"]'); await runDone(p);
  const S = await p.evaluate(() => window.__ff.bot.run.steps.map(s => ({id: s.id, st: s.state, q: s.qtyDone, u: !!s.unsure, why: s.why}))), L = await server();
  const tried = await p.evaluate(() => [...window.__ff.bot.days[5].tried]);
  for (const s of S) console.log("  ", s.id, "=>", s.st, s.q, s.u ? "unsure" : "", "|", s.why);
  const am = S.find(s => s.id === "d5:vendor:Berlin:Americano"), hc = S.find(s => s.id === "d5:vendor:Berlin:Hot Chocolate");
  check("J lost answer counted as bought, unsure", am.st === "done" && am.u && am.q === 5000 && hc.st === "done" && hc.u && hc.q === 5000);
  check("J one store order only", L.log.filter(x => x.m === "POST" && x.cmd === "BUY_FG").length === 1);
  check("J not tried again today", tried.includes("d5:vendor:Berlin:Americano") && tried.includes("d5:vendor:Berlin:Hot Chocolate"));
  check("J marketing still done", S.find(s => s.id === "d5:mkt:Berlin:MA").st === "done");
  check("J no page errors", !errs.length, errs.join("; "));
  await ctx.close();
}
{ 
  const {ctx, p, errs} = await open();
  const pl = only(s => s.id === "d5:vendor:Berlin:Americano" || s.id === "d5:mkt:Berlin:MA");
  await p.evaluate(pl => window.__ff.plan(pl), pl);
  await click(p, '[data-bot="go"]'); await runDone(p);
  const n1 = (await server()).log.filter(x => x.m === "POST").length;
  await p.evaluate(() => { window.__ff.stop(); window.__FF_MODE = "14"; const s = document.createElement("script"); s.charset = "utf-8"; s.src = "/reader.js?t=" + Date.now(); document.head.appendChild(s); });
  await p.waitForFunction(() => window.__ff && window.__ff.data() && window.__ff.data().day === 5 && !window.__ff.bot.run, null, {timeout: 60000});
  await p.waitForTimeout(500); await p.evaluate(new Function(`${sh('[data-tab="bot"]')}.click()`));
  await p.evaluate(pl => window.__ff.plan(pl), pl);
  await click(p, '[data-bot="go"]'); await runDone(p);
  const S = await steps(p), n2 = (await server()).log.filter(x => x.m === "POST").length;
  check("M nothing sent again", n2 === n1, `${n1} then ${n2}`);
  check("M steps known as done", S.every(s => s.why === "done earlier today"), S.map(s => s.why).join(" | "));
  check("M no page errors", !errs.length, errs.join("; "));
  await ctx.close();
}
{ 
  const {ctx, p, errs} = await open("", {...MEM, auto: true});
  let calc = null; for (let t = 0; t < 60 && !calc; t++) { calc = p.frames().find(x => x.url().includes("/calc/")); if (!calc) await p.waitForTimeout(250); }
  await runDone(p);
  const L = await server(), on = await p.evaluate(() => window.__ff.bot.on), box = await p.evaluate(new Function(`return ${sh('[data-f="botauto"]')}.checked`));
  check("N started by itself and opened the calculator", !!calc && on);
  check("N plan ran", L.S.mkt.MA[17] === 2500 && L.S.stock[13].P3 === 3000, JSON.stringify({mkt: L.S.mkt.MA, st: L.S.stock[13]}));
  check("N switch shows on", box);
  check("N no page errors", !errs.length, errs.join("; "));
  await ctx.close();
}
{ 
  const {ctx, p, errs} = await open();
  const d1 = await p.evaluate(() => window.__ff.data());
  check("P first page read with the day", (d1.b2bBids || []).filter(r => r.so).length === 5 && d1.b2bOrders === undefined, JSON.stringify((d1.b2bBids || []).map(r => r.so)));
  await p.evaluate(() => window.__ff.orders());
  const d = await p.evaluate(() => window.__ff.data()), B = id => d.b2bBids.find(r => r.so === String(id)) || {}, L = await server();
  for (const r of d.b2bBids) console.log("  ", r.so, r.id, r.product, r.result, r.winner, r.winPrice, "ours", r.ourBid, "|", r.bids.map(b => `${b.team} ${b.price}${b.us ? "*" : ""}`).join(", "));
  check("P whole list after Load More", d.b2bBids.filter(r => r.so).length === 7 && L.log.some(x => x.x === "list:B2BSOS"));
  check("P our team found", d.team === "FF", d.team);
  check("P lost: the winner and the winning price", B(703).result === "lost" && B(703).winner === "3 imut" && B(703).winPrice === 19.9 && B(703).ourBid === 20.5 && B(703).bids.some(b => b.team === "FF" && b.us) && B(703).bids.some(b => b.team === "3 imut" && !b.us));
  check("P void: too few bidders", B(704).result === "void" && B(704).winner === null && B(704).minBidders === 2);
  check("P a tie went to the other team", B(706).result === "lost" && B(706).winner === "TGED");
  check("P won and delivered", B(705).result === "won" && B(705).deliveredDay === 4 && B(705).winPrice === 12 && B(705).allocDay === 3 && B(705).due === 9 && B(705).penalty === 6000);
  check("P orders book once the whole list is read", (d.b2bOrders || []).length === 3 && d.b2bOrders.every(o => o.delivered), JSON.stringify(d.b2bOrders));
  check("P sends nothing", !L.log.some(x => x.m === "POST"));
  check("P no page errors", !errs.length, errs.join("; "));
  await ctx.close();
}
{   // TH: a B2B price with a thousands separator (68,000) must parse as 68000, not 68 (the comma truncated the number, so the bot bid ~68)
  const {ctx, p, errs} = await open("", MEM, "&big=1");
  await p.evaluate(pl => window.__ff.plan(pl), PLAN);
  await click(p, '[data-bot="go"]'); await runDone(p);
  const d = await p.evaluate(() => window.__ff.data()), O = id => (d.b2bOffers || []).find(o => o.id === id) || {};
  check("TH bid offer keeps its full max bid", O("16").maxBid === 68000, "maxBid=" + O("16").maxBid);
  check("TH fixed offer keeps its full price", O("17").price === 68000, "price=" + O("17").price);
  check("TH no page errors", !errs.length, errs.join("; "));
  await ctx.close();
}
{
  const {ctx, p, errs} = await open("", MEM, "&so=1");
  await p.evaluate(() => window.__ff.orders());
  await p.evaluate(pl => window.__ff.plan(pl), {...PLAN, steps: [{id: "q:ship:702", seq: 1, section: "b2b", action: "ship", target: "702", product: "Hot Chocolate", cost: 0}]});
  await click(p, '[data-bot="go"]'); await runDone(p);
  const S = await p.evaluate(() => window.__ff.bot.run.steps.map(s => ({id: s.id, st: s.state, q: s.qtyDone, why: s.why, auto: !!s.auto}))), L = await server(), d = await p.evaluate(() => window.__ff.data());
  for (const s of S) console.log("  ", s.id, "=>", s.st, s.q, "|", s.why);
  const o = id => L.S.sos.find(x => x.id === id) || {}, st = id => S.find(s => s.id === id) || {}, al = L.log.filter(x => x.m === "POST" && x.cmd === "B2BECM_SOS_ALLOC_FAST");
  for (const x of al) console.log("   POST", x.q, decodeURIComponent(x.body).slice(0, 300), "->", x.r);
  check("Q plan step ships what the warehouse has (part)", o(702).allocated === 1500 && st("q:ship:702").st === "done" && /500 still to go/.test(st("q:ship:702").why));
  check("Q the bot ships the other won order, all of it", o(701).allocated === 4000 && st("auto:ship:701").st === "done");
  check("Q web order shipped too (ECM)", L.S.wsos[0].allocated === 200 && st("auto:webship:801").st === "done");
  check("Q allocation data exactly as the game's page builds it", !L.S.allocErr.length && al.length === 3, L.S.allocErr.join("; "));
  check("Q store stock left alone", L.S.stock[11].P1 === 2000 && L.S.stock[11].P2 === 1000);
  check("Q finished orders not touched", !al.some(x => /id=70[3-9]&/.test(x.q)));
  check("Q the calculator's order book shows it", ((d.b2bOrders || []).find(x => x.id === "701") || {}).allocated === 4000, JSON.stringify(d.b2bOrders));
  check("Q a deal taken by others is in the history", d.b2bBids.some(r => r.id === "15" && r.result === "gone"));
  check("Q no page errors", !errs.length, errs.join("; "));
  await ctx.close();
}
{
  const {ctx, p, errs} = await open("", MEM, "&so=1");
  await p.evaluate(() => window.__ff.orders());
  await p.evaluate(new Function(`const c = ${sh('[data-bot="dry"]')}; c.checked = true; c.dispatchEvent(new Event("change", {bubbles: true, composed: true}));`));
  await p.evaluate(pl => window.__ff.plan(pl), {...PLAN, steps: []});
  await click(p, '[data-bot="go"]'); await runDone(p);
  const S1 = await p.evaluate(() => window.__ff.bot.run.steps.map(s => ({id: s.id, st: s.state, why: s.why}))), L1 = await server();
  check("Q2 practice: would ship, sends nothing", S1.filter(s => /^auto:/.test(s.id) && s.st === "done" && /practice/.test(s.why)).length === 3 && !L1.log.some(x => x.m === "POST"), JSON.stringify(S1));
  await click(p, '[data-bot="go"]'); await p.waitForFunction(() => !window.__ff.bot.loop, null, {timeout: 30000});
  await p.evaluate(new Function(`const c = ${sh('[data-bot="dry"]')}; c.checked = false; c.dispatchEvent(new Event("change", {bubbles: true, composed: true}));`));
  await p.evaluate(pl => window.__ff.plan(pl), {...PLAN, b2b: {rules: {autoShip: false}}, steps: PLAN.steps.filter(s => s.id === "d5:mkt:Berlin:MA")});
  await p.evaluate(() => { window.__ff.bot.run = null; });
  await click(p, '[data-bot="go"]'); await runDone(p);
  const S2 = await steps(p), L2 = await server();
  check("Q2 autoShip false: no shipping", !S2.some(s => /^auto:/.test(s.id)) && !L2.log.slice(L1.log.length).some(x => /ALLOC/.test(x.cmd || "")) && S2.find(s => s.id === "d5:mkt:Berlin:MA").st === "done", JSON.stringify(S2));
  check("Q2 no page errors", !errs.length, errs.join("; "));
  await ctx.close();
}
{ 
  const {ctx, p, errs} = await open("B2BECM_SOS_ALLOC_FAST", MEM, "&so=1");
  await p.evaluate(() => window.__ff.orders());
  await p.evaluate(pl => window.__ff.plan(pl), {...PLAN, steps: []});
  await click(p, '[data-bot="go"]'); await runDone(p);
  const S = await p.evaluate(() => window.__ff.bot.run.steps.map(s => ({id: s.id, st: s.state, why: s.why}))), on = await p.evaluate(() => window.__ff.bot.on), L = await server();
  check("Q3 2 failed shipments stop the bot", !on && S.filter(s => /^auto:/.test(s.id) && s.st === "failed").length === 2 && L.log.filter(x => x.m === "POST" && x.cmd === "B2BECM_SOS_ALLOC_FAST").length === 2, JSON.stringify(S));
  check("Q3 no page errors", !errs.length, errs.join("; "));
  await ctx.close();
}
{   // Q5: the Mode 14 allocate screen (live 2026-12-04): prodData is {...prodDataOri} and the place is the variable orderType
  const {ctx, p, errs} = await open("", MEM, "&so=1&m14=1");
  await p.evaluate(() => window.__ff.orders());
  await p.evaluate(pl => window.__ff.plan(pl), {...PLAN, steps: []});
  await click(p, '[data-bot="go"]'); await runDone(p);
  const S = await p.evaluate(() => window.__ff.bot.run.steps.map(s => ({id: s.id, st: s.state, why: s.why}))), L = await server(), al = L.log.filter(x => x.m === "POST" && x.cmd === "B2BECM_SOS_ALLOC_FAST");
  check("Q5 Mode 14 allocate screen: ships with the place B2B", S.some(s => s.id === "auto:ship:701" && s.st === "done") && al.some(x => /%22to%22%3A%22B2B%22|"to":"B2B"/.test(x.body)), JSON.stringify(S));
  check("Q5 no page errors", !errs.length, errs.join("; "));
  await ctx.close();
}
{   // Q4: an allocate screen the bot doesn't know is skipped, not a failure: nothing is sent, the bot keeps going, and the screen is kept for mapping
  const {ctx, p, errs} = await open("", MEM, "&so=1&allocx=1");
  await p.evaluate(() => window.__ff.orders());
  await p.evaluate(pl => window.__ff.plan(pl), {...PLAN, steps: []});
  await click(p, '[data-bot="go"]'); await runDone(p);
  const S = await p.evaluate(() => window.__ff.bot.run.steps.map(s => ({id: s.id, st: s.state, why: s.why}))), on = await p.evaluate(() => window.__ff.bot.on), L = await server();
  const kept = await p.evaluate(() => Object.keys(localStorage).some(k => /:alloc$/.test(k) && /batchData/.test(localStorage.getItem(k))));
  check("Q4 unknown allocate screen: skipped, bot still on, nothing sent, screen kept", on && S.filter(s => /^auto:/.test(s.id)).length >= 2 && S.filter(s => /^auto:/.test(s.id)).every(s => s.st === "skipped") && !L.log.some(x => x.m === "POST" && x.cmd === "B2BECM_SOS_ALLOC_FAST") && kept, JSON.stringify(S));
  check("Q4 no page errors", !errs.length, errs.join("; "));
  await ctx.close();
}
{ 
  const {ctx, p, errs} = await open("", MEM, "&wfg=1&cash=5000000");
  await p.evaluate(pl => window.__ff.plan(pl), {...PLAN, budgets: {...PLAN.budgets, machine: 1300000}, steps: [
    {id: "r:A", seq: 1, section: "machine", action: "buy", target: "Machine A", qty: 7, where: "Dusseldorf", cost: 2100000},
    {id: "r:B", seq: 2, section: "machine", action: "buy", target: "Machine B", qty: 1, cost: 200000},
    {id: "r:prio", seq: 3, section: "machine", action: "priority", order: ["Bubble Milk Tea", "Americano", "Hot Chocolate"]},
    {id: "r:set", seq: 4, section: "machine", action: "set", target: "Machine A", product: "Americano"}]});
  await click(p, '[data-bot="go"]'); await runDone(p);
  const S = await p.evaluate(() => window.__ff.bot.run.steps.map(s => ({id: s.id, st: s.state, q: s.qtyDone, why: s.why}))), L = await server(), d = await p.evaluate(() => window.__ff.data());
  for (const s of S) console.log("  ", s.id, "=>", s.st, s.q, "|", s.why);
  const st = id => S.find(s => s.id === id) || {}, buys = L.log.filter(x => x.m === "POST" && x.cmd === "PRD_MACHINE_BUY");
  check("R 4 Machine A: only 4 fit on the free floor", L.S.machines.length === 4 && buys.length === 4 && buys.every(x => /mac=1/.test(x.q) && x.body === "lc=26") && st("r:A").st === "done" && /only 4 fit/.test(st("r:A").why));
  check("R Machine B over the machine budget skipped", st("r:B").st === "skipped" && /machine budget/.test(st("r:B").why));
  check("R cash paid for 4", L.S.cash === 5000000 - 1200000, "cash " + L.S.cash);
  check("R production order set", L.S.prdline === "3,1,2" && st("r:prio").st === "done");
  check("R machine setup left to the user", st("r:set").st === "skipped" && /isn't mapped/.test(st("r:set").why));
  const mrp = L.S.tx.filter(x => x.tpe === "MRP" && x.id >= 2000), m = (await memOf(p)).aprMap || {};
  check("R machine requests found on another Transactions screen and approved", mrp.length === 5 && mrp.every(x => x.status === "Approved"), txLine(L));
  check("R where machine requests go is kept for the game", JSON.stringify(m.machine) === '["MENU2_MODE_TRANSACTION_MRP"]', JSON.stringify(m));
  const A = (d.machineTypes || []).find(t => t.name === "Machine A") || {};
  check("R machine types for the calculator", d.machineTypes.length === 2 && A.price === 300000 && A.cap === 10000 && A.m2 === 200 && A.staff === 2, JSON.stringify(d.machineTypes));
  check("R no price command", !L.log.some(x => x.m === "PRICE"));
  check("R no page errors", !errs.length, errs.join("; "));
  await ctx.close();
}
{ 
  const {ctx, p, errs} = await open("", MEM, "&mach=1");
  const d = await p.evaluate(() => window.__ff.data()), m = id => (d.ownMachines || []).find(x => x.id === id) || {};
  console.log("   machines:", JSON.stringify(d.ownMachines), "production:", String(JSON.stringify(d.production)).slice(0, 300));
  check("R2 production totals", d.production && d.production.total === 20000 && d.production.byProduct.Americano === 20000 && d.production.perDay.length === 4);
  check("R2 machine making", m("9001").status === "making" && m("9001").today === 10000);
  check("R2 machine short of a raw material", m("9002").status === "noRaw", JSON.stringify(m("9002")));
  check("R2 no page errors", !errs.length, errs.join("; "));
  await ctx.close();
}
{ 
  const {ctx, p, errs} = await open("", MEM, "&wfg=1");
  await p.evaluate(pl => window.__ff.plan(pl), {...PLAN, budgets: {...PLAN.budgets, ecom: 10000}, steps: [
    {id: "s:151", seq: 1, section: "ecom", action: "buy", target: "151", product: "Americano", qty: 500, price: 9.5, dest: "warehouse"},
    {id: "s:152", seq: 2, section: "ecom", action: "buy", target: "152", product: "Hot Chocolate", qty: 300, unitPriceMax: 12},
    {id: "s:122", seq: 3, section: "ecom", action: "buy", target: "122", product: "Bubble Milk Tea", qty: 500, price: 16},
    {id: "s:151b", seq: 4, section: "ecom", action: "buy", target: "151", product: "Americano", qty: 500, price: 9.5},
    {id: "s:153", seq: 5, section: "ecom", action: "buy", target: "153", product: "Bubble Milk Tea", qty: 200, price: 15, dest: "Berlin"},
    {id: "s:sell", seq: 6, section: "ecom", action: "sell", product: "Americano", qty: 300, price: 25, days: 2},
    {id: "s:sell2", seq: 7, section: "ecom", action: "sell", product: "Hot Chocolate", qty: 5000}]});
  await click(p, '[data-bot="go"]'); await runDone(p);
  const S = await p.evaluate(() => window.__ff.bot.run.steps.map(s => ({id: s.id, st: s.state, why: s.why}))), L = await server(), d = await p.evaluate(() => window.__ff.data());
  for (const s of S) console.log("  ", s.id, "=>", s.st, "|", s.why);
  const st = id => S.find(s => s.id === id) || {};
  check("S never buys on the Web Market", ["s:151", "s:152", "s:122", "s:151b", "s:153"].every(id => st(id).st === "skipped" && /never buys/.test(st(id).why)) && !L.log.some(x => /TOBUY/.test(x.cmd || "")) && L.S.cash === 500000, "cash " + L.S.cash);
  const post = L.S.posts[0] || {};
  check("S own post at the plan's price", st("s:sell").st === "done" && post.bs === "S" && post.pcode === "p1" && post.qnt === "300" && post.price === "25" && post.days === "2" && post.type === "ONE", JSON.stringify(L.S.posts));
  check("S no post for more than the warehouse has", st("s:sell2").st === "skipped" && /only 1,000/.test(st("s:sell2").why) && L.S.posts.length === 1);
  check("S web listings for the calculator", (d.web.listings || []).some(w => w.seller === "FF" && w.price === 25) && d.web.listings.some(w => w.id === "152" && w.price === 12.5));
  check("S no price command", !L.log.some(x => x.m === "PRICE"));
  check("S no page errors", !errs.length, errs.join("; "));
  await ctx.close();
}
{
  const {ctx, p, errs} = await open("", MEM, "&so=1");
  await p.evaluate(() => window.__ff.orders());
  await p.evaluate(pl => window.__ff.plan(pl), {...PLAN, b2b: {rules: {autoShip: false}}, steps: [
    {id: "s2:big", seq: 1, section: "ecom", action: "sell", target: "Americano", product: "Americano", qty: 1500},
    {id: "s2:ok", seq: 2, section: "ecom", action: "sell", target: "Americano", product: "Americano", qty: 800}]});
  await click(p, '[data-bot="go"]'); await runDone(p);
  const S = await steps(p), L = await server(), st = id => S.find(s => s.id === id) || {};
  for (const s of S) console.log("  ", s.id, "=>", s.st, "|", s.why);
  check("S2 more than is free after the won orders: skipped", st("s2:big").st === "skipped" && /only 1,000 Americano .*4,000 won B2B orders/.test(st("s2:big").why), st("s2:big").why);
  check("S2 what is free: posted", st("s2:ok").st === "done" && L.S.posts.length === 1 && L.S.posts[0].qnt === "800", JSON.stringify(L.S.posts));
  check("S2 no page errors", !errs.length, errs.join("; "));
  await ctx.close();
}
{   // a buyer's (red) Web Market listing: press We sell when it pays at least the plan's lowest price; never We buy
  const {ctx, p, errs} = await open("", MEM, "&wfg=1");
  await p.evaluate(pl => window.__ff.plan(pl), {...PLAN, steps: [
    {id: "s3:160", seq: 1, section: "ecom", action: "sellto", target: "160", product: "Americano", qty: 300, price: 18, priceMin: 17},
    {id: "s3:161", seq: 2, section: "ecom", action: "sellto", target: "161", product: "Hot Chocolate", qty: 100, price: 5, priceMin: 11},
    {id: "s3:151", seq: 3, section: "ecom", action: "sellto", target: "151", product: "Americano", qty: 500, price: 9, priceMin: 8}]});
  await click(p, '[data-bot="go"]'); await runDone(p);
  const S = await steps(p), L = await server(), st = id => S.find(s => s.id === id) || {};
  for (const s of S) console.log("  ", s.id, "=>", s.st, "|", s.why);
  check("S3 We sell on a buyer's listing", st("s3:160").st === "done" && L.S.wstock[26].P1 === 4700 && !L.S.web.some(w => w.id === 160) && L.S.cash === 500000 + 5400, JSON.stringify([L.S.wstock[26], L.S.cash]));
  check("S3 under the plan's lowest price: skipped", st("s3:161").st === "skipped" && /lowest is 11/.test(st("s3:161").why), st("s3:161").why);
  check("S3 a seller's listing has no We sell: skipped", st("s3:151").st === "skipped" && /no We sell/.test(st("s3:151").why), st("s3:151").why);
  check("S3 never We buy", !L.log.some(x => /TOBUY/.test(x.cmd || "") || /TOBUY/.test(x.q || "")));
  check("S3 no page errors", !errs.length, errs.join("; "));
  await ctx.close();
}
{ 
  const {ctx, p, errs} = await open("", MEM, "&noscript=1&approvefail=once");
  await p.evaluate(pl => window.__ff.plan(pl), only(s => ["rent_shop", "buy_store", "marketing"].includes(s.section)));
  await click(p, '[data-bot="go"]'); await runDone(p);
  const L = await server(), ours = botTx(L), ajax = L.log.filter(x => x.m === "AJAX"), warn = await p.evaluate(() => window.__ff.bot.warn);
  console.log("   transactions:", txLine(L));
  check("T approved with no approve script on the page", ours.length >= 5 && ours.every(x => x.status !== "Requested"), txLine(L));
  check("T each refused approval sent once more, no more", ours.every(x => ajax.filter(a => new URLSearchParams(a.body).get("id") === String(x.id)).length === 2) && !L.log.some(x => x.m === "CANCEL"));
  check("T no warning once they went through", !/wait for approval/.test(warn), warn);
  check("T no page errors", !errs.length, errs.join("; "));
  await ctx.close();
}
{ 
  const {ctx, p, errs} = await open("", MEM, "&approvefail=all");
  await p.evaluate(pl => window.__ff.plan(pl), only(s => ["rent_shop", "buy_store"].includes(s.section)));
  await click(p, '[data-bot="go"]'); await runDone(p);
  const L = await server(), ours = botTx(L), ajax = L.log.filter(x => x.m === "AJAX"), warn = await p.evaluate(() => window.__ff.bot.warn), S = await steps(p);
  check("T2 the bot says which requests still wait", /4 requests still wait for approval/.test(warn) && /Transactions screen/.test(warn), warn);
  check("T2 tried twice each, never cancelled", ours.length === 4 && ours.every(x => x.status === "Requested" && ajax.filter(a => new URLSearchParams(a.body).get("id") === String(x.id)).length === 2) && !L.log.some(x => x.m === "CANCEL"));
  check("T2 the steps themselves went through", S.filter(s => s.st === "done").length === 4, S.map(s => s.id + ":" + s.st).join(", "));
  check("T2 no page errors", !errs.length, errs.join("; "));
  await ctx.close();
}
{ 
  const {ctx, p, errs} = await open();
  await p.evaluate(pl => window.__ff.plan(pl), only(s => s.section === "buy_store"));
  await click(p, '[data-bot="go"]'); await runDone(p);
  await fetch(BASE + "/day?d=6"); await p.waitForFunction(() => window.__ff.data().day === 6, null, {timeout: 20000});
  const n0 = (await server()).log.length;
  await p.evaluate(pl => window.__ff.plan(pl), {...only(s => s.section === "buy_store"), day: 6, planId: "test-d6", steps: PLAN.steps.filter(s => s.section === "buy_store").map(s => ({...s, id: s.id.replace("d5", "d6")}))});
  await p.waitForFunction(() => window.__ff.bot.run && window.__ff.bot.run.day === 6 && window.__ff.bot.run.took != null, null, {timeout: 90000});
  const L = await server(), day6 = L.S.tx.filter(x => x.id >= 2000 && x.who === ME && x.asked === 6 && !/Price/.test(x.what));
  check("T3 the next day's requests approved too", day6.length === 2 && day6.every(x => x.status !== "Requested") && botTx(L).every(x => x.status !== "Requested"), txLine(L));
  check("T3 no approval sent twice", L.S.approved.length === new Set(L.S.approved).size && L.log.slice(n0).filter(x => x.m === "AJAX").length === 2);
  check("T3 no page errors", !errs.length, errs.join("; "));
  await ctx.close();
}
{ 
  const {ctx, p, errs} = await open("", MEM, "&slow=2");
  const d = await p.evaluate(() => window.__ff.data()), L0 = await server();
  check("U refused list screens read again", L0.log.filter(x => x.m === "SLOW").length === 2 && (d.b2bBids || []).length >= 3, JSON.stringify((d.b2bBids || []).length));
  await p.evaluate(pl => window.__ff.plan(pl), only(s => ["b2b", "buy_store"].includes(s.section)));
  await click(p, '[data-bot="go"]'); await runDone(p);
  const S = await steps(p), L = await server();
  check("U the plan ran", S.filter(s => s.st === "done").length >= 4 && botTx(L).every(x => x.status !== "Requested"), S.map(s => s.id + ":" + s.st).join(", "));
  check("U no page errors", !errs.length, errs.join("; "));
  await ctx.close();
}
{ 
  const {ctx, p, errs} = await open();
  await click(p, '[data-bot="go"]'); await runDone(p);
  const t0 = Date.now(); await fetch(BASE + "/day?d=6&offers=1");
  await p.waitForFunction(() => window.__ff.bot.run && window.__ff.bot.run.day === 6 && window.__ff.bot.run.took != null && window.__ff.bot.run.steps.some(s => s.sec === "marketing"), null, {timeout: 60000});
  const L = await server(), log = L.log.filter(x => x.t >= t0), deal = log.find(x => x.m === "POST" && x.cmd === "B2B_DEAL"), sales = log.find(x => x.m === "GET" && x.x === "rtl_sales");
  const done6 = await p.evaluate(() => [...window.__ff.bot.days[6].done]), mkt = log.find(x => x.m === "POST" && x.cmd === "BUY_FG");
  console.log("   day 6 timeline:", log.map(x => `${((x.t - t0)/1000).toFixed(2)}s ${x.m} ${x.cmd || x.x}`).join(" | "));
  check("V the deal is taken under 1.5 s after the new day", deal && deal.t - t0 < 1500, deal ? (deal.t - t0) + " ms" : "no deal");
  check("V it went out before the day's sales were read", deal && sales && deal.t <= sales.t + 400, deal && sales ? `${deal.t - t0} vs ${sales.t - t0} ms` : "");
  check("V the rest of the day's plan ran after", !!mkt && mkt.t > deal.t && done6.length >= 3, mkt ? `${mkt.t - t0} ms, done ${done6.join(", ")}` : "no store order");
  check("V the whole day sent under 4 s", mkt && mkt.t - t0 < 4000, mkt ? (mkt.t - t0) + " ms" : "");
  check("V no list screen read too soon", !log.some(x => x.m === "SLOW"));
  check("V no page errors", !errs.length, errs.join("; "));
  await ctx.close();
}
{ 
  const {ctx, p, errs} = await open("", MEM, "&wfg=1");
  await click(p, '[data-bot="go"]'); await runDone(p);
  for (let t = 0; t < 40 && (await server()).log.some(x => /^list:/.test(x.x || "") && x.t > Date.now() - 1500); t++) await p.waitForTimeout(250);   // the day's approvals done, as late in a real day
  const t0 = Date.now(); await fetch(BASE + "/day?d=12&offers=1");
  await p.waitForFunction(() => window.__ff.bot.run && window.__ff.bot.run.day === 12 && window.__ff.bot.run.took != null && window.__ff.bot.run.steps.some(s => s.sec === "marketing"), null, {timeout: 60000});
  await p.waitForTimeout(1500);
  const L = await server(), log = L.log.filter(x => x.t >= t0), deals = log.filter(x => x.m === "POST" && x.cmd === "B2B_DEAL"), list = log.find(x => x.m === "GET" && x.x === "list:B2B_IN");
  console.log("   day 12 timeline:", log.slice(0, 14).map(x => `${((x.t - t0)/1000).toFixed(2)}s ${x.m} ${x.cmd || x.x}`).join(" | "));
  const S = await steps(p), rep = await p.evaluate(() => window.__ff.report()), d12 = await p.evaluate(() => ({done: [...window.__ff.bot.days[12].done], r: window.__ff.bot.days[12].reports["d12:b2b:accept:12"] || {}}));
  check("W the deal is taken under 0.6 s after the new day", deals.length && deals[0].t - t0 < 600, deals.length ? (deals[0].t - t0) + " ms" : "no deal");
  check("W the offers were the day's first list screen", !!list && log.filter(x => /^list:/.test(x.x || "")).indexOf(list) === 0);
  check("W one Americano deal: offer 12, not 14 too", deals.length === 1 && /id=12/.test(deals[0].q) && L.S.offers[12] === "in" && L.S.offers[14] === "open", deals.map(x => x.q).join(", "));
  check("W the plan's accept booked as done", d12.done.includes("d12:b2b:accept:12") && d12.r.status === "done" && /moment the day began/.test(d12.r.note) && d12.r.qty === 3000 && d12.r.price === 14, JSON.stringify(d12.r));
  check("W the log says when", /took offer 12: 3,000 Americano at 14, \d+ ms into the day/.test(rep));
  check("W the rest of the day's plan ran", d12.done.length >= 3, d12.done.join(", "));
  check("W no list screen read too soon", !log.some(x => x.m === "SLOW"));
  check("W no page errors", !errs.length, errs.join("; "));
  await ctx.close();
}
{ 
  const {ctx, p, errs} = await open("", MEM, "&wfg=1");
  await click(p, '[data-bot="snap"]'); await click(p, '[data-bot="go"]'); await runDone(p);
  const t0 = Date.now(); await fetch(BASE + "/day?d=12&offers=1");
  await p.waitForFunction(() => window.__ff.bot.run && window.__ff.bot.run.day === 12 && window.__ff.bot.run.took != null && window.__ff.bot.run.steps.some(s => s.sec === "marketing"), null, {timeout: 60000});
  const L = await server(), deals = L.log.filter(x => x.t >= t0 && x.m === "POST" && x.cmd === "B2B_DEAL"), m = await memOf(p), rep = await p.evaluate(() => window.__ff.report());
  const r = await p.evaluate(() => window.__ff.bot.days[12].reports["d12:b2b:accept:12"] || {});
  check("W2 off: the plan took offer 12", deals.length === 1 && r.status === "done" && !/moment the day began/.test(r.note) && !/into the day/.test(rep) && m.snap === false, JSON.stringify(r));
  check("W2 no page errors", !errs.length, errs.join("; "));
  await ctx.close();
}
{ 
  const {ctx, p, errs} = await open("", MEM, "&wfg=1");
  await click(p, '[data-bot="dry"]'); await click(p, '[data-bot="go"]'); await runDone(p);
  await fetch(BASE + "/day?d=12&offers=1");
  await p.waitForFunction(() => window.__ff.bot.run && window.__ff.bot.run.day === 12 && window.__ff.bot.run.took != null, null, {timeout: 60000});
  const L = await server(), rep = await p.evaluate(() => window.__ff.report());
  check("W3 practice: would take offer 12, nothing sent", /practice, day 12: would take offer 12: 3,000 Americano at 14 at once/.test(rep) && !L.log.some(x => x.m === "POST"));
  check("W3 no page errors", !errs.length, errs.join("; "));
  await ctx.close();
}
{ 
  const {ctx, p, errs} = await open("", MEM, "&wfg=1");
  await click(p, '[data-tab="deals"]'); await click(p, '[data-b2b="demon"]'); await click(p, '[data-tab="bot"]');
  await click(p, '[data-bot="go"]'); await runDone(p);
  const t0 = Date.now(); await fetch(BASE + "/day?d=6&offers=1");
  await p.waitForFunction(() => window.__ff.bot.run && window.__ff.bot.run.day === 6 && window.__ff.bot.run.took != null, null, {timeout: 60000});
  await p.waitForTimeout(1500);
  const L = await server(), log = L.log.filter(x => x.t >= t0 && x.m === "POST"), deals = log.filter(x => x.cmd === "B2B_DEAL"), bids = log.filter(x => x.cmd === "B2B_BID");
  const mode = await p.evaluate(() => (JSON.parse(localStorage.getItem("ff-reader:" + location.host + ":14:b2b")) || {}).mode);
  check("W4 demon grab-all button turns grab-all on", mode === "all", mode);
  check("W4 day 6 (before 4/10): both Americano deals taken, not one per product", deals.length === 2 && L.S.offers[12] === "in" && L.S.offers[14] === "in", deals.map(x => x.q).join(", "));
  check("W4 bids on the bid offer too", bids.length === 1 && L.S.offers[13] === "in", bids.map(x => x.q).join(", "));
  check("W4 all sent under 1.5 s after the new day", log.length && Math.max(...[...deals, ...bids].map(x => x.t)) - t0 < 1500, log.length ? (Math.max(...log.map(x => x.t)) - t0) + " ms" : "");
  check("W4 no page errors", !errs.length, errs.join("; "));
  await ctx.close();
}
{ 
  const {ctx, p, errs} = await open();
  const setWh = (city, m2) => p.evaluate(new Function(`${sh('[data-wh="city"]')}.value = ${JSON.stringify(city)}; ${sh('[data-wh="m2"]')}.value = "${m2}"; ${sh('[data-wh="set"]')}.click();`));
  await setWh("Dusseldorf", 2000);
  await p.evaluate(pl => window.__ff.plan(pl), PLAN); await click(p, '[data-bot="go"]'); await runDone(p);
  let S = await steps(p), L = await server();
  const mine = S.find(s => /^you:wh:/.test(s.id)) || {}, theirs = S.find(s => s.id === "d5:space:warehouse") || {}, posts = L.log.filter(x => x.m === "POST" && x.cmd === "SPACE_MANAGE");
  check("Y Dusseldorf warehouse 2000 m2, its 30-day contract kept", L.S.whs[26].area === 2000 && posts.some(x => /rent26=2000/.test(x.body) && /terms26=30/.test(x.body)) && mine.st === "done", posts.map(x => x.body).join(" | "));
  check("Y the plan's warehouse step left to the team's size", theirs.st === "skipped" && /you set the Dusseldorf warehouse to 2,000 m²/.test(theirs.why), JSON.stringify(theirs));
  check("Y the calculator gets the size", await p.evaluate(() => (window.__ff.data().whUser || {}).Dusseldorf?.m2 === 2000));
  check("Y the Bot tab shows it", /Dusseldorf 2,000 m²/.test(await p.evaluate(new Function(`return ${sh('[data-f="whsum"]')}.textContent`))));
  await setWh("Dusseldorf", 1100);   // rounded up to 1500: space given back
  await p.waitForFunction(() => (window.__ff.bot.run.steps.find(s => /^you:wh:.*:1500:/.test(s.id)) || {}).state === "done", null, {timeout: 30000});
  L = await server();
  check("Y set lower: 1500 m2 (whole 500 steps), space given back", L.S.whs[26].area === 1500 && L.log.some(x => x.m === "POST" && /rent26=1500/.test(x.body || "")), "area " + L.S.whs[26].area);
  await p.evaluate(new Function(`${sh('[data-wh="del"]')}.click()`));
  check("Y let the calculator decide again", !(await memOf(p)).whUser && /the calculator decides/.test(await p.evaluate(new Function(`return ${sh('[data-f="whsum"]')}.textContent`))));
  check("Y no page errors", !errs.length, errs.join("; "));
  await ctx.close();
}
{ 
  const {ctx, p, errs} = await open("", MEM, "&fee=50000");
  const d0 = await p.evaluate(() => window.__ff.data());
  check("Z the report fee read from the Media screen", d0.reportFee === 50000, String(d0.reportFee));
  await fetch(BASE + "/day?d=6&fee=250000&news=" + encodeURIComponent("Day 9: the Market Report fee goes up to 250,000 EUR per day"));
  await p.waitForFunction(() => window.__ff.data().day === 6 && window.__ff.data().reportFee === 250000, null, {timeout: 30000}).catch(() => {});
  const d1 = await p.evaluate(() => window.__ff.data());
  check("Z the new fee goes out the next day", d1.reportFee === 250000 && d1.reportFeeDay === 6, String(d1.reportFee));
  check("Z the game's news line goes out with its day", (d1.events || []).some(e => e.day === 9 && /250,000 EUR per day/.test(e.text)), JSON.stringify(d1.events));
  check("Z no dashboard lines taken as news", !(d1.events || []).some(e => /Cash in Bank|Cost - /.test(typeof e === "string" ? e : e.text)));
  const alerts = [{id: "ev:report9", kind: "event", day: 9, text: "Day 9 (in 3 days): the Market Report fee goes up to 250,000 EUR per day"}];
  await p.evaluate(pl => window.__ff.plan(pl), {...only(s => s.section === "marketing"), day: 6, alerts});
  await click(p, '[data-tab="live"]'); await p.waitForTimeout(300);
  const heads = () => p.evaluate(new Function(`return ${sh('[data-f="heads"]')}.innerText`));
  check("Z the heads-up shows on the Live tab", /Heads-up[\s\S]*250,000 EUR per day/.test(await heads()), await heads());
  await click(p, '[data-a="hush"]'); await p.waitForTimeout(200);
  check("Z Hide hides it, remembered", !(await heads()).trim() && ((await memOf(p)).hushed || []).includes("ev:report9"));
  const L = await server();
  check("Z the report's buy link never opened", !L.log.some(x => /MKT_REPORT/.test((x.cmd || "") + (x.q || ""))));
  check("Z no page errors", !errs.length, errs.join("; "));
  await ctx.close();
}
{   // M14x: Configuration's product costs can be in another currency than the game's vendors (HKD game 2026-12-04: vendor 32.59 vs Configuration 4.28):
  // the reader scales the setup's costs and prices by the vendor-to-Configuration ratio, so the calculator plans with prices the vendor really asks
  const mem = {...MEM, setup: {...MEM.setup, products: MEM.setup.products.map(p => ({...p, cost: p.cost/7.6, price: p.price/7.6}))}};
  const {ctx, p, errs} = await open("", mem, "&m14=1&cash=2000000");
  await p.waitForFunction(() => (window.__ff.data().products || []).some(x => x.name === "Americano" && x.cost > 5), null, {timeout: 30000}).catch(() => {});
  const ps = await p.evaluate(() => (window.__ff.data().products || []).map(x => x.name + " " + x.cost + "/" + x.price));
  check("M14x costs follow the vendor's currency (Americano 10 at the vendor)", ps.some(x => /^Americano 10\//.test(x)) && ps.some(x => /^Hot Chocolate 13\//.test(x)), ps.join(", "));
  check("M14x no page errors", !errs.length, errs.join("; "));
  await ctx.close();
}
{   // M14y: the vendor asks more than Configuration's cost in the same money (2026-12-08: 5.59 vs 4.2, every stock order skipped "the plan allows up to 4.28"),
  // also when an earlier read already saved fx 1: the bot and calculator use the vendor's price as the cost, selling prices stay as they are
  const mem = {...MEM, setup: {...MEM.setup, fx: 1, products: MEM.setup.products.map(p => ({...p, cost: +(p.cost/1.3).toFixed(2)}))}};
  const {ctx, p, errs} = await open("", mem, "&m14=1&cash=2000000");
  await p.waitForFunction(() => (window.__ff.data().products || []).some(x => x.name === "Americano" && x.cost === 10), null, {timeout: 30000}).catch(() => {});
  const ps = await p.evaluate(() => (window.__ff.data().products || []).map(x => x.name + " " + x.cost + "/" + x.price));
  const pr = MEM.setup.products.find(x => x.name === "Americano").price;
  check("M14y costs follow the vendor's price, selling price unchanged", ps.includes("Americano 10/" + pr) && ps.some(x => /^Hot Chocolate 13\//.test(x)), ps.join(", "));
  check("M14y no page errors", !errs.length, errs.join("; "));
  await ctx.close();
}
{   // EA: on a new day the store stock orders go out once sales and stock are read, before the rest of the day's read (B2B orders, Web Market)
  // (2026-12-08: orders went out 16-23 s into a ~40 s day because the bot waited for the whole read)
  const {ctx, p, errs} = await open();
  await click(p, '[data-bot="go"]'); await runDone(p);
  const t6 = Date.now(); await fetch(BASE + "/day?d=6");
  for (let i = 0; i < 120 && !(await server()).log.some(x => x.t >= t6 && x.m === "POST" && x.cmd === "BUY_FG"); i++) await p.waitForTimeout(250);
  for (let i = 0; i < 120 && !(await server()).log.some(x => x.t >= t6 && x.x === "list:B2BSOS"); i++) await p.waitForTimeout(250);
  const L = (await server()).log.filter(x => x.t >= t6), buy = L.findIndex(x => x.m === "POST" && x.cmd === "BUY_FG"), rest = L.findIndex(x => x.m === "GET" && x.x === "list:B2BSOS");
  console.log("   day 6:", L.map(x => x.m + ":" + (x.cmd || x.x || x.act || "")).join(" "));
  check("EA day 6: the stock order goes out before the B2B sales orders and Web Market are read", buy >= 0 && rest >= 0 && buy < rest, `buy ${buy}, rest ${rest}`);
  check("EA day 6: bought once", L.filter(x => x.m === "POST" && x.cmd === "BUY_FG").length === 1);
  check("EA no page errors", !errs.length, errs.join("; "));
  await ctx.close();
}
{   // LG: the bot's log keeps 2,000 lines (about a whole game), not 400 (user, 2026-12-08)
  const {ctx, p, errs} = await open();
  const n = await p.evaluate(async () => {
    window.__ff.stop(); const k = "ff-reader-log:" + location.host;
    localStorage.setItem(k, JSON.stringify(Array.from({length: 1990}, (_, i) => [Date.now() - 1e6 + i, "14", "old line " + i])));
    const s = document.createElement("script"); s.src = "/reader.js?t=" + Date.now(); document.head.appendChild(s);
    for (let i = 0; i < 100 && JSON.parse(localStorage.getItem(k)).length <= 1990; i++) await new Promise(r => setTimeout(r, 100));
    return JSON.parse(localStorage.getItem(k)).length;
  });
  check("LG the log keeps up to 2,000 lines", n > 1990 && n <= 2000, n);
  check("LG no page errors", !errs.length, errs.join("; "));
  await ctx.close();
}
{   // MK: the game keeps marketing at its lowest amount (HKD game 2026-12-11: asked 374, the game kept 1,552): not a failure, and the bot doesn't stop
  const plan = {...only(() => false), planId: "test-mkmin", budgets: {...PLAN.budgets, marketing: 20000}};
  plan.steps = [{id: "d5:mkt:Berlin:MA", seq: 1, section: "marketing", action: "set", target: "Berlin", price: 374, agency: "MA", cost: 374},
    {id: "d5:mkt:Cologne:MA", seq: 2, section: "marketing", action: "set", target: "Cologne", price: 327, agency: "MA", cost: 327}];
  const {ctx, p, errs} = await open("", MEM, "&m14=1&cash=2000000&mkmin=1552");
  await p.evaluate(pl => window.__ff.plan(pl), plan); await click(p, '[data-bot="go"]'); await runDone(p);
  const S = await steps(p), on = await p.evaluate(() => window.__ff.bot.on);
  for (const s of S) console.log("  ", s.sec, s.t, "=>", s.st, "|", s.why);
  check("MK marketing kept at the game's lowest amount isn't a failure", S.length === 2 && S.every(s => s.st !== "failed" && /1552|1,552/.test(s.why)), S.map(s => s.st + " " + s.why).join(" | "));
  check("MK the bot keeps running", on);
  check("MK no page errors", !errs.length, errs.join("; "));
  await ctx.close();
}
{   // MX: marketing by age (user, 2026-12-18). Each city's budget splits over Media A/B/C by its population; amounts are whole multiples of the game's own increment × a multiplier. One plan step per store+media; in age mode one step covers all three.
  const mem = {...MEM, mkMode: "10", mkPop: {berlin: {e: 3.5, a: 1.5, k: 5.5}}};   // City A example: raw 33/14/52 → nearest-5 35/15/50 → 10% mode 40/10/50
  const plan = {...only(() => false), planId: "test-mkage", budgets: {...PLAN.budgets, marketing: 20000}};
  plan.steps = [...["MA", "MB", "MC"].map((ag, i) => ({id: `d5:mkt:Berlin:${ag}`, seq: i + 1, section: "marketing", action: "set", target: "Berlin", price: 999, agency: ag, cost: 999})),
    {id: "d5:mkt:Cologne:MA", seq: 4, section: "marketing", action: "set", target: "Cologne", price: 999, agency: "MA", cost: 999}];   // Cologne has no population typed
  const {ctx, p, errs} = await open("", mem, "&m14=1&cash=2000000&inc=100");   // increment 100: 40%→400, 10%→100, 50%→500
  await p.evaluate(pl => window.__ff.plan(pl), plan); await click(p, '[data-bot="go"]'); await runDone(p);
  const S = await steps(p), L = await server(), on = await p.evaluate(() => window.__ff.bot.on);
  for (const s of S) console.log("  ", s.sec, s.t, "=>", s.st, "|", s.why);
  check("MX 10% mode splits Berlin 40/10/50 × increment 100: A 400, B 100, C 500", L.S.mkt.MA[11] === 400 && L.S.mkt.MB[11] === 100 && L.S.mkt.MC[11] === 500, JSON.stringify({A: L.S.mkt.MA[11], B: L.S.mkt.MB[11], C: L.S.mkt.MC[11]}));
  const berlin = S.filter(s => s.t === "Berlin");
  check("MX one Berlin step is applied, the other two are covered", berlin.length === 3 && berlin.filter(s => s.st === "done").length === 3 && berlin.filter(s => /covered/.test(s.why)).length === 2, berlin.map(s => s.st + " " + s.why).join(" | "));
  check("MX a store with no population typed is skipped, not failed", S.some(s => s.t === "Cologne" && s.st === "skipped" && /population/.test(s.why)), S.filter(s => s.t === "Cologne").map(s => s.st + " " + s.why).join(" | "));
  check("MX no failures, bot still running", S.every(s => s.st !== "failed") && on, S.map(s => s.st).join(","));
  check("MX no page errors", !errs.length, errs.join("; "));
  await ctx.close();
}
{   // MY: 5% mode with a multiplier. Same City A population: 5% keeps 35/15/50; mul 2 doubles each media's steps. increment 100 → A 1400, B 600, C 2000.
  const mem = {...MEM, mkMode: "5", mkMul: 2, mkPop: {berlin: {e: 3.5, a: 1.5, k: 5.5}}};
  const plan = {...only(() => false), planId: "test-mkage5", budgets: {...PLAN.budgets, marketing: 20000}};
  plan.steps = ["MA", "MB", "MC"].map((ag, i) => ({id: `d5:mkt:Berlin:${ag}`, seq: i + 1, section: "marketing", action: "set", target: "Berlin", price: 999, agency: ag, cost: 999}));
  const {ctx, p, errs} = await open("", mem, "&m14=1&cash=2000000&inc=100");
  await p.evaluate(pl => window.__ff.plan(pl), plan); await click(p, '[data-bot="go"]'); await runDone(p);
  const S = await steps(p), L = await server(), on = await p.evaluate(() => window.__ff.bot.on);
  for (const s of S) console.log("  ", s.sec, s.t, "=>", s.st, "|", s.why);
  check("MY 5% mode 35/15/50 × 2 × increment 100: A 1400, B 600, C 2000", L.S.mkt.MA[11] === 1400 && L.S.mkt.MB[11] === 600 && L.S.mkt.MC[11] === 2000, JSON.stringify({A: L.S.mkt.MA[11], B: L.S.mkt.MB[11], C: L.S.mkt.MC[11]}));
  check("MY no failures, bot still running", S.length === 3 && S.every(s => s.st === "done") && on, S.map(s => s.st).join(","));
  check("MY no page errors", !errs.length, errs.join("; "));
  await ctx.close();
}
{   // GA: with grab-all on, slow deal answers don't hold up the day's sales read (HKD game 2026-12-11: from day 37 no day's read finished, so no stock orders or plan)
  const {ctx, p, errs} = await open("", MEM, "&wfg=1&dealms=6000");
  await click(p, '[data-tab="deals"]'); await click(p, '[data-b2b="demon"]'); await click(p, '[data-tab="bot"]');
  await click(p, '[data-bot="go"]'); await runDone(p);
  const t0 = Date.now(); await fetch(BASE + "/day?d=6&offers=1");
  for (let i = 0; i < 60 && !(await server()).log.some(x => x.t >= t0 && x.m === "GET" && x.x === "rtl_sales"); i++) await p.waitForTimeout(100);
  const L = (await server()).log.filter(x => x.t >= t0), sales = L.find(x => x.m === "GET" && x.x === "rtl_sales"), deal = L.find(x => x.m === "POST" && x.cmd === "B2B_DEAL");
  check("GA sales read while the deals are still answering", sales && deal && sales.t - deal.t < 3000, sales && deal ? (sales.t - deal.t) + " ms after the first deal" : JSON.stringify({sales: !!sales, deal: !!deal}));
  await p.waitForTimeout(7000);
  check("GA the deals still go through", (await server()).S.offers[12] === "in");
  check("GA no page errors", !errs.length, errs.join("; "));
  await ctx.close();
}
{   // ND: a deal we took shows no Deal button and no words in Mode 14 (HKD game 2026-12-11: grab-all and the plan tried it again every day, "no Deal button")
  const {ctx, p, errs} = await open("", MEM, "&wfg=1&blank=1");
  await click(p, '[data-tab="deals"]'); await click(p, '[data-b2b="demon"]'); await click(p, '[data-tab="bot"]');
  await click(p, '[data-bot="go"]'); await runDone(p);
  const t0 = Date.now(); await fetch(BASE + "/day?d=6");
  await p.waitForFunction(() => window.__ff.bot.run && window.__ff.bot.run.day === 6 && window.__ff.bot.run.took != null, null, {timeout: 60000}).catch(() => {});
  await p.waitForTimeout(1500);
  const rep = await p.evaluate(() => window.__ff.report()), st = await p.evaluate(() => (window.__ff.data().b2bOffers || []).filter(o => ["12", "14"].includes(String(o.id))).map(o => o.id + ":" + o.state));
  check("ND taken deals aren't tried again", !/no Deal button/.test(rep), (rep.match(/.*no Deal button.*/g) || []).slice(0, 2).join(" | "));
  check("ND taken deals aren't open in the data", st.length && !st.some(x => /:open$/.test(x)), st.join(", "));
  check("ND no page errors", !errs.length, errs.join("; "));
  await ctx.close();
}
{   // BU: grab-all bids the set number of dollars under the max bid (user, 2026-12-14); with nothing set it stays 3% under
  const {ctx, p, errs} = await open("", MEM, "&wfg=1");
  await click(p, '[data-tab="deals"]'); await click(p, '[data-b2b="demon"]');
  await p.evaluate(new Function(`const i = ${sh('[data-b2b="under"]')}; i.value = "0.5"; i.dispatchEvent(new Event("change", {bubbles: true, composed: true}));`));
  await click(p, '[data-tab="bot"]'); await click(p, '[data-bot="go"]'); await runDone(p);
  const t0 = Date.now(); await fetch(BASE + "/day?d=6&offers=1");
  for (let i = 0; i < 60 && !(await server()).log.some(x => x.t >= t0 && x.m === "POST" && x.cmd === "B2B_BID"); i++) await p.waitForTimeout(100);
  const bid = (await server()).log.find(x => x.t >= t0 && x.m === "POST" && x.cmd === "B2B_BID"), price = bid && new URLSearchParams(bid.body).get("bidprice");
  check("BU grab-all bids 0.50 under the max bid of 15.5", price === "15" || price === "15.00", price);
  check("BU the setting is kept", (JSON.parse(await p.evaluate(() => localStorage.getItem("ff-reader:" + location.host + ":14:b2b"))) || {}).under === 0.5);
  check("BU no page errors", !errs.length, errs.join("; "));
  await ctx.close();
}
{   // BC: the Bids tab sets one rule for the whole bot — bid this much over the item's cost price (not under the max). Hot Chocolate cost 12.52, +15% = 14.40, under the max 15.5
  const {ctx, p, errs} = await open("", MEM, "&wfg=1");
  await click(p, '[data-tab="deals"]'); await click(p, '[data-b2b="demon"]');
  await click(p, '[data-tab="bids"]');
  await p.evaluate(new Function(`const u = ${sh('[data-b2b="bidunit"]')}; u.value = "pct"; u.dispatchEvent(new Event("change", {bubbles: true, composed: true})); const i = ${sh('[data-b2b="bidfrom"]')}; i.value = "15"; i.dispatchEvent(new Event("change", {bubbles: true, composed: true}));`));
  await click(p, '[data-tab="bot"]'); await click(p, '[data-bot="go"]'); await runDone(p);
  const t0 = Date.now(); await fetch(BASE + "/day?d=6&offers=1");
  for (let i = 0; i < 60 && !(await server()).log.some(x => x.t >= t0 && x.m === "POST" && x.cmd === "B2B_BID"); i++) await p.waitForTimeout(100);
  const bid = (await server()).log.find(x => x.t >= t0 && x.m === "POST" && x.cmd === "B2B_BID"), price = bid && new URLSearchParams(bid.body).get("bidprice");
  check("BC bids 15% over cost 12.52 = 14.40", price === "14.4" || price === "14.40", price);
  check("BC the setting is kept", (q => q.bidFrom === 15 && q.bidUnit === "pct")(JSON.parse(await p.evaluate(() => localStorage.getItem("ff-reader:" + location.host + ":14:b2b"))) || {}));
  check("BC no page errors", !errs.length, errs.join("; "));
  await ctx.close();
}
{   // BM: the Max-bid toggle bids the highest the offer allows (15.5), ignoring the cost rule
  const {ctx, p, errs} = await open("", MEM, "&wfg=1");
  await click(p, '[data-tab="deals"]'); await click(p, '[data-b2b="demon"]');
  await click(p, '[data-tab="bids"]');
  await p.evaluate(new Function(`const c = ${sh('[data-b2b="bidmax"]')}; c.checked = true; c.dispatchEvent(new Event("change", {bubbles: true, composed: true}));`));
  await click(p, '[data-tab="bot"]'); await click(p, '[data-bot="go"]'); await runDone(p);
  const t0 = Date.now(); await fetch(BASE + "/day?d=6&offers=1");
  for (let i = 0; i < 60 && !(await server()).log.some(x => x.t >= t0 && x.m === "POST" && x.cmd === "B2B_BID"); i++) await p.waitForTimeout(100);
  const bid = (await server()).log.find(x => x.t >= t0 && x.m === "POST" && x.cmd === "B2B_BID"), price = bid && new URLSearchParams(bid.body).get("bidprice");
  check("BM max bid = the offer's max 15.5", price === "15.5" || price === "15.50", price);
  check("BM no page errors", !errs.length, errs.join("; "));
  await ctx.close();
}
{   // M14r: a raw material whose name is part of a product's name ("Chocolate" in "Hot Chocolate", like "Apple" in "Apple Juice") must not hide the product's box
  const mem = {...MEM, setup: {...MEM.setup, products: [...MEM.setup.products, {name: "Chocolate", price: 0, cost: 2, dim: 0.005, expire: 0, allow: "Yes", bom: []}]}};
  const {ctx, p, errs} = await open("", mem, "&m14=1&cash=2000000");
  await p.evaluate(pl => window.__ff.plan(pl), only(s => s.id === "d5:vendor:Berlin:Hot Chocolate", {planId: "test-m14r"})); await click(p, '[data-bot="go"]'); await runDone(p);
  const S = await steps(p), exec = (await server()).log.filter(x => x.m === "WIZ").map(x => new URLSearchParams(x.body));
  check("M14r Hot Chocolate bought though a raw material is called Chocolate", S.length === 1 && S[0].st === "done" && exec.some(b => b.get("P2") === "5000"), S.map(s => s.st + " " + s.why).join(" | "));
  check("M14r no page errors", !errs.length, errs.join("; "));
  await ctx.close();
}
{   // M14: Mode 14 buys through the 3-step wizard and asks each vendor for a discount once a day, after its orders
  const plan = only(s => s.section === "buy_store", {planId: "test-m14"});
  plan.steps = [...plan.steps, {id: "d5:wh:Americano", seq: 16, section: "buy_wh_goods", action: "buy", target: "Dusseldorf", product: "Americano", qty: 3000, qtyMin: 1000, qtyMax: 3000, unitPrice: 10, cost: 30000}];
  plan.budgets = {...plan.budgets, buy_store: 260000, buy_wh_goods: 40000};
  const {ctx, p, errs} = await open("", MEM, "&m14=1&cash=2000000");
  await p.evaluate(pl => window.__ff.plan(pl), plan); await click(p, '[data-bot="go"]'); await runDone(p);
  const S = await steps(p), L = await server(), W = L.log.filter(x => x.m === "WIZ"), body = x => new URLSearchParams(x.body);
  for (const s of S) console.log("  ", s.sec, s.t, s.pr || "", "=>", s.st, "|", s.why);
  check("M14 every buy step done", S.every(s => s.st === "done"), S.map(s => s.st).join(","));
  check("M14 the cheaper vendor (VFG1) picked", W.filter(x => /^vendor/.test(x.act)).every(x => x.act === "vendor1") && W.some(x => x.act === "vendor1"));
  const exec = W.filter(x => x.act === "ImmediateCash").map(body);
  check("M14 Berlin gets 6,000 Americano and 5,000 Hot Chocolate in one order", exec.some(b => b.get("destination_rtl") === "11" && b.get("P1") === "6000" && b.get("P2") === "5000"), exec.map(b => b.toString()).join(" | "));
  check("M14 Cologne gets 8,000 Bubble Milk Tea", exec.some(b => b.get("destination_rtl") === "17" && b.get("P3") === "8000"));
  check("M14 the warehouse order goes to Dusseldorf", exec.some(b => b.get("destination_whs") === "26" && b.get("P1") === "3000"));
  check("M14 each order confirmed", W.filter(x => x.act === "PurchaseExecute").length === exec.length && L.S.stock[11].P1 === 8000, L.S.stock[11].P1);
  check("M14 asked both vendors for a discount once, after the orders went out", L.S.neg.length === 2 && L.S.neg.every(n => n.content.length <= 200)
    && L.log.findIndex(x => x.m === "POST" && x.cmd === "REQUEST_VENDOR_DISCOUNT") > L.log.findIndex(x => x.m === "WIZ" && x.act === "PurchaseExecute"), JSON.stringify(L.S.neg));
  check("M14 learnt that Mode 14 orders approve themselves", JSON.stringify((await memOf(p)).selfApr) === '{"buy_store":true,"buy_wh_goods":true}', JSON.stringify((await memOf(p)).selfApr));
  const t1 = Date.now();
  await p.evaluate(pl => window.__ff.plan(pl), {...plan, planId: "test-m14b"}); await click(p, '[data-bot="go"]'); await runDone(p); await p.waitForTimeout(3000);
  const L2 = await server();
  check("M14 not asked again the same day", L2.S.neg.length === 2);
  check("M14 then no Transactions screen read after its orders", !L2.log.some(x => x.t >= t1 && /^list:(RTL|WHS)$/.test(x.x || "")), L2.log.filter(x => x.t >= t1 && /^list:/.test(x.x || "")).map(x => x.x).join(","));
  check("M14 no page errors", !errs.length, errs.join("; "));
  await ctx.close();
}
{   // M14b: practice sends nothing in Mode 14
  const {ctx, p} = await open("", MEM, "&m14=1&cash=2000000");
  await p.evaluate(pl => window.__ff.plan(pl), only(s => s.section === "buy_store", {planId: "test-m14p", budgets: {...PLAN.budgets, buy_store: 260000}}));
  await click(p, '[data-bot="dry"]'); await click(p, '[data-bot="go"]'); await runDone(p);
  const L = await server();
  check("M14b practice: no order and no discount request sent", !L.log.some(x => x.m === "WIZ" || x.m === "POST") && (await steps(p)).every(s => s.st === "done"), L.log.filter(x => x.m === "WIZ" || x.m === "POST").map(x => x.act || x.cmd).join(","));
  await ctx.close();
}
{   // M14c: Mode 14 has no Media screen: marketing goes through its wizard (Media A/B/C, every store's GBP/day, confirm)
  const plan = {...only(() => false), planId: "test-m14m", budgets: {...PLAN.budgets, marketing: 20000}};
  plan.steps = [{id: "d5:mkt:Berlin:MA", seq: 1, section: "marketing", action: "set", target: "Berlin", price: 3000, agency: "MA", cost: 3000},
    {id: "d5:mkt:Cologne:MC", seq: 2, section: "marketing", action: "set", target: "Cologne", price: 600, agency: "MC", cost: 600}];
  const {ctx, p, errs} = await open("", MEM, "&m14=1&cash=2000000");
  await p.evaluate(pl => window.__ff.plan(pl), plan); await click(p, '[data-bot="go"]'); await runDone(p);
  const S = await steps(p), L = await server(), W = L.log.filter(x => x.m === "WIZ");
  for (const s of S) console.log("  ", s.sec, s.t, "=>", s.st, "|", s.why);
  check("M14c both marketing steps done", S.length === 2 && S.every(s => s.st === "done"), S.map(s => s.st + " " + s.why).join(" | "));
  check("M14c Berlin 3,000 with Media A, Cologne 600 with Media C, the rest kept", L.S.mkt.MA[11] === 3000 && L.S.mkt.MC[17] === 600 && L.S.mkt.MA[17] === 2000 && L.S.mkt.MA[13] === 0, JSON.stringify(L.S.mkt));
  check("M14c one confirm per media", W.filter(x => x.act === "MarketingExecute").length === 2, W.map(x => x.act).join(","));
  const prep = await p.evaluate(() => Object.keys(localStorage).filter(k => /^ff-reader-log/.test(k)).map(k => localStorage.getItem(k)).join("").match(/Bot prep[^"]*/g) || []);
  check("M14c the bot's warm-up doesn't look for the Media screen Mode 14 hasn't got", !prep.length, prep.join(" | "));
  check("M14c no page errors", !errs.length, errs.join("; "));
  await ctx.close();
}
{   // MS: Mode 14 marketing a store already at its amount isn't re-sent (saves wizard round-trips so 7 stores fit the day). Server default MA: Berlin 5000, Cologne 2000
  const plan = {...only(() => false), planId: "test-m14ms", budgets: {...PLAN.budgets, marketing: 20000}};
  plan.steps = [{id: "d5:mkt:Berlin:MA", seq: 1, section: "marketing", action: "set", target: "Berlin", price: 5000, agency: "MA", cost: 5000},
    {id: "d5:mkt:Cologne:MA", seq: 2, section: "marketing", action: "set", target: "Cologne", price: 2000, agency: "MA", cost: 2000}];
  const {ctx, p, errs} = await open("", MEM, "&m14=1&cash=2000000");
  await p.evaluate(pl => window.__ff.plan(pl), plan); await click(p, '[data-bot="go"]'); await runDone(p);
  const S = await steps(p), L = await server(), W = L.log.filter(x => x.m === "WIZ");
  for (const s of S) console.log("  ", s.sec, s.t, "=>", s.st, "|", s.why);
  check("MS both marketing steps done", S.length === 2 && S.every(s => s.st === "done"), S.map(s => s.st + " " + s.why).join(" | "));
  check("MS nothing re-sent when already at the amount", W.filter(x => x.act === "MarketingExecute").length === 0, W.map(x => x.act).join(","));
  check("MS no page errors", !errs.length, errs.join("; "));
  await ctx.close();
}
{ // RO: team roles. A bot set to "B2B deals" does only the b2b part of the plan; the rest is left to teammates' bots
  const {ctx, p, errs} = await open("", {...MEM, role: "deals"});
  await p.evaluate(pl => window.__ff.plan(pl), only(s => ["b2b", "buy_store", "marketing"].includes(s.section))); await click(p, '[data-bot="go"]'); await runDone(p);
  const S = await steps(p), mine = S.filter(s => s.sec === "b2b"), rest = S.filter(s => s.sec !== "b2b");
  check("RO deals role runs the B2B steps", mine.length > 0 && mine.every(s => s.st === "done"), mine.map(s => s.id + ":" + s.st + " " + s.why).join(" | "));
  check("RO and leaves the rest to teammates", rest.length > 0 && rest.every(s => s.st === "skipped" && /teammate/.test(s.why)), rest.map(s => s.id + ":" + s.st + " " + s.why).join(" | "));
  check("RO role shown in the Bot tab", await p.evaluate(new Function(`return ${sh('[data-f="botrole"]')}.value`)) === "deals");
  const warn = await p.evaluate(() => window.__ff.bot.warn || "");
  const dayLine = await p.evaluate(() => (localStorage.getItem(Object.keys(localStorage).find(k => /^ff-reader-log/.test(k))) || "").match(/Day 5 done[^"]*/g) || []).then(a => a.pop() || "");
  check("RO the day's log line names the main reason steps were skipped", /Skipped mostly because: a teammate's bot does this part/.test(dayLine), dayLine);
  check("RO the Bot tab warns how many steps the role left to teammates", warn.includes(`left ${rest.length} steps`) && /Everything/.test(warn), warn);
  check("RO no page errors", !errs.length, errs.join("; "));
  await ctx.close();
}
{ // TM: a team shares one plan. The leader's bot (Marketing role) posts its calculator plan to the team note; a teammate's bot (Orders role) runs from it.
  // Each bot says on the note what it covers and did; the leader also does parts no teammate's bot covers (B2B here), a teammate never does.
  const pl = only(s => ["buy_store", "marketing", "b2b"].includes(s.section), {planId: "test-team"});
  const A = await open("", {...MEM, role: "market"}, "&m14=1&cash=2000000");
  await click(A.p, '[data-bot="teamnew"]'); await A.p.waitForFunction(() => JSON.parse(localStorage.getItem("ff-reader:" + location.host + ":14") || "{}").team);
  const code = (await memOf(A.p)).team;
  const B = await open("", {...MEM, role: "orders", team: code}, "", false);
  await click(B.p, '[data-bot="go"]'); await B.p.waitForTimeout(1500);
  await A.p.evaluate(pl => window.__ff.plan(pl), pl); await click(A.p, '[data-bot="go"]'); await runDone(A.p); await runDone(B.p);
  const SA = await steps(A.p), SB = await steps(B.p), st = (S, sec) => S.filter(s => s.sec === sec);
  for (const s of [...SA.map(s => ({...s, b: "A"})), ...SB.map(s => ({...s, b: "B"}))]) console.log("  ", s.b, s.sec, s.id, "=>", s.st, "|", s.why);
  check("TM teammate's bot runs the leader's plan", await B.p.evaluate(() => (window.__ff.bot.plans[5] || {}).from) === "team" && st(SB, "buy_store").some(s => s.st === "done"), SB.map(s => s.id + ":" + s.st).join(" "));
  check("TM leader does its own part and the part nobody covers", st(SA, "marketing").every(s => s.st === "done") && st(SA, "b2b").length && st(SA, "b2b").every(s => s.st === "done"), SA.map(s => s.id + ":" + s.st + " " + s.why).join(" | "));
  check("TM leader leaves store stock to the teammate's bot", st(SA, "buy_store").every(s => s.st === "skipped" && /teammate/.test(s.why)), st(SA, "buy_store").map(s => s.why).join(" | "));
  check("TM teammate never does parts outside its role", ["marketing", "b2b"].every(k => st(SB, k).every(s => s.st === "skipped")), SB.map(s => s.id + ":" + s.st).join(" "));
  await B.p.waitForTimeout(1500);
  const note = await (await fetch(BASE + "/team/" + code)).json(), bots = Object.values(note.bots || {});
  check("TM both bots post what they did today", bots.length === 2 && bots.every(x => x.day === 5 && x.done > 0), JSON.stringify(note.bots));
  check("TM the leader's plan is on the team note", note.plan && +note.plan.day === 5, JSON.stringify(note.plan && note.plan.day));
  const pane = await A.p.evaluate(new Function(`return ${sh('[data-f="team"]')}.innerText`));
  check("TM the Bot tab lists the team's bots", /Orders and space/.test(pane) && /day 5/.test(pane), pane);
  check("TM no page errors", !A.errs.length && !B.errs.length, [...A.errs, ...B.errs].join("; "));
  await A.ctx.close(); await B.ctx.close();
}
{   // DV: click pacing deviates up to 2.03% and nets zero over every run of 8 clicks (same average pace); the floor keeps it above the game's 1 s limit
  const {ctx, p, errs} = await open();
  const cys = await p.evaluate(() => window.__ff.devCycle ? Array.from({length: 3}, () => window.__ff.devCycle()) : [[1, 1, 1, 1, 1, 1, 1, 1]]);
  const flat = cys.flat(), DEV = 0.0203;
  const within = flat.every(f => f >= 1 - DEV - 1e-9 && f <= 1 + DEV + 1e-9);
  const balanced = cys.every(g => g.length === 8 && Math.abs(g.reduce((a, b) => a + b, 0) - 8) < 1e-9);
  const spread = Math.max(...flat) - Math.min(...flat);
  check("DV every click gap stays within 2.03%", within, flat.map(f => (f - 1).toFixed(4)).join(" "));
  check("DV each run of 8 nets zero (same average pace)", balanced, cys.map(g => (g.reduce((a, b) => a + b, 0) - 8).toExponential(1)).join(" "));
  check("DV the gaps actually vary", spread > 0, "spread " + spread.toFixed(4));
  check("DV no page errors", !errs.length, errs.join("; "));
  await ctx.close();
}
await b.close();
console.log(fails ? `${fails} FAILED` : "ALL PASS"); process.exit(fails ? 1 : 0);
