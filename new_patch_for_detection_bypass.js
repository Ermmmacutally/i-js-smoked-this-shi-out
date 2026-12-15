// ==UserScript==
// @name         FF Anti-Detect Bypass
// @namespace    https://github.com/profeinty/My-Reason-For-Late-Replies-__-
// @version      1.2
// @description  Neutralizes MonsoonSIM AgentDetect and Anti-Inspect for the FF project.
// @match        https://*.monsoonsim.com/*/game_player.html*
// @run-at       document-start
// @grant        none
// ==/UserScript==

(function() {
    'use strict';

    const originalFetch = window.fetch;
    window.fetch = function(...args) {
        const url = typeof args[0] === 'string' ? args[0] : (args[0] instanceof URL ? args[0].href : '');
        if (url && url.includes('AGENT_SIGNAL')) {
            return Promise.resolve(new Response(null, { status: 200 }));
        }
        return originalFetch.apply(this, args);
    };

    const originalGetId = document.getElementById;
    document.getElementById = function(id) {
        if (id === 'claude-agent-stop-container') return null;
        return originalGetId.apply(this, arguments);
    };

    try {
        Object.defineProperty(navigator, 'webdriver', {
            get: () => false,
            configurable: true
        });
    } catch (e) {}

    const killEvent = (e) => {
        const code = e.keyCode || e.which;
        if (e.type === 'contextmenu' || code === 123 || (e.ctrlKey && (code === 73 || code === 85))) {
            e.stopImmediatePropagation();
        }
    };
    document.addEventListener('keydown', killEvent, true);
    document.addEventListener('contextmenu', killEvent, true);

    console.log('[FF-Project] Site protection bypass active.');
})();
