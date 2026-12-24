/* ==========================================================================
   For You ♡ — everything that is drawn: the glowing dust, the petals, the flying hearts,
   the confetti, the fireworks and the stars
   (No need to edit this file.)
   A little helper beside the page runs this file (see "Draw" in core.js), so the drawing never
   takes a moment away from her scrolling, the music or the animations, and it never stops
   while the page is busy. Browsers that can't do that run the same code on the page itself.
   ========================================================================== */
(() => {
  'use strict';

  const HELPER = typeof document === 'undefined';
  const TAU = Math.PI * 2;
  const HEART_PATH = 'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z';
  const PINKS = ['#ff8fab', '#ff6b95', '#ffc2d1', '#e0577f', '#f9a8d4', '#ffd6e0', '#ff4d7e'];

  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const heartPt = t => [16 * Math.pow(Math.sin(t), 3), -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))];
  let heartShape = null;
  const heart = () => heartShape || (heartShape = new Path2D(HEART_PATH));

  // on the beat of the screen where the browser allows it, otherwise about 60 times a second
  const nextFrame = self.requestAnimationFrame
    ? f => self.requestAnimationFrame(f)
    : f => setTimeout(() => f(performance.now()), 16);

  // the same curves the styles use: cubic-bezier(x1, y1, x2, y2)
  function curve(x1, y1, x2, y2) {
    const at = (a, b, t) => t * (3 * a * (1 - t) * (1 - t) + t * (3 * b * (1 - t) + t));
    return x => {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      let lo = 0, hi = 1, t = x;
      for (let i = 0; i < 18; i++) {
        if (at(x1, x2, t) < x) lo = t; else hi = t;
        t = (lo + hi) / 2;
      }
      return at(y1, y2, t);
    };
  }

  // a small picture that is painted once and then only stamped
  function picture(w, h, paint) {
    let c;
    if (self.OffscreenCanvas) c = new OffscreenCanvas(w, h);
    else { c = document.createElement('canvas'); c.width = w; c.height = h; }
    paint(c.getContext('2d'), w, h);
    return c;
  }
  const hearts = new Map();
  function heartPicture(color) {
    if (!hearts.has(color)) {
      hearts.set(color, picture(64, 64, (g, s) => { g.scale(s / 24, s / 24); g.fillStyle = color; g.fill(heart()); }));
    }
    return hearts.get(color);
  }

  /* ------------------------------------------------------------------ */
  /*  the glowing dust of the lock: it gathers into a heart, and then    */
  /*  the heart opens like a window while everything streams past        */
  /* ------------------------------------------------------------------ */
  function dust(S) {
    const { ctx } = S;
    const glow = picture(64, 64, (g, s) => {
      const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      r.addColorStop(0, 'rgba(255,255,255,1)');
      r.addColorStop(.22, 'rgba(255,200,222,.95)');
      r.addColorStop(.5, 'rgba(255,110,165,.3)');
      r.addColorStop(1, 'rgba(255,110,165,0)');
      g.fillStyle = r;
      g.fillRect(0, 0, s, s);
    });
    const pink = picture(64, 64, (g, s) => {
      g.translate(s / 2, s / 2);
      g.scale(s / 30, s / 30);
      g.translate(-12, -12.2);
      g.shadowColor = 'rgba(255,120,170,.9)';
      g.shadowBlur = 6;
      g.fillStyle = '#ff9fbd';
      g.fill(heart());
    });

    const outline = Array.from({ length: 120 }, (_, i) => heartPt(i / 120 * TAU));
    function inside(x, y) {
      let c = false;
      for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
        const [xi, yi] = outline[i], [xj, yj] = outline[j];
        if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
      }
      return c;
    }
    // (her name shows inside the heart: see .lock-heart-text in style.css)
    const middle = () => {
      const sc = Math.min(S.W * .026, S.H * .021, 15);
      return { cx: S.W / 2, cy: S.H / 2 + sc * 2.2, sc };
    };

    let parts = null, mode = 'idle', t0 = 0, at = null, room = null, open = false, told = 0;

    function make(x, y, isHeart) {
      if (isHeart == null) isHeart = Math.random() < .18;
      return {
        x, y,
        vx: rand(-.12, .12), vy: -rand(.12, .55),
        size: isHeart ? rand(9, 16) : rand(5, 16),
        a: rand(.35, .9), tw: rand(0, 6.28), ts: rand(.0012, .003),
        isHeart, hx: 0, hy: 0, ta: 1, tsz: 10, delay: 0
      };
    }

    function gather(from) {
      at = middle();
      const goals = [];
      const nOut = S.small ? 170 : 230, nIn = S.small ? 110 : 160;
      for (let i = 0; i < nOut; i++) {
        const [hx, hy] = heartPt(i / nOut * TAU);
        goals.push({ hx: hx + rand(-.25, .25), hy: hy - 2.5 + rand(-.25, .25), edge: true });
      }
      while (goals.length < nOut + nIn) {
        const hx = rand(-16, 16), hy = rand(-12, 17);
        if (inside(hx, hy)) goals.push({ hx: hx * .92, hy: (hy - 2.5) * .92, edge: false });
      }
      for (let i = parts.length; i < goals.length; i++) {
        const p = make(from.x, from.y, Math.random() < .12);
        const ang = rand(0, TAU), sp = rand(2, 11);
        p.vx = Math.cos(ang) * sp;
        p.vy = Math.sin(ang) * sp;
        p.a = 0;
        parts.push(p);
      }
      for (let i = goals.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [goals[i], goals[j]] = [goals[j], goals[i]]; }
      parts.forEach((p, i) => {
        const g = goals[i % goals.length];
        p.hx = g.hx;
        p.hy = g.hy;
        p.ta = g.edge ? rand(.75, 1) : rand(.3, .6);
        p.tsz = g.edge ? rand(9, 15) : rand(5, 9);
        p.delay = rand(0, 380);
      });
      mode = 'form';
      t0 = performance.now();
    }

    // the dark room of the lock, exactly like its style (.scene-lock in style.css)
    function paintRoom() {
      const { W, H } = S;
      room = picture(Math.max(2, Math.round(W / 2)), Math.max(2, Math.round(H / 2)), (g, w, h) => {
        g.scale(w / W, h / H);
        const a = 165 * Math.PI / 180, dx = Math.sin(a), dy = -Math.cos(a);
        const l = (Math.abs(W * dx) + Math.abs(H * dy)) / 2;
        const night = g.createLinearGradient(W / 2 - dx * l, H / 2 - dy * l, W / 2 + dx * l, H / 2 + dy * l);
        night.addColorStop(0, '#1a0a16');
        night.addColorStop(.48, '#2a0c22');
        night.addColorStop(1, '#3d1230');
        g.fillStyle = night;
        g.fillRect(0, 0, W, H);
        const light = (rx, ry, x, y, rgb, alpha, end) => {
          g.save();
          g.translate(x * W, y * H);
          g.scale(rx * W, ry * H);
          const r = g.createRadialGradient(0, 0, 0, 0, 0, 1);
          r.addColorStop(0, `rgba(${rgb},${alpha})`);
          r.addColorStop(end, `rgba(${rgb},0)`);
          g.fillStyle = r;
          g.fillRect(-1, -1, 2, 2);
          g.restore();
        };
        light(.5, .4, .92, .22, '184,50,94', .32, .7);
        light(.6, .5, .12, .08, '126,40,105', .55, .7);
        light(1.2, .7, .5, 1.15, '224,104,139', .38, .6);
      });
    }

    // the window: it pops open in the heart, waits a moment, and then we fly through it
    const POP = curve(.2, .8, .3, 1), REST = curve(.42, 0, .58, 1), FLY = curve(.7, 0, .84, .3);
    function windowSize(el) {
      const u = el / 1600, first = at.sc * 32 * 1.2 * .82;
      if (u < .28) return first * POP(u / .28);
      if (u < .4) return first * (1 - .14 * REST((u - .28) / .12));
      return first * .86 + (4.2 * Math.max(S.W, S.H) - first * .86) * FLY((u - .4) / .6);
    }

    return {
      size() {
        if (!parts) parts = Array.from({ length: S.small ? 70 : 120 }, () => make(rand(0, S.W), rand(0, S.H)));
        if (at) at = middle();
        if (room) paintRoom();
      },
      gather(m) { gather(m); S.kick(); },
      // the page can only make the real room see-through once it is part of the drawing
      room() { paintRoom(); told = 2; S.kick(); },
      warp(m) {
        at = at || middle();
        open = !!m.open && !!room;
        mode = 'warp';
        t0 = performance.now();
        for (const p of parts) {
          const dx = p.x - at.cx, dy = p.y - at.cy, d = Math.hypot(dx, dy) || 1, sp = rand(1.2, 3.4);
          p.vx = dx / d * sp;
          p.vy = dy / d * sp;
        }
        S.kick();
      },
      stop() { mode = 'done'; parts = []; room = null; S.free(); },
      draw(t, dt) {
        if (mode === 'done') return false;
        const { W, H } = S;
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
        ctx.clearRect(0, 0, W, H);
        ctx.globalCompositeOperation = 'lighter';
        const el = Math.max(0, t - t0);
        let beat = 1, fade = 1;
        if (mode === 'form' && el > 1500) {                  // (the page plays the sound of it)
          const b = (el - 1500) % 1000;
          beat = 1 + .075 * Math.exp(-Math.pow(b - 110, 2) / 2400) + .05 * Math.exp(-Math.pow(b - 340, 2) / 2400);
        }
        if (mode === 'warp') {
          fade = clamp(1 - (el - 850) / 550, 0, 1);
          if (el < 750) {
            for (let k = Math.round(4 * dt); k > 0; k--) {
              const a = rand(0, TAU), r = rand(0, at.sc * 7), sp = rand(1, 3);
              const p = make(at.cx + Math.cos(a) * r, at.cy + Math.sin(a) * r, false);
              p.vx = Math.cos(a) * sp;
              p.vy = Math.sin(a) * sp;
              p.a = rand(.5, 1);
              p.size = rand(4, 10);
              parts.push(p);
            }
          }
          ctx.lineCap = 'round';
        }
        const soft = Math.pow(.84, dt), slow = Math.pow(.95, dt), rush = Math.pow(1.085, dt);
        for (let i = parts.length - 1; i >= 0; i--) {
          const p = parts[i];
          if (mode === 'idle') {
            p.x += (p.vx + Math.sin(t * .0006 + p.tw) * .15) * dt;
            p.y += p.vy * dt;
            if (p.y < -20) { p.y = H + 20; p.x = rand(0, W); }
            if (p.x < -20) p.x = W + 20;
            else if (p.x > W + 20) p.x = -20;
          } else if (mode === 'form') {
            if (el > p.delay) {
              const k = Math.min(.06, .012 + (el - p.delay) * .00004) * dt;
              p.vx = (p.vx + (at.cx + p.hx * at.sc * beat - p.x) * k) * soft;
              p.vy = (p.vy + (at.cy + p.hy * at.sc * beat - p.y) * k) * soft;
              p.a += (p.ta - p.a) * .06 * dt;
              p.size += (p.tsz - p.size) * .05 * dt;
            } else {
              p.vx *= slow;
              p.vy *= slow;
              p.a = Math.min(.9, p.a + .04 * dt);
            }
            p.x += p.vx * dt;
            p.y += p.vy * dt;
          } else {
            p.vx *= rush;
            p.vy *= rush;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            if (p.x < -80 || p.x > W + 80 || p.y < -80 || p.y > H + 80) { parts.splice(i, 1); continue; }
          }
          const twinkle = mode === 'idle' ? .55 + .45 * Math.sin(t * p.ts + p.tw) : .85 + .15 * Math.sin(t * p.ts * 2 + p.tw);
          const alpha = clamp(p.a * twinkle * fade, 0, 1);
          if (alpha < .01) continue;
          ctx.globalAlpha = alpha;
          if (mode === 'warp') {
            ctx.strokeStyle = p.isHeart ? '#ff9fbd' : '#ffd3e2';
            ctx.lineWidth = Math.max(1, p.size * .22);
            ctx.beginPath();
            ctx.moveTo(p.x - p.vx * 2.4, p.y - p.vy * 2.4);
            ctx.lineTo(p.x, p.y);
            ctx.stroke();
          }
          ctx.drawImage(p.isHeart ? pink : glow, p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
        }
        ctx.globalAlpha = 1;
        if (room) {
          ctx.globalCompositeOperation = 'destination-over';     // behind the dust
          ctx.drawImage(room, 0, 0, W, H);
          if (told && !--told) S.say({ room: true });
        }
        if (open) {
          const s = windowSize(el);
          if (s > .5) {
            ctx.save();
            ctx.globalCompositeOperation = 'destination-out';
            ctx.translate(at.cx - s / 2, at.cy - s / 2);
            ctx.scale(s / 24, s / 24);
            ctx.fill(heart());
            ctx.restore();
          }
        }
        ctx.globalCompositeOperation = 'source-over';
        if (mode === 'warp' && el > (open ? 1700 : 1500)) { ctx.clearRect(0, 0, W, H); return false; }
      }
    };
  }

  /* ------------------------------------------------------------------ */
  /*  falling petals (her scrolling pushes them along)                   */
  /* ------------------------------------------------------------------ */
  function petals(S) {
    const { ctx } = S;
    const COLORS = [['#ffe0e8', '#ffb3c6'], ['#fff0f4', '#ffc9d6'], ['#ffd1dc', '#ff8fab'], ['#fde2ff', '#f0b3dc'], ['#ffe7d9', '#ffb7a3']];
    const pictures = COLORS.map(([c1, c2]) => picture(64, 64, (g, s) => {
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
    }));
    let items = null, vel = 0;

    function spawn(p, where) {
      const { W, H } = S;
      p.x = rand(-20, W + 20);
      p.y = where === 'all' ? rand(-H, H) : where === 'bottom' ? rand(H + 20, H + 70) : rand(-80, -20);
      p.s = rand(11, 24) * (S.small ? .85 : 1);
      p.vy = rand(.4, 1.05);
      p.vx = rand(-.25, .35);
      p.rot = rand(0, TAU);
      p.vr = rand(-.025, .025);
      p.flip = rand(0, TAU);
      p.vf = rand(.012, .04);
      p.sw = rand(.5, 1.3);
      p.ph = rand(0, TAU);
      p.img = pick(pictures);
      p.a = rand(.55, .95);
      return p;
    }

    return {
      size() { if (!items) items = Array.from({ length: S.small ? 18 : 30 }, () => spawn({}, 'all')); },
      wind(m) { vel = +m.v || 0; },
      draw(t, dt) {
        const { W, H, D } = S;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, S.cv.width, S.cv.height);
        const wind = Math.sin(t * .00023) * .4;
        for (const p of items) {
          p.y += p.vy * dt - vel * (.16 + p.s / 70);
          p.x += (p.vx + wind + Math.sin(t * .001 * p.sw + p.ph) * .4) * dt;
          p.rot += (p.vr + vel * .0015) * dt;
          p.flip += p.vf * dt;
          if (p.y > H + 80 || p.x < -80 || p.x > W + 80) spawn(p, 'top');
          else if (p.y < -90) spawn(p, 'bottom');
          const c = Math.cos(p.rot), s = Math.sin(p.rot), f = Math.cos(p.flip);
          ctx.globalAlpha = p.a;
          ctx.setTransform(D * c, D * s, -D * s * f, D * c * f, D * p.x, D * p.y);
          ctx.drawImage(p.img, -p.s / 2, -p.s / 2, p.s, p.s);
        }
        ctx.globalAlpha = 1;
      }
    };
  }

  /* ------------------------------------------------------------------ */
  /*  little hearts that fly up, confetti, and sparkles behind the mouse */
  /* ------------------------------------------------------------------ */
  function party(S) {
    const { ctx } = S;
    const COLORS = ['#ff8fab', '#ffd1dc', '#e0577f', '#ffe2a6', '#d6c4ff', '#ffffff', '#ff4d7e', '#f6d27a'];
    const SPARKS = ['#ffd1dc', '#ffe8a3', '#ffb3c6', '#ffffff', '#ff8fab'];
    const EASE = curve(.2, .7, .3, 1), OUT = curve(0, 0, .58, 1);
    const flying = [], bits = [], sparks = [], stamps = {};
    // a round or a square bit of confetti, painted once in each colour
    const stamp = (color, dot) => {
      const key = color + dot;
      return stamps[key] || (stamps[key] = picture(32, 32, (g, s) => {
        g.fillStyle = color;
        if (dot) {
          const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
          r.addColorStop(0, color);
          r.addColorStop(.92, color);
          r.addColorStop(1, color + '00');
          g.fillStyle = r;
        }
        g.fillRect(0, 0, s, s);
      }));
    };
    const star = new Path2D();
    [[50, 0], [62, 38], [100, 50], [62, 62], [50, 100], [38, 62], [0, 50], [38, 38]].forEach(([x, y], i) => star[i ? 'lineTo' : 'moveTo']((x - 50) / 10, (y - 50) / 10));
    star.closePath();
    const turned = (x, y, rot, sx, sy) => {
      const c = Math.cos(rot) * S.D, s = Math.sin(rot) * S.D;
      ctx.setTransform(c * sx, s * sx, -s * sy, c * sy, S.D * x, S.D * y);
    };

    return {
      hearts(m) {
        const now = performance.now();
        for (let i = 0; i < m.n; i++) {
          const a = rand(0, TAU), d = rand(.35, 1) * m.spread;
          flying.push({
            x: m.x, y: m.y, dx: Math.cos(a) * d, dy: Math.sin(a) * d * .75, rise: m.rise, r: rand(-40, 40) * Math.PI / 180,
            s: rand(m.size[0], m.size[1]), img: heartPicture(pick(PINKS)), t0: now + i * (m.stagger || 0), T: rand(1000, 1700)
          });
        }
        S.kick();
      },
      confetti(m) {
        for (let i = 0; i < m.n; i++) {
          const a = m.angle + rand(-1, 1) * m.spread, sp = rand(m.speed * .45, m.speed), r = Math.random();
          bits.push({
            x: m.x, y: m.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
            rot: rand(0, 6.28), vr: rand(-.22, .22), flip: rand(0, 6.28), vf: rand(.08, .2),
            w: rand(6, 10), h: rand(9, 15), color: pick(COLORS),
            shape: r < .25 ? 'heart' : r < .45 ? 'dot' : 'rect', life: 0, max: rand(170, 240)
          });
        }
        S.kick();
      },
      spark(m) {
        sparks.push({ x: m.x, y: m.y, dx: rand(-16, 16), dy: rand(10, 30), color: pick(SPARKS), t0: performance.now() });
        S.kick();
      },
      draw(t, dt) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, S.cv.width, S.cv.height);
        for (let i = bits.length - 1; i >= 0; i--) {
          const p = bits[i], drag = Math.pow(.985, dt);
          p.life += dt;
          p.vx *= drag;
          p.vy = Math.min(p.vy * drag + .2 * dt, 3.6);
          p.flip += p.vf * dt;
          p.rot += p.vr * dt;
          p.x += (p.vx + Math.sin(p.flip) * .7) * dt;
          p.y += p.vy * dt;
          if (p.y > S.H + 30 || p.life > p.max) { bits.splice(i, 1); continue; }
          ctx.globalAlpha = p.life > p.max - 30 ? (p.max - p.life) / 30 : 1;
          turned(p.x, p.y, p.rot, 1, Math.cos(p.flip));
          if (p.shape === 'heart') ctx.drawImage(heartPicture(p.color), -p.w * .6, -p.w * .6, p.w * 1.2, p.w * 1.2);
          else if (p.shape === 'dot') ctx.drawImage(stamp(p.color, true), -p.w * .43, -p.w * .43, p.w * .86, p.w * .86);
          else ctx.drawImage(stamp(p.color, false), -p.w / 2, -p.h / 2, p.w, p.h);
        }
        for (let i = sparks.length - 1; i >= 0; i--) {
          const p = sparks[i], k = (t - p.t0) / 800;
          if (k >= 1) { sparks.splice(i, 1); continue; }
          const e = OUT(k);
          ctx.globalAlpha = 1 - e;
          ctx.fillStyle = p.color;
          turned(p.x + p.dx * e, p.y + p.dy * e, Math.PI * e, 1 - e, 1 - e);
          ctx.fill(star);
        }
        for (let i = flying.length - 1; i >= 0; i--) {
          const p = flying[i], k = (t - p.t0) / p.T;
          if (k >= 1) { flying.splice(i, 1); continue; }
          if (k <= 0) continue;
          const e = EASE(k), up = e < .22, q = up ? e / .22 : (e - .22) / .78;
          const go = up ? .7 * q : .7 + .3 * q;
          const size = p.s * (up ? .2 + .8 * q : 1 - .25 * q);
          ctx.globalAlpha = up ? q : 1 - q;
          turned(p.x + p.dx * go, p.y + p.dy * go - (up ? 0 : p.rise * q), p.r * (up ? .4 * q : .4 + .6 * q), 1, 1);
          ctx.drawImage(p.img, -size / 2, -size / 2, size, size);
        }
        ctx.globalAlpha = 1;
        return flying.length + bits.length + sparks.length > 0;
      }
    };
  }

  /* ------------------------------------------------------------------ */
  /*  fireworks (heart-shaped, of course)                                */
  /* ------------------------------------------------------------------ */
  function fireworks(S, o) {
    const { ctx } = S;
    const dark = !!o.dark;
    const COLORS = dark
      ? ['#ff8fb1', '#ffd1dc', '#ffe2a6', '#ff5c8a', '#f9a8d4', '#ffffff', '#d6c4ff']
      : ['#ff4d7e', '#e0577f', '#ff7aa2', '#d4a35a', '#e9b872', '#b98ae0', '#ff6b95'];
    const cache = {};
    const parts = [], rockets = [];
    let auto = false, seen = false, nextAuto = 0;

    function spot(color, kind) {
      const key = color + kind;
      return cache[key] || (cache[key] = picture(32, 32, (g, s) => {
        g.fillStyle = color;
        if (kind === 'heart') {
          g.translate(s / 2, s / 2);
          g.scale(s / 26, s / 26);
          g.translate(-12, -12.2);
          g.fill(heart());
        } else if (kind === 'star') {
          g.translate(s / 2, s / 2);
          g.beginPath();
          for (let k = 0; k < 8; k++) {
            const r = k % 2 ? s * .12 : s * .48, a = k / 8 * TAU;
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
      }));
    }

    function explode(x, y, kind) {
      const c1 = pick(COLORS), c2 = pick(COLORS);
      const n = kind === 'heart' ? 70 : Math.round(rand(48, 72));
      const sp = rand(2.7, 3.7) * (S.small ? .8 : 1) * (S.H < 500 ? .85 : 1);
      for (let i = 0; i < n; i++) {
        let vx, vy;
        if (kind === 'heart') {
          const [hx, hy] = heartPt(i / n * TAU);
          vx = hx / 16 * sp;
          vy = hy / 16 * sp;
        } else {
          const a = rand(0, TAU), s = kind === 'ring' ? sp : rand(.25, 1) * sp;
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
      if (seen) S.say({ boom: (x / S.W - .5) * 1.2 });       // (the page plays the sound)
    }

    function launch(m = {}) {
      if (!S.W || S.calm) return;
      const x = (m.x != null ? m.x : rand(.15, .85)) * S.W, ty = (m.y != null ? m.y : rand(.14, .42)) * S.H, g = .12;
      rockets.push({ x, y: S.H + 6, vx: rand(-.4, .4), vy: -Math.sqrt(2 * g * Math.max(60, S.H - ty)), g, kind: m.kind || pick(['heart', 'heart', 'peony', 'ring']) });
      S.kick();
    }

    // each spark carries a little tail behind it, drawn from its own speed
    // (fading old frames out instead leaves faint smudges that never clear)
    const TAIL_A = [0, .5, .28, .13], TAIL_S = [1, .78, .6, .44];
    return {
      launch,
      spot,
      auto(m) {
        if (m.on === auto) return;
        auto = m.on;
        if (auto) { nextAuto = performance.now() + 500; if (!S.calm) S.kick(); }
      },
      seen(m) { seen = m.on; if (seen && !S.calm) S.kick(); },
      draw(t, dt) {
        const { W, H } = S;
        ctx.globalAlpha = 1;
        ctx.clearRect(0, 0, W, H);
        ctx.globalCompositeOperation = dark ? 'lighter' : 'source-over';
        const head = spot(dark ? '#ffe2a6' : '#e9b872', 'glow');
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
        const drag = Math.pow(.965, dt);
        for (let i = parts.length - 1; i >= 0; i--) {
          const p = parts[i];
          p.life += dt;
          const k = p.life / p.max;
          if (k >= 1) { parts.splice(i, 1); continue; }
          p.vx *= drag;
          p.vy = p.vy * drag + .032 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          const a = Math.pow(1 - k, 1.25) * (k < .06 ? k / .06 : 1);
          const s = p.size * (1 - k * .35);
          const tail = spot(p.color, 'glow');
          for (let j = 3; j >= 1; j--) {
            const ts = s * TAIL_S[j];
            ctx.globalAlpha = a * TAIL_A[j];
            ctx.drawImage(tail, p.x - p.vx * j * 1.9 - ts / 2, p.y - p.vy * j * 1.9 - ts / 2, ts, ts);
          }
          ctx.globalAlpha = a;
          ctx.drawImage(spot(p.color, p.shape), p.x - s / 2, p.y - s / 2, s, s);
        }
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
        if (auto && seen && t > nextAuto) {
          launch();
          nextAuto = t + rand(o.min || 1500, o.max || 3000);
        }
        if (rockets.length || parts.length || (auto && seen)) return true;
        ctx.clearRect(0, 0, W, H);
        return false;
      }
    };
  }

  /* ------------------------------------------------------------------ */
  /*  flowers that grow and bloom: her two bouquets, and the sprig on    */
  /*  the letter                                                         */
  /* ------------------------------------------------------------------ */
  function flowers(S, o) {
    const { ctx } = S;
    const PAL = {
      pink: ['#fff0f3', '#ffc2d1', '#ff8fab', '#ec5f8c', '#b8325e'],
      blush: ['#ffffff', '#ffe7ed', '#ffc9d6', '#f49ab3', '#d16a8a'],
      peach: ['#fff3ea', '#ffd5bf', '#ffae94', '#f08a7e', '#c95f6a'],
      lilac: ['#fbf3ff', '#efd9ff', '#d8b4f5', '#b98ae0', '#8f62b8'],
      rose: ['#ffe1e8', '#ff9fb7', '#f0628b', '#c93666', '#8a1840'],
      pressed: ['#fdeef2', '#f5c3cf', '#eba4b6', '#d98299', '#a85a72']
    };
    const OUT = curve(.22, 1, .36, 1), BACK = curve(.34, 1.56, .64, 1);
    const f1 = n => n.toFixed(1), rad = Math.PI / 180;
    const parts = [];             // everything that grows, from the back to the front

    // the colour runs from one spot to another, inside the shape itself
    const blend = (x0, y0, x1, y1, a, b) => { const g = ctx.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; };
    const petal = (len, wide, notch = .9) => {
      const w = wide / 2;
      return new Path2D(`M0 0C${f1(-w * 1.15)} ${f1(-len * .22)} ${f1(-w * 1.25)} ${f1(-len * .86)} ${f1(-w * .34)} ${f1(-len)}Q0 ${f1(-len * notch)} ${f1(w * .34)} ${f1(-len)}C${f1(w * 1.25)} ${f1(-len * .86)} ${f1(w * 1.15)} ${f1(-len * .22)} 0 0Z`);
    };
    const round = (x, y, r) => { const p = new Path2D(); p.arc(x, y, r, 0, TAU); return p; };
    // a stem: from a to c, bending towards b (its length is needed to draw it bit by bit)
    function stem(pts, w, wait, color = '#6f9a6a') {
      const path = new Path2D();
      let long = 0;
      path.moveTo(pts[0], pts[1]);
      for (let i = 0; i + 5 < pts.length; i += 4) {
        const [ax, ay, bx, by, cx, cy] = pts.slice(i, i + 6);
        path.quadraticCurveTo(bx, by, cx, cy);
        let px = ax, py = ay;
        for (let k = 1; k <= 24; k++) {
          const t = k / 24, u = 1 - t, x = u * u * ax + 2 * u * t * bx + t * t * cx, y = u * u * ay + 2 * u * t * by + t * t * cy;
          long += Math.hypot(x - px, y - py);
          px = x;
          py = y;
        }
      }
      parts.push({ way: 'draw', path, long, w, wait, T: 1900, color });
    }
    const grow = (way, x, y, turn, wait, shapes) => parts.push({ way, x, y, turn: turn * rad, wait, T: way === 'bloom' ? 1400 : way === 'dot' ? 700 : 1000, shapes });

    function leaf(x, y, len, turn, wait) {
      grow('leaf', x, y, turn, wait, [
        { p: new Path2D(`M0 0C${f1(len * .25)} ${f1(-len * .34)} ${f1(len * .7)} ${f1(-len * .32)} ${len} 0C${f1(len * .7)} ${f1(len * .3)} ${f1(len * .25)} ${f1(len * .3)} 0 0Z`), fill: blend(0, 0, len, 0, '#5f8c60', '#a3c79b') },
        { p: new Path2D(`M2 0Q${f1(len * .5)} ${f1(-len * .04)} ${f1(len * .9)} 0`), line: 'rgba(255,255,255,.35)', w: 1 }
      ]);
    }
    function peony(x, y, r, pal, wait) {
      const turn = rand(-20, 20);
      const rings = [
        { n: 10, len: 1, wid: .66, c: [pal[2], pal[0]], off: 0 },
        { n: 9, len: .82, wid: .68, c: [pal[3], pal[1]], off: .5 },
        { n: 7, len: .62, wid: .7, c: [pal[3], pal[1]], off: .2 },
        { n: 6, len: .42, wid: .74, c: [pal[4], pal[2]], off: .65 },
        { n: 5, len: .24, wid: .8, c: [pal[4], pal[3]], off: .1 }
      ];
      // each ring of petals unfurls as one, the outer ring first
      rings.forEach((g, i) => {
        const shapes = [];
        for (let k = 0; k < g.n; k++) {
          const len = r * g.len * rand(.9, 1.08);
          shapes.push({ p: petal(len, len * g.wid * rand(.88, 1.1)), turn: (((k + g.off) / g.n) * 360 + rand(-7, 7)) * rad, fill: blend(0, 0, 0, -len, g.c[0], g.c[1]), line: pal[4], see: .18, w: .8 });
        }
        grow('bloom', x, y, turn, wait + (rings.length - 1 - i) * 160, shapes);
      });
      const heart = [{ p: round(0, 0, r * .12), fill: pal[4] }];
      for (let k = 0; k < 9; k++) heart.push({ p: round(Math.cos(k / 9 * TAU) * r * .1, Math.sin(k / 9 * TAU) * r * .1, r * .03 + .4), fill: '#f6d27a' });
      grow('dot', x, y, turn, wait + 100, heart);
    }
    function blossom(x, y, r, pal, wait) {
      const turn = rand(0, 72), shapes = [];
      for (let k = 0; k < 5; k++) shapes.push({ p: petal(r, r * .95, .82), turn: k * 72 * rad, fill: blend(0, 0, 0, -r, pal[3], pal[0]), line: pal[4], see: .22, w: .7 });
      grow('bloom', x, y, turn, wait, shapes);
      const heart = [{ p: round(0, 0, r * .2), fill: pal[4] }];
      for (let k = 0; k < 7; k++) {
        const ex = Math.cos(k / 7 * TAU) * r * .42, ey = Math.sin(k / 7 * TAU) * r * .42;
        heart.push({ p: new Path2D(`M0 0L${f1(ex)} ${f1(ey)}`), line: pal[4], w: .8 }, { p: round(ex, ey, r * .05 + .6), fill: '#f6d27a' });
      }
      grow('dot', x, y, turn, wait + 350, heart);
    }
    function bud(x, y, r, pal, turn, wait) {
      const side = s => new Path2D(`M0 0C${f1(-s * r * .9)} ${f1(-r * .3)} ${f1(-s * r)} ${f1(-r * .9)} ${f1(-s * r * .55)} ${f1(-r * 1.25)}C${f1(-s * r * .4)} ${f1(-r * .7)} ${f1(-s * r * .2)} ${f1(-r * .3)} 0 0Z`);
      grow('leaf', x, y, turn, wait, [
        { p: petal(r * 2, r * 1.5, .94), fill: blend(0, 0, 0, -r * 2, pal[4], pal[1]) },
        { p: side(1), fill: '#7da577' }, { p: side(-1), fill: '#6f9a6a' }
      ]);
    }
    function tiny(x0, y0, tips, wait) {
      tips.forEach(([x, y], k) => {
        stem([x0, y0, (x0 + x) / 2 + rand(-10, 10), (y0 + y) / 2, x, y], 1.2, wait + k * 60, '#8fb08a');
        grow('dot', x, y, 0, wait + 1000 + k * 70, Array.from({ length: 6 }, () =>
          ({ p: round(rand(-5, 5), rand(-5, 5), rand(1.8, 3.2)), fill: pick(['#ffffff', '#fff3f6', '#ffe1ea']), line: '#f3c6d3', w: .4 })));
      });
    }

    let wide = 320, tall = 440;
    if (o.sprig) {
      wide = tall = 140;
      stem([14, 134, 46, 104, 64, 72, 82, 40, 122, 14], 2, 0, '#8ea886');
      leaf(34, 116, 30, -125, 500);
      leaf(50, 96, 26, -15, 600);
      leaf(78, 56, 24, -140, 700);
      leaf(98, 36, 22, -25, 800);
      blossom(122, 16, 14, PAL.pressed, 1000);
      blossom(66, 70, 12, PAL.pressed, 1200);
      blossom(24, 124, 10, PAL.pressed, 1400);
    } else {
      const P = o.mirror
        ? { big: PAL.blush, mid: PAL.peach, small: PAL.lilac, budA: PAL.rose, budB: PAL.pink, low: PAL.pink }
        : { big: PAL.pink, mid: PAL.blush, small: PAL.rose, budA: PAL.pink, budB: PAL.lilac, low: PAL.peach };
      stem([108, 446, 132, 330, 150, 214], 3.4, 0);
      stem([98, 446, 66, 360, 72, 294], 3, 150);
      stem([114, 446, 214, 378, 232, 272], 2.8, 300);
      stem([104, 446, 206, 250, 216, 112], 2.4, 100);
      stem([94, 446, 26, 300, 38, 186], 2.2, 250);
      stem([112, 446, 170, 410, 186, 368], 2.6, 400);
      leaf(116, 392, 50, -58, 1100);
      leaf(101, 380, 46, -126, 1250);
      leaf(141, 300, 42, -24, 1400);
      leaf(78, 352, 40, -152, 1500);
      leaf(186, 342, 40, -38, 1600);
      leaf(54, 272, 32, -118, 1700);
      leaf(202, 222, 30, -64, 1750);
      tiny(118, 368, [[58, 334], [40, 304], [204, 300], [252, 214], [266, 182], [118, 262]], 1200);
      bud(216, 112, 11, P.budA, 14, 1600);
      bud(38, 186, 10, P.budB, -18, 1700);
      blossom(232, 264, 26, P.small, 1900);
      peony(186, 360, 30, P.low, 2050);
      peony(72, 284, 42, P.mid, 1800);
      peony(150, 198, 56, P.big, 1600);
    }
    const END = Math.max(...parts.map(p => p.wait + p.T));
    let t0 = 0;                    // 0 = not planted yet

    return {
      size() { S.kick(); },
      bloom() { if (t0) return; t0 = S.calm ? -1e6 : performance.now(); S.kick(); },
      draw(t) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha = 1;
        ctx.clearRect(0, 0, S.cv.width, S.cv.height);
        if (!t0) return false;
        const el = t - t0, z = S.W / wide * S.D;
        ctx.lineCap = 'round';
        const place = () => { ctx.setTransform(o.mirror ? -z : z, 0, 0, z, o.mirror ? S.W * S.D : 0, 0); };
        for (const p of parts) {
          const k = clamp((el - p.wait) / p.T, 0, 1);
          if (!k) continue;
          place();
          if (p.way === 'draw') {
            ctx.globalAlpha = 1;
            ctx.strokeStyle = p.color;
            ctx.lineWidth = p.w;
            if (k < 1) ctx.setLineDash([Math.max(.01, p.long * OUT(k)), 2000]);
            ctx.stroke(p.path);
            ctx.setLineDash([]);
            continue;
          }
          let see, size, turn = 0;
          if (p.way === 'bloom') {
            const e = OUT(k);
            see = k < .4 ? OUT(k / .4) : 1;
            size = .12 + .88 * e;
            turn = -42 * rad * (1 - e);
          } else { size = BACK(k); see = Math.min(1, size); }
          ctx.translate(p.x, p.y);
          ctx.rotate(p.turn + turn);
          ctx.scale(size, size);
          for (const s of p.shapes) {
            if (s.turn) ctx.rotate(s.turn);
            if (s.fill) { ctx.globalAlpha = see; ctx.fillStyle = s.fill; ctx.fill(s.p); }
            if (s.line) { ctx.globalAlpha = see * (s.see || 1); ctx.strokeStyle = s.line; ctx.lineWidth = s.w; ctx.stroke(s.p); }
            if (s.turn) ctx.rotate(-s.turn);
          }
        }
        if (!o.sprig) {                                   // the stems fade away at the bottom
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.globalAlpha = 1;
          ctx.globalCompositeOperation = 'destination-in';
          const h = S.cv.height, g = ctx.createLinearGradient(0, h * .72, 0, h * .98);
          g.addColorStop(0, '#000');
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, S.cv.width, h);
          ctx.globalCompositeOperation = 'source-over';
        }
        return el < END;
      }
    };
  }

  /* ------------------------------------------------------------------ */
  /*  a night sky for the ending                                         */
  /* ------------------------------------------------------------------ */
  function stars(S) {
    const { ctx } = S;
    let list = [], shoot = null, next = 0, seen = false;
    // one star and one streak of light, painted once
    const dot = picture(16, 16, (g, s) => {
      const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      r.addColorStop(0, '#ffffff');
      r.addColorStop(.75, '#ffffff');
      r.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = r;
      g.fillRect(0, 0, s, s);
    });
    const streak = picture(128, 8, (g, w, h) => {
      const l = g.createLinearGradient(0, 0, w, 0);
      l.addColorStop(0, 'rgba(255,180,210,0)');
      l.addColorStop(1, 'rgba(255,255,255,.95)');
      g.fillStyle = l;
      g.fillRect(0, h / 4, w, h / 2);
    });
    return {
      size() {
        const { W, H } = S;
        const n = Math.min(260, Math.round(W * H / (S.small ? 5200 : 7000)));
        list = Array.from({ length: n }, () => {
          const y = rand(H * .06, H);
          return { x: rand(0, W), y, r: rand(.4, 1.6), a: rand(.3, 1) * clamp((y / H - .04) * 2.6, 0, 1), tw: rand(0, 6.28), sp: rand(.0008, .0025) };
        });
        S.kick();
      },
      seen(m) { seen = m.on; if (seen) S.kick(); },
      draw(t, dt) {
        const { W, H } = S;
        ctx.globalAlpha = 1;
        ctx.clearRect(0, 0, W, H);
        for (const s of list) {
          const r = s.r * 1.12;
          ctx.globalAlpha = s.a * (.55 + .45 * Math.sin(t * s.sp + s.tw));
          ctx.drawImage(dot, s.x - r, s.y - r, r * 2, r * 2);
        }
        if (!shoot && t > next && !S.calm) {
          shoot = { x: rand(W * .3, W * .95), y: rand(H * .1, H * .5), vx: -rand(6, 9), vy: rand(2.5, 4), life: 0 };
          next = t + rand(2500, 6500);
        }
        if (shoot) {
          shoot.life += dt;
          shoot.x += shoot.vx * dt;
          shoot.y += shoot.vy * dt;
          const long = Math.hypot(shoot.vx, shoot.vy) * 14;
          ctx.save();
          ctx.globalAlpha = Math.max(0, 1 - shoot.life / 60);
          ctx.translate(shoot.x, shoot.y);
          ctx.rotate(Math.atan2(shoot.vy, shoot.vx));
          ctx.drawImage(streak, -long, -2, long, 4);
          ctx.restore();
          if (shoot.life > 60) shoot = null;
        }
        ctx.globalAlpha = 1;
        return seen;
      }
    };
  }

  /* ------------------------------------------------------------------ */
  /*  one canvas. It only draws while there is something to draw, and a  */
  /*  phone that can't keep up gets a slightly softer picture instead of */
  /*  a slower one                                                       */
  /* ------------------------------------------------------------------ */
  const PAINTERS = { dust, petals, party, fireworks, flowers, stars };
  function stage(kind, cv, o, say) {
    const ctx = cv.getContext('2d');
    const S = { cv, ctx, say, W: 0, H: 0, D: o.dpr || 1, small: !!o.small, calm: !!o.calm, kick, free };
    let busy = false, last = 0, late = 0, painter = null;

    function size(w, h) {
      if (!w || !h) return;
      S.W = w;
      S.H = h;
      cv.width = Math.round(w * S.D);
      cv.height = Math.round(h * S.D);
      ctx.setTransform(S.D, 0, 0, S.D, 0, 0);
    }
    function frame(t) {
      busy = false;
      const real = last ? (t - last) / 16.67 : 1;
      last = t;
      late = late * .96 + (real > 1.7 && real < 12 ? .04 : 0);
      if (late > .6 && S.D > 1.2) {
        late = 0;
        S.D = Math.max(1.2, S.D * .75);
        size(S.W, S.H);
      }
      if (painter.draw(t, clamp(real, .1, 3)) === false) { last = 0; return; }
      kick();
    }
    function kick() {
      if (busy || !S.W) return;
      busy = true;
      nextFrame(frame);
    }
    function free() { cv.width = cv.height = 1; S.W = S.H = 0; }

    painter = PAINTERS[kind](S, o);
    const hear = m => {
      if (m.do === 'size') {
        size(m.w, m.h);
        if (painter.size) painter.size();
        kick();
      } else if (painter[m.do]) painter[m.do](m);
    };
    hear({ do: 'size', w: o.w, h: o.h });
    return hear;
  }

  /* ------------------------------------------------------------------ */
  /*  practice: a painter does its number once on a canvas nobody sees,  */
  /*  while the page opens. The very first time it draws something, a    */
  /*  phone needs a moment, and later that would be a hitch in the       */
  /*  middle of the show                                                 */
  /* ------------------------------------------------------------------ */
  const NUMBERS = {
    party: [
      (p, draw) => { p.hearts({ x: 100, y: 100, n: 4, spread: 40, rise: 40, size: [12, 20] }); p.spark({ x: 80, y: 80 }); draw(150, 300); },
      (p, draw) => { p.confetti({ x: 100, y: 100, n: 12, angle: -1.6, spread: 1, speed: 5 }); draw(170); }
    ],
    dust: [
      (p, draw) => { p.gather({ x: 80, y: 80 }); draw(600); },
      p => p.room(),
      (p, draw) => draw(10),
      (p, draw) => { p.warp({ open: true }); draw(300, 700, 1300); }
    ],
    fireworks: [
      p => { p.spot('#ff6b95', 'glow'); p.spot('#ff6b95', 'heart'); p.spot('#ff6b95', 'star'); },
      (p, draw) => { p.launch({ x: .5, y: .5, kind: 'heart' }); draw(0); },
      (p, draw) => { for (let i = 1; i < 24; i++) draw(i * 50); }
    ],
    // the stems, the first leaf (as small as can be, and then bigger), the petals, and all of it
    flowers: [[30], [1105, 1125, 1180, 1330], [1620, 1750], [2050, 2700], [3500]]
      .map((times, i) => (p, draw, show) => { if (!i) p.bloom(); show(...times); }),
    petals: [(p, draw) => draw(0)],
    stars: [(p, draw) => { p.seen({ on: true }); draw(0); }]
  };
  let number = null;                                            // what is being practised right now
  function practice(kind, o = {}, step = 0) {
    const todo = NUMBERS[kind][step];
    if (!step || !number || number.kind !== kind) {
      const D = o.dpr || 1, W = o.w || 200, H = o.h || 200, cv = picture(Math.round(W * D), Math.round(H * D), () => {}), ctx = cv.getContext('2d');
      ctx.setTransform(D, 0, 0, D, 0, 0);
      const painter = PAINTERS[kind]({ cv, ctx, W, H, D, small: true, calm: false, say() {}, kick() {}, free() {} }, o);
      if (painter.size) painter.size();
      number = { kind, cv, ctx, painter, start: performance.now() };
    }
    const { painter, cv, ctx, start } = number, now = performance.now(), at = from => (...times) => times.forEach(t => painter.draw(from + t, 3));
    todo(painter, at(now), at(start));
    if (step === NUMBERS[kind].length - 1) number = null;
    if (cv.transferToImageBitmap) cv.transferToImageBitmap().close();          // (only then it is really drawn)
    else ctx.getImageData(0, 0, 1, 1);
  }

  if (!HELPER) { self.LoveDraw = stage; self.LoveDraw.practice = practice; return; }

  /* ---------- inside the helper: the page sends a canvas, and then what should happen on it ---------- */
  const stages = new Map();
  self.onmessage = e => {
    const m = e.data || {};
    if (m.practice) practice(m.practice, m.o, m.step);
    else if (m.done) {                                          // is everything really drawn? (reading a dot waits for that)
      const c = new OffscreenCanvas(200, 200).getContext('2d');
      c.fillRect(0, 0, 1, 1);
      c.getImageData(0, 0, 1, 1);
      self.postMessage({ done: m.done });
    }
    else if (m.canvas) stages.set(m.id, stage(m.kind, m.canvas, m.o, x => self.postMessage({ id: m.id, m: x })));
    else if (stages.has(m.id)) stages.get(m.id)(m.m);
  };
  // can this browser really draw here?
  const ok = !!(self.OffscreenCanvas && self.Path2D && new OffscreenCanvas(2, 2).getContext('2d'));
  self.postMessage({ ready: ok });
})();
