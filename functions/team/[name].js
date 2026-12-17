// FF team note, hosted on our own Cloudflare Pages so browser writes always go through
// (ntfy.sh started returning 403 to browser PUT/POST from the game origin). One shared
// doc per team code, kept in the FF_TEAM KV namespace: { bots: { <id>: <heartbeat> },
// plan, planBy, planAt }. The bot POSTs a JSON body { title, ... }:
//   title "plan"  -> { title:"plan", plan, by, at }  sets the leader's plan
//   title "bot"   -> { title:"bot", id, name, role, lead, day, done, skipped, failed, why, at }  one bot's heartbeat
// GET returns the whole doc. This path is NOT gated (see functions/_middleware.js), so the
// bot reaches it with no login, same as reader.js.

const KEY = name => "t:" + name;
const TTL = 10800;        // 3 h, like ntfy kept messages
const STALE = 600000;     // drop a bot's heartbeat after 10 min with no update

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,PUT,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Cache-Control": "no-store"
};

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { ...CORS, "Content-Type": "application/json" } });

export async function onRequest({ request, env, params }) {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });

  const kv = env.FF_TEAM;
  if (!kv) return json({ error: "team store not configured" }, 500);

  const key = KEY(params.name);
  const load = async () => { const raw = await kv.get(key); return raw ? JSON.parse(raw) : { bots: {}, plan: null }; };

  if (request.method === "GET") {
    const doc = await load();
    const now = Date.now();
    for (const id in doc.bots) if (!doc.bots[id] || now - (doc.bots[id].at || 0) > STALE) delete doc.bots[id];
    return json(doc);
  }

  if (request.method === "POST" || request.method === "PUT") {
    let x = {};
    try { x = JSON.parse(await request.text()); } catch (e) { return json({ error: "bad body" }, 400); }
    const doc = await load();
    if (x.title === "plan") { doc.plan = x.plan; doc.planBy = x.by; doc.planAt = x.at; }
    else if (x.id) { doc.bots[x.id] = x; }
    else return json({ error: "nothing to store" }, 400);
    await kv.put(key, JSON.stringify(doc), { expirationTtl: TTL });
    return json({ ok: true });
  }

  return new Response("method not allowed", { status: 405, headers: CORS });
}
