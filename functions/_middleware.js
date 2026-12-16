// FF access gate. Protects the human pages (install page + calculator) with one shared
// team password. The raw reader.js / fonts / lite / bookmark stay open so the bot keeps
// loading itself through Tampermonkey with no login, and the calc's embedded view
// (?embed=1, used by the bot inside the game tab) passes through too (it still has its
// own team passcode). The password is read from the GATE_PW environment variable set in
// the Cloudflare Pages dashboard, so it is never committed to this public repo.

const SALT = "ff-gate-v1";
const COOKIE = "ff_gate";

// Which paths need the password. Everything else (reader.js, reader-lite.js, fonts/*,
// og.png, ff-live.user.js, the bookmark page assets) is served openly.
export function gated(pathname) {
  const p = pathname.replace(/\/+$/, "") || "/";
  return p === "/" || p === "/index.html" || p === "/calc" || p === "/calc/index.html";
}

async function token(pw) {
  const bytes = new TextEncoder().encode(pw + SALT);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, "0")).join("");
}

function cookies(header) {
  const out = {};
  for (const part of (header || "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  return out;
}

function loginPage(wrong) {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>FF — sign in</title>
<meta name="robots" content="noindex">
<style>
:root{color-scheme:light}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0f1424;color:#e8ecf5;font:16px/1.5 system-ui,Segoe UI,Roboto,sans-serif}
.card{width:min(360px,calc(100vw - 32px));background:#171d31;border:1px solid #273150;border-radius:14px;padding:28px 26px;box-shadow:0 10px 40px rgba(0,0,0,.4)}
h1{margin:0 0 4px;font-size:20px}
p{margin:0 0 18px;color:#9aa6c4;font-size:14px}
label{display:block;font-size:13px;color:#9aa6c4;margin:0 0 6px}
input{width:100%;padding:11px 12px;border-radius:9px;border:1px solid #39456b;background:#0f1424;color:#e8ecf5;font-size:15px}
input:focus{outline:2px solid #2445A8;border-color:#2445A8}
button{margin-top:16px;width:100%;padding:11px;border:0;border-radius:9px;background:#2445A8;color:#fff;font-size:15px;font-weight:600;cursor:pointer}
button:hover{background:#2d54c6}
.err{margin-top:12px;color:#ff8d8d;font-size:13px${wrong ? "" : ";display:none"}}
</style></head>
<body><form class="card" method="POST">
<h1>Team FF</h1>
<p>Enter the team password to continue.</p>
<label for="pw">Password</label>
<input id="pw" name="pw" type="password" autocomplete="current-password" autofocus required>
<button type="submit">Enter</button>
<div class="err">Wrong password. Try again.</div>
</form></body></html>`;
}

export async function onRequest(context) {
  const { request, env, next } = context;
  const url = new URL(request.url);

  // Open assets and the bot's embedded calc pass straight through.
  if (!gated(url.pathname) || url.searchParams.get("embed") === "1") return next();

  const pw = env && env.GATE_PW;
  if (!pw) return next();   // not configured yet: fail open rather than lock everyone out

  const good = await token(pw);

  // Login submission.
  if (request.method === "POST") {
    const form = await request.formData();
    if (String(form.get("pw") || "") === pw) {
      return new Response(null, {
        status: 303,
        headers: {
          "Location": url.pathname + url.search,
          "Set-Cookie": `${COOKIE}=${good}; Path=/; Max-Age=2592000; HttpOnly; Secure; SameSite=Lax`
        }
      });
    }
    return new Response(loginPage(true), { status: 401, headers: { "Content-Type": "text/html; charset=utf-8" } });
  }

  // Already signed in?
  if (cookies(request.headers.get("Cookie"))[COOKIE] === good) return next();

  // Otherwise show the login page.
  return new Response(loginPage(false), { status: 401, headers: { "Content-Type": "text/html; charset=utf-8" } });
}
