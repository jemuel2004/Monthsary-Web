/* ==========================================================================
   For You ♡ — the chapters of our little world
   (No need to edit this file — your words and photos are in js/config.js)
   ========================================================================== */
// waits for her code (see "later" in core.js), then sets everything up
window.Love.later(() => {
  'use strict';
  const L = window.Love;
  const { CFG, $, $$, rand, pick, clamp, esc, pad, shuffle, txt, sfx, DPR, REDUCED, small, FINE,
    yourName, HEART_SVG, PINKS, titleParts, fmtDate, parseDate, START, monthsaries,
    splitWords, splitChars, bigWords, move, burst, toast, PHOTOS, WALL, HEART, HANG, placeholder, placeholderFor, smartImg, photoImg,
    resolveImg, Draw, Fireworks, Confetti, Scroll } = L;

  /* ------------------------------------------------------------------ */
  /*  Happy Monthsary                                                    */
  /* ------------------------------------------------------------------ */
  const Hero = (() => {
    const hero = $('#hero');
    let flowers = [], fw = null;
    function build() {
      const [first, rest] = titleParts(txt('hero.title', 'Happy Monthsary'));
      const happy = $('#heroHappy'), month = $('#heroMonth');
      bigWords(happy, first, true);
      happy.hidden = !first;
      month.textContent = rest;
      $('#heroTitle').setAttribute('aria-label', [first, rest].filter(Boolean).join(' '));
      // every letter gets its own place to fly off to when she scrolls
      splitChars(month).forEach(c => {
        const a = rand(0, Math.PI * 2);
        c.style.setProperty('--sx', (Math.cos(a) * rand(140, 460)).toFixed(0));
        c.style.setProperty('--sy', (Math.sin(a) * rand(90, 280) - 150).toFixed(0));
        c.style.setProperty('--sz', rand(180, 700).toFixed(0));
        c.style.setProperty('--srx', rand(-170, 170).toFixed(0));
        c.style.setProperty('--sry', rand(-220, 220).toFixed(0));
      });
      flowers = [Draw.on($('#bouquetLeft'), 'flowers'), Draw.on($('#bouquetRight'), 'flowers', { mirror: true })];
      Hang.build();
    }
    // all the greeting's entrances stand ready at their first moment (see .is-held in style.css)
    function prepare() {
      hero.classList.remove('is-offscreen');
      hero.classList.add('is-set', 'is-held');
      Hang.layout();
      Scroll.add(hero, (rTop, rBot, it) => Scroll.setVar(it, '--hx', clamp(-rTop / (it.h * .8), 0, 1)));
      if (!REDUCED) fw = Fireworks($('#heroFireworks'), { min: 1800, max: 3400 });
    }
    function start() {
      hero.classList.remove('is-held');
      flowers.forEach(f => f('bloom'));
      if (!fw) return;
      [[.27, .3, 900], [.73, .24, 1400], [.5, .15, 1950]].forEach(([x, y, t]) =>
        setTimeout(() => fw.launch({ x, y, kind: 'heart' }), t));
      setTimeout(() => {
        new IntersectionObserver(es => es.forEach(e => fw.setAuto(e.intersectionRatio > .4)),
          { threshold: [0, .4, .7, 1] }).observe(hero);
      }, 2600);
    }
    return { build, prepare, start };
  })();

  /* ------------------------------------------------------------------ */
  /*  little photos hanging on strings around the greeting               */
  /* ------------------------------------------------------------------ */
  const Hang = (() => {
    const MOST = 8;
    const LEAN = [-5, 4, -3, 6, -6, 3, -4, 5];              // each one hangs a little crooked
    const hero = $('#hero'), box = $('#heroHang');
    const cards = [], hearts = [];
    let W = 0, H = 0;

    function hangUp(inner, cls) {
      const el = document.createElement('div');
      el.className = 'hang-item' + cls;
      el.innerHTML = `<div class="hang-sway"><i class="hang-string" aria-hidden="true"></i>${inner}</div>`;
      el.hidden = true;
      el.style.setProperty('--dur', rand(3.4, 5.4).toFixed(2) + 's');
      el.style.setProperty('--delay', (-rand(0, 5)).toFixed(2) + 's');
      box.appendChild(el);
      return el;
    }

    // where some words really are (without the empty space beside them)
    function wordsAt(el) {
      if (!el || el.hidden || !el.textContent.trim()) return null;
      const parts = $$('.sw', el);
      let w;
      if (parts.length) {                                   // big letters fly around, their words don't
        w = Math.max(...parts.map(p => p.offsetLeft + p.offsetWidth)) - Math.min(...parts.map(p => p.offsetLeft));
      } else {
        const r = document.createRange();
        r.selectNodeContents($('.wr-in', el) || el);
        w = r.getBoundingClientRect().width / (el.getBoundingClientRect().width / (el.offsetWidth || 1) || 1);
      }
      w = Math.min(w, W);
      return { l: (W - w) / 2, r: (W + w) / 2, t: Scroll.docTop(el) - Scroll.docTop(hero) };
    }

    function layout(again) {
      const w = hero.clientWidth, h = hero.clientHeight;
      if (!w || !h || (again !== true && w === W && h === H)) return;
      W = w;
      H = h;
      const phone = W < 640, tablet = !phone && W < 1000;
      const size = phone ? clamp(W * .15, 46, 62) : tablet ? clamp(W * .105, 72, 94) : clamp(W * .074, 86, 116);
      const gap = phone ? 9 : 11, pad = phone ? 5 : 12, least = phone ? 14 : 28;
      const left = phone ? 5 : 20, right = phone ? 13 : 36;          // the line with the chapters is on the right
      const words = [$('.hero-eyebrow', hero), $('#heroHappy'), $('#heroMonth')].map(wordsAt).filter(Boolean);
      const flowers = parseFloat(getComputedStyle($('#bouquetLeft')).height) || 0;
      const floor = Math.min(H * .6, H + 8 - flowers * .8);
      const corner = $('#sfxToggle').getBoundingClientRect();       // the little sound button

      // the lowest a thing of this width may reach here: above the words, above the flowers
      const low = (x, half) => words.reduce((y, b) =>
        (x + half + pad > b.l && x - half - pad < b.r ? Math.min(y, b.t - (phone ? 6 : 10)) : y), floor);
      const high = (x, half) => (x + half + 6 > corner.left && x - half - 6 < corner.right ? Math.max(least, corner.bottom + 8) : least);
      // every spot along the top where a thing fits, and how long its string can be there
      const spotsFor = (wide, tall) => {
        const out = [];
        for (let x = left + wide / 2; x <= W - right - wide / 2; x += 3) {
          const a = high(x, wide / 2), b = low(x, wide / 2) - tall;
          if (b >= a) out.push({ x, a, b });
        }
        return out;
      };
      // spread n of them evenly over those spots (or say it's too many)
      function spread(spots, n, wide) {
        if (!spots.length) return null;
        const edge = n < 3 ? .14 : n < 5 ? .04 : 0;
        const got = Array.from({ length: n }, (_, i) =>
          spots[Math.round((edge + (1 - 2 * edge) * (n > 1 ? i / (n - 1) : .1)) * (spots.length - 1))]);
        return got.every((s, i) => !i || s.x - got[i - 1].x >= wide + gap) ? got : null;
      }

      let shown = null, cw = size;
      for (let n = Math.min(cards.length, phone ? 5 : tablet ? 6 : MOST); n && !shown; n--) {
        for (const k of [1, .92, .85]) {
          cw = Math.round(size * k);
          shown = spread(spotsFor(cw, cw * 1.17), n, cw);
          if (shown) break;
        }
      }
      shown = shown || [];
      const DEEP = phone ? [1, .2, .8] : [1, .5, .15, .9];          // long strings outside, a mix inside
      cards.forEach((el, i) => {
        const s = shown[i];
        el.hidden = !s;
        if (!s) return;
        const out = Math.min(i, shown.length - 1 - i);
        place(el, s.x, s.a + (s.b - s.a) * DEEP[out % DEEP.length], cw);
      });

      // paper hearts in the wider gaps
      const hs = phone ? 13 : 20;
      const free = [];
      const spots = spotsFor(hs, hs);
      for (let i = 0; i <= shown.length && shown.length; i++) {
        const l = i ? shown[i - 1].x + cw / 2 : 0, r = i < shown.length ? shown[i].x - cw / 2 : W;
        const here = spots.filter(s => s.x > l + hs * .9 && s.x < r - hs * .9);
        if (here.length) free.push(here[here.length >> 1]);
      }
      hearts.forEach((el, i) => {
        const s = free[i];
        el.hidden = !s;
        if (s) place(el, s.x, s.a + (Math.min(s.b, s.a + H * .3) - s.a) * [.3, .75, .5, .9, .2, .6][i % 6], hs);
      });
    }

    function place(el, x, len, wide) {
      el.style.left = x.toFixed(1) + 'px';
      el.style.setProperty('--len', len.toFixed(1));
      el.style.setProperty('--cw', String(wide));
      el.style.setProperty('--sw', clamp(260 / len, 1, 3).toFixed(2) + 'deg');       // long strings swing less
    }

    function build() {
      if (!HANG.length) { box.hidden = true; return; }
      HANG.slice(0, MOST).forEach((p, i) => {
        const el = hangUp(`<button class="hang-card" type="button" aria-label="${esc(p.caption || 'Open photo')}"><span class="hang-photo"></span></button>`, '');
        el.style.setProperty('--i', i);
        el.style.setProperty('--rot', LEAN[i % LEAN.length] + 'deg');
        $('.hang-photo', el).appendChild(photoImg(i, false, true, HANG));
        $('.hang-card', el).addEventListener('click', () => Lightbox.open(HANG, i));
        cards.push(el);
      });
      for (let i = 0; i < 6; i++) {
        const el = hangUp(`<span class="hang-heart" aria-hidden="true">${HEART_SVG}</span>`, ' hang-item--heart');
        el.style.setProperty('--i', i + .5);
        el.style.setProperty('--c', PINKS[i % PINKS.length]);
        hearts.push(el);
      }
      layout();
      let raf = 0;
      addEventListener('resize', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(layout); });
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => layout(true));
    }
    return { build, layout: () => { if (HANG.length) layout(true); } };
  })();

  /* ------------------------------------------------------------------ */
  /*  together for… (a little flip clock)                                */
  /* ------------------------------------------------------------------ */
  const Together = (() => {
    const sec = $('#together');
    const clock = $('#flipClock');
    const box = $('#nextMonth');
    const flips = {};
    let visible = false, ok = false;

    function FlipUnit(el) {
      let digits = [];
      function build(len) {
        el.innerHTML = Array.from({ length: len }, () =>
          '<span class="fc-d"><span class="fc-h fc-top"><b></b></span><span class="fc-h fc-bot"><b></b></span>' +
          '<span class="fc-h fc-top fc-ft"><b></b></span><span class="fc-h fc-bot fc-fb"><b></b></span></span>').join('');
        digits = $$('.fc-d', el).map(d => {
          const b = $$('b', d);
          return { el: d, top: b[0], bot: b[1], ft: b[2], fb: b[3], v: '', t: 0 };
        });
      }
      function set(str, animate) {
        if (str.length !== digits.length) { build(str.length); animate = false; }
        for (let i = 0; i < str.length; i++) {
          const D = digits[i], v = str[i];
          if (D.v === v) continue;
          const old = D.v;
          D.v = v;
          clearTimeout(D.t);
          if (!animate || old === '' || REDUCED) {
            D.top.textContent = D.bot.textContent = D.ft.textContent = D.fb.textContent = v;
            D.el.classList.remove('is-flip');
            continue;
          }
          D.top.textContent = v;
          D.fb.textContent = v;
          D.ft.textContent = old;
          D.bot.textContent = old;
          D.el.classList.remove('is-flip');
          void D.el.offsetWidth;
          D.el.classList.add('is-flip');
          D.t = setTimeout(() => { D.bot.textContent = v; D.ft.textContent = v; D.el.classList.remove('is-flip'); }, 640);
        }
      }
      return { set, get len() { return digits.length; } };
    }

    function layout() {
      if (!ok) return;
      const count = ['d', 'h', 'm', 's'].reduce((s, k) => s + Math.max(2, flips[k].len), 0);
      const W = clock.clientWidth || innerWidth - 40;
      const gap = W < 520 ? 12 : 24;
      clock.style.setProperty('--dw', clamp((W - gap * 3) / count - 4, 20, 64).toFixed(1) + 'px');
      clock.style.setProperty('--ug', gap + 'px');
    }

    const short = { month: 'short', day: 'numeric' };
    function next(now) {
      const w = monthsaries(now);
      if (!w) { box.hidden = true; return; }
      let f;
      if (w.today) {
        $('#nextLabel').textContent = 'today is our monthsary';
        $('#nextTime').textContent = 'Happy Monthsary ♡';
        $('#nextFrom').textContent = '';
        $('#nextTo').textContent = 'today ♡';
        box.classList.add('is-today');
        f = 1;
      } else {
        box.classList.remove('is-today');
        $('#nextLabel').textContent = 'until our next monthsary';
        let s = Math.max(0, Math.floor((w.next - now) / 1000));
        const d = Math.floor(s / 86400); s -= d * 86400;
        const h = Math.floor(s / 3600); s -= h * 3600;
        const m = Math.floor(s / 60); s -= m * 60;
        $('#nextTime').textContent = `${d ? `${d} ${d === 1 ? 'day' : 'days'} · ` : ''}${pad(h)}:${pad(m)}:${pad(s)}`;
        $('#nextFrom').textContent = fmtDate(w.prev, short);
        $('#nextTo').textContent = fmtDate(w.next, short);
        f = clamp((now - w.prev) / (w.next - w.prev), 0, 1);
      }
      box.style.setProperty('--f', f.toFixed(4));
    }

    function tick() {
      const now = new Date();
      let s = Math.max(0, Math.floor((now - START) / 1000));
      const total = s;
      const d = Math.floor(s / 86400); s -= d * 86400;
      const h = Math.floor(s / 3600); s -= h * 3600;
      const m = Math.floor(s / 60); s -= m * 60;
      const ds = String(d);
      const relayout = flips.d.len !== ds.length;
      flips.d.set(ds, visible);
      flips.h.set(pad(h), visible);
      flips.m.set(pad(m), visible);
      flips.s.set(pad(s), visible);
      if (relayout) layout();
      $('#heartbeats').textContent = Math.floor(total * 1.2).toLocaleString('en-US');
      next(now);
    }

    function build() {
      if (!START || START > new Date()) { sec.hidden = true; return; }
      ok = true;
      $('#sinceDate').textContent = fmtDate(START);
      flips.d = FlipUnit($('#fcDays'));
      flips.h = FlipUnit($('#fcHours'));
      flips.m = FlipUnit($('#fcMins'));
      flips.s = FlipUnit($('#fcSecs'));
      tick();
      layout();
    }
    function start() {
      if (!ok) return;
      new IntersectionObserver(es => es.forEach(e => (visible = e.isIntersecting))).observe(clock);
      setInterval(tick, 1000);
      addEventListener('resize', layout);
    }
    return { build, start };
  })();

  /* ------------------------------------------------------------------ */
  /*  our story, one glowing step at a time                              */
  /* ------------------------------------------------------------------ */
  const Story = (() => {
    const sec = $('#story');
    const tl = $('#timeline');
    const list = (CFG.timeline || []).filter(t => t && (t.title || t.text));
    let items = [], offs = [];
    const lit = [], pics = [];              // pics = the photos of our story, for the closer look

    // the whole photo shows, whatever its shape (nothing is cut off), and a soft copy of it
    // fills the space beside a tall one
    function whole(b, img) {
      const w = img.naturalWidth, h = img.naturalHeight;
      if (!w || !h) return;
      b.style.setProperty('--ar', (w / h).toFixed(4));
      try {
        const c = $('canvas', b);
        c.width = 24;
        c.height = clamp(Math.round(24 * h / w), 8, 60);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      } catch (_) { /* the pink behind it is fine too */ }
    }

    function dateText(v) {
      const s = String(v || '').trim();
      if (!s) return '';
      if (/^start$/i.test(s)) return START ? fmtDate(START) : '';
      if (/^today$/i.test(s)) return fmtDate(new Date());
      const d = /^\d{4}-\d{1,2}-\d{1,2}$/.test(s) ? parseDate(s) : null;
      return d ? fmtDate(d) : s;
    }
    function build() {
      if (!list.length) { sec.hidden = true; return; }
      list.forEach((t, i) => {
        const el = document.createElement('article');
        el.className = 'tl-item fx-side';
        el.style.setProperty('--side', i % 2 ? '1' : '-1');
        const date = dateText(t.date);
        el.innerHTML = `
          <span class="tl-dot" aria-hidden="true">${HEART_SVG}</span>
          <div class="tl-card">
            ${t.photo ? `<button class="tl-photo" type="button" aria-label="${esc('See the whole photo' + (t.title ? ': ' + t.title : ''))}"><canvas class="tl-soft" width="1" height="1" aria-hidden="true"></canvas><span class="tl-zoom" aria-hidden="true"><svg viewBox="0 0 24 24"><use href="#i-zoom"/></svg></span></button>` : ''}
            <div class="tl-body">
              ${date ? `<p class="tl-date">${esc(date)}</p>` : ''}
              ${t.title ? `<h3 class="tl-title script">${esc(t.title)}</h3>` : ''}
              ${t.text ? `<p class="tl-text">${esc(t.text)}</p>` : ''}
            </div>
          </div>`;
        if (t.photo) {
          const src = String(t.photo), b = $('.tl-photo', el);
          const k = pics.push({ src, caption: t.title || '' }) - 1;
          const img = smartImg(src, { alt: t.title || 'us', lazy: false, fallback: placeholderFor(src, i + 1) });
          img.addEventListener('load', () => whole(b, img));
          b.insertBefore(img, $('.tl-zoom', b));
          b.addEventListener('click', () => Lightbox.open(pics, k));
        }
        tl.appendChild(el);
      });
      items = $$('.tl-item', tl);
    }
    function start() {
      if (sec.hidden) return;
      // the values go on the line itself, so only the line and its glowing dot restyle
      Scroll.add(tl, (rTop, rBot, it) => {
        const f = clamp((Scroll.vh * .6 - rTop) / it.h, 0, 1);
        const px = f * it.h;
        Scroll.setVar(it, '--fill', f);
        Scroll.setVar(it, '--fpx', px);
        items.forEach((el, i) => {
          const on = px >= offs[i];
          if (on !== lit[i]) { lit[i] = on; el.classList.toggle('is-lit', on); }
        });
      }, { target: $('.tl-line', tl), onMeasure: () => { offs = items.map(el => el.offsetTop + 28); } });
    }
    return { build, start };
  })();

  /* ------------------------------------------------------------------ */
  /*  the letter: the ink appears as she reads                           */
  /* ------------------------------------------------------------------ */
  const Letter = (() => {
    const el = $('#letter');
    const LT = CFG.letter || {};
    let sprig = null;
    const words = text => {
      const ws = String(text || '').split(/\s+/).filter(Boolean);
      return ws.map(w => `<span class="w">${esc(w)}</span>`).join(' ');
    };
    function build() {
      const date = String(LT.date || '').trim() || fmtDate(new Date());
      $('#letterDate').innerHTML = words(date);
      $('#letterGreeting').innerHTML = words(LT.greeting || 'My love,');
      $('#letterBody').innerHTML = (LT.paragraphs || []).map(p => `<p class="ink">${words(p)}</p>`).join('');
      $('#letterClosing').innerHTML = words(LT.closing || 'Forever yours,');
      $('#letterSignature').innerHTML = words(yourName);
      if (LT.ps) $('#letterPS').innerHTML = words(LT.ps);
      else $('#letterPS').hidden = true;
      sprig = Draw.on($('#letterSprig'), 'flowers', { sprig: true });
    }
    function start() {
      Scroll.add(el, (rTop, rBot, it) => {
        const vh = Scroll.vh;
        Scroll.setVar(it, '--lin', clamp((vh - rTop) / (vh * .75), 0, 1));
        Scroll.setVar(it, '--st', clamp((vh * 1.02 - rBot) / (vh * .2), 0, 1));
      });
      // the ink: each word is marked once she reaches it and then fades in by itself (see
      // .is-inking in style.css), so a frame only ever touches the few words she just reached.
      // The first word inks as its paragraph comes up the screen, the last one well before
      // the paragraph leaves it, so every word is fully dark by the time she has read it.
      if (!REDUCED) {
        el.classList.add('is-inking');
        $$('.ink', el).forEach(b => {
          const ws = $$('.w', b), n = ws.length;
          if (b.hidden || !n) return;
          let inked = 0;
          Scroll.add(b, (rTop, rBot, it) => {
            const rp = (Scroll.vh * .9 - rTop) / (it.h + Scroll.vh * .3);
            const want = clamp(Math.floor((rp - .04) / .8 * n) + 1, 0, n);
            while (inked < want) ws[inked++].classList.add('is-inked');
            while (inked > want) ws[--inked].classList.remove('is-inked');
          });
        });
      }
      const io = new IntersectionObserver(es => es.forEach(e => {
        if (e.isIntersecting) { sprig('bloom'); io.disconnect(); }
      }), { threshold: .12 });
      io.observe(el);
    }
    return { build, start };
  })();

  /* ------------------------------------------------------------------ */
  /*  a walk through our photos, in 3D                                   */
  /* ------------------------------------------------------------------ */
  const Fly = (() => {
    const sec = $('#memories'), fly = $('#fly'), world = $('#flyWorld');
    const title = $('#flyTitle'), hint = $('#flyHint'), countEl = $('#flyCount'), endEl = $('#flyEnd');
    const sky = $('#flySky');
    const GAP = 1000, TITLE_Z = 260, DEPTH = 3200;
    const cards = [];
    const titleState = { op: -1, near: null, close: false };
    let n = 0, cam = -300, active = false, lastCam = null;
    let sctx = null, SW = 0, SH = 0, PERS = 900, stars = [];

    function build() {
      n = PHOTOS.length;
      if (!n) {
        // no photos for the 3D walk: skip it (and the whole photo chapter if the wall is empty too)
        fly.hidden = true;
        sec.classList.add('no-walk');
        if (!WALL.length) sec.hidden = true;
        return;
      }
      if (REDUCED) { fly.classList.add('is-static'); return; }
      fly.style.setProperty('--fly-n', n);
      PHOTOS.forEach((ph, i) => {
        const el = document.createElement('button');
        el.type = 'button';
        el.className = 'fly-card';
        el.setAttribute('aria-label', ph.caption || 'Open photo');
        el.tabIndex = -1;
        el.innerHTML = `<span class="fly-photo"></span><span class="fly-cap">${esc(ph.caption || '')}</span>`;
        $('.fly-photo', el).appendChild(photoImg(i, false));
        el.addEventListener('click', () => Lightbox.open(PHOTOS, i));
        world.appendChild(el);
        cards.push({ el, z: -(i + 1) * GAP, side: i % 2 ? 1 : -1, fx: rand(.8, 1.1), fy: rand(-1, 1), r: rand(-7, 7), op: -1, near: null, close: false });
      });
      layout();
      addEventListener('resize', layout);
    }
    function layout() {
      const W = innerWidth, H = innerHeight;
      const sx = W < 640 ? W * .17 : Math.min(W * .22, 320);
      cards.forEach(c => {
        c.el.style.transform = `translate(-50%,-50%) translate3d(${(c.side * sx * c.fx).toFixed(0)}px,${(c.fy * H * .07).toFixed(0)}px,${c.z}px) rotate(${c.r.toFixed(1)}deg)`;
      });
      PERS = W < 640 ? 700 : 900;
      if (!sctx) sctx = sky.getContext('2d');
      SW = W;
      SH = H;
      sky.width = Math.round(SW * DPR);
      sky.height = Math.round(SH * DPR);
      sctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      if (!stars.length) {
        stars = Array.from({ length: small() ? 120 : 200 }, () => ({
          x: rand(-1, 1), y: rand(-1, 1), z: rand(0, 1), s: rand(.7, 1.9),
          c: pick(['#ffffff', '#ffd1dc', '#ffb3c6', '#ffe2a6', '#ffffff'])
        }));
      }
      lastCam = null;
    }

    // fade in from the far dark, fade away as it passes the camera
    // (a photo melts away before it grows to fill the whole screen)
    function setOp(st, el, z, n0, n1, k = 1) {
      let op;
      if (z < -4600 || z > n1) op = 0;
      else if (z < -3200) op = (z + 4600) / 1400;
      else if (z > n0) op = 1 - (z - n0) / (n1 - n0);
      else op = 1;
      op = Math.round(op * k * 100) / 100;
      if (op !== st.op) {
        st.op = op;
        el.style.opacity = op;
        el.style.visibility = op ? 'visible' : 'hidden';
      }
      // from here on it is painted once more, sharp, and then only moved: painting it anew at
      // every size on its way to her was the heaviest work of the whole walk
      const close = op > 0 && z > -900;
      if (close !== st.close) {
        st.close = close;
        el.style.willChange = close ? 'transform' : '';
      }
      const near = z > -1500 && z < n1 * .7 && op > .3;
      if (near !== st.near) {
        st.near = near;
        el.classList.toggle('is-near', near);
        if (el.tagName === 'BUTTON') el.tabIndex = near ? 0 : -1;
      }
    }

    // The big title flies past her first. Coming back up, it is there a moment before it shows, at
    // its normal size and far too faint to see, so it isn't painted for the first time at its largest
    let titleAt = '';
    function showTitle(z) {
      setOp(titleState, title, z, PERS * .17, PERS * .72);
      const soon = !titleState.op && z < PERS * .72 + 700;
      if (soon !== titleState.soon) {
        titleState.soon = soon;
        if (soon) { title.style.visibility = 'visible'; title.style.opacity = .002; }
        else if (!titleState.op) { title.style.visibility = 'hidden'; title.style.opacity = 0; }
      }
      const at = titleState.op ? z.toFixed(1) : '0';
      if (at !== titleAt) { titleAt = at; title.style.transform = `translate(-50%,-50%) translateZ(${at}px)`; }
    }

    function update(rTop, rBot, it) {
      const vh = Scroll.vh;
      active = rTop < vh && rBot > 0;
      if (!active) return;
      const p = clamp(-rTop / Math.max(1, it.h - vh), 0, 1);
      // the path runs past the last photo, so the walk ends in the stars
      const END = n * GAP;
      cam = p * (END + 1900) - 300;
      if (cam === lastCam) return;
      lastCam = cam;
      world.style.transform = `translate3d(0,0,${cam.toFixed(1)}px)`;
      const tz = TITLE_Z + cam;
      showTitle(tz);
      // the photos wait shyly behind the title until it starts flying past
      const shy = clamp(.22 + (tz + 40) / 360, .22, 1);
      cards.forEach(c => setOp(c, c.el, c.z + cam, PERS * .06, PERS * .55, shy));
      hint.style.opacity = clamp(1 - p * 14, 0, 1).toFixed(3);
      const k = clamp(Math.round(cam / GAP - 1), 0, n - 1);
      const count = `${k + 1} / ${n}`;
      if (countEl.textContent !== count) countEl.textContent = count;
      countEl.style.opacity = cam > GAP * .45 && cam < END + 260 ? '1' : '0';
      const e = clamp((cam - END - 150) / 520, 0, 1);
      endEl.style.opacity = e.toFixed(3);
      endEl.style.scale = (.88 + e * .12).toFixed(3);
    }

    // a sky full of tiny lights rushing past
    let skyKey = '';
    function drawSky(vel) {
      if (!active || !sctx) return;
      const streak = clamp(vel * 7, -320, 320);
      // when nothing has moved, the sky already looks right: skip the redraw
      const key = cam.toFixed(1) + '|' + (Math.abs(streak) > 6 ? streak.toFixed(1) : '0') + '|' + SW + 'x' + SH;
      if (key === skyKey) return;
      skyKey = key;
      sctx.clearRect(0, 0, SW, SH);
      const cx = SW / 2, cy = SH / 2;
      sctx.lineCap = 'round';
      for (const s of stars) {
        const z = ((s.z * DEPTH + cam * .9) % DEPTH + DEPTH) % DEPTH - DEPTH;
        const k = PERS / (PERS - z);
        const x = cx + s.x * SW * .85 * k, y = cy + s.y * SH * .85 * k;
        if (x < -20 || x > SW + 20 || y < -20 || y > SH + 20) continue;
        const a = clamp((z + DEPTH) / DEPTH * 1.5, 0, 1) * clamp(-z / 140, 0, 1);
        if (a < .02) continue;
        sctx.globalAlpha = a;
        const r = s.s * k;
        if (Math.abs(streak) > 6) {
          const k2 = PERS / (PERS - (z - streak));
          sctx.strokeStyle = s.c;
          sctx.lineWidth = Math.max(.6, r);
          sctx.beginPath();
          sctx.moveTo(cx + s.x * SW * .85 * k2, cy + s.y * SH * .85 * k2);
          sctx.lineTo(x, y);
          sctx.stroke();
        } else {
          sctx.fillStyle = s.c;
          sctx.beginPath();
          sctx.arc(x, y, r, 0, 6.283);
          sctx.fill();
        }
      }
      sctx.globalAlpha = 1;
    }

    function start() {
      if (!n || REDUCED) return;
      Scroll.add(fly, update);
      Scroll.onFrame((dt, vel) => drawSky(vel));
    }
    return { build, start };
  })();

  /* ------------------------------------------------------------------ */
  /*  the photo wall: its own photos, hanging on fairy lights            */
  /* ------------------------------------------------------------------ */
  const Gallery = (() => {
    const root = $('#stringGallery');
    const wall = $('#wall');
    const BULBS = [['#ffe9a8', 'rgba(255,214,120,.45)'], ['#ffd1dc', 'rgba(255,160,190,.45)'], ['#fff3cf', 'rgba(255,230,160,.45)'], ['#ffc2d4', 'rgba(255,140,180,.42)']];
    const developed = new Set();
    let lastW = 0, io = null, near = null, rows = [], wind = 0;

    function build() {
      if (!WALL.length) return;
      const W = Math.round(root.clientWidth);
      if (!W || W === lastW) return;
      lastW = W;
      const per = W >= 980 ? 4 : W >= 620 ? 3 : 2;
      const slot = W / per;
      const pw = Math.round(Math.min(250, slot * (per === 2 ? .8 : .74)));
      const sag = clamp(W * .05, 18, 52);
      const cardH = 9 + (pw - 18) + 50;
      const yAt = x => 14 + 4 * sag * (x / W) * (1 - x / W);

      // a string she can't see doesn't twinkle, swing or feel the wind
      if (near) near.disconnect();
      near = new IntersectionObserver(es => es.forEach(e => {
        const row = rows.find(x => x.el === e.target);
        if (!row) return;
        row.near = e.isIntersecting;
        row.el.classList.toggle('is-offscreen', !row.near);
        if (row.near) blow(row);
      }), { rootMargin: '12% 0px' });
      if (io) io.disconnect();
      io = new IntersectionObserver(es => es.forEach(e => {
        if (!e.isIntersecting) return;
        const p = e.target;
        io.unobserve(p);
        setTimeout(() => { p.classList.add('is-developed'); developed.add(+p.dataset.i); }, +p.dataset.k * 280 + 250);
      }), { threshold: .35 });

      root.innerHTML = '';
      rows = [];
      for (let r = 0; r * per < WALL.length; r++) {
        const row = document.createElement('div');
        row.className = 'string-row is-offscreen';
        const photos = [];
        row.style.height = Math.round(14 + sag + cardH + 56) + 'px';
        const sh = Math.round(sag + 40);
        row.innerHTML = `<svg class="string-line" width="${W}" height="${sh}" viewBox="0 0 ${W} ${sh}" aria-hidden="true"><path d="M-6 14Q${W / 2} ${(14 + 2 * sag).toFixed(1)} ${W + 6} 14"/></svg>`;
        // Neighbours twinkle by turns, but the lights of a string share three rhythms:
        // three small animations per string instead of one for every single bulb.
        const lights = [1.5, 2.2, 3].map(tw => {
          const g = document.createElement('span');
          g.className = 'bulbs';
          g.style.cssText = `--tw:${(tw * rand(.88, 1.12)).toFixed(2)}s;--twd:${(-rand(0, 3)).toFixed(2)}s`;
          row.appendChild(g);
          return g;
        });
        const nb = Math.max(6, Math.round(W / 46));
        for (let b = 1; b < nb; b++) {
          const x = b / nb * W;
          const [bc, bg] = pick(BULBS);
          const bulb = document.createElement('span');
          bulb.className = 'bulb';
          bulb.style.cssText = `left:${x.toFixed(1)}px;top:${(yAt(x) + 2).toFixed(1)}px;--bc:${bc};--bg:${bg}`;
          lights[(b + r) % 3].appendChild(bulb);
        }
        const ids = [];
        for (let k = r * per; k < Math.min(WALL.length, r * per + per); k++) ids.push(k);
        ids.forEach((i, k) => {
          const x = W / 2 + (k - (ids.length - 1) / 2) * slot;
          const y = yAt(x);
          const p = document.createElement('div');
          p.className = 'polaroid' + (developed.has(i) ? ' is-developed' : '');
          p.dataset.i = i;
          p.dataset.k = k;
          p.style.cssText = `left:${(x - pw / 2).toFixed(1)}px;top:${(y + 2).toFixed(1)}px;width:${pw}px;--rot:${rand(-5, 5).toFixed(1)}deg;--dur:${rand(3.6, 5.6).toFixed(2)}s;--delay:${(-rand(0, 4)).toFixed(2)}s`;
          photos.push({ el: p, k: rand(.7, 1.3), shown: '' });
          p.innerHTML = `<span class="pin-clip" aria-hidden="true"></span><button class="polaroid-card" type="button" aria-label="${esc(WALL[i].caption || 'Open photo')}"><span class="polaroid-photo"></span><span class="polaroid-cap">${esc(WALL[i].caption || '')}</span></button>`;
          $('.polaroid-photo', p).appendChild(photoImg(i, undefined, true, WALL));
          $('.polaroid-card', p).addEventListener('click', () => Lightbox.open(WALL, i));
          row.appendChild(p);
          if (!developed.has(i)) io.observe(p);
        });
        root.appendChild(row);
        rows.push({ el: row, photos, near: false });
        near.observe(row);
      }
    }
    // the wind of right now, for the photos of one string
    function blow(row) {
      for (const p of row.photos) {
        const s = wind ? (wind * p.k).toFixed(1) + 'deg' : '';
        if (s !== p.shown) p.el.style.rotate = p.shown = s;
      }
    }

    function init() {
      if (!WALL.length) {                                     // no photos for the wall: skip it
        wall.hidden = true;
        $('#memories').classList.add('no-wall');
        return;
      }
      build();
      if (window.ResizeObserver) {
        let raf = 0;
        new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(build); }).observe(root);
      } else {
        let t = 0;
        addEventListener('resize', () => { clearTimeout(t); t = setTimeout(build, 250); });
      }
    }

    // the photos sway in the wind of her scrolling
    function start() {
      if (!WALL.length || REDUCED) return;
      let vis = false;
      new IntersectionObserver(es => es.forEach(e => (vis = e.isIntersecting))).observe(wall);
      Scroll.onFrame((dt, vel) => {
        if (!vis && !wind) return false;
        const tgt = vis ? clamp(-vel * .45, -10, 10) : 0;
        wind += (tgt - wind) * Math.min(1, .07 * dt / 16.67);
        if (!tgt && Math.abs(wind) < .03) wind = 0;
        for (const row of rows) if (row.near) blow(row);
        return wind !== 0;      // still swaying back: keep the frames coming
      });
    }
    return { init, start };
  })();

  /* ------------------------------------------------------------------ */
  /*  a closer look at a photo                                           */
  /* ------------------------------------------------------------------ */
  const Lightbox = (() => {
    const lb = $('#lightbox');
    const img = $('#lbImg');
    const cap = $('#lbCap');
    const count = $('#lbCount');
    const frame = $('#lbFrame');
    // the photos of the place she opened it from (the hanging ones, our story, the 3D walk…)
    let list = PHOTOS, i = 0, isOpen = false, sx = 0, sy = 0, swiped = false, lastFocus = null, hideT = 0;
    img.draggable = false;

    function show(k, dir) {
      if (!list.length) return;
      i = ((k % list.length) + list.length) % list.length;
      const p = list[i];
      const at = i, from = list;
      resolveImg(p.src).then(u => { if (i === at && list === from) img.src = u || placeholder(at, from); });
      img.alt = p.caption || 'us';
      cap.textContent = p.caption || '';
      count.textContent = `${i + 1} / ${list.length}`;
      if (dir) {
        sfx('photo');
        if (!REDUCED) {
          move(frame, [
            { transform: `perspective(900px) translateX(${dir * 60}px) rotateY(${dir * -28}deg)`, opacity: 0 },
            { transform: 'perspective(900px) rotate(-1deg)', opacity: 1 }
          ], { duration: 520, easing: 'cubic-bezier(.22,1,.36,1)' });
        }
      }
    }
    function open(from, k) {
      if (!from || !from.length) return;
      list = from;
      lb.classList.toggle('is-single', list.length < 2);
      clearTimeout(hideT);
      lastFocus = document.activeElement;
      img.removeAttribute('src');
      show(k, 0);
      sfx('photo');
      lb.hidden = false;
      void lb.offsetWidth;
      lb.classList.add('is-open');
      isOpen = true;
      $('#lbClose').focus({ preventScroll: true });
    }
    function close() {
      if (!isOpen) return;
      isOpen = false;
      lb.classList.remove('is-open');
      hideT = setTimeout(() => (lb.hidden = true), 420);
      if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
    }

    $('#lbPrev').addEventListener('click', () => show(i - 1, -1));
    $('#lbNext').addEventListener('click', () => show(i + 1, 1));
    $('#lbClose').addEventListener('click', close);
    lb.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; swiped = false; });
    lb.addEventListener('pointerup', e => {
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (list.length > 1 && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.2 && !e.target.closest('.lb-btn')) {
        swiped = true;
        show(i + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
      }
    });
    lb.addEventListener('click', e => { if (e.target.hasAttribute('data-close') && !swiped) close(); });
    lb.addEventListener('wheel', e => e.preventDefault(), { passive: false });
    addEventListener('keydown', e => {
      if (!isOpen) return;
      if (e.key === 'Escape') close();
      else if (list.length < 2) return;
      else if (e.key === 'ArrowRight') show(i + 1, 1);
      else if (e.key === 'ArrowLeft') show(i - 1, -1);
    });
    return { open };
  })();

  /* ------------------------------------------------------------------ */
  /*  reasons I love you: cards that turn over by themselves             */
  /* ------------------------------------------------------------------ */
  const Deck = (() => {
    const deck = $('#deck');
    const countEl = $('#deckCount');
    const btn = $('#btnNextReason');
    const reasons = (CFG.reasons || []).filter(Boolean);
    const BGS = ['#ffe4ea', '#fff3e6', '#f4e9ff', '#ffe9dd', '#ffeef6', '#fdf1e7'];
    let cards = [], depths = [], idx = 0, animating = false, visible = false, flipT = 0;

    function flipTop(delay = 420) {
      clearTimeout(flipT);
      const c = cards[idx];
      if (!c || c.classList.contains('is-flipped')) return;
      flipT = setTimeout(() => {
        if (!visible || cards[idx] !== c) return;
        c.classList.add('is-flipped');
        sfx('flip');
      }, delay);
    }

    function layout() {
      cards.forEach((c, i) => {
        const depth = i - idx;
        c.classList.toggle('is-hidden', depth < 0 || depth > 2);
        c.classList.toggle('is-top', depth === 0);   // only the card on top lets its heart beat
        if (depth < 0) return;
        const d = Math.min(depth, 3);
        if (depths[i] !== d) c.style.setProperty('--depth', depths[i] = d);
        if (c.style.transform) c.style.transform = '';
        if (c.style.opacity) c.style.opacity = '';
      });
      const total = cards.length - 1;
      const last = idx >= cards.length - 1;
      countEl.textContent = last ? `${total} of ${total} ♡` : `${idx + 1} of ${total}`;
      btn.textContent = last ? 'read them again ↺' : 'next reason ♡';
      flipTop();
    }

    function next(dir = 1) {
      if (animating || !cards.length) return;
      if (idx >= cards.length - 1) {
        idx = 0;
        cards.forEach(c => { c.style.transition = 'none'; c.classList.remove('is-hidden', 'is-flipped'); });
        layout();
        void deck.offsetWidth;
        cards.forEach(c => { c.style.transition = ''; });
        if (!REDUCED) {
          cards.forEach((c, i) => {
            if (i > 2) return;
            move(c, [{ opacity: 0, transform: 'translateY(40px) scale(.9)' }, { opacity: 1 }],
              { duration: 500, delay: (2 - i) * 90, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards' });
          });
        }
        return;
      }
      const card = cards[idx];
      animating = true;
      clearTimeout(flipT);
      sfx('whoosh', { gap: 0 });
      card.style.transition = 'transform .6s cubic-bezier(.5,0,.75,0), opacity .5s ease';
      card.style.transform = `translate(${dir * 130}%, -8%) rotate(${dir * 26}deg)`;
      card.style.opacity = '0';
      const r = card.getBoundingClientRect();
      burst(r.left + r.width / 2, r.top + r.height / 2, 6, { spread: 80, rise: 60 });
      setTimeout(() => {
        card.style.transition = '';
        idx++;
        layout();
        animating = false;
      }, 430);
    }

    function tapTop() {
      const c = cards[idx];
      if (!c) return;
      if (!c.classList.contains('is-flipped')) {
        clearTimeout(flipT);
        c.classList.add('is-flipped');
        sfx('flip');
      } else next(1);
    }

    function bindDrag() {
      let x0 = 0, y0 = 0, dx = 0, dragging = false, moved = false, card = null, pid = null;
      deck.addEventListener('pointerdown', e => {
        if (animating) return;
        const c = e.target.closest('.r-card');
        if (!c || c !== cards[idx]) return;
        card = c;
        dragging = true;
        moved = false;
        dx = 0;
        x0 = e.clientX;
        y0 = e.clientY;
        pid = e.pointerId;
        try { card.setPointerCapture(pid); } catch (_) { /* fine */ }
        card.classList.add('is-dragging');
      });
      deck.addEventListener('pointermove', e => {
        if (!dragging || e.pointerId !== pid) return;
        dx = e.clientX - x0;
        const dy = e.clientY - y0;
        if (Math.abs(dx) > 6 || Math.abs(dy) > 6) moved = true;
        card.style.transform = `translate(${dx}px, ${dy * .15}px) rotate(${dx / 14}deg)`;
      });
      deck.addEventListener('pointerup', e => {
        if (!dragging || e.pointerId !== pid) return;
        dragging = false;
        card.classList.remove('is-dragging');
        if (Math.abs(dx) > 90) next(dx > 0 ? 1 : -1);
        else if (!moved) { card.style.transform = ''; tapTop(); }
        else card.style.transform = '';
        card = null;
      });
      deck.addEventListener('pointercancel', () => {
        if (!dragging) return;
        dragging = false;
        card.classList.remove('is-dragging');
        card.style.transform = '';
        card = null;
      });
    }

    function build() {
      if (!reasons.length) { $('#reasons').hidden = true; return; }
      const items = reasons.map((r, i) => ({ num: pad(i + 1), text: r }));
      items.push({ final: true, num: '♡', text: CFG.reasonsEnding || '…and a million more reasons. ♡' });
      deck.innerHTML = items.map((it, i) => `
        <div class="r-card${it.final ? ' r-card--final' : ''}" style="--bg:${BGS[i % BGS.length]};--tilt:${((i % 2 ? 1 : -1) * rand(1.6, 3.2)).toFixed(1)}deg">
          <div class="r-inner">
            <div class="r-face r-front" aria-hidden="true">
              <span class="r-front-ring"></span>
              <svg class="r-front-heart" viewBox="0 0 24 24"><use href="#i-heart"/></svg>
              <span class="r-front-num">${it.final ? 'and…' : 'no. ' + esc(it.num)}</span>
            </div>
            <div class="r-face r-back">
              <span class="r-num">${it.final ? 'and…' : 'reason no. ' + esc(it.num)}</span>
              <p class="r-text">${esc(it.text)}</p>
              <svg class="r-heart" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-heart"/></svg>
            </div>
          </div>
        </div>`).join('');
      cards = $$('.r-card', deck);
      layout();
      bindDrag();
      btn.addEventListener('click', () => next(1));
    }
    function start() {
      if (!cards.length) return;
      new IntersectionObserver(es => es.forEach(e => {
        visible = e.intersectionRatio > .55;
        if (visible) flipTop(500);
      }), { threshold: [0, .55, 1] }).observe(deck);
    }
    return { build, start };
  })();

  /* ------------------------------------------------------------------ */
  /*  make a wish                                                        */
  /* ------------------------------------------------------------------ */
  const Wish = (() => {
    const W = CFG.wish || {};
    const sec = $('#wish');
    const cake = $('#cake'), svg = $('#cakeSvg'), candlesEl = $('#candles');
    const blowBtn = $('#btnBlow'), msg = $('#wishMsg'), relight = $('#btnRelight');
    const N = clamp(Math.round(+W.candles || 3), 1, 9);
    let lit = true, busy = false;
    const f1 = v => v.toFixed(1);

    function body(cx, top, bottom, rx, ry) {
      return `M${f1(cx - rx)} ${f1(top)}V${f1(bottom)}A${rx} ${ry} 0 0 0 ${f1(cx + rx)} ${f1(bottom)}V${f1(top)}Z`;
    }
    // frosting on top, running down the front in little drips
    function icing(cx, cy, rx, ry, base, drips) {
      const steps = 64;
      let d = '';
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const th = Math.PI * (1 - u);
        let y = cy + ry * Math.sin(th) + base;
        for (const [du, len, wid] of drips) {
          const k = (u - du) / wid;
          if (Math.abs(k) < 1) y += len * Math.pow(Math.cos(k * Math.PI / 2), 2);
        }
        d += (i ? 'L' : 'M') + f1(cx + rx * Math.cos(th)) + ' ' + f1(y);
      }
      return d + `L${f1(cx + rx)} ${f1(cy)}A${rx} ${ry} 0 0 0 ${f1(cx - rx)} ${f1(cy)}Z`;
    }
    function drips(count) {
      const out = [];
      for (let k = 0; k < count; k++) out.push([(k + .5) / count + rand(-.03, .03), rand(5, 17), rand(.035, .06)]);
      return out;
    }
    function pearls(cx, cy, rx, ry, count, r) {
      let s = '';
      for (let i = 0; i < count; i++) {
        const th = Math.PI * (1 - (i + .5) / count);
        s += `<circle cx="${f1(cx + rx * Math.cos(th))}" cy="${f1(cy + ry * Math.sin(th))}" r="${r}" fill="url(#ckPearl)"/>`;
      }
      return s;
    }
    function hearts(cx, cy, rx, ry, count) {
      let s = '';
      for (let i = 0; i < count; i++) {
        const th = Math.PI * (.2 + .6 * (i + .5) / count);
        const x = cx + rx * Math.cos(th), y = cy + ry * Math.sin(th);
        const sx = Math.sin(th) * .55;
        s += `<use href="#i-heart" x="-12" y="-12" width="24" height="24" transform="translate(${f1(x)} ${f1(y)}) scale(${sx.toFixed(2)} .55)" fill="#e0577f" opacity=".85"/>`;
      }
      return s;
    }

    function build() {
      svg.innerHTML = `
        <defs>
          <linearGradient id="ckBodyA" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e483a0"/><stop offset=".25" stop-color="#f6b3c6"/><stop offset=".5" stop-color="#ffd4e0"/><stop offset=".8" stop-color="#f2a3b9"/><stop offset="1" stop-color="#d46d8d"/></linearGradient>
          <linearGradient id="ckBodyB" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e9c4ad"/><stop offset=".25" stop-color="#fbe4d5"/><stop offset=".5" stop-color="#fff5ec"/><stop offset=".8" stop-color="#f6dccb"/><stop offset="1" stop-color="#dcb099"/></linearGradient>
          <linearGradient id="ckIceA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#ffe7ef"/></linearGradient>
          <linearGradient id="ckIceB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd0de"/><stop offset="1" stop-color="#f590b0"/></linearGradient>
          <radialGradient id="ckPearl" cx=".35" cy=".32" r=".75"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#efcfd9"/></radialGradient>
          <linearGradient id="ckPlate" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#ecd3dc"/></linearGradient>
          <radialGradient id="ckShadow"><stop offset="0" stop-color="#000" stop-opacity=".5"/><stop offset=".55" stop-color="#000" stop-opacity=".26"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
        </defs>
        <ellipse cx="160" cy="262" rx="196" ry="46" fill="url(#ckShadow)"/>
        <ellipse cx="160" cy="241" rx="152" ry="20" fill="#d9aebd"/>
        <ellipse cx="160" cy="236" rx="152" ry="20" fill="url(#ckPlate)"/>
        <ellipse cx="160" cy="236" rx="128" ry="14" fill="#f6e6eb"/>
        <path d="${body(160, 156, 220, 116, 19)}" fill="url(#ckBodyA)"/>
        ${hearts(160, 194, 116, 19, 5)}
        <path d="${icing(160, 156, 116, 19, 8, drips(8))}" fill="url(#ckIceA)"/>
        ${pearls(160, 220, 116, 19, 16, 4.2)}
        <path d="${body(160, 100, 150, 78, 13)}" fill="url(#ckBodyB)"/>
        <path d="${icing(160, 100, 78, 13, 6, drips(6))}" fill="url(#ckIceB)"/>
        ${pearls(160, 150, 78, 13, 12, 3.5)}
        <ellipse cx="146" cy="96" rx="44" ry="5" fill="#fff" opacity=".35"/>
        <ellipse cx="140" cy="152" rx="70" ry="6" fill="#fff" opacity=".4"/>`;

      // candles on top
      const rows = N > 5 ? [[Math.floor(N / 2), 94], [Math.ceil(N / 2), 106]] : [[N, 102]];
      let out = '', k = 0;
      rows.forEach(([count, y]) => {
        const spread = Math.min(54, (count - 1) * 15);
        for (let j = 0; j < count; j++) {
          const x = count === 1 ? 160 : 160 - spread + (2 * spread) * j / (count - 1);
          out += `<span class="candle c${k % 3}" style="left:${(x / 320 * 100).toFixed(2)}%;top:${(y / 260 * 100).toFixed(2)}%;z-index:${y};--fd:${(-rand(0, 1)).toFixed(2)}s">` +
            '<i class="wick"></i><i class="flame"></i><i class="smoke"><b></b><b></b><b></b></i></span>';
          k++;
        }
      });
      candlesEl.innerHTML = out;
      if (N === 1) cake.setAttribute('aria-label', 'Blow out the candle');

      cake.addEventListener('click', blow);
      cake.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); blow(); }
      });
      blowBtn.addEventListener('click', blow);
      relight.addEventListener('click', relightAll);
    }

    function blow() {
      if (!lit || busy) return;
      busy = true;
      lit = false;
      sfx('blow');
      cake.classList.add('is-blowing');
      const cs = $$('.candle', candlesEl);
      cs.forEach((c, j) => setTimeout(() => c.classList.add('is-out'), 160 + j * 90 + rand(0, 80)));
      setTimeout(() => {
        cake.classList.remove('is-blowing');
        sec.classList.add('is-wished');
        sfx('wish');
        const r = cake.getBoundingClientRect();
        const x = r.left + r.width / 2, y = r.top + r.height * .25;
        Confetti.burst(x, y, small() ? 90 : 140, { speed: 16, spread: 1.2 });
        burst(x, y, 12, { spread: 160, rise: 140, size: [14, 28] });
        msg.innerHTML = `<span class="wm-1 script">${esc(W.granted || 'Wish granted ♡')}</span>${W.grantedLine ? `<span class="wm-2">${esc(W.grantedLine)}</span>` : ''}`;
        msg.classList.add('is-shown');
        blowBtn.hidden = true;
        relight.hidden = false;
        busy = false;
      }, 1150 + N * 90);
    }

    function relightAll() {
      if (lit || busy) return;
      lit = true;
      sec.classList.remove('is-wished');
      $$('.candle', candlesEl).forEach((c, j) => setTimeout(() => c.classList.remove('is-out'), j * 110));
      msg.classList.remove('is-shown');
      msg.textContent = '';
      relight.hidden = true;
      blowBtn.hidden = false;
      sfx('sparkle');
    }
    return { build };
  })();

  /* ------------------------------------------------------------------ */
  /*  a night sky for the ending                                         */
  /* ------------------------------------------------------------------ */
  const Stars = {
    init() {
      const cv = $('#stars'), tell = Draw.on(cv, 'stars');
      new IntersectionObserver(es => es.forEach(e => tell('seen', { on: e.isIntersecting }))).observe(cv);
      if (window.ResizeObserver) new ResizeObserver(tell.fit).observe(cv.parentElement);
    }
  };

  /* ------------------------------------------------------------------ */
  /*  the ending: our photos become one big heart                        */
  /* ------------------------------------------------------------------ */
  const Finale = (() => {
    const heartEl = $('#photoHeart');
    const MASK = [
      '011000110',
      '111101111',
      '111111111',
      '111111111',
      '011111110',
      '001111100',
      '000111000',
      '000010000'
    ];
    // The heart has its own photos, and each one is used once: they're spread evenly over
    // the heart, in a new order each time, and every other spot stays pink.
    function photoSpots(tiles) {
      const n = Math.min(HEART.length, tiles);
      const at = new Array(tiles).fill(-1);
      const which = shuffle([...Array(n).keys()]);
      for (let k = 0; k < n; k++) at[Math.floor((k + .5) * tiles / n)] = which[k];
      return at;
    }
    function build() {
      const tiles = MASK.join('').split('').filter(c => c === '1').length;
      const spots = photoSpots(tiles);
      const spreadX = Math.min(420, innerWidth * .55);
      let k = 0, out = '<span class="ph-glow" aria-hidden="true"></span>';
      MASK.forEach((row, r) => row.split('').forEach((c, col) => {
        if (c !== '1') { out += '<span class="ph-gap"></span>'; return; }
        const i = spots[k];
        const d = clamp(r / 7 * .22 + Math.abs(col - 4) / 4 * .12 + rand(0, .16), 0, .5);
        out += `<button class="ph-tile" type="button" data-i="${i}" aria-label="${i >= 0 ? esc(HEART[i].caption || 'Open photo') : ''}" style="` +
          `--x:${(rand(-1, 1) * spreadX).toFixed(0)}px;--y:${(rand(-1, 1) * 280 + 140).toFixed(0)}px;` +
          `--z:${rand(200, 650).toFixed(0)}px;--r:${rand(-170, 170).toFixed(0)}deg;--d:${d.toFixed(3)}"></button>`;
        k++;
      }));
      heartEl.innerHTML = out;
      $$('.ph-tile', heartEl).forEach(t => {
        const i = +t.dataset.i;
        if (i >= 0) t.appendChild(photoImg(i, undefined, true, HEART));
        else { t.style.background = pick(PINKS); t.tabIndex = -1; t.setAttribute('aria-hidden', 'true'); }
      });
      heartEl.addEventListener('click', e => {
        const t = e.target.closest('.ph-tile');
        if (t && +t.dataset.i >= 0) Lightbox.open(HEART, +t.dataset.i);
      });

      bigWords($('.finale-title'), txt('finale.title', 'I love you'), true);
      bigWords($('#closingTitle'), txt('finale.closingTitle', 'Happy Monthsary'), true);

      let kisses = 0;
      const kissVoice = String((CFG.finale || {}).kissVoice || '').trim();
      $('#btnKiss').addEventListener('click', e => {
        const r = e.currentTarget.getBoundingClientRect();
        const x = r.left + r.width / 2, y = r.top + r.height / 2;
        sfx('kiss', { gap: 0 });
        if (kissVoice) L.Voice.play(kissVoice, null, true);
        burst(x, y, 16, { spread: 160, rise: 150, size: [14, 30] });
        burst(x, y, 7, { emoji: ['💋', '😘', '💕', '💗'], spread: 140, rise: 180, size: [22, 36], stagger: 40 });
        const msgs = (CFG.finale && CFG.finale.kissMessages && CFG.finale.kissMessages.length) ? CFG.finale.kissMessages : ['Kiss received! 😘'];
        toast(msgs[kisses++ % msgs.length]);
      });
      $('#btnTop').addEventListener('click', () => Scroll.to(0));
    }

    function start() {
      let beating = false;
      // --a goes straight onto the tiles and the glow (not the heart), so the heart's
      // heartbeat never makes the phone restyle the whole grid of tiles
      Scroll.add(heartEl, (rTop, rBot, it) => {
        const a = clamp((Scroll.vh * .98 - rTop) / (Scroll.vh * .72), 0, 1);
        Scroll.setVar(it, '--a', a);
        const b = a >= .999;
        if (b !== beating) { beating = b; heartEl.classList.toggle('is-beating', b); }
      }, { targets: $$('.ph-glow, .ph-tile', heartEl) });
      Scroll.add($('#finaleTitleWrap'), (rTop, rBot, it) =>
        Scroll.setVar(it, '--w', clamp((Scroll.vh * .92 - rTop) / (Scroll.vh * .4), 0, 1)));
      Stars.init();
      if (REDUCED) return;
      const fw = Fireworks($('#finaleFireworks'), { dark: true, min: 1100, max: 2300 });
      let fired = false;
      new IntersectionObserver(es => es.forEach(e => {
        fw.setAuto(e.isIntersecting);
        if (e.isIntersecting && !fired) {
          fired = true;
          [[.3, .3, 200], [.7, .25, 600], [.5, .18, 1000]].forEach(([x, y, t]) => setTimeout(() => fw.launch({ x, y, kind: 'heart' }), t));
        }
      }), { threshold: .35 }).observe($('#closing'));
    }
    return { build, start };
  })();

  /* ------------------------------------------------------------------ */
  /*  the little line of chapters on the side                            */
  /* ------------------------------------------------------------------ */
  const Rail = (() => {
    const rail = $('#rail'), dotsEl = $('#railDots'), fillEl = $('#railFill');
    let secs = [], dots = [], tops = [], spots = [], active = -1, fillShown = '', flashT = 0;

    function start() {
      secs = $$('#main > [data-chapter]').filter(s => !s.hidden);
      if (secs.length < 2) { rail.hidden = true; return; }
      dotsEl.innerHTML = secs.map((s, i) =>
        `<button class="rail-dot" type="button" data-i="${i}" aria-label="${esc(s.dataset.chapter)}"><span class="rail-label">${esc(s.dataset.chapter)}</span></button>`).join('');
      dots = $$('.rail-dot', dotsEl);
      dotsEl.addEventListener('click', e => {
        const b = e.target.closest('.rail-dot');
        if (!b) return;
        const s = secs[+b.dataset.i];
        Scroll.to(s.id === 'hero' ? 0 : Scroll.docTop(s) + 2);
      });
      Scroll.add($('#main'), () => {}, {
        onMeasure: () => {
          const max = Scroll.maxY || 1, gap = 15 / (rail.clientHeight || 320);
          tops = secs.map((s, i) => i ? Scroll.docTop(s) - Scroll.vh * .5 : 0);       // here a chapter begins
          // its place on the line (the dots of short chapters keep a little distance)
          spots = tops.map(t => clamp(t / max, 0, 1));
          for (let i = 1; i < spots.length; i++) spots[i] = Math.max(spots[i], spots[i - 1] + gap);
          for (let i = spots.length - 1, end = 1; i > 0; i--) { spots[i] = Math.min(spots[i], end); end = spots[i] - gap; }
          dots.forEach((d, i) => d.style.top = (spots[i] * 100).toFixed(2) + '%');
        }
      });
      Scroll.onFrame(() => {
        const y = Scroll.y, last = tops.length - 1;
        if (last < 0) return;
        let a = 0;
        for (let i = 1; i <= last; i++) if (tops[i] <= y) a = i;
        // the line fills from dot to dot
        const next = a < last ? tops[a + 1] : Scroll.maxY, end = a < last ? spots[a + 1] : 1;
        const f = (spots[a] + (end - spots[a]) * clamp((y - tops[a]) / Math.max(next - tops[a], 1), 0, 1)).toFixed(4);
        if (f !== fillShown) { fillShown = f; fillEl.style.transform = `scaleY(${f})`; }
        if (a === active) return;
        const first = active === -1;
        active = a;
        dots.forEach((d, i) => {
          d.classList.toggle('is-active', i === a);
          d.classList.toggle('is-past', i < a);
        });
        if (!first) {
          sfx('whoosh');
          rail.classList.add('is-flash');
          clearTimeout(flashT);
          flashT = setTimeout(() => rail.classList.remove('is-flash'), 1700);
        }
      });
    }
    return { start };
  })();

  /* ------------------------------------------------------------------ */
  /*  parts she can't see rest: their endless little animations pause    */
  /*  (see .is-offscreen in style.css), so her phone only works on what  */
  /*  is on screen. They all sleep from the start (see index.html), also */
  /*  while she is still at the lock and the envelope                    */
  /* ------------------------------------------------------------------ */
  const Rest = (() => {
    function start() {
      if (!window.IntersectionObserver) {
        $$('.is-offscreen').forEach(s => s.classList.remove('is-offscreen'));
        return;
      }
      const io = new IntersectionObserver(es => es.forEach(e =>
        e.target.classList.toggle('is-offscreen', !e.isIntersecting)), { rootMargin: '8% 0px' });
      $$('#main > section:not(#memories), #fly, #wall').forEach(s => io.observe(s));
    }
    return { start };
  })();

  /* ------------------------------------------------------------------ */
  /*  start it all                                                       */
  /* ------------------------------------------------------------------ */
  // Her page is put together piece by piece while the envelope waits (see build in content.js).
  // Each chapter sleeps ("inert", see index.html) until its piece is done.
  const Chapters = {
    pieces() {
      const drawn = f => () => { f(); return 'drawn'; };                // (buildSoon waits a moment after these)
      const chapter = (id, build) => () => { const s = $('#' + id); s.inert = false; s.removeAttribute('inert'); build(); };
      return [
        chapter('music', L.Player.init),            // (this one is done at the latest when she says yes: see intro.js)
        () => $$('.split').forEach(splitWords),
        chapter('hero', Hero.build),
        chapter('together', Together.build),
        chapter('story', Story.build),
        chapter('letterSection', Letter.build),
        chapter('memories', Fly.build),
        Gallery.init,
        chapter('reasons', Deck.build),
        chapter('wish', Wish.build),
        chapter('finale', Finale.build),
        Page.prepare,
        // now it is drawn, right behind the envelope: one part after the other, so that
        // nothing in front of it has to wait
        drawn(() => $('#main').classList.add('is-ready', 'is-parts')),
        ...['.hero-bg', '.ht-month', '.ht-happy', '.hero-content > :not(.hero-title)', '.hang', '.bouquet', '', '#together'].map(p =>
          drawn(() => $$(p ? (p[0] === '#' ? p : '#hero ' + p) : '#hero').forEach(e => e.classList.add('is-drawn')))),
        () => $('#main').classList.remove('is-parts')
      ];
    }
  };

  const Page = {
    started: false,
    // everything that can be ready before she arrives
    prepare() {
      $$('#main .fx3d').forEach(el => Scroll.fx3d(el));
      $$('#main .fx-side').forEach(el => Scroll.fx3d(el, { inLen: .55 }));
      Hero.prepare();
      Story.start();
      Letter.start();
      Fly.start();
      Gallery.start();
      Deck.start();
      Finale.start();
      Rail.start();
      Scroll.prepare();
    },
    start() {
      if (Page.started) return;
      Page.started = true;
      Hero.start();
      Together.start();
      Rest.start();
      Scroll.start();
      L.Player.refresh();
    }
  };

  Object.assign(L, { Chapters, Page, Lightbox, Hero, Fly, Deck, Wish, Finale, Rail });
});
