// ==UserScript==
// @name         FF live (loads by itself)
// @namespace    https://profeinty.github.io/Secret-FF-Doomsday-Project/
// @version      1.2
// @description  Loads the FF reader and bot on the MonsoonSIM game tab every time it opens, so there is no bookmark to click.
// @match        https://*.monsoonsim.com/*/game_player.html*
// @run-at       document-idle
// @grant        none
// @downloadURL  https://i-js-smoked-this-shi-out.pages.dev/ff-live.user.js
// @updateURL    https://i-js-smoked-this-shi-out.pages.dev/ff-live.user.js
// ==/UserScript==
(() => {
  if (window.__ff) return;   // already running (the bookmark was clicked first)
  const mode = location.pathname.split("/").filter(Boolean)[0] || "";
  window.__FF_MODE = /^1[0-9]i?$/i.test(mode) ? mode : "14";   // the game's address names its mode: /14/...
  const s = document.createElement("script");
  s.charset = "utf-8";
  s.src = "https://i-js-smoked-this-shi-out.pages.dev/reader.js?t=" + Date.now();   // always the newest reader (Cloudflare Pages)
  (document.head || document.documentElement).appendChild(s);
})();
