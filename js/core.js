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

  /* ------------------------------------------------------------------ */
  /*  flying hearts, sparkles and little messages                        */
  /* ------------------------------------------------------------------ */
  const fxLayer = $('#fx');

  function burst(x, y, n = 8, o = {}) {
    if (REDUCED) n = Math.min(n, 4);
    const spread = o.spread || 70;
    const rise = o.rise || 110;
    const [s0, s1] = o.size || [12, 24];
    for (let i = 0; i < n; i++) {
      const el = document.createElement('span');
      const s = rand(s0, s1);
      if (o.emoji) {
        el.className = 'fx-emoji';
        el.textContent = pick(o.emoji);
        el.style.fontSize = s.toFixed(0) + 'px';
      } else {
        el.className = 'fx-heart';
        el.innerHTML = HEART_SVG;
        el.style.width = el.style.height = s.toFixed(0) + 'px';
        el.style.color = pick(o.colors || PINKS);
      }
      el.style.left = x + 'px';
      el.style.top = y + 'px';
      fxLayer.appendChild(el);
      const a = rand(0, Math.PI * 2);
      const d = rand(.35, 1) * spread;
      const dx = Math.cos(a) * d;
      const dy = Math.sin(a) * d * .75;
      const r = rand(-40, 40);
      const anim = el.animate([
        { transform: 'translate(-50%,-50%) scale(.2)', opacity: 0 },
        { transform: `translate(-50%,-50%) translate(${dx * .7}px,${dy * .7}px) scale(1) rotate(${r * .4}deg)`, opacity: 1, offset: .22 },
        { transform: `translate(-50%,-50%) translate(${dx}px,${dy - rise}px) scale(.75) rotate(${r}deg)`, opacity: 0 }
      ], { duration: rand(1000, 1700), easing: 'cubic-bezier(.2,.7,.3,1)', delay: o.stagger ? i * o.stagger : 0, fill: 'backwards' });
      anim.onfinish = () => el.remove();
    }
  }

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
      const el = document.createElement('span');
      el.className = 'fx-spark';
      el.style.left = e.clientX + 'px';
      el.style.top = e.clientY + 'px';
      el.style.setProperty('--c', pick(['#ffd1dc', '#ffe8a3', '#ffb3c6', '#ffffff', '#ff8fab']));
      fxLayer.appendChild(el);
      el.animate([
        { transform: 'translate(-50%,-50%) scale(1) rotate(0deg)', opacity: 1 },
        { transform: `translate(-50%,-50%) translate(${rand(-16, 16)}px,${rand(10, 30)}px) scale(0) rotate(180deg)`, opacity: 0 }
      ], { duration: 800, easing: 'ease-out' }).onfinish = () => el.remove();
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
  /*  flowers, drawn as little SVG paintings that bloom                  */
  /* ------------------------------------------------------------------ */
  const Flora = (() => {
    let gid = 0;
    const PAL = {
      pink: ['#fff0f3', '#ffc2d1', '#ff8fab', '#ec5f8c', '#b8325e'],
      blush: ['#ffffff', '#ffe7ed', '#ffc9d6', '#f49ab3', '#d16a8a'],
      peach: ['#fff3ea', '#ffd5bf', '#ffae94', '#f08a7e', '#c95f6a'],
      lilac: ['#fbf3ff', '#efd9ff', '#d8b4f5', '#b98ae0', '#8f62b8'],
      rose: ['#ffe1e8', '#ff9fb7', '#f0628b', '#c93666', '#8a1840'],
      pressed: ['#fdeef2', '#f5c3cf', '#eba4b6', '#d98299', '#a85a72']
    };
    const f1 = n => n.toFixed(1);
    const petalPath = (Lh, Wd, notch = .9) => {
      const w = Wd / 2;
      return `M0 0C${f1(-w * 1.15)} ${f1(-Lh * .22)} ${f1(-w * 1.25)} ${f1(-Lh * .86)} ${f1(-w * .34)} ${f1(-Lh)}Q0 ${f1(-Lh * notch)} ${f1(w * .34)} ${f1(-Lh)}C${f1(w * 1.25)} ${f1(-Lh * .86)} ${f1(w * 1.15)} ${f1(-Lh * .22)} 0 0Z`;
    };
    function grad(defs, c0, c1) {
      const id = 'flg' + (++gid);
      defs.push(`<linearGradient id="${id}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${c0}"/><stop offset="1" stop-color="${c1}"/></linearGradient>`);
      return id;
    }
    const stem = (d, w, delay, color = '#6f9a6a') =>
      `<path class="bq-stem" pathLength="1" d="${d}" stroke="${color}" stroke-width="${w}" style="--d:${delay.toFixed(2)}s"/>`;

    function leaf(x, y, len, angle, delay) {
      return `<g transform="translate(${x} ${y}) rotate(${angle})"><g class="bq-anim bq-leaf" style="--d:${delay.toFixed(2)}s">` +
        `<path d="M0 0C${f1(len * .25)} ${f1(-len * .34)} ${f1(len * .7)} ${f1(-len * .32)} ${len} 0C${f1(len * .7)} ${f1(len * .3)} ${f1(len * .25)} ${f1(len * .3)} 0 0Z" fill="url(#gLeaf)"/>` +
        `<path d="M2 0Q${f1(len * .5)} ${f1(-len * .04)} ${f1(len * .9)} 0" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="1"/>` +
        `</g></g>`;
    }

    function peony(defs, x, y, r, pal, d0) {
      const layers = [
        { n: 10, len: 1, wid: .66, c: [pal[2], pal[0]], off: 0 },
        { n: 9, len: .82, wid: .68, c: [pal[3], pal[1]], off: .5 },
        { n: 7, len: .62, wid: .7, c: [pal[3], pal[1]], off: .2 },
        { n: 6, len: .42, wid: .74, c: [pal[4], pal[2]], off: .65 },
        { n: 5, len: .24, wid: .8, c: [pal[4], pal[3]], off: .1 }
      ];
      let out = `<g transform="translate(${x} ${y}) rotate(${f1(rand(-20, 20))})">`;
      // each ring of petals unfurls as one (outer ring first): a handful of moving parts per
      // flower instead of dozens, so a phone opens the bouquets without breaking a sweat
      layers.forEach((ly, li) => {
        const id = grad(defs, ly.c[0], ly.c[1]);
        const base = d0 + (layers.length - 1 - li) * .16;
        out += `<g class="bq-anim bq-petal" style="--d:${base.toFixed(2)}s">`;
        for (let k = 0; k < ly.n; k++) {
          const a = ((k + ly.off) / ly.n) * 360 + rand(-7, 7);
          const Lh = r * ly.len * rand(.9, 1.08);
          const Wd = Lh * ly.wid * rand(.88, 1.1);
          out += `<path transform="rotate(${f1(a)})" d="${petalPath(Lh, Wd)}" fill="url(#${id})" stroke="${pal[4]}" stroke-opacity=".18" stroke-width=".8"/>`;
        }
        out += '</g>';
      });
      out += `<g class="bq-anim bq-dot" style="--d:${(d0 + .1).toFixed(2)}s"><circle r="${f1(r * .12)}" fill="${pal[4]}"/>`;
      for (let k = 0; k < 9; k++) {
        const a = k / 9 * Math.PI * 2;
        out += `<circle cx="${f1(Math.cos(a) * r * .1)}" cy="${f1(Math.sin(a) * r * .1)}" r="${f1(r * .03 + .4)}" fill="#f6d27a"/>`;
      }
      return out + '</g></g>';
    }

    function blossom(defs, x, y, r, pal, d0, petals = 5) {
      const id = grad(defs, pal[3], pal[0]);
      let out = `<g transform="translate(${x} ${y}) rotate(${f1(rand(0, 72))})"><g class="bq-anim bq-petal" style="--d:${d0.toFixed(2)}s">`;
      for (let k = 0; k < petals; k++) {
        out += `<path transform="rotate(${f1(k * 360 / petals)})" d="${petalPath(r, r * .95, .82)}" fill="url(#${id})" stroke="${pal[4]}" stroke-opacity=".22" stroke-width=".7"/>`;
      }
      out += '</g>';
      out += `<g class="bq-anim bq-dot" style="--d:${(d0 + .35).toFixed(2)}s"><circle r="${f1(r * .2)}" fill="${pal[4]}"/>`;
      for (let k = 0; k < 7; k++) {
        const a = k / 7 * Math.PI * 2;
        const ex = f1(Math.cos(a) * r * .42), ey = f1(Math.sin(a) * r * .42);
        out += `<line x1="0" y1="0" x2="${ex}" y2="${ey}" stroke="${pal[4]}" stroke-width=".8"/><circle cx="${ex}" cy="${ey}" r="${f1(r * .05 + .6)}" fill="#f6d27a"/>`;
      }
      return out + '</g></g>';
    }

    function bud(defs, x, y, r, pal, angle, d0) {
      const id = grad(defs, pal[4], pal[1]);
      return `<g transform="translate(${x} ${y}) rotate(${angle})"><g class="bq-anim bq-leaf" style="--d:${d0.toFixed(2)}s">` +
        `<path d="${petalPath(r * 2, r * 1.5, .94)}" fill="url(#${id})"/>` +
        `<path d="M0 0C${f1(-r * .9)} ${f1(-r * .3)} ${f1(-r)} ${f1(-r * .9)} ${f1(-r * .55)} ${f1(-r * 1.25)}C${f1(-r * .4)} ${f1(-r * .7)} ${f1(-r * .2)} ${f1(-r * .3)} 0 0Z" fill="#7da577"/>` +
        `<path d="M0 0C${f1(r * .9)} ${f1(-r * .3)} ${f1(r)} ${f1(-r * .9)} ${f1(r * .55)} ${f1(-r * 1.25)}C${f1(r * .4)} ${f1(-r * .7)} ${f1(r * .2)} ${f1(-r * .3)} 0 0Z" fill="#6f9a6a"/>` +
        `</g></g>`;
    }

    function babysBreath(x0, y0, tips, d0) {
      let out = '';
      tips.forEach(([x, y], k) => {
        out += `<path class="bq-stem" pathLength="1" d="M${x0} ${y0}Q${f1((x0 + x) / 2 + rand(-10, 10))} ${f1((y0 + y) / 2)} ${x} ${y}" stroke="#8fb08a" stroke-width="1.2" style="--d:${(d0 + k * .06).toFixed(2)}s"/>`;
        out += `<g transform="translate(${x} ${y})"><g class="bq-anim bq-dot" style="--d:${(d0 + 1 + k * .07).toFixed(2)}s">`;
        for (let j = 0; j < 6; j++) {
          out += `<circle cx="${f1(rand(-5, 5))}" cy="${f1(rand(-5, 5))}" r="${f1(rand(1.8, 3.2))}" fill="${pick(['#ffffff', '#fff3f6', '#ffe1ea'])}" stroke="#f3c6d3" stroke-width=".4"/>`;
        }
        out += '</g></g>';
      });
      return out;
    }

    function bouquet(svg, variant) {
      if (!svg) return;
      const defs = [];
      const P = variant === 0
        ? { big: PAL.pink, mid: PAL.blush, small: PAL.rose, budA: PAL.pink, budB: PAL.lilac, low: PAL.peach }
        : { big: PAL.blush, mid: PAL.peach, small: PAL.lilac, budA: PAL.rose, budB: PAL.pink, low: PAL.pink };
      let s = '';
      s += stem('M108 446Q132 330 150 214', 3.4, 0);
      s += stem('M98 446Q66 360 72 294', 3, .15);
      s += stem('M114 446Q214 378 232 272', 2.8, .3);
      s += stem('M104 446Q206 250 216 112', 2.4, .1);
      s += stem('M94 446Q26 300 38 186', 2.2, .25);
      s += stem('M112 446Q170 410 186 368', 2.6, .4);
      s += leaf(116, 392, 50, -58, 1.1);
      s += leaf(101, 380, 46, -126, 1.25);
      s += leaf(141, 300, 42, -24, 1.4);
      s += leaf(78, 352, 40, -152, 1.5);
      s += leaf(186, 342, 40, -38, 1.6);
      s += leaf(54, 272, 32, -118, 1.7);
      s += leaf(202, 222, 30, -64, 1.75);
      s += babysBreath(118, 368, [[58, 334], [40, 304], [204, 300], [252, 214], [266, 182], [118, 262]], 1.2);
      s += bud(defs, 216, 112, 11, P.budA, 14, 1.6);
      s += bud(defs, 38, 186, 10, P.budB, -18, 1.7);
      s += blossom(defs, 232, 264, 26, P.small, 1.9);
      s += peony(defs, 186, 360, 30, P.low, 2.05);
      s += peony(defs, 72, 284, 42, P.mid, 1.8);
      s += peony(defs, 150, 198, 56, P.big, 1.6);
      svg.setAttribute('viewBox', '0 0 320 440');
      svg.innerHTML = `<defs>${defs.join('')}</defs><g${variant ? ' transform="translate(320 0) scale(-1 1)"' : ''}>${s}</g>`;
    }

    function sprig(svg) {
      if (!svg) return;
      const defs = [];
      const pal = PAL.pressed;
      let s = stem('M14 134Q46 104 64 72T122 14', 2, 0, '#8ea886');
      s += leaf(34, 116, 30, -125, .5) + leaf(50, 96, 26, -15, .6) + leaf(78, 56, 24, -140, .7) + leaf(98, 36, 22, -25, .8);
      s += blossom(defs, 122, 16, 14, pal, 1);
      s += blossom(defs, 66, 70, 12, pal, 1.2);
      s += blossom(defs, 24, 124, 10, pal, 1.4);
      svg.setAttribute('viewBox', '0 0 140 140');
      svg.innerHTML = `<defs>${defs.join('')}</defs>${s}`;
    }

    return { bouquet, sprig };
  })();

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
  const heartPt = t => [16 * Math.pow(Math.sin(t), 3), -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))];

  function Fireworks(canvas, opts = {}) {
    const dark = !!opts.dark;
    const ctx = canvas.getContext('2d');
    const COLORS = dark
      ? ['#ff8fb1', '#ffd1dc', '#ffe2a6', '#ff5c8a', '#f9a8d4', '#ffffff', '#d6c4ff']
      : ['#ff4d7e', '#e0577f', '#ff7aa2', '#d4a35a', '#e9b872', '#b98ae0', '#ff6b95'];
    const cache = {};
    let W = 0, H = 0, raf = 0, last = 0, auto = false, visible = false, nextAuto = 0;
    const parts = [], rockets = [];

    function sprite(color, kind) {
      const key = color + kind;
      if (cache[key]) return cache[key];
      const s = 32;
      const c = document.createElement('canvas');
      c.width = c.height = s;
      const g = c.getContext('2d');
      if (kind === 'heart') {
        g.translate(s / 2, s / 2);
        g.scale(s / 26, s / 26);
        g.translate(-12, -12.2);
        g.fillStyle = color;
        g.fill(new Path2D(HEART_PATH));
      } else if (kind === 'star') {
        g.translate(s / 2, s / 2);
        g.fillStyle = color;
        g.beginPath();
        for (let k = 0; k < 8; k++) {
          const r = k % 2 ? s * .12 : s * .48;
          const a = k / 8 * Math.PI * 2;
          g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        g.closePath();
        g.fill();
      } else {
        const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
        r.addColorStop(0, dark ? '#ffffff' : color);
        r.addColorStop(.3, color);
        r.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = r;
        g.fillRect(0, 0, s, s);
      }
      return (cache[key] = c);
    }

    function resize() {
      const r = canvas.getBoundingClientRect();
      if (!r.width || !r.height) return;
      W = r.width;
      H = r.height;
      canvas.width = Math.round(W * DPR);
      canvas.height = Math.round(H * DPR);
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    }

    function explode(x, y, kind) {
      const c1 = pick(COLORS), c2 = pick(COLORS);
      const n = kind === 'heart' ? 70 : Math.round(rand(48, 72));
      const sp = rand(2.7, 3.7) * (small() ? .8 : 1) * (H < 500 ? .85 : 1);
      for (let i = 0; i < n; i++) {
        let vx, vy;
        if (kind === 'heart') {
          const [hx, hy] = heartPt(i / n * Math.PI * 2);
          vx = hx / 16 * sp;
          vy = hy / 16 * sp;
        } else {
          const a = rand(0, Math.PI * 2);
          const s = kind === 'ring' ? sp : rand(.25, 1) * sp;
          vx = Math.cos(a) * s;
          vy = Math.sin(a) * s;
        }
        parts.push({
          x, y, vx, vy, life: 0, max: rand(55, 90),
          color: i % 3 ? c1 : c2,
          size: dark ? rand(6, 10) : rand(7, 12),
          shape: dark ? (Math.random() < .2 ? 'heart' : 'glow') : pick(['heart', 'glow', 'star', 'heart'])
        });
      }
      if (opts.sound !== false && visible && state.stage === 'main') sfx('fireworks', { pan: (x / W - .5) * 1.2 });
    }

    function launch(o = {}) {
      if (!W) resize();
      if (!W) return;
      const x = (o.x != null ? o.x : rand(.15, .85)) * W;
      const ty = (o.y != null ? o.y : rand(.14, .42)) * H;
      const g = .12;
      rockets.push({ x, y: H + 6, vx: rand(-.4, .4), vy: -Math.sqrt(2 * g * Math.max(60, H - ty)), g, kind: o.kind || pick(['heart', 'heart', 'peony', 'ring']) });
      kick();
    }

    // each spark carries a little tail behind it, drawn from its own speed
    // (fading old frames out instead leaves faint smudges that never clear)
    const TAIL_A = [0, .5, .28, .13], TAIL_S = [1, .78, .6, .44];
    function frame(t) {
      raf = 0;
      const dt = Math.min(2.5, (t - (last || t)) / 16.67) || 1;
      last = t;
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = dark ? 'lighter' : 'source-over';
      const head = sprite(dark ? '#ffe2a6' : '#e9b872', 'glow');
      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.vy += r.g * dt;
        r.x += r.vx * dt;
        r.y += r.vy * dt;
        for (let j = 6; j >= 0; j--) {
          const s = 10 - j * .9;
          ctx.globalAlpha = .95 * (1 - j / 7);
          ctx.drawImage(head, r.x - r.vx * j * .6 - s / 2, r.y - r.vy * j * .6 - s / 2, s, s);
        }
        if (r.vy >= -.5) { explode(r.x, r.y, r.kind); rockets.splice(i, 1); }
      }
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.life += dt;
        const k = p.life / p.max;
        if (k >= 1) { parts.splice(i, 1); continue; }
        const drag = Math.pow(.965, dt);
        p.vx *= drag;
        p.vy = p.vy * drag + .032 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const a = Math.pow(1 - k, 1.25) * (k < .06 ? k / .06 : 1);
        const s = p.size * (1 - k * .35);
        const tail = sprite(p.color, 'glow');
        for (let j = 3; j >= 1; j--) {
          const ts = s * TAIL_S[j];
          ctx.globalAlpha = a * TAIL_A[j];
          ctx.drawImage(tail, p.x - p.vx * j * 1.9 - ts / 2, p.y - p.vy * j * 1.9 - ts / 2, ts, ts);
        }
        ctx.globalAlpha = a;
        ctx.drawImage(sprite(p.color, p.shape), p.x - s / 2, p.y - s / 2, s, s);
      }
      ctx.globalAlpha = 1;
      if (auto && visible && t > nextAuto) {
        launch();
        nextAuto = t + rand(opts.min || 1500, opts.max || 3000);
      }
      if (rockets.length || parts.length || (auto && visible)) raf = requestAnimationFrame(frame);
      else { ctx.clearRect(0, 0, W, H); last = 0; }
    }
    function kick() { if (!raf && !REDUCED) raf = requestAnimationFrame(frame); }

    new IntersectionObserver(es => es.forEach(e => {
      visible = e.isIntersecting;
      if (visible) { resize(); kick(); }
    })).observe(canvas);
    addEventListener('resize', () => { if (W) resize(); });

    return {
      launch,
      setAuto(on) {
        if (on === auto) return;
        auto = on;
        if (on) { nextAuto = performance.now() + 500; kick(); }
      }
    };
  }

  /* ------------------------------------------------------------------ */
  /*  confetti                                                           */
  /* ------------------------------------------------------------------ */
  const Confetti = (() => {
    const cv = $('#confetti');
    const ctx = cv.getContext('2d');
    const COLORS = ['#ff8fab', '#ffd1dc', '#e0577f', '#ffe2a6', '#d6c4ff', '#ffffff', '#ff4d7e', '#f6d27a'];
    const heart = new Path2D(HEART_PATH);
    let W = 0, H = 0, raf = 0, last = 0;
    const parts = [];
    function resize() {
      W = innerWidth;
      H = innerHeight;
      cv.width = Math.round(W * DPR);
      cv.height = Math.round(H * DPR);
    }
    function burst(x, y, n = 80, o = {}) {
      if (REDUCED) n = Math.min(n, 24);
      if (!W) resize();
      const base = o.angle != null ? o.angle : -Math.PI / 2;
      const spread = o.spread != null ? o.spread : 1.1;
      const speed = o.speed || 13;
      for (let i = 0; i < n; i++) {
        const a = base + rand(-1, 1) * spread;
        const sp = rand(speed * .45, speed);
        const r = Math.random();
        parts.push({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          rot: rand(0, 6.28), vr: rand(-.22, .22), flip: rand(0, 6.28), vf: rand(.08, .2),
          w: rand(6, 10), h: rand(9, 15), color: pick(COLORS),
          shape: r < .25 ? 'heart' : r < .45 ? 'dot' : 'rect', life: 0, max: rand(170, 240)
        });
      }
      if (!raf) { last = 0; raf = requestAnimationFrame(frame); }
    }
    function frame(t) {
      const dt = Math.min(2.5, (t - (last || t)) / 16.67) || 1;
      last = t;
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      ctx.clearRect(0, 0, W, H);
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.life += dt;
        p.vx *= Math.pow(.985, dt);
        p.vy = Math.min(p.vy * Math.pow(.985, dt) + .2 * dt, 3.6);
        p.flip += p.vf * dt;
        p.rot += p.vr * dt;
        p.x += (p.vx + Math.sin(p.flip) * .7) * dt;
        p.y += p.vy * dt;
        if (p.y > H + 30 || p.life > p.max) { parts.splice(i, 1); continue; }
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.scale(1, Math.cos(p.flip));
        ctx.globalAlpha = p.life > p.max - 30 ? (p.max - p.life) / 30 : 1;
        ctx.fillStyle = p.color;
        if (p.shape === 'heart') {
          ctx.scale(p.w / 20, p.w / 20);
          ctx.translate(-12, -12);
          ctx.fill(heart);
        } else if (p.shape === 'dot') {
          ctx.beginPath();
          ctx.arc(0, 0, p.w * .42, 0, 6.283);
          ctx.fill();
        } else {
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        }
        ctx.restore();
      }
      raf = parts.length ? requestAnimationFrame(frame) : 0;
      if (!raf) ctx.clearRect(0, 0, W, H);
    }
    addEventListener('resize', () => { if (W) resize(); });
    return { burst };
  })();

  /* ------------------------------------------------------------------ */
  /*  the scroll engine: every animation follows her scroll, both ways   */
  /* ------------------------------------------------------------------ */
  const Scroll = (() => {
    const items = [];
    const frameFns = [];
    const smoothOK = FINE && !REDUCED && CFG.smoothScroll !== false;
    let vh = innerHeight, y = window.scrollY, vel = 0, maxY = 0, raf = 0, lastT = 0, quiet = 0;
    let running = false, needMeasure = true;
    let smoothing = false, target = 0, cur = 0, written = -99;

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
      vh = innerHeight;
      for (const it of items) {
        const n = it.measure || it.el;
        it.off = !n.isConnected || (n.offsetParent === null && n.offsetTop != null);
        if (it.off) continue;
        it.top = docTop(n);
        it.h = n.offsetHeight || n.getBoundingClientRect().height;
        if (it.onMeasure) it.onMeasure(it);
      }
      maxY = Math.max(0, document.documentElement.scrollHeight - vh);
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
      const dt = Math.min(64, t - (lastT || t)) || 16.7;
      lastT = t;
      if (smoothing) {
        cur += (target - cur) * (1 - Math.pow(.9, dt / 16.67));
        if (Math.abs(target - cur) < .5) { cur = target; smoothing = false; }
        written = Math.round(cur);
        window.scrollTo(0, cur);
      }
      const ny = window.scrollY;
      const dy = ny - y;
      y = ny;
      vel += (dy * (16.67 / dt) - vel) * .2;
      if (Math.abs(vel) < .01) vel = 0;
      const moved = dy !== 0 || needMeasure;
      if (needMeasure) measure();
      if (moved) update();
      let busy = smoothing || vel !== 0;
      for (const f of frameFns) if (f(dt, vel)) busy = true;
      quiet = moved || busy ? 0 : quiet + 1;
      if (quiet < 10) raf = requestAnimationFrame(frame);
      else lastT = 0;
    }

    // smooth, gliding wheel scrolling on computers
    addEventListener('wheel', e => {
      if (!running || !smoothOK || e.ctrlKey || e.defaultPrevented) return;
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
      if (smoothing && Math.abs(window.scrollY - written) > 3) smoothing = false;
      wake();
    }, { passive: true });
    const remeasure = () => { needMeasure = true; wake(); };
    addEventListener('resize', remeasure);
    if (window.ResizeObserver) new ResizeObserver(remeasure).observe(document.body);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(remeasure);

    function to(yTo, instant) {
      yTo = clamp(yTo, 0, Math.max(0, document.documentElement.scrollHeight - innerHeight));
      if (instant) { smoothing = false; window.scrollTo(0, yTo); return; }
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
      start() {
        running = true;
        needMeasure = true;
        y = window.scrollY;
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
  /* ------------------------------------------------------------------ */
  function tilt(el, scope, max = 8) {
    if (REDUCED || !el) return { stop() {} };
    scope = scope || el;
    let tx = 0, ty = 0, x = 0, yv = 0, raf = 0;
    function frame() {
      raf = 0;
      x += (tx - x) * .1;
      yv += (ty - yv) * .1;
      el.style.setProperty('--rx', (-yv * max).toFixed(2) + 'deg');
      el.style.setProperty('--ry', (x * max).toFixed(2) + 'deg');
      el.style.setProperty('--gx', (50 + x * 38).toFixed(1) + '%');
      el.style.setProperty('--gy', (35 + yv * 38).toFixed(1) + '%');
      if (Math.abs(tx - x) > .002 || Math.abs(ty - yv) > .002) raf = requestAnimationFrame(frame);
    }
    const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
    const move = e => {
      tx = clamp((e.clientX / innerWidth - .5) * 2, -1, 1);
      ty = clamp((e.clientY / innerHeight - .5) * 2, -1, 1);
      kick();
    };
    const reset = () => { tx = ty = 0; kick(); };
    const up = e => { if (e.pointerType !== 'mouse') reset(); };
    scope.addEventListener('pointermove', move, { passive: true });
    scope.addEventListener('pointerdown', move, { passive: true });
    scope.addEventListener('pointerleave', reset);
    scope.addEventListener('pointerup', up);
    return {
      stop() {
        scope.removeEventListener('pointermove', move);
        scope.removeEventListener('pointerdown', move);
        scope.removeEventListener('pointerleave', reset);
        scope.removeEventListener('pointerup', up);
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
    html, DPR, REDUCED, FINE, small, herName, yourName, HEART_PATH, HEART_SVG, PINKS, state,
    titleParts, parseDate, fmtDate, START, monthsaries, splitWords, splitChars,
    burst, toast, Flora, PHOTOS, WALL, HEART, HANG, placeholder, placeholderFor, smartImg, photoImg, resolveImg, thumbOf,
    heartPt, Fireworks, Confetti, Scroll, tilt,
    applyTexts, applyConfig, later: fn => later.push(fn), runLater
  };
})();
