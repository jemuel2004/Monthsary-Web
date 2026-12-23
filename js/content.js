/* ==========================================================================
   For You ♡ — brings in the photos, songs and words you set on your admin page
   Online, her code is checked by the little server and only then are your
   photos, songs and words sent to her phone. Opened straight from your
   computer, the site shows a preview with the words in js/config.js.
   (No need to edit this file.)
   ========================================================================== */
(() => {
  'use strict';
  const L = window.Love;
  const { CFG } = L;
  const ONLINE = /^https?:$/.test(location.protocol);

  const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
  // objects mix together, lists and words replace
  function merge(into, from) {
    Object.keys(from || {}).forEach(k => {
      const v = from[k];
      if (v === undefined || v === null) return;
      if (isObj(v)) merge(isObj(into[k]) ? into[k] : (into[k] = {}), v);
      else into[k] = v;
    });
    return into;
  }

  // ask the server what the lock screen needs
  function hello() {
    if (!ONLINE || !window.fetch) return Promise.resolve({ mode: 'local' });
    const ctl = window.AbortController ? new AbortController() : null;
    const timer = setTimeout(() => ctl && ctl.abort(), 9000);
    return fetch('api/hello', { cache: 'no-store', signal: ctl ? ctl.signal : undefined })
      .then(r => {
        if (r.status >= 500) return { mode: 'offline' };
        if (!r.ok) return { mode: 'local' };                 // a host without the little server
        return r.json().then(j => (j && j.api === 1 ? Object.assign({ mode: 'api' }, j) : { mode: 'local' }),
          () => ({ mode: 'local' }));
      }, () => ({ mode: 'offline' }))
      .then(s => {
        clearTimeout(timer);
        if (s.mode === 'api' && s.public) {
          merge(CFG, s.public);
          L.applyTexts();
        }
        return s;
      });
  }
  let server = hello();

  let content = {};
  let opened = false;

  // 'client' | 'admin' | 'wrong' | 'slow' | 'setup' | 'offline'
  async function check(code) {
    let s = await server;
    if (s.mode === 'offline') { server = hello(); s = await server; }
    if (s.mode === 'offline') return 'offline';
    if (s.mode === 'local') {
      const want = String(CFG.previewCode || '').trim();
      return !want || code === want ? 'client' : 'wrong';
    }
    if (!s.kv || !s.ready) {           // maybe you just finished setting up: ask once more
      server = hello();
      s = await server;
      if (s.mode !== 'api' || !s.kv || !s.ready) return 'setup';
    }
    let r;
    try {
      r = await fetch('api/unlock', {
        method: 'POST', cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code })
      });
    } catch (_) { return 'offline'; }
    if (r.status === 429) return 'slow';
    if (r.status === 409) return 'setup';
    if (r.status >= 500) return 'offline';
    const j = await r.json().catch(() => null);
    if (!j || !j.ok) return 'wrong';
    if (j.role === 'admin') return 'admin';
    content = isObj(j.content) ? j.content : {};
    return 'client';
  }

  // put everything in place (called once the code is right): her name and words go in at
  // once (the envelope needs them), and the heavy part, building every chapter, waits for
  // build(), which runs while the envelope sits waiting for her "Yes"
  function open() {
    if (opened) return;
    opened = true;
    merge(CFG, content);
    L.applyConfig();
    if (window.SFX && window.SFX.refresh) window.SFX.refresh();
    L.runLater();
  }

  let built = false;
  function build() {
    if (built) return;
    built = true;
    try {
      open();
      L.Chapters.build();
      L.Player.init();
    } catch (err) { console.error(err); }       // never let this stop her from going on
    // her page waits behind the envelope: let it take part again now, while nothing moves
    // (letting go of "inert" restyles the whole page, which would stutter during the opening)
    const main = document.getElementById('main');
    if (main) { main.inert = false; main.removeAttribute('inert'); }
  }

  L.Content = { check, open, build, ready: () => server, merge };
})();
