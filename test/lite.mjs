// reader-lite.js on the stand-in game (Mode 14 wizards, Retail Sales table): one sales read, every store's order, marketing, nothing else sent
import { chromium } from "playwright";
const BASE = "http://localhost:" + (process.argv[2] || 8790);
const b = await chromium.launch(process.env.CHROMIUM ? {executablePath: process.env.CHROMIUM} : {});
let fails = 0;
const check = (name, ok, extra = "") => { console.log(`${ok ? "PASS" : "FAIL"} ${name}${extra ? " :: " + extra : ""}`); if (!ok) fails++; };
const server = async () => (await fetch(BASE + "/log")).json();
await (await fetch(BASE + "/reset?m14=1&lite=1&cash=2000000")).text();
const ctx = await b.newContext(), p = await ctx.newPage(), errs = [];
p.on("pageerror", e => errs.push(e.message));
await p.goto(BASE + "/game.html");
await p.evaluate(() => { const s = document.createElement("script"); s.src = "/reader-lite.js?t=" + Date.now(); document.head.appendChild(s); });
const dayLine = d => p.waitForFunction(d => (localStorage.getItem("ff-reader-log:" + location.host) || "").match(new RegExp(`Lite: Day ${d}: [^"]* in [\\d.]+ s`)), d, {timeout: 30000})
  .then(() => p.evaluate(d => (localStorage.getItem("ff-reader-log:" + location.host).match(new RegExp(`Lite: Day ${d}: [^"]*`, "g")) || []).pop(), d)).catch(() => "");

const l5 = await dayLine(5), L5 = await server(), W5 = L5.log.filter(x => x.m === "WIZ");
console.log("  ", l5);
check("L day 5: two stock orders (Berlin, Cologne)", W5.filter(x => x.act === "PurchaseExecute").length === 2, W5.map(x => x.act).join(","));
check("L Berlin's order carries every product, rounded to lots", L5.S.stock[11].P1 === 2500 && L5.S.stock[11].P2 === 1500 && L5.S.stock[11].P3 === 1000, JSON.stringify(L5.S.stock[11]));
check("L Cologne filled to 3.5 days of sales", L5.S.stock[17].P1 === 1600 && L5.S.stock[17].P2 === 1100 && L5.S.stock[17].P3 === 1100, JSON.stringify(L5.S.stock[17]));
check("L marketing = lowest Unit Sold (200) split 67/67/66, only open stores", L5.S.mkt.MA[11] === 67 && L5.S.mkt.MB[11] === 67 && L5.S.mkt.MC[11] === 66 && L5.S.mkt.MA[17] === 67 && L5.S.mkt.MC[17] === 66 && L5.S.mkt.MA[13] === 0, JSON.stringify(L5.S.mkt));
check("L nothing but the two wizards is sent", !L5.log.some(x => x.m === "POST"), L5.log.filter(x => x.m === "POST").map(x => x.cmd).join(","));
check("L day 5 done in under 5 s", +((l5.match(/in ([\d.]+) s/) || [])[1] || 99) < 5, l5);

await fetch(BASE + "/day?d=6");
const l6 = await dayLine(6), W6 = (await server()).log.filter(x => x.m === "WIZ" && x.t > Math.max(...W5.map(w => w.t)));
console.log("  ", l6);
check("L day 6: stock covered (yesterday's order counted), marketing unchanged: nothing sent", !W6.some(x => /Execute/.test(x.act)), W6.map(x => x.act).join(","));
check("L no page errors", !errs.length, errs.join("; "));
await b.close();
console.log(fails ? `${fails} FAILED` : "ALL PASS"); process.exit(fails ? 1 : 0);
