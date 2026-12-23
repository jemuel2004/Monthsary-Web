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
    const go = () => { try { L.Content.build(); } catch (err) { console.error(err); } };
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
  /*  2 · THE ENVELOPE — and a very shy "No" button                      */
  /* ------------------------------------------------------------------ */
  const Envelope = (() => {
    const scene = $('#sceneEnvelope');
    const env = $('#envelope');
    const wrap = $('#envelopeWrap');
    const yes = $('#btnYes');
    const no = $('#btnNo');
    const tease = $('#envTease');
    const E = CFG.envelope || {};
    const noTexts = (E.noTexts && E.noTexts.length > 1) ? E.noTexts : ['No 🙈', 'Are you sure? 🥺', 'Okay fine… YES 💖'];
    const teases = (E.teases && E.teases.length) ? E.teases : ["The 'No' button is shy today 🙈"];
    const tl = tilt($('#envTilt'), scene, 10);
    let count = 0, opened = false, lastMove = 0;

    no.textContent = noTexts[0];
    const surrendered = () => count >= noTexts.length - 1;

    // things the runaway "No" should not sit on top of (weight = how much we mind)
    const avoid = [
      [$('.env-stage > .eyebrow'), 1], [$('.env-title'), 1], [env, .6], [$('#envQuestion'), 1], [tease, 1]
    ].filter(a => a[0]);

    function overlapArea(x, y, w, h, r, pad) {
      if (!r.width || !r.height) return 0;
      const ox = Math.min(x + w, r.right + pad) - Math.max(x, r.left - pad);
      const oy = Math.min(y + h, r.bottom + pad) - Math.max(y, r.top - pad);
      return ox > 0 && oy > 0 ? ox * oy : 0;
    }

    function moveNo() {
      const r = no.getBoundingClientRect();
      if (!no.classList.contains('is-runaway')) {
        no.style.left = r.left + 'px';
        no.style.top = r.top + 'px';
        document.body.appendChild(no);
        no.classList.add('is-runaway');
        void no.offsetWidth;
      }
      const w = no.offsetWidth, h = no.offsetHeight;
      // where "Yes" will be once it has finished growing (it scales around its centre)
      const yr = yes.getBoundingClientRect();
      const ys = parseFloat(yes.style.scale) || 1;
      const ycx = yr.left + yr.width / 2, ycy = yr.top + yr.height / 2;
      const yhw = yes.offsetWidth * ys / 2 + 14, yhh = yes.offsetHeight * ys / 2 + 14;
      const rects = avoid.map(([el, wt]) => [el.getBoundingClientRect(), wt]);
      const m = 14;
      let best = null, bestScore = -Infinity;
      for (let i = 0; i < 60; i++) {
        const x = rand(m, Math.max(m, innerWidth - w - m));
        const y = rand(m + 30, Math.max(m + 30, innerHeight - h - m));
        if (Math.abs(x + w / 2 - ycx) < w / 2 + yhw && Math.abs(y + h / 2 - ycy) < h / 2 + yhh) continue;
        let covered = 0;
        for (const [rr, wt] of rects) covered += overlapArea(x, y, w, h, rr, 10) * wt;
        const dOld = Math.hypot(x + w / 2 - (r.left + r.width / 2), y + h / 2 - (r.top + r.height / 2));
        const score = Math.min(dOld, 360) + rand(0, 60) - covered / (w * h) * 500;
        if (score > bestScore) { bestScore = score; best = [x, y]; }
      }
      if (best) {
        no.style.left = best[0] + 'px';
        no.style.top = best[1] + 'px';
      }
    }

    function runAway() {
      if (opened || surrendered()) return;
      count++;
      lastMove = performance.now();
      sfx('boing');
      no.textContent = noTexts[count];
      yes.style.scale = String(1 + Math.min(count, 7) * .1);
      tease.textContent = teases[(count - 1) % teases.length];
      tease.classList.remove('is-shown');
      void tease.offsetWidth;
      tease.classList.add('is-shown');
      if (surrendered()) {
        no.classList.add('is-yes');   // it gives up and becomes a second "yes" ♡
        return;
      }
      moveNo();
    }

    async function open() {
      if (opened) return;
      opened = true;
      tl.stop();
      L.Content.build();                // (already done, unless she tapped very quickly)
      L.Player.start();                 // must happen inside her tap so phones allow the music
      sfx('envelope');
      scene.classList.add('is-opening');
      no.classList.add('is-gone');
      const sr = $('#envSeal').getBoundingClientRect();
      burst(sr.left + sr.width / 2, sr.top + sr.height / 2, 14, { spread: 120, rise: 80, size: [12, 26] });
      env.classList.add('is-open');
      if (REDUCED) {
        await sleep(1400);
        enterMain();
        return;
      }
      await sleep(2250);
      Unfold.play();
    }

    no.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') runAway(); });
    no.addEventListener('pointerdown', e => {
      if (!surrendered()) { e.preventDefault(); runAway(); }
    });
    no.addEventListener('click', () => {
      if (performance.now() - lastMove < 400) return;
      if (surrendered()) open();
      else runAway();
    });
    yes.addEventListener('click', open);
    $('#envSeal').addEventListener('click', open);
    addEventListener('resize', () => {
      if (!no.classList.contains('is-runaway')) return;
      no.style.left = clamp(parseFloat(no.style.left) || 0, 10, innerWidth - no.offsetWidth - 10) + 'px';
      no.style.top = clamp(parseFloat(no.style.top) || 0, 10, innerHeight - no.offsetHeight - 10) + 'px';
    });
    return { open };
  })();

  /* ------------------------------------------------------------------ */
  /*  the letter leaves the envelope and unfolds: Happy Monthsary        */
  /* ------------------------------------------------------------------ */
  const Unfold = (() => {
    const box = $('#unfold');
    const paper = $('#ufPaper');
    const [first, rest] = L.titleParts(txt('hero.title', 'Happy Monthsary'));
    $('#ufHappy').textContent = first;
    $('#ufMonth').textContent = rest;
    if (!first) $('#ufHappy').hidden = true;
    L.splitChars($('#ufMonth'));
    $('#ufDate').textContent = fmtDate(new Date());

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
      const no = $('#btnNo');
      if (no) no.remove();
    }, 1250);
  }

  Object.assign(L, { LockFX, Lock, Petals, Envelope, Unfold, enterMain });
})();
