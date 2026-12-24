/* ==========================================================================
   For You ♡ — the beginning: the lock, the envelope, and the letter
   (No need to edit this file — your words are in js/config.js)
   ========================================================================== */
(() => {
  'use strict';
  const L = window.Love;
  const { CFG, $, $$, rand, sleep, clamp, html, REDUCED, small, HEART_SVG, state, sfx, burst, tilt, move, pop, Confetti, fmtDate, txt } = L;

  /* ------------------------------------------------------------------ */
  /*  1 · THE LOCK — glowing dust that gathers into a heart              */
  /*  (js/draw.js draws it; here it only hears what should happen)       */
  /* ------------------------------------------------------------------ */
  const LockFX = (() => {
    const cv = $('#lockCanvas');
    let tell = () => {}, room = false, thumpT = 0;
    return {
      init() { tell = L.Draw.on(cv, 'dust', {}, m => { if (m.room) room = true; }); },
      // resolves once the heart has formed and has beaten twice
      async formHeart(from) {
        tell('gather', from);
        const thump = () => { sfx('heartbeat'); thumpT = setTimeout(thump, 1000); };
        thumpT = setTimeout(thump, 1590);
        setTimeout(() => tell('room'), 2000);
        await sleep(3400);
      },
      // Everything streams past like stars, and the heart opens like a window (when the dark room
      // is already part of the drawing). Tells whether it opens.
      warp() {
        clearTimeout(thumpT);
        tell('warp', { open: room });
        return room;
      },
      stop() { clearTimeout(thumpT); tell('stop'); }
    };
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
    const tl = tilt($('#lockTilt'), $('#sceneLock'), 7, $('.lock-glare i'));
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
      pop(msgEl);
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
      Practice.wait();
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
      // her name and words go in once the little lock is open (her chapters are built later,
      // while the envelope waits: see goEnvelope)
      await sleep(640);
      try { L.Content.open(); } catch (err) { console.error(err); }
      await sleep(310);
      const r = icon.getBoundingClientRect();
      card.classList.add('is-away');
      const heart = LockFX.formHeart({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
      setTimeout(Envelope.soon, 2200);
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

  // from the lock, we fly through the glowing heart into the envelope
  function goEnvelope() {
    state.stage = 'envelope';
    const lock = $('#sceneLock');
    const env = $('#sceneEnvelope');
    // her page is built in small steps while the envelope waits for her "Yes"
    const arrived = () => {
      lock.classList.remove('is-active', 'is-window', 'is-leaving');
      LockFX.stop();
      lock.hidden = true;
      Envelope.wake();
      L.Content.buildSoon();
    };
    Petals.start();
    Practice.end();
    env.classList.remove('is-soon');
    if (REDUCED) {
      lock.classList.add('is-leaving');
      env.classList.add('is-active');
      Envelope.arrive();
      setTimeout(arrived, 1150);
      return;
    }
    // The dark room lies in front now, and its glowing heart opens like a window: the envelope
    // is right behind it. (If the drawing isn't ready for that, the room just fades away.)
    const opens = LockFX.warp();
    sfx('whoosh');
    lock.classList.add(opens ? 'is-window' : 'is-leaving');
    env.classList.add('is-active', 'is-near');
    env.classList.toggle('is-behind', opens);
    Envelope.arrive();
    setTimeout(() => {
      env.classList.remove('is-near', 'is-behind');
      arrived();
    }, 1650);
  }

  /* ------------------------------------------------------------------ */
  /*  practice: while the page opens, everything that comes later is     */
  /*  drawn once, far too faint to see. The very first time takes a      */
  /*  phone a moment (it learns how to draw a turning padlock, a folding */
  /*  paper, fireworks…). Now that is over before the lock appears, and  */
  /*  nothing has to wait for it in the middle of the show               */
  /* ------------------------------------------------------------------ */
  const Practice = (() => {
    const env = $('#sceneEnvelope'), letter = $('#unfold'), key = $('#envKey');
    const LONGEST = 3000;                       // a slow phone does the rest while she looks at the lock
    let t = 0, rest = 0, away = null, open = false;

    // a piece of a scene is there for a moment, and turns a little
    const piece = (scene, el) => () => {
      const shut = el === key ? key : scene === letter ? letter : null;          // (these two aren't on the page yet)
      if (shut) shut.hidden = false;
      scene.classList.add('is-practice');
      el.classList.add('is-now');
      return () => {
        el.classList.remove('is-now');
        if (!$('.is-now', scene)) scene.classList.remove('is-practice');
        if (shut) shut.hidden = true;
      };
    };
    // a key that is tapped, and a heart that lights up
    const tap = () => {
      const w = document.createElement('div');
      w.className = 'key-try';
      w.innerHTML = `<span class="key is-pressed"><span class="key-ripple"></span></span><span class="pin-dot is-filled">${HEART_SVG}</span>`;
      $('#lockCard').appendChild(w);
      return () => w.remove();
    };
    // a little photo on a string and a paper heart, the way they'll hang around her greeting
    // (a tiny picture stands in: her own photos only come once the code is right)
    const tiny = new Image();
    tiny.decoding = 'sync';
    tiny.alt = '';
    tiny.src = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDACgcHiMeGSgjISMtKygwPGRBPDc3PHtYXUlkkYCZlo+AjIqgtObDoKrarYqMyP/L2u71////m8H////6/+b9//j/2wBDASstLTw1PHZBQXb4pYyl+Pj4+Pj4+Pj4+Pj4+Pj4+Pj4+Pj4+Pj4+Pj4+Pj4+Pj4+Pj4+Pj4+Pj4+Pj4+Pj4+Pj/wAARCAFAAUADASIAAhEBAxEB/8QAFwABAQEBAAAAAAAAAAAAAAAAAAEDBP/EABQQAQAAAAAAAAAAAAAAAAAAAAD/xAAXAQEBAQEAAAAAAAAAAAAAAAAAAQIE/8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAwDAQACEQMRAD8A7gEdAAIAAoAAAACAACgCAAAAAAKAAAAAIAAoAAAAAAAKAIyAVsAAAAVFAAAAAAEFRQAEAAAABUUAAQAAABRFAAAAAAEURQZAK2AAAAAAoAAAgAAqAKAAAAAgKgIoAAAAACoAoAAAgAAqAMxFVsAAAAAEURQAAAAAAURQAAABAAFEVAAAAAABRFEAAAAAAZKgragAACAACooAAAAAACoogAAAAAAqKAAAAIAICooAAAAAAMgFbUAQAAAAABQAAAABAAFAAAAAAABQBAAAAAAFAAAQABGQDTYqKgAAAAAAKigACAAAACooAAAAAAgqKAAAAAAAqKAAIAAyAVsABQAAEAAAARQAAAAAAAUAAAQAAABQAAAABBUAUAAAGQCtgACooAAAAgACiKgAAAAAAoiiAAAAAAKIoAAgAAACiKAADIBWwABUBFAAAAAAVAFAAAQABBUAUAAAAABUUQAAAAAAVFAABkArYAIAAoAAAAAAAKAIAAAAAAoCAAAAIAAoAAAAAAAKAIyAVsAAAAVFAAAAAAEFRQAAAAAAFRQABABAAAVFAAAAAAEFRQZAK2AAAAAAoAAAgAAACgAAAAAACKAAAAAAACgIAAgAAADJUVWwAAAAAFEUQAAAAABRFAAEAAAAURQAAAAAAURRAAABAABkqDTagAAIAAgqAKAAAAAAqAigAAAAAKgCgAACAACoAoAAAAAMgFbURRAAAAAAFEVAAAAEAAURQAAAAAAUAQAAAAABQAAAABGQCtiooAAAAAACooAAgAgAAKigAAAAACCooAAAAAACooAAgADIBWwAFAAAAAAAEUAAAAAAAFAQABAAAAFAAAAAAAEUAAAGQCtgACooAAAAgAAqKAAAAAAAqKIAAAIAAKIoAAAAgACiKAADIBWwABUBFAAAAAAVAFAAAEAAFQBQAAAAAFQQUAQAAAAVAFAB/9k=';
    const photo = () => {
      const w = document.createElement('div');
      w.className = 'key-try';
      w.innerHTML = `<div style="--cw:90;--len:20;--rot:-4deg;--c:#ff6b95"><span class="hang-card"><span class="hang-photo"></span></span><span class="hang-heart">${HEART_SVG}</span></div>`;
      $('.hang-photo', w).appendChild(tiny);
      $('#lockCard').appendChild(w);
      return () => w.remove();
    };
    // one of each thing on her page that is hard to draw the first time: a record, a cover,
    // a card with a reason, a cake and the flame of a candle, a piece of the photo heart and its
    // glow, the evening that falls before the photos, a line that has only just begun to glow,
    // a photo that is still far away, big letters, and words in a round corner
    const samples = document.createElement('div');
    samples.className = 'key-try';
    samples.innerHTML = ['<span class="cf-disc"></span>',
      '<span class="cf-item is-center"><span class="cf-cover"><span class="cf-tape"></span><span class="cf-img"></span><span class="cf-cap">♡</span></span></span>',
      `<span class="r-face r-front"><span class="r-front-ring"></span>${HEART_SVG}</span>`,
      '<svg viewBox="0 0 90 60"><linearGradient id="tryCake"><stop stop-color="#e483a0"/><stop offset=".2" stop-color="#f6b3c6"/><stop offset=".5" stop-color="#ffd4e0"/><stop offset=".8" stop-color="#f2a3b9"/><stop offset="1" stop-color="#d9809b"/></linearGradient><path d="M9 9V40A36 9 0 0 0 81 40V9Z" fill="url(#tryCake)"/><linearGradient id="tryIce"><stop stop-color="#fff"/><stop offset="1" stop-color="#ffe7ef"/></linearGradient><path d="M9 9L20 22L36 14L52 25L81 9Z" fill="url(#tryIce)"/><circle cx="45" cy="54" r="4" fill="url(#gWaxInner)"/><ellipse cx="45" cy="50" rx="30" ry="5" fill="#fff" opacity=".4"/></svg>',
      '<span class="candle"><i class="flame"></i></span><span class="candle"></span>', '<span class="ph-tile"></span><span class="ph-tile"></span><span class="ph-tile"></span>',
      '<span class="ph-glow"></span>', '<span class="memories"></span>', '<span class="try-soft"><b></b><b></b><b></b><i></i></span>',
      `<span class="try-word">a</span><span class="try-word">a${HEART_SVG}</span>`, '<span class="try-round">hello</span>'].map(p => `<i class="try-part">${p}</i>`).join('');
    $$('.cf-img, .ph-tile', samples).forEach(p => p.appendChild(tiny.cloneNode()));
    const flat = tiny.cloneNode();             // (a picture of the other kind: a PNG)
    flat.src = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABgAAAAgCAIAAACHPC9vAAAAJElEQVR42mP4v/kYVRDDqEGjBo0aNGrQqEGjBo0aNGrQ8DAIAC8jaGqIMNcTAAAAAElFTkSuQmCC';
    $('.ph-tile:last-child img', samples).src = flat.src;
    // the usual ways to paint, side by side on two little patches (one for boxes, one for curves):
    // so the graphics chip learns them all at once, not one after the other with each new piece
    const patches = document.createElement('div');
    patches.className = 'key-try';
    patches.innerHTML = `<span class="try-patch">${'<i></i>'.repeat(10)}</span><span class="try-patch"><svg viewBox="0 0 320 320">
      <linearGradient id="tryLin"><stop stop-color="#fff"/><stop offset="1" stop-color="#ffe7ef"/></linearGradient>
      <linearGradient id="tryLong"><stop stop-color="#e483a0"/><stop offset=".2" stop-color="#f6b3c6"/><stop offset=".5" stop-color="#ffd4e0"/><stop offset=".8" stop-color="#f2a3b9"/><stop offset="1" stop-color="#d9809b"/></linearGradient>
      <radialGradient id="tryRad"><stop stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
      <radialGradient id="tryWide"><stop stop-color="#fff"/><stop offset=".2" stop-color="#fee"/><stop offset=".4" stop-color="#fdd"/><stop offset=".7" stop-color="#fcc"/><stop offset="1" stop-color="#fbb"/></radialGradient>
      <path d="M4 4H316V200Q160 330 4 200Z" fill="url(#tryLin)"/><path d="M10 10H310V190Q160 320 10 190Z" fill="url(#tryLong)"/>
      <path d="M20 40C120 300 200 300 300 40" fill="none" stroke="url(#tryLin)" stroke-width="16"/>
      <circle cx="160" cy="120" r="60" fill="url(#tryRad)" opacity=".5"/><circle cx="160" cy="120" r="50" fill="url(#tryWide)"/>
    </svg><i><svg viewBox="0 0 320 320"><path d="M4 4H316V200Q160 330 4 200Z" fill="url(#tryLin)"/><path d="M4 4L160 120L316 4V200Q160 330 4 200Z" fill="url(#tryLin)"/><path d="M20 40C120 300 200 300 300 40" fill="none" stroke="#fff" stroke-width="16"/></svg><b></b></i></span>`;
    // …and how the screen itself shows a picture that moves inside round corners, or in a tilted frame
    // (all of it or a part, see-through or not, right on the screen's own dots or between them)
    const frames = document.createElement('div');
    frames.className = 'try-frames';
    frames.innerHTML = '<i><b></b></i>'.repeat(4) + '<u><b></b></u>'.repeat(7);
    $$('.try-patch i:is(:nth-child(8), :nth-child(10)), .try-patch svg + i', patches).forEach(p => p.appendChild(flat.cloneNode()));
    $('.try-patch i:nth-child(9)', patches).appendChild(tiny.cloneNode());
    const dots = devicePixelRatio || 1;
    [samples, frames, patches].forEach(w => w.style.setProperty('--dot', 1 / dots + 'px'));
    // (a picture is kept in blocks of 64 dots: this one fills its blocks exactly)
    const full = [64, 128, 192, 256].find(s => s * dots % 64 === 0) || 64;
    frames.style.setProperty('--full', full + 'px');
    // (they stand on the scene itself: the card is tilted a little, and nothing on it sits right on the dots)
    const onScene = w => () => {
      $('#sceneLock').append(w);
      return () => w.remove();
    };
    // a whole scene, the way it will wait right before it comes
    const whole = scene => () => {
      if (scene === letter) scene.hidden = false;
      scene.classList.add('is-soon');
      return () => {
        scene.classList.remove('is-soon');
        if (scene === letter) scene.hidden = true;
      };
    };
    const drawing = (kind, steps, o) => Array.from({ length: steps }, (_, i) => () => { L.Draw.practice(kind, o, i); });
    const of = (scene, ...names) => names.map(n => piece(scene, $(n, scene)));
    const vw = innerWidth, fw = vw < 900 ? clamp(vw * .48, 180, 360) : clamp(vw * .28, 300, 420);   // (as big as her bouquets will be)
    const todo = [                               // what is drawn at the same time
      [onScene(patches), ...drawing('dust', 2)],
      [tap, whole(env), onScene(frames), ...drawing('dust', 4).slice(2)],
      of(env, '.env-chain', '.env-lock', '.env-flap', '.env-front'),
      of(env, '.env-letter', '.env-back', '.env-actions', '.env-key'),
      [...of(letter, '.uf-mid', '.uf-bot', '.uf-top'), ...drawing('party', 2)],
      [photo, onScene(samples)],
      drawing('flowers', 5, { w: fw, h: fw * 1.375, dpr: L.DPR }),
      [...drawing('fireworks', 3), ...drawing('petals', 1)],
      [...drawing('fireworks', 3, { dark: true }), ...drawing('stars', 1)]
    ];
    const frame = () => new Promise(r => requestAnimationFrame(r));
    const safely = f => { try { return f() || null; } catch (err) { console.error(err); return null; } };

    // the curtain goes up: the lock appears
    function show() {
      if (open) return;
      open = true;
      html.classList.remove('is-opening', 'is-drawing');
      t = setTimeout(next, 2200);
    }
    // what is left, one small step at a time (but not while she types)
    function next() {
      if (away) { away(); away = null; }
      while (todo.length && !todo[0].length) todo.shift();
      if (!todo.length) return;
      if (performance.now() < rest) { t = setTimeout(next, 150); return; }
      away = safely(todo[0].shift());
      t = setTimeout(next, 170);
    }
    return {
      async begin() {
        const hearts = $$('.lock-wait svg'), all = todo.length;
        const till = performance.now() + LONGEST;
        // all her letters, also the ones that only come later (the patches don't need any,
        // so they are drawn while the letters are still on their way)
        const fonts = document.fonts ? Promise.all([...document.fonts].filter(f => /^U\+0+-/i.test(f.unicodeRange)).map(f => f.load())).catch(() => {}) : null;
        while (!open && todo.length && performance.now() < till) {
          const undo = todo.shift().map(safely);
          await frame();
          await frame();
          await Promise.race([L.Draw.done(), sleep(900)]);
          undo.forEach(f => f && f());
          // one little heart after the other lights up
          const far = 1 - Math.min(todo.length / all, (till - performance.now()) / LONGEST);
          hearts.forEach((h, i) => { if (far > i * .3) h.classList.add('is-lit'); });
          if (!open && !html.classList.contains('is-drawing')) {
            await Promise.race([fonts, sleep(1500)]);
            if (!open) html.classList.add('is-drawing');     // the lock itself is the next thing that is drawn
          }
        }
        show();
      },
      // she's typing: the lock has to be there, and nothing may get in her way
      wait() { rest = performance.now() + 450; show(); },
      // the real thing comes now
      end() {
        clearTimeout(t);
        todo.length = 0;
        show();
        clearTimeout(t);
        next();
      }
    };
  })();

  /* ------------------------------------------------------------------ */
  /*  falling petals (they drift with her scrolling, too)                */
  /* ------------------------------------------------------------------ */
  const Petals = (() => {
    let started = false;
    return {
      start() {
        if (started || REDUCED) return;
        started = true;
        const tell = L.Draw.on($('#petals'), 'petals');
        // her scrolling pushes them along (only told while she scrolls)
        let told = 0;
        L.Scroll.onFrame(() => {
          const v = state.stage === 'main' ? Math.round(clamp(L.Scroll.vel, -60, 60) * 10) / 10 : 0;
          if (v !== told) { told = v; tell('wind', { v }); }
          return false;
        });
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
    const say = msg => { tease.textContent = msg; pop(tease); };
    const center = el => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };

    /* ---------- "No" flutters around all the time, and it can never be caught ---------- */
    // It thinks its way out a little ahead, and the phone's graphics chip then flies it along
    // that way: so it glides smoothly even while the phone is busy with something else.
    const No = (() => {
      const GAP = 10;                             // stays this far inside the screen
      const STEP = 1000 / 60, KEEP = 3;           // it thinks in steps of a 60th of a second, and keeps every 3rd spot
      const AHEAD = 2600, MORE = 1500;            // how far ahead (ms), and when it thinks on
      const sway = rand(0, 6);
      let x = 0, y = 0, w = 0, h = 0;             // where it is, at the end of the way so far
      let vx = 0, vy = 0, rx = 0, ry = 0;         // its stroll, and the rush of a dash (px per second)
      let at = 0, way = [];                       // the time it gets there, and the way: [time, x, y, lean, vx, vy, rx, ry]
      let goal = null, until = 0, flight = null, timer = 0, squish = -1e4, thought = 0;
      let tries = 0, lastTry = -1e4, loose = false, gone = false, mouse = null;
      let keep = { x: 0, y: 0, hw: 0, hh: 0 };    // the space around "Yes"
      let rects = [], home = { left: 0, top: 0 };
      let tight = false;                          // no room to go around "Yes"
      const pace = () => (REDUCED ? 34 : (small() ? 105 : 150) * (1 + Math.min(tries, 8) * .06));
      const clock = () => {                       // the clock the animations run on
        const now = performance.now(), t = document.timeline ? +document.timeline.currentTime : 0;
        return t && Math.abs(now - t) < 120 ? t : now;
      };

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

      // everything it needs to know about the screen, read in one go
      function measure() {
        const before = w;
        w = no.offsetWidth;
        h = no.offsetHeight;
        if (before) x += (before - w) / 2;        // its words changed: grow from the middle
        const c = center(yes), s = parseFloat(yes.style.scale) || 1;
        keep = { x: c.x, y: c.y, hw: yes.offsetWidth * s / 2 + 14, hh: yes.offsetHeight * s / 2 + 12 };
        tight = Math.max(keep.x, innerWidth - keep.x) - keep.hw < w + GAP + 6;
        rects = avoid.map(([el, wt]) => [el.getBoundingClientRect(), wt]);
        home = row.getBoundingClientRect();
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

      // one little step on its way
      function step1(t, dt) {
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
      }
      const here = () => [at, x, y, clamp((vx + rx) * .02, -11, 11) + Math.sin(at * .005) * 2.5, vx, vy, rx, ry];

      // the way goes on, up to this time
      function think(end) {
        for (let i = 1; at < end; i++) {
          at += STEP;
          step1(at, STEP / 1000);
          if (i % KEEP === 0) way.push(here());
        }
        if (way[way.length - 1][0] < at) way.push(here());
      }
      // where it is on its way at this moment
      function spot(t) {
        let i = 0;
        while (i < way.length - 2 && way[i + 1][0] <= t) i++;
        const a = way[i], b = way[i + 1] || a, k = b === a ? 0 : clamp((t - a[0]) / (b[0] - a[0]), 0, 1);
        return a.map((v, j) => v + (b[j] - v) * k);
      }
      // from here on it goes another way
      function turn(t) {
        if (way.length) [, x, y, , vx, vy, rx, ry] = spot(t);
        at = t;
        way = [here()];
      }

      // a little squeeze when it dashes away
      const squeeze = t => {
        const k = (t - squish) / 340;
        if (k < 0 || k >= 1) return '1 1';
        return k < .5 ? `${(.84 + .52 * k).toFixed(3)} ${(1.12 - .4 * k).toFixed(3)}` : `${(1.2 - .2 * k).toFixed(3)} ${(.84 + .16 * k).toFixed(3)}`;
      };
      function fly(t) {
        while (way.length > 2 && way[1][0] <= t) way.shift();            // what lies behind it is forgotten
        const end = Math.max(way[way.length - 1][0], t + 1);
        const spots = [spot(t)].concat(way.filter(p => p[0] > t));
        spots[0][0] = t;
        const old = flight;
        flight = no.animate(spots.map(p => {
          const f = { offset: clamp((p[0] - t) / (end - t), 0, 1), translate: `${(p[1] - home.left).toFixed(1)}px ${(p[2] - home.top).toFixed(1)}px` };
          if (!REDUCED) { f.rotate = `${p[3].toFixed(2)}deg`; f.scale = squeeze(p[0]); }
          return f;
        }), { duration: end - t, fill: 'forwards' });
        try { flight.startTime = t; } catch (_) { /* it starts by itself */ }
        if (old) old.cancel();
        clearTimeout(timer);
        timer = setTimeout(on, MORE);
      }
      function on() {
        if (gone) return;
        const t = clock();
        measure();
        if (at < t + 40) turn(at < t ? t : at);           // (she was looking at something else for a while)
        think(t + AHEAD);
        fly(t);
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
          move(yes, [{ translate: `${shift.toFixed(1)}px 0` }, { translate: '0 0' }], { duration: 900, easing: 'cubic-bezier(.65, 0, .35, 1)' });
        }
        turn(clock());
        on();
      }

      // almost! it dashes away from her finger, with something new to say
      function dodge(px, py) {
        const now = performance.now();
        if (gone || now - lastTry < 420) return;
        lastTry = now;
        tries++;
        free();
        const t = clock();
        turn(t);
        sfx('boing');
        const texts = lines('noTexts', NO_TEXTS), teases = lines('teases', TEASES);
        no.textContent = texts[tries % texts.length];
        yes.style.scale = String(1 + Math.min(tries, 6) * .1);
        say(teases[(tries - 1) % teases.length]);
        measure();
        choose(t, { x: px, y: py });
        if (REDUCED) { x = goal.x - w / 2; y = goal.y - h / 2; }
        else {
          const cx = x + w / 2, cy = y + h / 2;
          const away = Math.hypot(cx - px, cy - py) || 1, to = Math.hypot(goal.x - cx, goal.y - cy) || 1;
          const ux = (cx - px) / away * .45 + (goal.x - cx) / to * .8;
          const uy = (cy - py) / away * .45 + (goal.y - cy) / to * .8;
          const push = (small() ? 1050 : 1500) / (Math.hypot(ux, uy) || 1);
          rx = ux * push;
          ry = uy * push;
          squish = t;
        }
        way = [here()];
        think(t + AHEAD);
        fly(t);
      }

      // how far a finger (or the mouse) is from it
      function gapTo(px, py) {
        let l, t, r, b;
        if (loose && way.length) { [, l, t] = spot(clock()); r = l + w; b = t + h; }
        else ({ left: l, top: t, right: r, bottom: b } = no.getBoundingClientRect());
        return Math.hypot(Math.max(l - px, 0, px - r), Math.max(t - py, 0, py - b));
      }
      function approach(e) {
        const isMouse = e.pointerType === 'mouse';
        if (isMouse) mouse = { x: e.clientX, y: e.clientY };
        if (gone || step !== 'ask' || !scene.classList.contains('is-active')) return;
        if (e.target.closest && e.target.closest('#btnYes, #envLock')) return;
        const far = gapTo(e.clientX, e.clientY);
        if (far < (isMouse ? 36 : 26)) { dodge(e.clientX, e.clientY); return; }
        const now = performance.now();
        if (isMouse && loose && far < 130 && now - thought > 180) {        // the mouse comes closer: think again
          thought = now;
          turn(clock());
          on();
        }
      }
      const mouseLeft = () => { mouse = null; };
      document.addEventListener('pointerdown', approach, { passive: true });
      document.addEventListener('pointermove', approach, { passive: true });
      html.addEventListener('mouseleave', mouseLeft);
      const resized = () => { if (loose) { turn(clock()); on(); } };
      addEventListener('resize', resized);
      no.addEventListener('click', () => {        // from a keyboard (a finger was already dodged)
        if (step !== 'ask' || performance.now() - lastTry < 600) return;
        const c = center(no);
        dodge(c.x + rand(-8, 8), c.y + rand(-8, 8));
      });

      return {
        start: () => { if (step === 'ask') free(); },
        dodged: () => performance.now() - lastTry < 600,
        leave() {
          gone = true;
          clearTimeout(timer);
          removeEventListener('resize', resized);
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
            move(stage, [{ translate: '0 0' }, { translate: `0 ${-up.toFixed(1)}px` }], { duration: 800, easing: 'cubic-bezier(.65, 0, .35, 1)' });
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
        const a = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
        const b = `translate(${(o.x - w / 2).toFixed(1)}px, ${(o.y - h * TIP).toFixed(1)}px)`;
        ghost.removeAttribute('hidden');
        ghost.getAnimations().forEach(n => n.cancel());
        move(ghost, [
          { transform: a, opacity: 0 },
          { transform: a, opacity: .5, offset: .16, easing: 'cubic-bezier(.45, 0, .3, 1)' },
          { transform: b, opacity: .5, offset: .74 },
          { transform: b, opacity: 0 }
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
        move(hint, [{ transform: 'none' }, { transform: 'scale(1.09)', offset: .35 }, { transform: 'none' }], { duration: 700, easing: 'ease' });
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
        move(key, [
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
      setTimeout(() => env.classList.add('is-flapped'), REDUCED ? 0 : 800);        // the flap stands up: behind the letter now
      if (REDUCED) {
        await sleep(1400);
        enterMain();
        return;
      }
      setTimeout(Unfold.soon, 350);
      await sleep(2250);
      await Unfold.play();
    }

    /* ---------- "Yes": the key is hers ---------- */
    function sayYes() {
      if (step !== 'ask') return;
      step = 'key';
      L.Content.build(1);               // her songs, at least (all of it is ready by now, unless she tapped very quickly)
      // phones only play music that a tap has started, and this is that tap: her song gets
      // ready now without a sound, and begins when the padlock opens
      try { L.Player.prime(); } catch (err) { console.error(err); }
      const c = center(yes);
      burst(c.x, c.y, 10, { spread: 90, rise: 80, size: [12, 24] });
      No.leave();
      scene.classList.add('has-key');
      yes.style.scale = '.6';
      yes.tabIndex = -1;
      yes.setAttribute('aria-hidden', 'true');
      question.textContent = words('keyTitle', 'This key is yours, my love');
      hint.textContent = words('keyHint', 'hold it and drag it to the padlock ♡');
      tease.textContent = '';
      pop(question, 700);
      Key.fall();
      setTimeout(Unfold.lay, 500);
    }
    // a tap that was meant for "No" is never a yes ("No" may have jumped away from under her finger)
    let down = null;
    scene.addEventListener('pointerdown', e => { down = e.target; }, { passive: true, capture: true });
    yes.addEventListener('click', e => {
      if (!e.detail || !down || yes.contains(down) || !(no.contains(down) || No.dodged())) sayYes();
    });

    $('#envLockBtn').addEventListener('click', () => {
      if (step === 'open') return;
      replay(lock, 'is-shaking');
      sfx('key', { rattle: true });
      if (step === 'key') Key.help();
      else say(words('locked', "It's locked 🔒 Say yes and I'll give you the key"));
    });

    L.later(() => { no.textContent = lines('noTexts', NO_TEXTS)[0]; });

    return {
      // drawn already, far too faint to see, just before the glowing heart opens
      soon() {
        Practice.end();
        if (state.stage === 'lock') scene.classList.add('is-soon');
      },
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
      L.bigWords(happy, first);
      happy.hidden = !first;
      month.textContent = rest;
      L.splitChars(month);
      $('#ufDate').textContent = fmtDate(new Date());
    });

    // Two small steps ahead of time: it finds its place while her key falls, and is drawn, far
    // too faint to see, while the envelope opens. Then it only has to move.
    function lay() {
      if (box.classList.contains('is-on') || state.stage === 'main') return;
      box.classList.add('is-laid');
      box.hidden = false;
    }
    function soon() {
      box.classList.replace('is-laid', 'is-soon');
    }

    async function play() {
      const src = $('#envLetter');
      const er = src.getBoundingClientRect();
      box.hidden = false;
      box.classList.remove('is-laid', 'is-soon');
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
      await sleep(GONE);
      box.hidden = true;
      box.classList.remove('is-on', 'is-zoom', 'is-revealed');
    }
    return { lay, soon, play };
  })();

  /* ------------------------------------------------------------------ */
  /*  3 · into our little world                                          */
  /* ------------------------------------------------------------------ */
  const GONE = 1030;            // by then the envelope and the letter have faded (see .is-leaving and .is-zoom)
  function enterMain() {
    if (state.stage === 'main') return;
    state.stage = 'main';
    L.Content.build();
    const env = $('#sceneEnvelope');
    const main = $('#main');
    window.scrollTo(0, 0);
    main.removeAttribute('aria-hidden');
    main.classList.add('is-entered');
    env.classList.add('is-leaving');
    L.Mini.show();
    $('#rail').classList.add('is-shown');
    L.Page.start();
    setTimeout(() => {
      env.classList.remove('is-active', 'is-leaving');
      env.hidden = true;
    }, GONE);
  }

  Object.assign(L, { LockFX, Lock, Practice, Petals, Envelope, Unfold, enterMain });
})();
