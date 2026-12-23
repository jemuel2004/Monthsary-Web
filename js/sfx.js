/* ==========================================================================
   For You ♡ — little sound effects
   Every sound here is made in code (no files needed).
   To use your own sounds instead, see "sounds" in js/config.js.
   ========================================================================== */
window.SFX = (() => {
  'use strict';

  // read fresh each time: your admin page can change these after the page opens
  const cfg = () => (window.LOVE_CONFIG || {}).sounds || {};
  const NAMES = ['tap', 'wrong', 'unlock', 'heartbeat', 'boing', 'key', 'padlock', 'envelope', 'unfold', 'sparkle',
    'whoosh', 'photo', 'flip', 'kiss', 'blow', 'wish', 'fireworks'];
  const GAP = { tap: 30, whoosh: 1400, fireworks: 260, heartbeat: 400, flip: 150, photo: 200, boing: 120, key: 200 };
  const AC = window.AudioContext || window.webkitAudioContext;
  const isHttp = /^https?:$/.test(location.protocol);

  const saved = (() => { try { return localStorage.getItem('love-sfx'); } catch (_) { return null; } })();
  let userChose = !!saved;
  let enabled = saved ? saved === 'on' : cfg().enabled !== false;
  const readVolume = () => { const v = cfg().volume; return Math.max(0, Math.min(1, v == null ? 0.7 : (+v || 0))); };
  let volume = readVolume();

  let ctx = null, master = null, noise = null;
  const custom = {};
  const last = {};

  function setting(name) {
    const v = cfg()[name];
    if (v === undefined || v === null || v === true) return 'built-in';
    if (v === false) return '';
    const s = String(v).trim();
    if (/^(built-?in|default)$/i.test(s)) return 'built-in';
    return s;
  }

  function init() {
    if (ctx || !AC) return ctx;
    try {
      ctx = new AC();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 12;
      comp.ratio.value = 4;
      comp.attack.value = 0.003;
      comp.release.value = 0.2;
      master = ctx.createGain();
      master.gain.value = volume;
      master.connect(comp);
      comp.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      loadCustom();
    } catch (_) {
      ctx = null;
    }
    return ctx;
  }

  // phones only allow sound after a tap, so wake the audio up on her first touch
  function unlock() {
    if (!init() || ctx.state === 'running') return;
    ctx.resume().catch(() => {});
    try {
      const s = ctx.createBufferSource();
      s.buffer = ctx.createBuffer(1, 1, 22050);
      s.connect(ctx.destination);
      s.start(0);
    } catch (_) { /* fine */ }
  }
  ['pointerdown', 'touchend', 'keydown', 'click'].forEach(ev =>
    addEventListener(ev, unlock, { capture: true, passive: true }));

  // starting the sound engine can take a moment on some phones, so get it ready while the lock
  // screen is just resting (it stays silent until her first tap), and that first tap answers at once
  if (AC) {
    const warm = () => { if (!ctx) init(); };
    const soon = () => setTimeout(() =>
      (window.requestIdleCallback ? requestIdleCallback(warm, { timeout: 900 }) : warm()), 500);
    if (document.readyState === 'complete') soon(); else addEventListener('load', soon, { once: true });
  }

  // your own sound files
  function loadCustom() {
    NAMES.forEach(n => {
      const src = setting(n);
      if (!src || src === 'built-in') { delete custom[n]; return; }
      if (custom[n] && custom[n].src === src) return;     // already here
      const c = custom[n] = { src, buf: null, el: null, failed: false };
      if (isHttp && window.fetch) {
        fetch(src)
          .then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
          .then(ab => new Promise((res, rej) => ctx.decodeAudioData(ab, res, rej)))
          .then(b => { c.buf = b; })
          .catch(() => { c.failed = true; });
      } else {
        const a = new Audio();
        a.preload = 'auto';
        a.addEventListener('error', () => { c.failed = true; }, { once: true });
        a.src = src;
        c.el = a;
      }
    });
  }

  function playCustom(c, gain) {
    if (c.buf) {
      const s = ctx.createBufferSource();
      const g = ctx.createGain();
      s.buffer = c.buf;
      g.gain.value = gain;
      s.connect(g);
      g.connect(master);
      s.start();
      return true;
    }
    if (c.el) {
      try {
        const a = c.el.cloneNode();
        a.volume = Math.min(1, volume * gain);
        const p = a.play();
        if (p && p.catch) p.catch(() => {});
        return true;
      } catch (_) { return false; }
    }
    return false;
  }

  /* ---------- tiny synthesizer ---------- */
  function out(pan) {
    const g = ctx.createGain();
    g.gain.value = 0;
    if (pan && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      g.connect(p);
      p.connect(master);
    } else {
      g.connect(master);
    }
    return g;
  }
  function env(g, t, a, peak, d) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  function tone(type, f, t, d, peak, o = {}) {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(f, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + (o.toT || d));
    const a = o.a || 0.005;
    const g = out(o.pan);
    env(g, t, a, peak, d);
    let node = osc;
    if (o.lp) {
      const fl = ctx.createBiquadFilter();
      fl.type = 'lowpass';
      fl.frequency.value = o.lp;
      osc.connect(fl);
      node = fl;
    }
    node.connect(g);
    osc.start(t);
    osc.stop(t + a + d + 0.05);
    return osc;
  }
  function bell(f, t, peak = 0.07, d = 1.4, pan = 0) {
    // partials above ~16 kHz are inaudible and some devices reject them
    [[1, 1], [2.756, 0.32], [5.404, 0.12], [8.93, 0.04]].forEach(([m, k]) => {
      if (f * m < 16000) tone('sine', f * m, t, d / Math.sqrt(m), peak * k, { a: 0.003, pan });
    });
  }
  function hiss(t, d, peak, o = {}) {
    const s = ctx.createBufferSource();
    s.buffer = noise;
    const fl = ctx.createBiquadFilter();
    fl.type = o.type || 'bandpass';
    fl.frequency.setValueAtTime(o.f || 1000, t);
    if (o.f2) fl.frequency.exponentialRampToValueAtTime(o.f2, t + d);
    fl.Q.value = o.q || 0.9;
    const a = o.a || 0.004;
    const g = out(o.pan);
    env(g, t, a, peak, d);
    s.connect(fl);
    fl.connect(g);
    s.start(t, Math.random() * 0.5);
    s.stop(t + a + d + 0.05);
  }
  const r = (a, b) => a + Math.random() * (b - a);

  const SYNTH = {
    tap(t) {
      const f = r(1050, 1350);
      tone('sine', f, t, 0.09, 0.12, { to: f * 0.7, toT: 0.06 });
      hiss(t, 0.02, 0.025, { type: 'highpass', f: 4200 });
    },
    wrong(t) {
      tone('triangle', 330, t, 0.16, 0.08, { lp: 1400 });
      tone('triangle', 294, t + 0.13, 0.3, 0.08, { lp: 1200 });
    },
    unlock(t) {
      [1046.5, 1318.5, 1568, 2093].forEach((f, i) => bell(f, t + i * 0.075, 0.065, 1.6, (i - 1.5) * 0.25));
      hiss(t, 0.9, 0.015, { type: 'highpass', f: 7000, a: 0.3 });
    },
    heartbeat(t) {
      const thump = (tt, p) => tone('sine', 95, tt, 0.22, p, { to: 46, toT: 0.16, a: 0.008, lp: 230 });
      thump(t, 0.5);
      thump(t + 0.23, 0.34);
    },
    boing(t) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(240, t);
      o.frequency.exponentialRampToValueAtTime(620, t + 0.08);
      o.frequency.exponentialRampToValueAtTime(360, t + 0.26);
      const vib = ctx.createOscillator();
      const vg = ctx.createGain();
      vib.frequency.value = 17;
      vg.gain.value = 16;
      vib.connect(vg);
      vg.connect(o.frequency);
      const g = out();
      env(g, t, 0.01, 0.08, 0.3);
      o.connect(g);
      o.start(t);
      vib.start(t);
      o.stop(t + 0.4);
      vib.stop(t + 0.4);
    },
    // a little metal key landing (or the padlock rattling on its chain)
    key(t, o) {
      const ting = (at, f, p, d) => {
        [[1, 1], [2.32, 0.55], [3.87, 0.3]].forEach(([m, k]) => tone('sine', f * m, at, d / m, p * k, { a: 0.002, pan: r(-0.2, 0.2) }));
        hiss(at, 0.012, p * 0.9, { type: 'highpass', f: 5200 });
      };
      if (o.rattle) {
        [0, 0.09, 0.2, 0.31].forEach((d, i) => ting(t + d, r(1500, 1900), 0.045 - i * 0.008, 0.12));
        return;
      }
      [[0, 0.085], [0.24, 0.05], [0.4, 0.03], [0.47, 0.018]].forEach(([d, p], i) => ting(t + d, 2350 + i * 160 + r(-60, 60), p, 0.5));
    },
    // click… and the padlock springs open
    padlock(t) {
      hiss(t, 0.018, 0.2, { type: 'highpass', f: 2600 });
      tone('triangle', 190, t, 0.05, 0.16, { to: 120, lp: 900 });
      hiss(t + 0.085, 0.022, 0.24, { f: 3400, q: 1.4 });
      tone('triangle', 260, t + 0.085, 0.07, 0.15, { to: 150, lp: 1200 });
      tone('sine', 1250, t + 0.1, 0.16, 0.025, { to: 1700, toT: 0.05 });
      bell(1568, t + 0.2, 0.05, 1.3, -0.15);
      bell(2093, t + 0.31, 0.05, 1.6, 0.15);
    },
    envelope(t) {
      hiss(t, 0.025, 0.2, { f: 2600, q: 2 });
      hiss(t + 0.02, 0.05, 0.08, { f: 900 });
      for (let i = 0; i < 7; i++) {
        hiss(t + 0.3 + i * 0.07 + r(0, 0.04), r(0.05, 0.1), r(0.03, 0.06), { f: r(2200, 4600), q: 0.9 });
      }
    },
    unfold(t) {
      for (let i = 0; i < 6; i++) hiss(t + i * 0.06 + r(0, 0.03), r(0.06, 0.11), r(0.025, 0.05), { f: r(1800, 4400), q: 0.8 });
      hiss(t + 0.34, 0.12, 0.035, { type: 'lowpass', f: 900 });
    },
    sparkle(t) {
      [1568, 1760, 2093, 2349, 2637, 3136].forEach((f, i) => bell(f, t + i * 0.065, 0.042, 1.2, Math.sin(i * 1.7) * 0.5));
    },
    whoosh(t) {
      hiss(t, 0.6, 0.06, { f: 320, f2: 1500, q: 1.1, a: 0.22, pan: r(-0.3, 0.3) });
    },
    photo(t) {
      hiss(t, 0.012, 0.18, { type: 'highpass', f: 2500 });
      hiss(t + 0.075, 0.02, 0.11, { type: 'highpass', f: 1800 });
    },
    flip(t) {
      hiss(t, 0.07, 0.07, { f: 1400, f2: 2800, q: 0.9 });
      tone('sine', 700, t + 0.05, 0.05, 0.025, { to: 1100 });
    },
    kiss(t) {
      hiss(t, 0.05, 0.1, { type: 'lowpass', f: 1400 });
      tone('sine', 900, t + 0.03, 0.08, 0.13, { to: 320, toT: 0.07 });
      bell(2093, t + 0.14, 0.03, 0.8);
      bell(2637, t + 0.2, 0.025, 0.8);
    },
    blow(t) {
      hiss(t, 1.0, 0.15, { f: 650, f2: 300, q: 0.6, a: 0.12 });
      hiss(t, 0.8, 0.05, { type: 'highpass', f: 2500, a: 0.1 });
    },
    wish(t) {
      [1046.5, 1318.5, 1568, 1975.5, 2093].forEach((f, i) => bell(f, t + i * 0.11, 0.055, 2, (i - 2) * 0.2));
      [523.25, 659.25, 783.99].forEach(f => tone('sine', f, t + 0.1, 2.4, 0.022, { a: 0.4 }));
    },
    fireworks(t, o) {
      const p = o.pan || 0;
      tone('sine', 520, t, 0.32, 0.01, { to: 1500, toT: 0.3, pan: p });
      hiss(t + 0.32, 0.5, 0.14, { type: 'lowpass', f: 380, pan: p });
      for (let i = 0; i < 8; i++) {
        hiss(t + 0.45 + r(0, 0.6), 0.015, r(0.02, 0.05), { type: 'highpass', f: 3000, pan: p + r(-0.3, 0.3) });
      }
    }
  };

  function play(name, o = {}) {
    if (!enabled) return;
    const src = setting(name);
    if (!src || !init() || ctx.state !== 'running') return;
    const now = performance.now();
    const gap = o.gap != null ? o.gap : (GAP[name] || 40);
    if (last[name] && now - last[name] < gap) return;
    last[name] = now;
    if (src !== 'built-in') {
      const c = custom[name];
      if (c && !c.failed) {
        if (!playCustom(c, o.gain || 1)) { /* still loading */ }
        return;
      }
    }
    const fn = SYNTH[name];
    if (fn) {
      try { fn(ctx.currentTime + 0.005, o); } catch (_) { /* never let a sound break the page */ }
    }
  }

  return {
    play,
    unlock,
    get enabled() { return enabled; },
    // the admin page lets you hear a built-in sound (even if sounds are off)
    preview(name) {
      if (!init()) return;
      unlock();
      const fn = SYNTH[name];
      if (fn) { try { fn(ctx.currentTime + 0.03, {}); } catch (_) { /* fine */ } }
    },
    // your settings from the admin page have arrived
    refresh() {
      volume = readVolume();
      if (master) master.gain.value = volume;
      if (!userChose) enabled = cfg().enabled !== false;
      if (ctx) loadCustom();
    },
    setEnabled(on) {
      userChose = true;
      enabled = !!on;
      try { localStorage.setItem('love-sfx', enabled ? 'on' : 'off'); } catch (_) { /* fine */ }
    },
    toggle() { this.setEnabled(!enabled); return enabled; }
  };
})();
