/* ==========================================================================
   For You ♡ — the falling petals, drawn in a little helper of their own
   (No need to edit this file.)
   The petals are painted here, beside the page instead of inside it, so they
   never take a moment away from her scrolling, the music or the animations.
   The page only tells this helper how fast she is scrolling.
   ========================================================================== */
'use strict';

const COLORS = [['#ffe0e8', '#ffb3c6'], ['#fff0f4', '#ffc9d6'], ['#ffd1dc', '#ff8fab'], ['#fde2ff', '#f0b3dc'], ['#ffe7d9', '#ffb7a3']];
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];

let cv = null, ctx = null, W = 0, H = 0, DPR = 1, small = false;
let items = [], sprites = [], last = 0, vel = 0;

// drawn on the beat of the screen where the browser allows it, otherwise about 60 times a second
const nextFrame = self.requestAnimationFrame
  ? f => self.requestAnimationFrame(f)
  : f => setTimeout(() => f(performance.now()), 16);

function makeSprite([c1, c2]) {
  const s = 64;
  const c = new OffscreenCanvas(s, s);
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

function spawn(p, where) {
  p = p || {};
  p.x = rand(-20, W + 20);
  p.y = where === 'all' ? rand(-H, H) : where === 'bottom' ? rand(H + 20, H + 70) : rand(-80, -20);
  p.s = rand(11, 24) * (small ? .85 : 1);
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

function resize(w, h) {
  W = w;
  H = h;
  cv.width = Math.round(W * DPR);
  cv.height = Math.round(H * DPR);
}

function loop(t) {
  nextFrame(loop);
  const dt = Math.min(3, (t - (last || t)) / 16.67);
  last = t;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, cv.width, cv.height);
  const wind = Math.sin(t * .00023) * .4;
  const v = vel;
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

self.onmessage = e => {
  const m = e.data || {};
  if (m.type === 'start' && !cv) {
    cv = m.canvas;
    ctx = cv.getContext('2d');
    DPR = m.dpr || 1;
    small = !!m.small;
    sprites = COLORS.map(makeSprite);
    resize(m.w, m.h);
    items = Array.from({ length: small ? 18 : 30 }, () => spawn(null, 'all'));
    nextFrame(loop);
  } else if (m.type === 'size' && cv) {
    resize(m.w, m.h);
  } else if (m.type === 'vel') {
    vel = +m.v || 0;
  }
};
