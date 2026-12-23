/* ==========================================================================
   For You ♡ — the beginning: the lock, the envelope, and the letter
   (No need to edit this file — your words are in js/config.js)
   ========================================================================== */
(() => {
  'use strict';
  const L = window.Love;
  const { CFG, $, rand, pick, sleep, clamp, shuffle, html, DPR, REDUCED, small,
    HEART_PATH, HEART_SVG, state, sfx, burst, tilt, heartPt, Confetti, fmtDate, txt } = L;

  /* ------------------------------------------------------------------ */
  /*  1 · THE LOCK — glowing dust that gathers into a heart              */
  /* ------------------------------------------------------------------ */
  const LockFX = (() => {
    const cv = $('#lockCanvas');
    const ctx = cv.getContext('2d');
    let W = 0, H = 0, parts = [], raf = 0, mode = 'idle', t0 = 0, last = 0, center = null, onDone = null, lastBeat = -1;

    const sprite = (size, draw) => {
      const c = document.createElement('canvas');
      c.width = c.height = size;
      draw(c.getContext('2d'), size);
      return c;
    };
    const glow = sprite(64, (g, s) => {
      const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      r.addColorStop(0, 'rgba(255,255,255,1)');
      r.addColorStop(.22, 'rgba(255,200,222,.95)');
      r.addColorStop(.5, 'rgba(255,110,165,.3)');
      r.addColorStop(1, 'rgba(255,110,165,0)');
      g.fillStyle = r;
      g.fillRect(0, 0, s, s);
    });
    const heartImg = sprite(64, (g, s) => {
      g.translate(s / 2, s / 2);
      g.scale(s / 30, s / 30);
      g.translate(-12, -12.2);
      g.shadowColor = 'rgba(255,120,170,.9)';
      g.shadowBlur = 6;
      g.fillStyle = '#ff9fbd';
      g.fill(new Path2D(HEART_PATH));
    });

    const outline = Array.from({ length: 120 }, (_, i) => heartPt(i / 120 * Math.PI * 2));
    function inside(x, y) {
      let c = false;
      for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
        const [xi, yi] = outline[i], [xj, yj] = outline[j];
        if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
      }
      return c;
    }

    function resize() {
      W = innerWidth;
      H = innerHeight;
      cv.width = Math.round(W * DPR);
      cv.height = Math.round(H * DPR);
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    }

    function make(x, y, heart) {
      if (heart == null) heart = Math.random() < .18;
      return {
        x, y,
        vx: rand(-.12, .12), vy: -rand(.12, .55),
        size: heart ? rand(9, 16) : rand(5, 16),
        a: rand(.35, .9), tw: rand(0, 6.28), ts: rand(.0012, .003),
        heart, hx: 0, hy: 0, ta: 1, tsz: 10, delay: 0
      };
    }

    function init() {
      resize();
      const n = small() ? 70 : 120;
      parts = Array.from({ length: n }, () => make(rand(0, W), rand(0, H)));
      raf = requestAnimationFrame(loop);
      addEventListener('resize', () => { if (raf) resize(); });
    }

    function formHeart(origin) {
      return new Promise(resolve => {
        const sc = Math.min(W * .026, H * .021, 15);
        center = { cx: W / 2, cy: H / 2 + sc * 2.2, sc };
        const targets = [];
        const nOut = small() ? 170 : 230;
        for (let i = 0; i < nOut; i++) {
          const [hx, hy] = heartPt(i / nOut * Math.PI * 2);
          targets.push({ hx: hx + rand(-.25, .25), hy: hy - 2.5 + rand(-.25, .25), edge: true });
        }
        const nIn = small() ? 110 : 160;
        while (targets.length < nOut + nIn) {
          const hx = rand(-16, 16), hy = rand(-12, 17);
          if (inside(hx, hy)) targets.push({ hx: hx * .92, hy: (hy - 2.5) * .92, edge: false });
        }
        for (let i = parts.length; i < targets.length; i++) {
          const p = make(origin.x, origin.y, Math.random() < .12);
          const ang = rand(0, Math.PI * 2), sp = rand(2, 11);
          p.vx = Math.cos(ang) * sp;
          p.vy = Math.sin(ang) * sp;
          p.a = 0;
          parts.push(p);
        }
        shuffle(targets);
        parts.forEach((p, i) => {
          const tg = targets[i % targets.length];
          p.hx = tg.hx;
          p.hy = tg.hy;
          p.ta = tg.edge ? rand(.75, 1) : rand(.3, .6);
          p.tsz = tg.edge ? rand(9, 15) : rand(5, 9);
          p.delay = rand(0, 380);
        });
        mode = 'form';
        t0 = performance.now();
        lastBeat = -1;
        onDone = resolve;
      });
    }

    // we fly right through the heart: everything streams past like stars
    function warp() {
      if (!center) center = { cx: W / 2, cy: H / 2, sc: 10 };
      mode = 'warp';
      t0 = performance.now();
      for (const p of parts) {
        const dx = p.x - center.cx, dy = p.y - center.cy;
        const d = Math.hypot(dx, dy) || 1;
        const sp = rand(1.2, 3.4);
        p.vx = dx / d * sp;
        p.vy = dy / d * sp;
      }
    }

    function loop(now) {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(2.5, (now - (last || now)) / 16.67) || 1;
      last = now;
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'lighter';
      const el = now - t0;
      let beat = 1;
      if (mode === 'form' && el > 1500) {
        const b = (el - 1500) % 1000;
        beat = 1 + .075 * Math.exp(-Math.pow(b - 110, 2) / 2400) + .05 * Math.exp(-Math.pow(b - 340, 2) / 2400);
        if (el > 1590) {
          const cyc = Math.floor((el - 1590) / 1000);
          if (cyc !== lastBeat) { lastBeat = cyc; sfx('heartbeat'); }
        }
      }
      let fade = 1;
      if (mode === 'warp') {
        fade = clamp(1 - (el - 850) / 550, 0, 1);
        if (el < 750) {
          for (let k = 0; k < 4; k++) {
            const a = rand(0, Math.PI * 2), r = rand(0, center.sc * 7), sp = rand(1, 3);
            const p = make(center.cx + Math.cos(a) * r, center.cy + Math.sin(a) * r, false);
            p.vx = Math.cos(a) * sp;
            p.vy = Math.sin(a) * sp;
            p.a = rand(.5, 1);
            p.size = rand(4, 10);
            parts.push(p);
          }
        }
        ctx.lineCap = 'round';
      }
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        if (mode === 'idle') {
          p.x += p.vx + Math.sin(now * .0006 + p.tw) * .15;
          p.y += p.vy;
          if (p.y < -20) { p.y = H + 20; p.x = rand(0, W); }
          if (p.x < -20) p.x = W + 20;
          else if (p.x > W + 20) p.x = -20;
        } else if (mode === 'form') {
          if (el > p.delay) {
            const tx = center.cx + p.hx * center.sc * beat;
            const ty = center.cy + p.hy * center.sc * beat;
            const k = Math.min(.06, .012 + (el - p.delay) * .00004);
            p.vx = (p.vx + (tx - p.x) * k) * .84;
            p.vy = (p.vy + (ty - p.y) * k) * .84;
            p.x += p.vx;
            p.y += p.vy;
            p.a += (p.ta - p.a) * .06;
            p.size += (p.tsz - p.size) * .05;
          } else {
            p.x += p.vx;
            p.y += p.vy;
            p.vx *= .95;
            p.vy *= .95;
            p.a = Math.min(.9, p.a + .04);
          }
        } else {
          const acc = Math.pow(1.085, dt);
          p.vx *= acc;
          p.vy *= acc;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          if (p.x < -80 || p.x > W + 80 || p.y < -80 || p.y > H + 80) { parts.splice(i, 1); continue; }
        }
        const twinkle = mode === 'idle' ? .55 + .45 * Math.sin(now * p.ts + p.tw) : .85 + .15 * Math.sin(now * p.ts * 2 + p.tw);
        const alpha = clamp(p.a * twinkle * fade, 0, 1);
        if (alpha < .01) continue;
        ctx.globalAlpha = alpha;
        if (mode === 'warp') {
          ctx.strokeStyle = p.heart ? '#ff9fbd' : '#ffd3e2';
          ctx.lineWidth = Math.max(1, p.size * .22);
          ctx.beginPath();
          ctx.moveTo(p.x - p.vx * 2.4, p.y - p.vy * 2.4);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
        }
        ctx.drawImage(p.heart ? heartImg : glow, p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      if (mode === 'form' && el > 3400 && onDone) { const done = onDone; onDone = null; done(); }
      if (mode === 'warp' && el > 1500) stop();
    }

    function stop() {
      cancelAnimationFrame(raf);
      raf = 0;
      parts = [];
      ctx.clearRect(0, 0, W, H);
    }

    return { init, formHeart, warp, stop, heart: () => center || { cx: W / 2, cy: H / 2, sc: 10 } };
  })();

  const Lock = (() => {
    const card = $('#lockCard');
    const pinEl = $('#pin');
    const msgEl = $('#lockMsg');
    const keypad = $('#keypad');
    const icon = $('#lockIcon');
    if (!CFG.lock) CFG.lock = {};
    const LK = CFG.lock;
    // the lock texts can change on your admin page, so read them when needed
    const wrongList = () => (LK.wrongMessages && LK.wrongMessages.length ? LK.wrongMessages : ["Hmm, that's not it, love 🥺"]);
    const hintText = () => String(CFG.passwordHint || '').trim();
    const tl = tilt($('#lockTilt'), $('#sceneLock'), 7);
    let entry = '', busy = false, fails = 0, done = false, hintShown = false, len = 6, dots = [];

    function makeDots(n) {
      len = n;
      pinEl.innerHTML = Array.from({ length: n }, () => `<span class="pin-dot">${HEART_SVG}</span>`).join('');
      dots = Array.from(pinEl.querySelectorAll('.pin-dot'));
      render();
    }
    const refreshHint = () => { $('#hintBtn').hidden = hintShown || !hintText(); };
    makeDots(String(CFG.previewCode || '').trim().length || 6);
    refreshHint();
    L.Content.ready().then(s => {
      if (s.mode === 'api' && s.codeLength > 0 && s.codeLength !== len && !entry && !busy) makeDots(s.codeLength);
      refreshHint();
    });

    function render() { dots.forEach((d, i) => d.classList.toggle('is-filled', i < entry.length)); }
    function say(text) {
      msgEl.textContent = text;
      msgEl.classList.remove('is-shown');
      void msgEl.offsetWidth;
      msgEl.classList.add('is-shown');
    }
    function showHint() {
      if (!hintText()) return;
      const h = $('#hintText');
      h.textContent = hintText();
      h.hidden = false;
      hintShown = true;
      refreshHint();
    }

    function press(k, btn) {
      if (busy || done) return;
      sfx('tap');
      if (btn) {
        const r = document.createElement('span');
        r.className = 'key-ripple';
        btn.appendChild(r);
        setTimeout(() => r.remove(), 650);
        btn.classList.add('is-pressed');
        setTimeout(() => btn.classList.remove('is-pressed'), 140);
      }
      if (k === 'back') entry = entry.slice(0, -1);
      else if (k === 'clear') entry = '';
      else if (entry.length < len) entry += k;
      render();
      if (entry.length === len) {
        busy = true;
        setTimeout(() => check(entry), 300);
      }
    }

    async function check(value) {
      pinEl.classList.add('is-checking');
      let res;
      try { res = await L.Content.check(value); } catch (_) { res = 'offline'; }
      pinEl.classList.remove('is-checking');
      if (res === 'client') { success(); return; }
      if (res === 'admin') { toAdmin(); return; }
      if (res === 'wrong') {
        fails++;
        sfx('wrong');
        const wrong = wrongList();
        say(wrong[(fails - 1) % wrong.length]);
        if (navigator.vibrate) navigator.vibrate([60, 40, 60]);
        pinEl.classList.add('is-error');
        if (fails >= 3) showHint();
      } else {
        say(res === 'slow' ? 'Too many tries, love. Rest a little and try again in a few minutes ♡'
          : res === 'setup' ? "This little world isn't ready yet ♡"
            : "I can't reach the internet right now. Check your connection and try again ♡");
      }
      setTimeout(() => {
        pinEl.classList.remove('is-error');
        entry = '';
        render();
        busy = false;
      }, res === 'wrong' ? 750 : 1100);
    }

    // your code opens your admin page instead
    function toAdmin() {
      done = true;
      pinEl.classList.add('is-success');
      say('Hi! Opening your admin page… ♡');
      sfx('unlock');
      setTimeout(() => { location.href = 'admin/'; }, 700);
    }

    async function success() {
      done = true;
      busy = true;
      tl.stop();
      pinEl.classList.add('is-success');
      say(LK.successMessage || 'Welcome home, my love ♡');
      sfx('unlock');
      icon.classList.add('is-open');
      if (navigator.vibrate) navigator.vibrate(30);
      // her name and words go in while the little lock opens (her chapters are built later,
      // once the envelope is resting: see goEnvelope)
      await sleep(140);
      try { L.Content.open(); } catch (err) { console.error(err); }
      await sleep(810);
      const r = icon.getBoundingClientRect();
      card.classList.add('is-away');
      const heart = LockFX.formHeart({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
      await sleep(1350);
      $('#lockHeartText').classList.add('is-shown');
      await heart;
      $('#lockHeartText').classList.add('is-gone');
      goEnvelope();
    }

    keypad.addEventListener('click', e => {
      const b = e.target.closest('.key');
      if (b) press(b.dataset.key, b);
    });
    $('#hintBtn').addEventListener('click', showHint);
    addEventListener('keydown', e => {
      if (state.stage !== 'lock' || done || e.repeat) return;
      if (/^\d$/.test(e.key)) press(e.key, $(`.key[data-key="${e.key}"]`));
      else if (e.key === 'Backspace') press('back', $('.key[data-key="back"]'));
      else if (e.key === 'Escape') press('clear');
    });
    return {};
  })();

  // the heavy part of the opening, building every chapter, happens while the envelope just
  // sits there waiting for her "Yes" (and at the latest when she taps it)
  function buildSoon() {
    const go = () => {
      try { L.Content.build(); } catch (err) { console.error(err); }
      Envelope.wake();
    };
    if (window.requestIdleCallback) requestIdleCallback(go, { timeout: 1200 });
    else setTimeout(go, 60);
  }

  // from the lock, we fly through the glowing heart into the envelope
  function goEnvelope() {
    state.stage = 'envelope';
    const lock = $('#sceneLock');
    const env = $('#sceneEnvelope');
    Petals.start();
    if (REDUCED) {
      lock.classList.add('is-leaving');
      env.classList.add('is-active');
      Envelope.arrive();
      setTimeout(() => {
        lock.classList.remove('is-active', 'is-leaving');
        LockFX.stop();
        lock.hidden = true;
        buildSoon();
      }, 1150);
      return;
    }
    const h = LockFX.heart();
    env.style.setProperty('--ixo', (h.cx - innerWidth / 2).toFixed(1) + 'px');
    env.style.setProperty('--iyo', (h.cy - innerHeight / 2).toFixed(1) + 'px');
    env.style.setProperty('--ih', Math.round(h.sc * 32 * 1.2 * .82) + 'px');
    LockFX.warp();
    sfx('whoosh');
    env.classList.add('is-active', 'is-iris');
    Envelope.arrive();
    setTimeout(() => {
      env.classList.remove('is-iris');
      lock.classList.remove('is-active');
      LockFX.stop();
      lock.hidden = true;
      buildSoon();
    }, 1650);
  }

  /* ------------------------------------------------------------------ */
  /*  falling petals (they drift with her scrolling, too)                */
  /* ------------------------------------------------------------------ */
  // They are drawn by a little helper beside the page (js/petals-worker.js), so they never
  // take a moment away from her scrolling or the animations, and the page can rest
  // completely while she just reads. Browsers that can't do that draw them here instead.
  const Petals = (() => {
    let started = false;
    const COLORS = [['#ffe0e8', '#ffb3c6'], ['#fff0f4', '#ffc9d6'], ['#ffd1dc', '#ff8fab'], ['#fde2ff', '#f0b3dc'], ['#ffe7d9', '#ffb7a3']];
    const vel = () => (state.stage === 'main' ? clamp(L.Scroll.vel, -60, 60) : 0);

    function inHelper(cv) {
      if (!cv.transferControlToOffscreen || !window.Worker || !window.OffscreenCanvas) return false;
      let worker;
      try {
        worker = new Worker('js/petals-worker.js');
        const off = cv.transferControlToOffscreen();
        worker.postMessage({ type: 'start', canvas: off, w: innerWidth, h: innerHeight, dpr: DPR, small: small() }, [off]);
      } catch (_) {
        if (worker) worker.terminate();
        return false;
      }
      // if the helper can't start after all, a fresh canvas takes over here on the page
      worker.addEventListener('error', () => {
        worker.terminate();
        const fresh = cv.cloneNode();
        cv.replaceWith(fresh);
        onPage(fresh);
      }, { once: true });
      addEventListener('resize', () => worker.postMessage({ type: 'size', w: innerWidth, h: innerHeight }));
      // her scrolling pushes them along (only sent while she scrolls)
      let sent = 0;
      L.Scroll.onFrame(() => {
        const v = Math.round(vel() * 10) / 10;
        if (v !== sent) { sent = v; worker.postMessage({ type: 'vel', v }); }
        return false;
      });
      return true;
    }

    function onPage(cv) {
      const ctx = cv.getContext('2d');
      let W = 0, H = 0, last = 0;
      function makeSprite([c1, c2]) {
        const s = 64;
        const c = document.createElement('canvas');
        c.width = c.height = s;
        const g = c.getContext('2d');
        g.translate(s / 2, s / 2);
        const r = s * .44;
        g.beginPath();
        g.moveTo(0, r);
        g.bezierCurveTo(-r * 1.05, r * .3, -r * .8, -r * .85, -r * .16, -r);
        g.lineTo(0, -r * .78);
        g.lineTo(r * .16, -r);
        g.bezierCurveTo(r * .8, -r * .85, r * 1.05, r * .3, 0, r);
        g.closePath();
        const lg = g.createLinearGradient(0, r, 0, -r);
        lg.addColorStop(0, c2);
        lg.addColorStop(1, c1);
        g.fillStyle = lg;
        g.fill();
        g.strokeStyle = 'rgba(255,255,255,.45)';
        g.lineWidth = 1.2;
        g.beginPath();
        g.moveTo(0, r * .85);
        g.quadraticCurveTo(-r * .06, 0, 0, -r * .7);
        g.stroke();
        return c;
      }
      const sprites = COLORS.map(makeSprite);
      function spawn(p, where) {
        p = p || {};
        p.x = rand(-20, W + 20);
        p.y = where === 'all' ? rand(-H, H) : where === 'bottom' ? rand(H + 20, H + 70) : rand(-80, -20);
        p.s = rand(11, 24) * (small() ? .85 : 1);
        p.vy = rand(.4, 1.05);
        p.vx = rand(-.25, .35);
        p.rot = rand(0, Math.PI * 2);
        p.vr = rand(-.025, .025);
        p.flip = rand(0, Math.PI * 2);
        p.vf = rand(.012, .04);
        p.sw = rand(.5, 1.3);
        p.ph = rand(0, Math.PI * 2);
        p.img = pick(sprites);
        p.a = rand(.55, .95);
        return p;
      }
      function resize() {
        W = innerWidth;
        H = innerHeight;
        cv.width = Math.round(W * DPR);
        cv.height = Math.round(H * DPR);
      }
      function loop(t) {
        requestAnimationFrame(loop);
        const dt = Math.min(3, (t - (last || t)) / 16.67);
        last = t;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, cv.width, cv.height);
        const wind = Math.sin(t * .00023) * .4;
        const v = vel();
        for (const p of items) {
          p.y += p.vy * dt - v * (.16 + p.s / 70);
          p.x += (p.vx + wind + Math.sin(t * .001 * p.sw + p.ph) * .4) * dt;
          p.rot += (p.vr + v * .0015) * dt;
          p.flip += p.vf * dt;
          if (p.y > H + 80 || p.x < -80 || p.x > W + 80) spawn(p, 'top');
          else if (p.y < -90) spawn(p, 'bottom');
          const c = Math.cos(p.rot), s = Math.sin(p.rot), f = Math.cos(p.flip);
          ctx.globalAlpha = p.a;
          ctx.setTransform(DPR * c, DPR * s, -DPR * s * f, DPR * c * f, DPR * p.x, DPR * p.y);
          ctx.drawImage(p.img, -p.s / 2, -p.s / 2, p.s, p.s);
        }
        ctx.globalAlpha = 1;
      }
      resize();
      const items = Array.from({ length: small() ? 18 : 30 }, () => spawn(null, 'all'));
      addEventListener('resize', resize);
      requestAnimationFrame(loop);
    }

    return {
      start() {
        if (started || REDUCED) return;
        started = true;
        const cv = $('#petals');
        if (!/^https?:$/.test(location.protocol) || !inHelper(cv)) onPage(cv);
      }
    };
  })();

  /* ------------------------------------------------------------------ */
  /*  2 · THE ENVELOPE — a padlock, her key, and a "No" that never rests */
  /* ------------------------------------------------------------------ */
  const Envelope = (() => {
    const scene = $('#sceneEnvelope');
    const stage = $('.env-stage', scene);
    const env = $('#envelope');
    const lock = $('#envLock');
    const hang = $('.pl-hang', lock);
    const hole = $('.pl-hole', lock);
    const yes = $('#btnYes');
    const no = $('#btnNo');
    const row = $('#envActions');
    const question = $('#envQuestion');
    const hint = $('#envHint');
    const tease = $('#envTease');
    const key = $('#envKey');
    const ghost = $('#keyGhost');
    const tl = tilt($('#envTilt'), scene, 10);
    const NO_TEXTS = ['No 🙈', 'Are you sure? 🥺', 'Think again! 💭'];
    const TEASES = ["The 'No' button is shy today 🙈"];
    let step = 'ask';                 // 'ask' → 'key' (she said yes) → 'open'
    let arrived = 0;

    // read when they are needed: your own words arrive after her code is right
    const words = (k, fallback) => txt('envelope.' + k, fallback);
    const lines = (k, fallback) => {
      const list = (CFG.envelope || {})[k];
      const good = (Array.isArray(list) ? list : []).filter(s => typeof s === 'string' && s.trim() &&
        !/^\s*okay fine\W*yes\b/i.test(s));       // the old last line: "No" never gives up now
      return good.length ? good : fallback;
    };
    const replay = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };
    const say = msg => { tease.textContent = msg; replay(tease, 'is-shown'); };
    const center = el => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };

    /* ---------- "No" flutters around all the time, and it can never be caught ---------- */
    const No = (() => {
      const GAP = 10;                             // stays this far inside the screen
      const sway = rand(0, 6);
      let x = 0, y = 0, w = 0, h = 0;             // where it is
      let vx = 0, vy = 0, rx = 0, ry = 0;         // its stroll, and the rush of a dash (px per second)
      let goal = null, until = 0, look = 0, last = 0, raf = 0;
      let tries = 0, lastTry = -1e4, loose = false, gone = false, mouse = null;
      let keep = { x: 0, y: 0, hw: 0, hh: 0 };    // the space around "Yes"
      let tight = false;                          // no room to go around "Yes"
      const pace = () => (REDUCED ? 34 : (small() ? 105 : 150) * (1 + Math.min(tries, 8) * .06));

      // things it should not stop on top of (weight = how much we mind)
      const avoid = [
        [$('.env-stage > .eyebrow'), 1], [$('.env-title'), 1], [env, .6], [question, 1], [tease, 1]
      ].filter(a => a[0]);
      function overlap(l, t, r, pad) {
        if (!r.width || !r.height) return 0;
        const ox = Math.min(l + w, r.right + pad) - Math.max(l, r.left - pad);
        const oy = Math.min(t + h, r.bottom + pad) - Math.max(t, r.top - pad);
        return ox > 0 && oy > 0 ? ox * oy : 0;
      }

      function measure() {
        const before = w;
        w = no.offsetWidth;
        h = no.offsetHeight;
        if (before) x += (before - w) / 2;        // its words changed: grow from the middle
        const c = center(yes), s = parseFloat(yes.style.scale) || 1;
        keep = { x: c.x, y: c.y, hw: yes.offsetWidth * s / 2 + 14, hh: yes.offsetHeight * s / 2 + 12 };
        tight = Math.max(keep.x, innerWidth - keep.x) - keep.hw < w + GAP + 6;
      }
      const onYes = (cx, cy) => Math.abs(cx - keep.x) < keep.hw + w / 2 && Math.abs(cy - keep.y) < keep.hh + h / 2;
      function blocked(gx, gy) {                  // would the straight way there cross "Yes"?
        const cx = x + w / 2, cy = y + h / 2;
        for (let i = 2; i <= 12; i++) if (onYes(cx + (gx - cx) * i / 12, cy + (gy - cy) * i / 12)) return true;
        return false;
      }

      // the next spot to flutter to: near "Yes" at first, and anywhere once she has tried it
      // (it goes around "Yes"; only where a phone is too narrow for that, it slips by behind it)
      function choose(t, from) {
        const hw = w / 2, hh = h / 2, cx = x + hw, cy = y + hh;
        const x0 = GAP + hw, x1 = Math.max(x0, innerWidth - GAP - hw);
        const y0 = GAP + hh, y1 = Math.max(y0, innerHeight - GAP - hh);
        const rects = avoid.map(([el, wt]) => [el.getBoundingClientRect(), wt]);
        let top = -Infinity;
        for (let i = 0; i < 40; i++) {
          const gx = tries ? rand(x0, x1) : clamp(keep.x + rand(-1, 1) * Math.min(innerWidth * .46, 400), x0, x1);
          const gy = tries ? rand(y0, y1) : clamp(keep.y + rand(-130, 130), y0, y1);
          let score = rand(0, 90) + Math.min(Math.hypot(gx - cx, gy - cy), 320);
          for (const [r, wt] of rects) score -= overlap(gx - hw, gy - hh, r, 8) / (w * h || 1) * 420 * wt;
          if (onYes(gx, gy)) score -= 2000;
          else if (blocked(gx, gy)) score -= tight ? 40 : 600;
          if (from) score += Math.min(Math.hypot(gx - from.x, gy - from.y), 420) * 1.2;
          if (mouse && Math.hypot(gx - mouse.x, gy - mouse.y) < 130 + hw) score -= 300;
          if (score > top) { top = score; goal = { x: gx, y: gy }; }
        }
        until = t + 1200 + Math.hypot(goal.x - cx, goal.y - cy) / pace() * 1400;
      }

      function draw(t) {
        const o = row.getBoundingClientRect();
        no.style.translate = `${(x - o.left).toFixed(1)}px ${(y - o.top).toFixed(1)}px`;
        if (!REDUCED) no.style.rotate = `${(clamp((vx + rx) * .02, -11, 11) + Math.sin(t * .005) * 2.5).toFixed(2)}deg`;
      }

      function frame(t) {
        raf = requestAnimationFrame(frame);
        const dt = clamp((t - (last || t)) / 1000, 0, .05);
        last = t;
        if (t > look) { look = t + 450; measure(); }
        const cx = x + w / 2, cy = y + h / 2;
        if (!goal || t > until || Math.hypot(goal.x - cx, goal.y - cy) < 30) choose(t);
        // soft curves, like a butterfly
        const a = Math.atan2(goal.y - cy, goal.x - cx) + Math.sin(t * .0023 + sway) * (REDUCED ? .3 : .75);
        let wx = Math.cos(a) * pace(), wy = Math.sin(a) * pace();
        if (mouse) {                              // it also keeps away from a mouse that just rests
          const mx = cx - mouse.x, my = cy - mouse.y;
          const far = Math.hypot(mx, my) || 1, room = 120 + w / 2;
          if (far < room) {
            const f = (1 - far / room) * 420;
            wx += mx / far * f;
            wy += my / far * f;
          }
        }
        if (tight && onYes(cx, cy)) { wx *= 2.4; wy *= 2.4; }      // quickly by, behind "Yes"
        const ease = 1 - Math.exp(-dt * 3.2), fade = Math.exp(-dt * 4.2);
        vx += (wx - vx) * ease;
        vy += (wy - vy) * ease;
        rx *= fade;
        ry *= fade;
        x += (vx + rx) * dt;
        y += (vy + ry) * dt;
        // around "Yes"…
        const ox = keep.hw + w / 2 - Math.abs(x + w / 2 - keep.x);
        const oy = keep.hh + h / 2 - Math.abs(y + h / 2 - keep.y);
        if (!tight && ox > 0 && oy > 0) {
          const most = 700 * dt;
          if (ox < oy) {
            const s = x + w / 2 < keep.x ? -1 : 1;
            x += s * Math.min(ox, most);
            vx = Math.abs(vx) * s;
            rx = Math.abs(rx) * s * .6;
          } else {
            const s = y + h / 2 < keep.y ? -1 : 1;
            y += s * Math.min(oy, most);
            vy = Math.abs(vy) * s;
            ry = Math.abs(ry) * s * .6;
          }
        }
        // …and never off the screen
        const right = Math.max(GAP, innerWidth - w - GAP), low = Math.max(GAP, innerHeight - h - GAP);
        if (x < GAP) { x = GAP; vx = Math.abs(vx); rx = Math.abs(rx) * .6; }
        else if (x > right) { x = right; vx = -Math.abs(vx); rx = -Math.abs(rx) * .6; }
        if (y < GAP) { y = GAP; vy = Math.abs(vy); ry = Math.abs(ry) * .6; }
        else if (y > low) { y = low; vy = -Math.abs(vy); ry = -Math.abs(ry) * .6; }
        draw(t);
      }

      // it leaves its place next to "Yes", and "Yes" glides to the middle
      function free() {
        if (loose || gone) return;
        loose = true;
        const r = no.getBoundingClientRect();
        const was = yes.getBoundingClientRect().left;
        x = r.left;
        y = r.top;
        no.classList.add('is-runaway');
        const shift = was - yes.getBoundingClientRect().left;
        if (!REDUCED && yes.animate && Math.abs(shift) > 1) {
          yes.animate([{ translate: `${shift.toFixed(1)}px 0` }, { translate: '0 0' }], { duration: 900, easing: 'cubic-bezier(.65, 0, .35, 1)' });
        }
        measure();
        draw(0);
        raf = requestAnimationFrame(frame);
      }

      // almost! it dashes away from her finger, with something new to say
      function dodge(px, py) {
        const now = performance.now();
        if (gone || now - lastTry < 420) return;
        lastTry = now;
        tries++;
        free();
        sfx('boing');
        const texts = lines('noTexts', NO_TEXTS), teases = lines('teases', TEASES);
        no.textContent = texts[tries % texts.length];
        yes.style.scale = String(1 + Math.min(tries, 6) * .1);
        say(teases[(tries - 1) % teases.length]);
        measure();
        choose(now, { x: px, y: py });
        if (REDUCED) { x = goal.x - w / 2; y = goal.y - h / 2; draw(0); return; }
        const cx = x + w / 2, cy = y + h / 2;
        const away = Math.hypot(cx - px, cy - py) || 1, to = Math.hypot(goal.x - cx, goal.y - cy) || 1;
        const ux = (cx - px) / away * .45 + (goal.x - cx) / to * .8;
        const uy = (cy - py) / away * .45 + (goal.y - cy) / to * .8;
        const push = (small() ? 1050 : 1500) / (Math.hypot(ux, uy) || 1);
        rx = ux * push;
        ry = uy * push;
        if (no.animate) no.animate([{ scale: '.84 1.12' }, { scale: '1.1 .92' }, { scale: '1' }], { duration: 340, easing: 'ease-out' });
      }

      // how far a finger (or the mouse) is from it
      function gapTo(px, py) {
        const r = no.getBoundingClientRect();
        return Math.hypot(Math.max(r.left - px, 0, px - r.right), Math.max(r.top - py, 0, py - r.bottom));
      }
      function approach(e) {
        if (e.pointerType === 'mouse') mouse = { x: e.clientX, y: e.clientY };
        if (gone || step !== 'ask' || !scene.classList.contains('is-active')) return;
        if (e.target.closest && e.target.closest('#btnYes, #envLock')) return;
        if (gapTo(e.clientX, e.clientY) < (e.pointerType === 'mouse' ? 36 : 26)) dodge(e.clientX, e.clientY);
      }
      const mouseLeft = () => { mouse = null; };
      document.addEventListener('pointerdown', approach, { passive: true });
      document.addEventListener('pointermove', approach, { passive: true });
      html.addEventListener('mouseleave', mouseLeft);
      no.addEventListener('click', () => {        // from a keyboard (a finger was already dodged)
        if (step !== 'ask' || performance.now() - lastTry < 600) return;
        const c = center(no);
        dodge(c.x + rand(-8, 8), c.y + rand(-8, 8));
      });

      return {
        start: () => { if (step === 'ask') free(); },
        leave() {
          gone = true;
          cancelAnimationFrame(raf);
          document.removeEventListener('pointerdown', approach);
          document.removeEventListener('pointermove', approach);
          html.removeEventListener('mouseleave', mouseLeft);
          no.classList.add('is-gone');
          setTimeout(() => no.remove(), 700);
        }
      };
    })();

    /* ---------- her key: it falls to her, and she drags it to the padlock ---------- */
    const Key = (() => {
      const NEAR = 92, IN = 24, DROP = 62;        // px from the keyhole: it pulls · it goes in · close enough to let go
      const drop = $('.key-drop', key);
      let x = 0, y = 0, w = 0, h = 0, home = { x: 0, y: 0 };
      let grab = null, raf = 0, wayT = 0, falling = null, ready = false, used = false, helps = 0;

      const put = (px = x, py = y) => { key.style.translate = `${px.toFixed(1)}px ${py.toFixed(1)}px`; };
      const TIP = .03;                            // the tip of the key, a little below its top edge

      // it waits right under the words (on a short screen everything moves up a little for it)
      function rest(first) {
        if (used || grab || key.hidden) return;
        w = key.offsetWidth;
        h = key.offsetHeight;
        stage.style.translate = '';
        const y0 = hint.getBoundingClientRect().bottom + 14, bottom = innerHeight - h - 14;
        const up = clamp(y0 - bottom, 0, Math.max(0, lock.getBoundingClientRect().top - 14));
        if (up) {
          stage.style.translate = `0 ${-up.toFixed(1)}px`;
          if (first === true && !REDUCED && stage.animate) {
            stage.animate([{ translate: '0 0' }, { translate: `0 ${-up.toFixed(1)}px` }], { duration: 800, easing: 'cubic-bezier(.65, 0, .35, 1)' });
          }
        }
        home = { x: innerWidth / 2 - w / 2, y: Math.max(10, Math.min(y0 - up, bottom)) };
        x = home.x;
        y = home.y;
        put();
      }

      function fall() {
        key.hidden = false;
        rest(true);
        const landed = () => {
          ready = true;
          if (used) return;
          sfx('key');
          if (navigator.vibrate) navigator.vibrate(18);
          burst(x + w / 2, y + h * .8, 8, { spread: 60, rise: 60, size: [9, 18] });
          key.focus({ preventScroll: true });
        };
        if (REDUCED || !drop.animate) { landed(); return; }
        const T = 1350;
        falling = drop.animate([
          { transform: `translate(${(innerWidth * .07).toFixed(0)}px, ${-(y + h + 40).toFixed(0)}px) rotate(-150deg)`, easing: 'cubic-bezier(.55, .06, .9, .55)' },
          { transform: 'translate(0, 0) rotate(7deg)', offset: .5, easing: 'cubic-bezier(.15, .6, .45, 1)' },
          { transform: 'translate(0, -52px) rotate(-12deg)', offset: .68, easing: 'cubic-bezier(.55, 0, .85, .45)' },
          { transform: 'translate(0, 0) rotate(5deg)', offset: .83, easing: 'cubic-bezier(.15, .6, .45, 1)' },
          { transform: 'translate(0, -11px) rotate(-3deg)', offset: .92, easing: 'cubic-bezier(.55, 0, .85, .45)' },
          { transform: 'none' }
        ], { duration: T });
        setTimeout(landed, T * .5);
        guide(T + 1700);
      }

      /* a see-through key shows the way while she hasn't picked it up yet */
      function guide(ms) {
        clearTimeout(wayT);
        if (!REDUCED && ghost.animate) wayT = setTimeout(showWay, ms);
      }
      function showWay() {
        if (used || grab || step !== 'key') return;
        const o = center(hole);
        const a = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
        const b = `${(o.x - w / 2).toFixed(1)}px ${(o.y - h * TIP).toFixed(1)}px`;
        ghost.removeAttribute('hidden');
        ghost.getAnimations().forEach(n => n.cancel());
        ghost.animate([
          { translate: a, opacity: 0 },
          { translate: a, opacity: .5, offset: .16, easing: 'cubic-bezier(.45, 0, .3, 1)' },
          { translate: b, opacity: .5, offset: .74 },
          { translate: b, opacity: 0 }
        ], { duration: 2000 });
        guide(4300);
      }
      function hideWay() {
        clearTimeout(wayT);
        ghost.setAttribute('hidden', '');
      }

      function goHome() {
        cancelAnimationFrame(raf);
        if (REDUCED) { x = home.x; y = home.y; put(); return; }
        const x0 = x, y0 = y, t0 = performance.now(), T = 620;
        const go = t => {
          const k = clamp((t - t0) / T, 0, 1), q = k - 1;
          const e = 1 + 2.4 * q * q * q + 1.4 * q * q;                  // a little past home, and back
          x = x0 + (home.x - x0) * e;
          y = y0 + (home.y - y0) * e;
          put();
          if (k < 1) raf = requestAnimationFrame(go);
        };
        raf = requestAnimationFrame(go);
      }

      // the closer it gets, the more the padlock pulls it in
      function follow(px, py) {
        const o = center(hole);
        const tx = x + w / 2, ty = y + h * TIP;
        const d = Math.min(Math.hypot(tx - o.x, ty - o.y), Math.hypot(px - o.x, py - o.y));
        const pull = d < NEAR ? Math.pow(1 - d / NEAR, .8) * .92 : 0;
        grab.d = d;
        lock.classList.toggle('is-near', d < NEAR);
        put(x + (o.x - tx) * pull, y + (o.y - ty) * pull);
        if (d < IN) use();
      }

      key.addEventListener('pointerdown', e => {
        if (!ready || used || grab || (e.pointerType === 'mouse' && e.button !== 0)) return;
        cancelAnimationFrame(raf);
        if (falling) falling.cancel();
        hideWay();
        grab = { id: e.pointerId, ox: e.clientX - x, oy: e.clientY - y, x: e.clientX, y: e.clientY, far: 0, d: 1e4 };
        try { key.setPointerCapture(e.pointerId); } catch (_) { /* fine */ }
        key.classList.add('is-held');
        if (navigator.vibrate) navigator.vibrate(10);
      });
      key.addEventListener('pointermove', e => {
        if (!grab || e.pointerId !== grab.id) return;
        grab.far = Math.max(grab.far, Math.hypot(e.clientX - grab.x, e.clientY - grab.y));
        // her finger slides down to the heart of the key, so it never hides the rest
        if (e.pointerType !== 'mouse' && grab.far > 6) {
          grab.ox += (w * .5 - grab.ox) * .14;
          grab.oy += (h * .84 - grab.oy) * .14;
        }
        x = e.clientX - grab.ox;
        y = e.clientY - grab.oy;
        follow(e.clientX, e.clientY);
      });
      function release(e) {
        if (!grab || e.pointerId !== grab.id) return;
        const g = grab;
        grab = null;
        key.classList.remove('is-held');
        lock.classList.remove('is-near');
        const r = lock.getBoundingClientRect();
        const over = e.type === 'pointerup' && e.clientX > r.left - 6 && e.clientX < r.right + 6 && e.clientY > r.top - 6 && e.clientY < r.bottom + 6;
        if (g.far > 8 && (g.d < DROP || over)) { use(); return; }
        goHome();
        if (g.far <= 8) help();
        else guide(1700);
      }
      key.addEventListener('pointerup', release);
      key.addEventListener('pointercancel', release);
      key.addEventListener('click', e => { if (e.detail === 0 && ready) use(); });       // Enter on a keyboard
      key.addEventListener('contextmenu', e => e.preventDefault());
      addEventListener('resize', rest);

      // she taps instead of dragging: show how, and after a few taps the key goes by itself
      function help() {
        if (!ready || used) return;
        helps++;
        if (helps >= 3) { use(); return; }
        replay(hint, 'is-pulse');
        showWay();
      }

      function use() {
        if (used || step !== 'key') return;
        used = true;
        step = 'open';
        grab = null;
        cancelAnimationFrame(raf);
        if (falling) falling.cancel();
        hideWay();
        key.classList.remove('is-held');
        lock.classList.remove('is-near');
        unlock().catch(err => { console.error(err); enterMain(); });
      }

      return { fall, help };
    })();

    /* ---------- the key goes in, turns… click! ---------- */
    async function unlock() {
      tl.stop();
      env.classList.add('is-still');
      const from = key.getBoundingClientRect();
      key.style.translate = '';
      key.classList.add('is-in');
      key.tabIndex = -1;
      hang.appendChild(key);
      if (!REDUCED && key.animate) {
        const to = key.getBoundingClientRect();
        const dx = from.left + from.width / 2 - to.left - to.width / 2;
        const dy = from.top + from.height * .03 - to.top - to.height * .03;
        const T = clamp(Math.hypot(dx, dy) * 2.2, 200, 800);
        key.animate([
          { transform: `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(${(from.width / (to.width || 1)).toFixed(3)})` },
          { transform: 'none' }
        ], { duration: T, easing: 'cubic-bezier(.4, 0, .2, 1)' });
        await sleep(T + 20);
      }
      key.classList.add('is-pushed');
      await sleep(REDUCED ? 80 : 280);
      key.classList.add('is-turned');
      await sleep(REDUCED ? 80 : 430);
      lock.classList.add('is-open');
      sfx('padlock');
      if (navigator.vibrate) navigator.vibrate([14, 50, 26]);
      try { L.Player.start(); } catch (err) { console.error(err); }     // the envelope song, all of it
      const c = center(hole);
      burst(c.x, c.y, 14, { spread: 120, rise: 80, size: [12, 26] });
      await sleep(REDUCED ? 300 : 640);
      lock.classList.add('is-fallen');
      env.classList.add('is-free');
      await sleep(REDUCED ? 80 : 440);

      sfx('envelope');
      scene.classList.add('is-opening');
      env.classList.add('is-open');
      if (REDUCED) {
        await sleep(1400);
        enterMain();
        return;
      }
      await sleep(2250);
      await Unfold.play();
    }

    /* ---------- "Yes": the key is hers ---------- */
    function sayYes() {
      if (step !== 'ask') return;
      step = 'key';
      L.Content.build();                // (already done, unless she tapped very quickly)
      // phones only play music that a tap has started, and this is that tap: her song gets
      // ready now without a sound, and begins when the padlock opens
      try { L.Player.prime(); } catch (err) { console.error(err); }
      const c = center(yes);
      burst(c.x, c.y, 10, { spread: 90, rise: 80, size: [12, 24] });
      No.leave();
      scene.classList.add('has-key');
      question.textContent = words('keyTitle', 'This key is yours, my love');
      hint.textContent = words('keyHint', 'hold it and drag it to the padlock ♡');
      tease.textContent = '';
      replay(question, 'is-new');
      Key.fall();
    }
    // only a tap that began on "Yes" is a yes ("No" may have jumped away from under her finger)
    let down = null;
    scene.addEventListener('pointerdown', e => { down = e.target; }, { passive: true, capture: true });
    yes.addEventListener('click', e => { if (!e.detail || !down || yes.contains(down)) sayYes(); });

    $('#envLockBtn').addEventListener('click', () => {
      if (step === 'open') return;
      replay(lock, 'is-shaking');
      sfx('key', { rattle: true });
      if (step === 'key') Key.help();
      else say(words('locked', "It's locked 🔒 Say yes and I'll give you the key"));
    });

    L.later(() => { no.textContent = lines('noTexts', NO_TEXTS)[0]; });

    return {
      arrive() { arrived = performance.now(); },
      // once everything rests, "No" starts to wander (and never stops)
      wake() { setTimeout(No.start, Math.max(300, arrived + 2900 - performance.now())); }
    };
  })();

  /* ------------------------------------------------------------------ */
  /*  the letter leaves the envelope and unfolds: Happy Monthsary        */
  /* ------------------------------------------------------------------ */
  const Unfold = (() => {
    const box = $('#unfold');
    const paper = $('#ufPaper');
    // written once your own words have arrived
    L.later(() => {
      const [first, rest] = L.titleParts(txt('hero.title', 'Happy Monthsary'));
      const happy = $('#ufHappy'), month = $('#ufMonth');
      happy.textContent = first;
      happy.hidden = !first;
      month.textContent = rest;
      L.splitChars(month);
      $('#ufDate').textContent = fmtDate(new Date());
    });

    async function play() {
      const src = $('#envLetter');
      const er = src.getBoundingClientRect();
      box.hidden = false;
      const mr = $('.uf-mid', paper).getBoundingClientRect();
      const s = er.width / (mr.width || 1);
      const dx = (er.left + er.width / 2) - (mr.left + mr.width / 2);
      const dy = (er.top + er.height / 2) - (mr.top + mr.height / 2);
      paper.style.transition = 'none';
      paper.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(${s.toFixed(4)})`;
      void paper.offsetWidth;
      src.style.visibility = 'hidden';
      box.classList.add('is-on');
      paper.style.transition = '';
      paper.style.transform = '';
      $('#envelopeWrap').classList.add('is-drop');
      $('#sceneEnvelope').classList.add('is-dim');
      await sleep(1000);
      paper.classList.add('is-open-1');
      sfx('unfold');
      await sleep(820);
      paper.classList.add('is-open-2');
      sfx('unfold');
      await sleep(760);
      paper.classList.add('is-revealed');
      box.classList.add('is-revealed');
      sfx('sparkle');
      const pr = paper.getBoundingClientRect();
      const cx = pr.left + pr.width / 2, cy = pr.top + pr.height / 2;
      burst(cx, cy, small() ? 14 : 20, { spread: 240, rise: 140, size: [12, 28], stagger: 18 });
      Confetti.burst(cx, cy - pr.height * .1, small() ? 70 : 100, { speed: 15, spread: 1.3 });
      await sleep(2100);
      box.classList.add('is-zoom');
      enterMain();
      await sleep(1100);
      box.hidden = true;
      box.classList.remove('is-on', 'is-zoom', 'is-revealed');
    }
    return { play };
  })();

  /* ------------------------------------------------------------------ */
  /*  3 · into our little world                                          */
  /* ------------------------------------------------------------------ */
  function enterMain() {
    if (state.stage === 'main') return;
    state.stage = 'main';
    L.Content.build();
    const env = $('#sceneEnvelope');
    const main = $('#main');
    window.scrollTo(0, 0);
    html.classList.remove('no-scroll');
    main.inert = false;
    main.removeAttribute('inert');
    main.removeAttribute('aria-hidden');
    main.classList.add('is-entered');
    env.classList.add('is-leaving');
    L.Mini.show();
    $('#rail').classList.add('is-shown');
    L.Page.start();
    setTimeout(() => {
      env.classList.remove('is-active', 'is-leaving');
      env.hidden = true;
    }, 1250);
  }

  Object.assign(L, { LockFX, Lock, Petals, Envelope, Unfold, enterMain });
})();
