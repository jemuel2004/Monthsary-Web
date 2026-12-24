/* ==========================================================================
   For You ♡ — the shared magic (helpers, flowers, photos, fireworks, scrolling)
   (No need to edit this file — your words, photos and songs are in js/config.js)
   ========================================================================== */
(() => {
  'use strict';

  /* ------------------------------------------------------------------ */
  /*  little helpers                                                     */
  /* ------------------------------------------------------------------ */
  const CFG = window.LOVE_CONFIG || {};
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const get = (o, path) => path.split('.').reduce((v, k) => (v == null ? v : v[k]), o);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = n => String(n).padStart(2, '0');
  const fmtTime = s => { if (!isFinite(s) || s < 0) s = 0; s = Math.floor(s); return `${Math.floor(s / 60)}:${pad(s % 60)}`; };
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const txt = (path, fallback = '') => { const v = get(CFG, path); return typeof v === 'string' && v.trim() ? v.trim() : fallback; };
  const sfx = (name, o) => { if (window.SFX) window.SFX.play(name, o); };
  const cssUrl = u => `url("${String(u).replace(/"/g, '%22')}")`;

  const html = document.documentElement;
  const DPR = Math.min(window.devicePixelRatio || 1, 2);
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FINE = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const small = () => innerWidth < 640;
  if (REDUCED) html.classList.add('rm');
  if (FINE) html.classList.add('fine');

  /* Two little rules that keep every movement on the phone's graphics chip:
     · an entrance that is over lets go of its element. (As long as a finished animation stays
       attached, the element's next movement would be drawn by the page itself, and stutter.)
     · the same for the movements that js plays once */
  addEventListener('animationend', e => {
    if (!e.pseudoElement && /^(cardIn|riseIn|fadeUp|fadeIn|hangDrop)$/.test(e.animationName)) e.target.style.animation = 'none';
  });
  function move(el, frames, o) {
    if (!el.animate) return null;
    const a = el.animate(frames, o);
    a.addEventListener('finish', () => a.cancel());
    return a;
  }
  // new words come up softly (the ones before them let go first)
  const popping = new WeakMap();
  const pop = (el, ms = 450) => {
    const old = popping.get(el);
    if (old) old.cancel();
    const a = move(el, [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }],
      { duration: ms, easing: 'cubic-bezier(.22, 1, .36, 1)' });
    popping.set(el, a);
    return a;
  };

  let herName = String(CFG.herName || 'My Love').trim();
  let yourName = String(CFG.yourName || 'Me').trim();
  const HEART_PATH = 'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z';
  const HEART_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-heart"/></svg>';
  const PINKS = ['#ff8fab', '#ff6b95', '#ffc2d1', '#e0577f', '#f9a8d4', '#ffd6e0', '#ff4d7e'];
  const state = { stage: 'lock' };
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

  /* ------------------------------------------------------------------ */
  /*  her name, your name, and all the little texts                      */
  /* ------------------------------------------------------------------ */
  function applyTexts() {
    document.title = `For ${herName} ♡`;
    $$('[data-her-name]').forEach(el => (el.textContent = herName));
    $$('[data-your-name]').forEach(el => (el.textContent = yourName));
    $$('[data-text]').forEach(el => {
      const v = get(CFG, el.dataset.text);
      if (typeof v === 'string' && v.trim()) el.textContent = v;
    });
  }
  applyTexts();

  /* The chapters wait until her code is right (online, that's when her photos,
     songs and words arrive). Their scripts hand themselves in here. */
  const later = [];
  const runLater = () => { while (later.length) later.shift()(); };

  // "Happy Monthsary" -> ["Happy", "Monthsary"]
  function titleParts(t) {
    const w = String(t || '').trim().split(/\s+/).filter(Boolean);
    return w.length < 2 ? ['', w.join(' ')] : [w[0], w.slice(1).join(' ')];
  }

  /* ------------------------------------------------------------------ */
  /*  dates and monthsaries                                              */
  /* ------------------------------------------------------------------ */
  function parseDate(s) {
    const m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(String(s || '').trim());
    if (!m) return null;
    const d = new Date(+m[1], +m[2] - 1, +m[3]);
    return isNaN(d.getTime()) ? null : d;
  }
  const fmtDate = (d, o) => d.toLocaleDateString('en-US', o || { month: 'long', day: 'numeric', year: 'numeric' });
  let START = parseDate(CFG.startDate);

  function monthsaryIn(y, m) {
    const last = new Date(y, m + 1, 0).getDate();
    return new Date(y, m, Math.min(START.getDate(), last));
  }
  // the monthsary just before now, the next one, and whether today is the day
  function monthsaries(now = new Date()) {
    if (!START || START > now) return null;
    const y = now.getFullYear(), m = now.getMonth();
    const here = monthsaryIn(y, m);
    let prev, next;
    if (here <= now) { prev = here; next = monthsaryIn(m === 11 ? y + 1 : y, (m + 1) % 12); }
    else { next = here; prev = monthsaryIn(m === 0 ? y - 1 : y, (m + 11) % 12); }
    if (prev < START) prev = START;
    const today = prev > START && prev.getFullYear() === now.getFullYear() &&
      prev.getMonth() === now.getMonth() && prev.getDate() === now.getDate();
    return { prev, next, today };
  }

  /* ------------------------------------------------------------------ */
  /*  splitting titles into words / letters for the 3D animations        */
  /* ------------------------------------------------------------------ */
  function splitWords(el) {
    const text = el.textContent.replace(/\s+/g, ' ').trim();
    if (!text) return;
    el.setAttribute('aria-label', text);
    el.innerHTML = text.split(' ').map((w, i) =>
      `<span class="wd" aria-hidden="true" style="--wi:${i}"><span class="wd-i">${esc(w)}</span></span>`).join(' ');
  }
  function splitChars(el) {
    const text = el.textContent.replace(/\s+/g, ' ').trim();
    let i = 0;
    el.innerHTML = text.split(' ').map(w =>
      `<span class="sw">${Array.from(w).map(c => `<span class="ch" style="--ci:${i++}"><span class="ch-i">${esc(c)}</span></span>`).join('')}</span>`
    ).join('<span class="sp"> </span>');
    el.style.setProperty('--cn', i);
    return $$('.ch', el);
  }

  // Big script words that are written from left to right, and a gold light that passes over them.
  // The words sit still inside a soft-edged window that moves (window and words move against each
  // other), so nothing has to be drawn again and again: see .wr and .gl in style.css.
  function bigWords(el, text, gold) {
    const t = esc(text);
    el.innerHTML = `<span class="wr"><span class="wr-in">${t}</span></span>` +
      (gold && !REDUCED ? `<span class="gl" aria-hidden="true"><span class="gl-in">${t}</span></span>` : '');
  }

  /* ------------------------------------------------------------------ */
  /*  drawing: a little helper beside the page does it (see js/draw.js), */
  /*  so nothing that glitters ever slows her scrolling down             */
  /* ------------------------------------------------------------------ */
  const Draw = (() => {
    const all = [];
    let helper = null, how = '';                  // '' → 'asked' → 'helper', or 'page'
    const waiting = {};
    let asks = 0;

    function ask() {
      how = 'page';
      if (!/^https?:$/.test(location.protocol) || !window.Worker || !window.OffscreenCanvas ||
        !HTMLCanvasElement.prototype.transferControlToOffscreen) return;
      try { helper = new Worker('js/draw.js'); } catch (_) { return; }
      how = 'asked';
      helper.addEventListener('message', e => {
        const m = e.data || {};
        if (m.done) { if (waiting[m.done]) waiting[m.done](); delete waiting[m.done]; return; }
        if (!('ready' in m)) { if (all[m.id]) all[m.id].hear(m.m); return; }
        if (!m.ready) { giveUp(); return; }
        how = 'helper';
        all.forEach(s => { s.sent = null; });
      });
      helper.addEventListener('error', giveUp);
    }
    // no helper after all: fresh canvases take over, right here on the page
    function giveUp() {
      if (how !== 'asked') return;
      how = 'page';
      helper.terminate();
      all.forEach(s => {
        const fresh = s.cv.cloneNode(), sent = s.sent;
        s.cv.replaceWith(fresh);
        s.cv = fresh;
        here(s);
        sent.forEach(m => s.post(m));
      });
    }
    function here(s) {
      s.sent = null;
      s.post = window.LoveDraw(s.kind, s.cv, s.o, m => s.hear(m));
    }

    // draws "kind" on this canvas. You get back a way to say what should happen on it
    function on(cv, kind, o, hear = () => {}) {
      if (!how) ask();
      let w = cv.offsetWidth, h = cv.offsetHeight;
      const s = { cv, kind, hear, sent: how === 'asked' ? [] : null, post: null, o: Object.assign({ w, h, dpr: DPR, small: small(), calm: REDUCED }, o) };
      const id = all.push(s) - 1;
      if (how === 'page') here(s);
      else {
        const off = cv.transferControlToOffscreen();
        helper.postMessage({ id, kind, o: s.o, canvas: off }, [off]);
        s.post = m => { if (s.sent) s.sent.push(m); helper.postMessage({ id, m }); };
      }
      const tell = (what, m) => s.post(Object.assign({ do: what }, m));
      tell.fit = () => {                          // a new size, when it really changed
        const nw = s.cv.offsetWidth, nh = s.cv.offsetHeight;
        if (!nw || !nh || (nw === w && nh === h)) return;
        w = nw;
        h = nh;
        tell('size', { w, h });
      };
      addEventListener('resize', tell.fit);
      return tell;
    }
    // a painter does one step of its number, unseen (see "practice" in js/draw.js)
    function practice(kind, o, step) {
      if (!how) ask();
      if (how === 'page') window.LoveDraw.practice(kind, o, step);
      else helper.postMessage({ practice: kind, o, step });
    }
    // resolves once everything that was asked for is really drawn
    function done() {
      if (!helper || how === 'page') return Promise.resolve();
      return new Promise(r => { waiting[++asks] = r; helper.postMessage({ done: asks }); });
    }
    return { on, practice, done };
  })();

  /* ------------------------------------------------------------------ */
  /*  flying hearts, confetti, sparkles and little messages              */
  /* ------------------------------------------------------------------ */
  const party = Draw.on($('#confetti'), 'party');
  const fxLayer = $('#fx');

  function burst(x, y, n = 8, o = {}) {
    if (REDUCED) n = Math.min(n, 4);
    const spread = o.spread || 70, rise = o.rise || 110, size = o.size || [12, 24];
    if (!o.emoji) { party('hearts', { x, y, n, spread, rise, size, stagger: o.stagger }); return; }
    const box = document.createElement('span');               // (they leave all together)
    let end = 0;
    for (let i = 0; i < n; i++) {
      const el = document.createElement('span');
      el.className = 'fx-emoji';
      el.textContent = pick(o.emoji);
      el.style.cssText = `font-size:${rand(...size).toFixed(0)}px;left:${x}px;top:${y}px`;
      box.appendChild(el);
      const a = rand(0, Math.PI * 2), d = rand(.35, 1) * spread, r = rand(-40, 40);
      const dx = Math.cos(a) * d, dy = Math.sin(a) * d * .75;
      const duration = rand(1000, 1700), delay = o.stagger ? i * o.stagger : 0;
      end = Math.max(end, duration + delay);
      el.animate([
        { transform: 'translate(-50%,-50%) scale(.2)', opacity: 0 },
        { transform: `translate(-50%,-50%) translate(${dx * .7}px,${dy * .7}px) scale(1) rotate(${r * .4}deg)`, opacity: 1, offset: .22 },
        { transform: `translate(-50%,-50%) translate(${dx}px,${dy - rise}px) scale(.75) rotate(${r}deg)`, opacity: 0 }
      ], { duration, delay, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'both' });
    }
    fxLayer.appendChild(box);
    setTimeout(() => box.remove(), end + 80);
  }

  const Confetti = {
    burst(x, y, n = 80, o = {}) {
      party('confetti', { x, y, n: REDUCED ? Math.min(n, 24) : n, angle: -Math.PI / 2, spread: o.spread || 1.1, speed: o.speed || 13 });
    }
  };

  // a few hearts wherever she taps
  document.addEventListener('pointerdown', e => {
    if (state.stage === 'lock') return;
    if (e.target.closest('.r-card, .seek, .lightbox, .btn-no, .env-key, #btnKiss, .key, .cf-stage, .cake, #btnBlow, .fly-card, .sfx-toggle, .mini, .rail')) return;
    burst(e.clientX, e.clientY, small() ? 5 : 7, { spread: 46, rise: 70, size: [10, 20] });
  }, { passive: true });

  // a soft trail of sparkles behind the mouse (computers only)
  if (FINE && !REDUCED) {
    let last = 0;
    window.addEventListener('pointermove', e => {
      const now = performance.now();
      if (now - last < 45) return;
      last = now;
      party('spark', { x: e.clientX, y: e.clientY });
    }, { passive: true });
  }

  const toastEl = $('#toast');
  let toastTimer = 0;
  function toast(msg, ms = 2800) {
    toastEl.textContent = msg;
    toastEl.classList.add('is-shown');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-shown'), ms);
  }

  /* ------------------------------------------------------------------ */
  /*  photos: each place on her site has its own, so none of them repeat */
  /* ------------------------------------------------------------------ */
  const onlyPhotos = a => (Array.isArray(a) ? a : []).filter(p => p && p.src);
  const PHOTOS = onlyPhotos(CFG.photos);        // the 3D photo walk
  const WALL = onlyPhotos(CFG.wallPhotos);      // the photo wall
  const HEART = onlyPhotos(CFG.heartPhotos);    // the heart made of photos, at the end
  const HANG = onlyPhotos(CFG.heroPhotos);      // the little ones hanging around "Happy Monthsary"
  const PLACEHOLDER_COLORS = [['#ffd6e0', '#f7a1b8'], ['#ffe5d4', '#f6a6a0'], ['#efdcff', '#f5a3c7'], ['#ffe9ec', '#f48fb1'], ['#fde2f3', '#c9b6f2'], ['#fff0e0', '#f9a8b5']];

  function placeholderFor(label, i = 0) {
    const [a, b] = PLACEHOLDER_COLORS[i % PLACEHOLDER_COLORS.length];
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='600' height='600' viewBox='0 0 600 600'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='${a}'/><stop offset='1' stop-color='${b}'/></linearGradient></defs><rect width='600' height='600' fill='url(#g)'/><g fill='#fff' opacity='.32'><circle cx='110' cy='120' r='62'/><circle cx='505' cy='95' r='34'/><circle cx='470' cy='470' r='84'/><circle cx='140' cy='500' r='28'/></g><path transform='translate(222 168) scale(6.5)' fill='#fff' opacity='.92' d='${HEART_PATH}'/><text x='300' y='430' text-anchor='middle' font-family='Georgia,serif' font-style='italic' font-size='34' fill='#fff'>add your photo</text><text x='300' y='474' text-anchor='middle' font-family='Georgia,serif' font-size='26' fill='#fff' opacity='.88'>${esc(label)}</text></svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }
  const placeholder = (i, list = PHOTOS) => placeholderFor(list[i] ? list[i].src : '', i);

  /* Phones save pictures as 1.JPG, 1.jpeg, 1.png… and websites care about capital letters.
     So if "photos/1.jpg" isn't there, quietly try the usual spellings before giving up.
     Each picture is only searched for once, however many times it appears on the page. */
  const IMG_EXTS = ['.jpg', '.JPG', '.jpeg', '.JPEG', '.png', '.PNG', '.webp', '.WEBP'];
  const imgKnown = new Map();
  const altSearch = new Map();
  const fullSearch = new Map();
  const probe = u => new Promise(res => {
    const t = new Image();
    t.onload = () => res(true);
    t.onerror = () => res(false);
    t.src = u;
  });
  function altSrcs(src) {
    if (/^(data|blob):/i.test(src) || /(^|\/)api\/media\//.test(src)) return [];
    const base = /^(.*?)(\.[a-z0-9]{2,5})?$/i.exec(src)[1];
    return IMG_EXTS.map(e => base + e).filter(u => u !== src);
  }
  function findAlt(src) {
    if (!altSearch.has(src)) {
      altSearch.set(src, (async () => {
        for (const u of altSrcs(src)) if (await probe(u)) { imgKnown.set(src, u); return u; }
        return null;
      })());
    }
    return altSearch.get(src);
  }
  function resolveImg(src) {
    if (!src) return Promise.resolve(null);
    if (!fullSearch.has(src)) {
      fullSearch.set(src, (async () => {
        if (imgKnown.has(src)) return imgKnown.get(src);
        if (await probe(src)) { imgKnown.set(src, src); return src; }
        return findAlt(src);
      })());
    }
    return fullSearch.get(src);
  }
  function smartImg(src, o = {}) {
    const img = new Image();
    img.decoding = 'async';
    if (o.lazy !== false) img.loading = 'lazy';
    img.draggable = false;
    img.alt = o.alt || '';
    if (o.position) img.style.objectPosition = o.position;
    img.onerror = () => {
      img.onerror = null;
      findAlt(src).then(u => {
        if (u) img.src = u;
        else if (o.fallback) { img.src = o.fallback; img.classList.add('is-placeholder'); }
      });
    };
    img.src = imgKnown.get(src) || src;
    return img;
  }
  // photo i of a list (the 3D walk unless another list is given). Photos added on the
  // admin page also come in a small size for the little tiles.
  function photoImg(i, lazy, little, list = PHOTOS) {
    const p = list[i];
    return smartImg((little && p.thumb) || p.src, {
      alt: p.caption || 'us', lazy, fallback: placeholder(i, list), position: p.position
    });
  }
  const thumbOf = src => {
    const p = [PHOTOS, WALL, HEART, HANG].map(l => l.find(x => x.src === src)).find(Boolean);
    return (p && p.thumb) || src;
  };

  // her photos, songs and words have arrived: refresh everything made from them
  function applyConfig() {
    herName = String(CFG.herName || 'My Love').trim();
    yourName = String(CFG.yourName || 'Me').trim();
    START = parseDate(CFG.startDate);
    PHOTOS.splice(0, PHOTOS.length, ...onlyPhotos(CFG.photos));
    WALL.splice(0, WALL.length, ...onlyPhotos(CFG.wallPhotos));
    HEART.splice(0, HEART.length, ...onlyPhotos(CFG.heartPhotos));
    HANG.splice(0, HANG.length, ...onlyPhotos(CFG.heroPhotos));
    applyTexts();
    Object.assign(window.Love, { herName, yourName, START });
  }

  /* ------------------------------------------------------------------ */
  /*  fireworks (heart-shaped, of course)                                */
  /* ------------------------------------------------------------------ */
  function Fireworks(canvas, opts = {}) {
    const tell = Draw.on(canvas, 'fireworks', opts, m => {
      if (state.stage === 'main') sfx('fireworks', { pan: m.boom });
    });
    new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) tell.fit();
      tell('seen', { on: e.isIntersecting });
    })).observe(canvas);
    return { launch: o => tell('launch', o), setAuto: on => tell('auto', { on }) };
  }

  /* ------------------------------------------------------------------ */
  /*  the scroll engine: every animation follows her scroll, both ways   */
  /* ------------------------------------------------------------------ */
  const Scroll = (() => {
    const items = [];
    const frameFns = [];
    const smoothOK = FINE && !REDUCED && CFG.smoothScroll !== false;
    let vh = innerHeight, vw = innerWidth, y = window.scrollY, vel = 0, maxY = 0, raf = 0, lastT = 0, quiet = 0;
    let running = false, needMeasure = true;
    let smoothing = false, target = 0, cur = 0, written = -99;
    // Where she is on the page is remembered from the scroll event. (Asking the browser for it
    // while it prepares a picture makes it work out every running animation a second time.)
    let at = y, due = false;

    function docTop(el) {
      if (el.offsetTop == null) return el.getBoundingClientRect().top + window.scrollY;
      let t = 0;
      for (let n = el; n; n = n.offsetParent) t += n.offsetTop;
      return t;
    }

    function add(el, fn, o = {}) {
      if (!el) return null;
      const it = Object.assign({ el, fn: fn || (() => {}), top: 0, h: 0, cache: {}, off: false }, o);
      items.push(it);
      needMeasure = true;
      wake();
      return it;
    }
    // writes a scroll value (only when it changed) onto the element, its "target",
    // or a list of "targets"
    function setVar(it, name, v) {
      const s = String(Math.round(v * 1000) / 1000);
      if (it.cache[name] !== s) {
        it.cache[name] = s;
        if (it.targets) for (const t of it.targets) t.style.setProperty(name, s);
        else (it.target || it.el).style.setProperty(name, s);
      }
    }
    // the standard 3D "rise in, sink away" for a block
    function fx3d(el, o = {}) {
      let settled = null, waiting = null;
      return add(el, (rTop, rBot, it) => {
        const inn = clamp((vh - rTop) / (vh * (o.inLen || .42)), 0, 1);
        setVar(it, '--in', inn);
        setVar(it, '--out', clamp((vh * (o.outAt || .2) - rBot) / (vh * (o.outLen || .45)), 0, 1));
        // fully arrived, or still waiting unseen below: either way its title words can sit
        // flat (see .is-settled / .is-waiting in style.css)
        const s = inn >= 1, w = inn <= 0;
        if (s !== settled) { settled = s; el.classList.toggle('is-settled', s); }
        if (w !== waiting) { waiting = w; el.classList.toggle('is-waiting', w); }
      });
    }

    function measure() {
      needMeasure = false;
      // (a phone's address bar that comes and goes changes the height a little: that would make
      // everything that is still moving jump, so only a real change counts)
      if (FINE || innerWidth !== vw || Math.abs(innerHeight - vh) > 140) { vh = innerHeight; vw = innerWidth; }
      maxY = Math.max(0, document.documentElement.scrollHeight - vh);        // (first: the chapter line needs it)
      for (const it of items) {
        const n = it.measure || it.el;
        it.off = !n.isConnected || (n.offsetParent === null && n.offsetTop != null);
        if (it.off) continue;
        it.top = docTop(n);
        it.h = n.offsetHeight || n.getBoundingClientRect().height;
        if (it.onMeasure) it.onMeasure(it);
      }
    }
    function update() {
      for (const it of items) {
        if (it.off) continue;
        const rTop = it.top - y;
        it.fn(rTop, rTop + it.h, it);
      }
    }
    // The engine only runs while something moves: her scrolling, a glide, or an effect that
    // is still settling (an onFrame helper returns true while it needs more frames). Then it
    // rests. While it rests the page asks nothing of the phone, and every CSS animation runs
    // on the graphics chip alone, which is what keeps everything smooth (and the phone cool).
    function wake() {
      quiet = 0;
      if (running && !raf) raf = requestAnimationFrame(frame);
    }
    function frame(t) {
      raf = 0;
      if (!running) return;
      const gap = t - lastT, dt = gap > 0 && gap < 100 ? Math.min(64, gap) : 16.7;      // (longer = it was resting)
      lastT = t;
      if (smoothing) {
        cur += (target - cur) * (1 - Math.pow(.9, dt / 16.67));
        if (Math.abs(target - cur) < .5) { cur = target; smoothing = false; }
        written = Math.round(cur);
        glide.post();
      }
      const dy = at - y;
      y = at;
      vel += (dy * (16.67 / dt) - vel) * .2;
      if (Math.abs(vel) < .05) vel = 0;
      const moved = dy !== 0 || needMeasure;
      if (needMeasure) { measure(); y = at = window.scrollY; }
      if (moved) update();
      let busy = smoothing || vel !== 0;
      for (const f of frameFns) if (f(dt, vel)) busy = true;
      quiet = moved || busy ? 0 : quiet + 1;
      if (quiet < 2) raf = requestAnimationFrame(frame);          // (her next bit of scrolling wakes it again)
    }

    // The step of a glide is set right after the picture is done, not while it is being made:
    // the browser has nothing left to work out then, and the next picture shows it.
    const glide = (() => {
      const step = () => { if (due) { due = false; window.scrollTo(0, cur); } };
      const c = window.MessageChannel ? new MessageChannel() : null;
      if (c) c.port1.onmessage = step;
      return { post() { due = true; if (c) c.port2.postMessage(0); else step(); } };
    })();

    // smooth, gliding wheel scrolling on computers
    // (before her page is open there is nothing to scroll: not with the wheel, not with the
    // keys, and css does the same for fingers. Locking the page itself would make the browser
    // draw everything anew at the moment it is opened.)
    const SCROLLS = ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '];
    addEventListener('keydown', e => {
      if (state.stage === 'main' || !SCROLLS.includes(e.key)) return;
      if (e.key === ' ' && e.target.closest && e.target.closest('button')) return;
      e.preventDefault();
    });
    addEventListener('wheel', e => {
      if (e.ctrlKey) return;
      if (state.stage !== 'main') { e.preventDefault(); return; }
      if (!running || !smoothOK || e.defaultPrevented) return;
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      if (e.target.closest && e.target.closest('.lightbox')) return;
      e.preventDefault();
      const d = e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? vh : 1);
      if (!smoothing) target = cur = window.scrollY;
      target = clamp(target + d, 0, maxY);
      smoothing = true;
      wake();
    }, { passive: false });
    addEventListener('scroll', () => {
      at = window.scrollY;
      if (smoothing && Math.abs(at - written) > 3) smoothing = due = false;
      wake();
    }, { passive: true });
    const remeasure = () => { needMeasure = true; wake(); };
    addEventListener('resize', remeasure);
    if (window.ResizeObserver) new ResizeObserver(remeasure).observe(document.body);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(remeasure);

    function to(yTo, instant) {
      yTo = clamp(yTo, 0, Math.max(0, document.documentElement.scrollHeight - innerHeight));
      if (instant) { smoothing = due = false; window.scrollTo(0, yTo); return; }
      if (smoothOK && running) {
        if (!smoothing) cur = window.scrollY;
        target = yTo;
        smoothing = true;
        wake();
      } else {
        window.scrollTo({ top: yTo, behavior: REDUCED ? 'auto' : 'smooth' });
      }
    }

    return {
      add, fx3d, setVar, docTop, to,
      // f(dt, vel) runs on every frame the engine runs; return true to ask for another one
      onFrame(f) { frameFns.push(f); wake(); },
      refresh: remeasure,
      wake,
      // everything finds its place while the envelope still waits, so her arrival is light work
      prepare() {
        y = at = window.scrollY;
        measure();
        update();
        for (const f of frameFns) f(16.7, 0);
      },
      start() {
        running = true;
        needMeasure = true;
        y = at = window.scrollY;
        wake();
      },
      get vel() { return vel; },
      get vh() { return vh; },
      get y() { return y; },
      get maxY() { return maxY; }
    };
  })();

  /* ------------------------------------------------------------------ */
  /*  3D tilt that follows her finger / the mouse                        */
  /*  (js only says where to; the way there is a transition on the       */
  /*  graphics chip, so it stays smooth and costs the page nothing)      */
  /* ------------------------------------------------------------------ */
  function tilt(el, scope, max = 8, glow = null) {
    if (REDUCED || !el) return { stop() {} };
    scope = scope || el;
    let x = 0, y = 0, t = 0, last = -1e4;
    function lean() {
      t = 0;
      last = performance.now();
      el.style.transform = `perspective(900px) rotateX(${(-y * max).toFixed(2)}deg) rotateY(${(x * max).toFixed(2)}deg)`;
      if (glow) glow.style.transform = `translate(${(x * 17).toFixed(1)}%, ${(y * 17).toFixed(1)}%)`;
    }
    // a new direction ten times a second is plenty, the transition fills in the rest
    const soon = () => { if (!t) t = setTimeout(lean, clamp(last + 90 - performance.now(), 0, 90)); };
    const move = e => {
      x = clamp((e.clientX / innerWidth - .5) * 2, -1, 1);
      y = clamp((e.clientY / innerHeight - .5) * 2, -1, 1);
      soon();
    };
    const reset = () => { x = y = 0; soon(); };
    const up = e => { if (e.pointerType !== 'mouse') reset(); };
    scope.addEventListener('pointermove', move, { passive: true });
    scope.addEventListener('pointerdown', move, { passive: true });
    scope.addEventListener('pointerleave', reset);
    scope.addEventListener('pointerup', up);
    scope.addEventListener('pointercancel', reset);
    return {
      stop() {
        scope.removeEventListener('pointermove', move);
        scope.removeEventListener('pointerdown', move);
        scope.removeEventListener('pointerleave', reset);
        scope.removeEventListener('pointerup', up);
        scope.removeEventListener('pointercancel', reset);
        reset();
      }
    };
  }

  /* ------------------------------------------------------------------ */
  /*  a little heart that follows the mouse, and buttons that lean in    */
  /* ------------------------------------------------------------------ */
  if (FINE && !REDUCED) {
    const cur = document.createElement('div');
    cur.className = 'cursor';
    cur.setAttribute('aria-hidden', 'true');
    cur.innerHTML = `<svg viewBox="0 0 24 24"><path d="${HEART_PATH}"/></svg>`;
    document.body.appendChild(cur);
    const HOT = 'a, button, [role="button"], input, label, .polaroid-card, .fly-card, .ph-tile, .r-card, .cf-item';
    let mx = -100, my = -100, cx = -100, cy = -100, s = 1, ts = 1, raf = 0, shown = false;
    const frame = () => {
      raf = 0;
      cx += (mx - cx) * .24;
      cy += (my - cy) * .24;
      s += (ts - s) * .2;
      cur.style.transform = `translate3d(${cx.toFixed(1)}px,${cy.toFixed(1)}px,0) scale(${s.toFixed(3)})`;
      if (Math.abs(mx - cx) + Math.abs(my - cy) > .3 || Math.abs(ts - s) > .005) raf = requestAnimationFrame(frame);
    };
    let mag = null;
    addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      mx = e.clientX;
      my = e.clientY;
      if (!shown) { shown = true; cx = mx; cy = my; cur.classList.add('is-on'); }
      const hot = !!(e.target.closest && e.target.closest(HOT));
      ts = hot ? 1.7 : 1;
      cur.classList.toggle('is-hot', hot);
      if (!raf) raf = requestAnimationFrame(frame);

      // magnetic buttons
      const b = e.target.closest ? e.target.closest('.btn:not(.btn-no), .ctrl, .mini-btn, .sfx-toggle, .voice-btn') : null;
      if (mag && mag !== b) { mag.style.translate = ''; mag = null; }
      if (b) {
        mag = b;
        const r = b.getBoundingClientRect();
        b.style.translate = `${((mx - r.left - r.width / 2) * .2).toFixed(1)}px ${((my - r.top - r.height / 2) * .28).toFixed(1)}px`;
      }
    }, { passive: true });
    addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') cur.classList.add('is-down'); });
    addEventListener('pointerup', () => cur.classList.remove('is-down'));
    html.addEventListener('mouseleave', () => { shown = false; cur.classList.remove('is-on'); });
  }

  /* ------------------------------------------------------------------ */
  window.Love = {
    CFG, $, $$, rand, pick, sleep, clamp, get, esc, pad, fmtTime, shuffle, txt, sfx, cssUrl,
    html, DPR, REDUCED, FINE, small, move, pop, herName, yourName, HEART_PATH, HEART_SVG, PINKS, state,
    titleParts, parseDate, fmtDate, START, monthsaries, splitWords, splitChars, bigWords,
    burst, toast, PHOTOS, WALL, HEART, HANG, placeholder, placeholderFor, smartImg, photoImg, resolveImg, thumbOf,
    Draw, Fireworks, Confetti, Scroll, tilt,
    applyTexts, applyConfig, later: fn => later.push(fn), runLater
  };
})();
