/* ==========================================================================
   For You ♡ — our songs (and your voice)
   (No need to edit this file — choose your songs in js/config.js)
   ========================================================================== */
// waits for her code (see "later" in core.js), then sets everything up
window.Love.later(() => {
  'use strict';
  const L = window.Love;
  const { CFG, $, $$, rand, pick, clamp, esc, REDUCED, herName,
    placeholderFor, smartImg, resolveImg, thumbOf, cssUrl, toast, sfx } = L;

  /* ------------------------------------------------------------------ */
  /*  the floating music button                                          */
  /* ------------------------------------------------------------------ */
  const Mini = (() => {
    const el = $('#mini');
    const title = $('#miniTitle');
    let t = 0, shown = '';
    $('#miniBtn').addEventListener('click', () => Player.toggle());
    return {
      show() { if (Player.count) el.classList.add('is-shown'); },
      label(text) {
        title.textContent = text;
        el.classList.add('show-label');
        clearTimeout(t);
        t = setTimeout(() => el.classList.remove('show-label'), 4200);
      },
      nudge(on) {
        el.classList.toggle('is-nudge', on);
        if (on) this.label('tap here for our music ♫');
      },
      cover(url) {
        if (url === shown) return;
        shown = url;
        $('#miniCover').style.backgroundImage = url ? cssUrl(url) : '';
      }
    };
  })();

  /* ------------------------------------------------------------------ */
  /*  the sound on / off button                                          */
  /* ------------------------------------------------------------------ */
  (() => {
    const b = $('#sfxToggle');
    if (!window.SFX) { b.hidden = true; return; }
    const sync = () => {
      const on = window.SFX.enabled;
      b.classList.toggle('is-off', !on);
      b.setAttribute('aria-pressed', String(on));
      b.setAttribute('aria-label', on ? 'Sound effects on' : 'Sound effects off');
    };
    sync();
    b.addEventListener('click', () => {
      const on = window.SFX.toggle();
      sync();
      if (on) setTimeout(() => sfx('tap'), 40);
      toast(on ? 'little sounds on ♪' : 'little sounds off', 1800);
    });
  })();

  /* ------------------------------------------------------------------ */
  /*  our songs, each with its own cover photo                           */
  /*  · the songs for the envelope (chosen on the admin page: 1, 2, 3…)  */
  /*    play in full, one after the other, and go on while she scrolls   */
  /*  · a tap on a cover plays only the piece you chose, 30 seconds at   */
  /*    most. The envelope song pauses for it, and goes on from that     */
  /*    same second as soon as she leaves the covers                     */
  /* ------------------------------------------------------------------ */
  const Player = (() => {
    const main = $('#audio'), clip = $('#clip');    // for the envelope songs, and for the pieces among the covers
    let audio = main;                               // the one she hears
    const TRACKS = (CFG.songs || []).filter(s => s && s.src);
    const n = TRACKS.length;
    const status = TRACKS.map(() => 'unknown');
    const CUT = 30;
    const cuts = TRACKS.map(t => ({ at: Math.max(0, +t.clipStart || 0), len: clamp(+t.clipLen || CUT, 5, CUT) }));
    const isBox = t => /^(musicbox|built-?in)$/i.test(String(t.src).trim());
    // the cover added for that song (its small size when there is one); no cover = a pink one
    const covers = TRACKS.map(t => String(t.coverThumb || '').trim() || thumbOf(String(t.cover || '').trim()));
    const coverUrl = [];
    const ui = {
      stage: $('#cfStage'), track: $('#cfTrack'), dots: $('#cfDots'), notes: $('#musicNotes'), bg: $$('#musicBg canvas')
    };
    const VOLUME_OK = (() => {
      try { const a = document.createElement('audio'); a.volume = .5; return Math.abs(a.volume - .5) < .01; } catch (_) { return false; }
    })();
    let idx = 0, want = false, started = false, token = 0, shownToken = -1, playingNow = false;
    let whole = true, priming = false;              // whole = a song for the envelope, all of it
    let beginAt = 0, kept = -1;                     // kept = the envelope song (it may be waiting)
    let held = false;                               // she paused a piece with a tap on its cover
    let doneToken = -1, seeks = 0, noJump = false;
    let flowVisible = false;                        // the covers are on her screen

    const silent = a => !!window.MusicBox && window.MusicBox.isSilent(a.src);
    const silentNow = () => silent(audio);

    // the songs for the envelope, in the order you chose them: opening: 1, 2, 3…
    // (true is from before there was an order, and counts as 1)
    const turn = t => (t.opening === true ? 1 : +t.opening || 0);
    const order = TRACKS.map((t, i) => i).filter(i => turn(TRACKS[i]) > 0).sort((a, b) => turn(TRACKS[a]) - turn(TRACKS[b]) || a - b);
    // the one that comes after song i (or before it: dir = -1). After the last one the first one
    // plays again. None chosen (or none of them has a file) = the first song that has a file.
    function following(i, dir = 1) {
      const m = order.length, k = order.indexOf(i);
      for (let s = 1; s <= m; s++) {
        const j = order[(((k < 0 && dir < 0 ? 0 : k) + dir * s) % m + m) % m];
        if (status[j] !== 'missing') return j;
      }
      return Math.max(0, status.findIndex(s => s !== 'missing'));
    }
    const opening = () => following(-1);
    // from where to where a song of this length plays right now
    function span(d = audio.duration) {
      const known = d > 0 && isFinite(d);
      if (whole) return [0, known ? d : 0];
      const c = cuts[idx];
      if (!known) return [c.at, c.at + c.len];
      // the piece always fits inside the song (and if the file can't be jumped into, it starts at 0)
      const from = noJump ? 0 : Math.min(c.at, Math.max(0, d - c.len));
      return [from, Math.min(d, from + c.len)];
    }

    /* ---------- the coverflow ---------- */
    let items = [], cur = 0, target = 0, raf = 0, w = 240, bgW = 0, bgH = 0, dotK = -1, bounceT = 0;
    let dragging = false, moved = false, x0 = 0, c0 = 0, pid = null, tDown = 0, lastUp = 0;
    // per cover: how far it steps aside for its record (out, 0 to 1), and what was written last
    const spots = TRACKS.map(() => ({ out: 0, from: 0, to: 0, t: '', o: '', z: 0 }));

    function buildFlow() {
      ui.track.innerHTML = TRACKS.map((t, i) => `
        <button class="cf-item" type="button" data-i="${i}" aria-label="${esc('Play ' + (t.title || 'this song'))}">
          <span class="cf-vinyl" aria-hidden="true"><span class="cf-disc"><span class="cf-label"></span></span></span>
          <span class="cf-cover">
            <span class="cf-tape" aria-hidden="true"></span>
            <span class="cf-img"></span>
            <span class="cf-cap">${esc(t.title || 'Untitled')}</span>
            <span class="cf-miss">this song isn't added yet${/(^|\/)api\//.test(t.src) ? '' : '<br>' + esc(t.src)}</span>
          </span>
        </button>`).join('');
      items = $$('.cf-item', ui.track);
      items.forEach((it, i) => {
        const ph = placeholderFor(TRACKS[i].title || '♫', i + 2);
        let img;
        if (covers[i]) img = smartImg(covers[i], { alt: '', lazy: false, fallback: ph });
        else { img = new Image(); img.src = ph; img.alt = ''; }
        $('.cf-img', it).appendChild(img);
        img.addEventListener('load', () => {                  // its glow gets ready in a quiet moment
          if (i === idx) paintCover();
          else idle(() => glow(i));
        });
        const setUrl = u => {
          coverUrl[i] = u;
          $('.cf-label', it).style.backgroundImage = cssUrl(u);
          if (i === idx) paintCover();
        };
        if (covers[i]) resolveImg(covers[i]).then(u => setUrl(u || ph));
        else setUrl(ph);
      });
      ui.dots.innerHTML = TRACKS.map(() => '<i></i>').join('') + '<b></b>';
      measure();
      place();
    }

    function measure() {
      if (!items[0]) return;
      w = items[0].offsetWidth || w;
      bgW = ui.bg[0].parentNode.clientWidth || innerWidth;
      bgH = ui.bg[0].parentNode.clientHeight || innerHeight;
    }

    // where cover i is while the flow stands at c (0 = the first song), stepping aside for its record
    function pose(i, c, out) {
      const o = i - c, a = Math.abs(o), s = Math.sign(o);
      let x, z, r;
      if (a <= 1) { x = o * w * .78; r = -o * 48; z = -a * 170; }
      else { x = s * (w * .78 + (a - 1) * w * .34); r = -s * 48; z = -170 - (a - 1) * 90; }
      if (a < .5) x -= w * .17 * out * (1 - a * 2);
      return {
        transform: `translate(-50%,-50%) translate3d(${x.toFixed(1)}px,0,${z.toFixed(1)}px) rotateY(${r.toFixed(2)}deg)`,
        opacity: a > 2.5 ? Math.max(0, 1 - (a - 2.5) * 1.6).toFixed(3) : ''
      };
    }
    // every cover at its place (only what changed is written; the ones too far away to be seen
    // are hidden, unless a glide that began at c shows them on their way out)
    function place(c = cur) {
      items.forEach((it, i) => {
        const sp = spots[i], a = Math.abs(i - cur), p = pose(i, cur, sp.out);
        if (p.transform !== sp.t) it.style.transform = sp.t = p.transform;
        if (p.opacity !== sp.o) it.style.opacity = sp.o = p.opacity;
        const z = 100 - Math.round(a);
        if (z !== sp.z) it.style.zIndex = sp.z = z;
        it.classList.toggle('is-center', a < .5);
        it.classList.toggle('is-far', Math.min(a, Math.abs(i - c)) > 3.12);
      });
      const k = Math.round(clamp(cur, 0, n - 1));
      if (k !== dotK) {
        dotK = k;
        ui.dots.lastChild.style.transform = `translateX(${k * 15}px)`;             // (each dot is 7px, with 8px between them)
      }
    }

    // The covers glide on ready-made paths, worked out once at the start, so a glide keeps
    // running smoothly even while the next song loads. Each 1/60 second, 80% of the way that is
    // left stays (86% for the step aside), just like something that gently comes to rest.
    const left = (keep, t) => Math.pow(keep, t / 16.67);
    const need = (keep, way, near) => (Math.abs(way) > near ? Math.log(near / Math.abs(way)) / Math.log(keep) * 16.67 : 0);
    const TIMES = [0, 16, 33, 50, 75, 100, 135, 175, 225, 290, 370, 470, 600];
    let rides = [], rideFrom = 0;
    // stops in the middle of a glide, right where everything is now
    function stop() {
      if (!rides.length) return;
      const t = +rides[0].currentTime || 0;
      cur = target + (rideFrom - target) * left(.8, t);
      for (const sp of spots) sp.out = sp.to + (sp.from - sp.to) * left(.86, t);
      rides.forEach(a => a.cancel());
      rides = [];
    }
    function glide(to = target) {
      stop();
      const c = rideFrom = cur;
      let T = need(.8, c - to, .0015);
      spots.forEach((sp, i) => {
        sp.from = sp.out;
        sp.out = sp.to = playingNow && i === idx ? 1 : 0;
        T = Math.max(T, need(.86, sp.from - sp.to, .002));
      });
      cur = target = to;
      if (!T || !flowVisible || !items[0].animate) { place(); return; }
      place(c);
      const times = TIMES.filter(t => t < T - 8).concat(T);
      items.forEach((it, i) => {
        if (Math.min(Math.abs(i - c), Math.abs(i - to)) > 3.12) return;
        const sp = spots[i];
        const path = times.map(t => Object.assign({ offset: t / T },
          pose(i, to + (c - to) * left(.8, t), sp.to + (sp.from - sp.to) * left(.86, t))));
        if (path.every(p => p.transform === path[0].transform)) return;
        const fades = path.some(p => p.opacity);
        for (const p of path) { if (!fades) delete p.opacity; else p.opacity = p.opacity || '1'; }
        rides.push(it.animate(path, { duration: T }));
      });
      const first = rides[0];
      if (!first) { place(); return; }
      first.onfinish = () => {
        if (rides[0] !== first) return;
        rides.forEach(a => a.cancel());
        rides = [];
        place();
      };
    }
    // while her finger holds the covers they follow it, one step per picture
    const follow = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; if (dragging) place(); }); };
    function goTo(k) { glide(clamp(k, 0, n - 1)); }

    // tap = she tapped that cover (otherwise she swiped to it)
    function choose(k, tap) {
      k = clamp(k, 0, n - 1);
      clearTimeout(bounceT);
      if (status[k] === 'missing') {
        toast("This song isn't here yet ♫");
        goTo(k);
        bounceT = setTimeout(() => goTo(idx), 700);
        return;
      }
      goTo(k);
      if (k === idx && started && !silentNow() && !(tap && whole)) {          // the same song: it just goes on
        if (audio.paused) { want = true; go(); }
        return;
      }
      started = true;
      load(k, true);
    }

    function again() { stop(); cur = target; measure(); place(); }           // the screen has a new size

    function bindFlow() {
      const st = ui.stage;
      st.addEventListener('pointerdown', e => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        dragging = true;
        moved = false;
        if (rides.length) { stop(); place(); }
        x0 = e.clientX;
        c0 = cur;
        pid = e.pointerId;
        tDown = performance.now();
      });
      st.addEventListener('pointermove', e => {
        if (!dragging || e.pointerId !== pid) return;
        const dx = e.clientX - x0;
        if (!moved && Math.abs(dx) > 8) {
          moved = true;
          try { st.setPointerCapture(pid); } catch (_) { /* fine */ }
          st.classList.add('is-dragging');
        }
        if (moved) { cur = clamp(c0 - dx / (w * .78), -.45, n - .55); follow(); }
      });
      st.addEventListener('pointerup', e => {
        if (!dragging || e.pointerId !== pid) return;
        dragging = false;
        st.classList.remove('is-dragging');
        if (!moved) { glide(); return; }                      // (only a tap: a glide it stopped goes on)
        lastUp = performance.now();
        const dx = e.clientX - x0;
        let k = Math.round(cur);
        if (performance.now() - tDown < 300 && Math.abs(dx) > 30 && k === Math.round(c0)) k += dx < 0 ? 1 : -1;
        choose(k);
      });
      st.addEventListener('pointercancel', () => {
        if (!dragging) return;
        dragging = false;
        st.classList.remove('is-dragging');
        if (moved) goTo(Math.round(cur));
        else glide();
      });
      st.addEventListener('click', e => {
        if (performance.now() - lastUp < 120) return;
        const it = e.target.closest('.cf-item');
        if (!it) return;
        const i = +it.dataset.i;
        if (i === idx && started && !whole && status[i] !== 'missing') toggle(true);     // its piece: pause, or go on
        else choose(i, true);
      });
      st.addEventListener('keydown', e => {
        if (e.key === 'ArrowRight') { e.preventDefault(); choose(Math.round(target) + 1); }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); choose(Math.round(target) - 1); }
      });
      addEventListener('resize', again);
    }

    /* ---------- the glow of the cover behind everything ---------- */
    // It is a tiny copy of the cover, made soft once and then stretched over the whole part.
    // (A real blur has to be worked out again for every picture of the cross-fade, and that is
    // the kind of work that makes a phone stutter.)
    const idle = f => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 4000 }) : setTimeout(f, 400));
    const PLAIN = { willReadFrequently: true };       // (so small: no need to bother the graphics chip)
    const glows = [];
    function glow(i) {
      if (glows[i]) return glows[i];
      const img = $('.cf-img img', items[i]);
      if (!img || !img.complete || !img.naturalWidth) return null;
      const ar = img.naturalWidth / img.naturalHeight;
      const wide = Math.max(bgW, bgH * ar) * 1.24;                      // how wide the cover lies back there
      const cw = clamp(Math.round(wide * 3 / 44), 24, 220), ch = clamp(Math.round(cw / ar), 16, 260);
      const sheet = () => { const c = document.createElement('canvas'); c.width = cw; c.height = ch; return c; };
      const a = sheet(), b = sheet(), A = a.getContext('2d', PLAIN), B = b.getContext('2d', PLAIN);
      A.imageSmoothingQuality = 'high';
      try { A.drawImage(img, 0, 0, cw, ch); } catch (_) { return null; }
      // soft sideways, then soft up and down: many faint copies, each a little further away
      const smear = (to, pic, dx, dy) => {
        let sum = 0;
        for (let k = 0; k <= 8; k++) {
          for (const s of k ? [-k, k] : [0]) {
            const g = Math.exp(-(k * k) / 18);
            sum += g;
            to.globalAlpha = g / sum;
            to.drawImage(pic, s * dx, s * dy);
          }
        }
        to.globalAlpha = 1;
      };
      smear(B, a, 1, 0);
      smear(A, b, 0, 1);
      try {                                                             // a little more colour
        const d = A.getImageData(0, 0, cw, ch), p = d.data;
        for (let q = 0; q < p.length; q += 4) {
          const l = p[q] * .213 + p[q + 1] * .715 + p[q + 2] * .072;
          for (let e = 0; e < 3; e++) p[q + e] = l + (p[q + e] - l) * 1.35;
        }
        A.putImageData(d, 0, 0);
      } catch (_) { /* a picture from another website: it keeps its own colours */ }
      return (glows[i] = a);
    }
    let bgOn = 0, bgUrl = '';
    function paintCover() {
      const u = coverUrl[idx];
      if (!u) return;
      Mini.cover(u);
      if (u === bgUrl || !ui.bg.length) return;
      const g = glow(idx);
      if (!g) return;                                                   // (its picture calls again as soon as it is here)
      bgUrl = u;
      bgOn = 1 - bgOn;
      const cv = ui.bg[bgOn];
      cv.width = g.width;
      cv.height = g.height;
      cv.getContext('2d', PLAIN).drawImage(g, 0, 0);
      cv.classList.add('is-on');
      ui.bg[1 - bgOn].classList.remove('is-on');
    }

    function render() {
      items.forEach((it, i) => it.classList.toggle('is-missing', status[i] === 'missing'));
    }

    function showSong() {
      const t = TRACKS[idx];
      items.forEach((it, i) => {
        it.classList.toggle('is-current', i === idx);
        it.classList.toggle('is-playing', playingNow && i === idx);
      });
      paintCover();
      render();
      if ('mediaSession' in navigator && window.MediaMetadata) {
        try {
          const meta = { title: t.title || 'Our song', artist: t.artist || '', album: `for ${herName} ♡` };
          // lock-screen artwork only works when the site is online (http/https)
          if (coverUrl[idx] && !/^data:/.test(coverUrl[idx]) && /^https?:$/.test(location.protocol)) meta.artwork = [{ src: new URL(coverUrl[idx], location.href).href }];
          navigator.mediaSession.metadata = new MediaMetadata(meta);
        } catch (_) { /* not supported */ }
      }
    }

    function setPlaying(on) {
      playingNow = on;
      document.body.classList.toggle('is-playing', on);
      items.forEach((it, i) => it.classList.toggle('is-playing', on && i === idx));
      if (on) items[idx].classList.add('is-spun');              // (only a record that has played needs to be able to turn)
      $('#miniBtn').setAttribute('aria-label', on ? 'Pause music' : 'Play music');
      if (on) Mini.nudge(false);
      if ('mediaSession' in navigator) {
        try { navigator.mediaSession.playbackState = on ? 'playing' : 'paused'; } catch (_) { /* fine */ }
      }
      if (!dragging) glide();
    }

    function go() {
      if (ducked && !VOLUME_OK) { pausedByDuck = true; return; }          // your voice is talking; the song waits
      const a = audio, p = a.play();
      if (p && p.catch) {
        p.catch(err => {
          if (a === audio && err && err.name === 'NotAllowedError') {
            want = false;
            keepListening(false);
            setPlaying(false);
            Mini.nudge(true);
          }
        });
      }
    }

    const playable = () => status.filter(s => s !== 'missing').length;
    function moveTo(t) { try { audio.currentTime = t; } catch (_) { /* not loaded yet: see loadedmetadata */ } }
    function setSrc(url) {
      // the same song again: no need to load it twice (and if it's at the right place already, it just goes on)
      if (audio.getAttribute('src') === url && !audio.error) {
        const to = whole ? beginAt : span()[0];
        if (audio.readyState > 0 && Math.abs(audio.currentTime - to) > .05) moveTo(to);
      } else audio.src = url;
    }

    // the song that has to wait gets quiet quickly, and then it waits right there
    let restT = 0;
    function rest(a) {
      clearInterval(restT);
      if (!VOLUME_OK || a.paused) { a.pause(); return; }
      const from = a.volume, t0 = performance.now();
      restT = setInterval(() => {
        const k = 1 - (performance.now() - t0) / 300;
        if (a !== audio && k > 0) { a.volume = from * k; return; }
        clearInterval(restT);
        if (a !== audio) a.pause();                      // (otherwise it's the one she hears again already)
      }, 30);
    }

    // full = all of the song (from "at") for the envelope, otherwise only its piece
    function load(i, play, full = false, at = 0) {
      if (!n) return;
      const player = full ? main : clip;
      if (player !== audio) { rest(audio); audio = player; }
      idx = ((i % n) + n) % n;
      if (full) kept = idx;
      const t = TRACKS[idx];
      const my = ++token;
      want = play;
      held = false;
      whole = full;
      beginAt = full ? at : 0;
      seeks = 0;
      noJump = false;
      audio.loop = full && following(idx) === idx;       // the only one plays again and again
      soften(full ? (at > 1 ? 900 : 0) : 500);
      if (play) keepListening(true);
      goTo(idx);
      showSong();
      if (isBox(t)) {
        const ready = window.MusicBox && window.MusicBox.readyUrl();
        if (ready) {
          setSrc(ready);
          if (play) go();
        } else if (window.MusicBox) {
          if (play) { audio.src = window.MusicBox.silentUrl(); go(); }   // wakes up audio on phones while the music box warms up
          window.MusicBox.getUrl().then(url => {
            if (my !== token) return;
            setSrc(url);
            if (want) go();
          }).catch(() => { if (my === token) gone(); });
        } else gone();
      } else {
        setSrc(t.src);
        if (play) go();
      }
    }

    // this song has no file: try another one
    function gone() {
      status[idx] = 'missing';
      render();
      const full = whole;
      if (full) {
        const o = following(idx);
        if (status[o] !== 'missing') { load(o, want, true); return; }
      }
      for (let k = 1; k < n; k++) {
        const j = (idx + k) % n;
        if (status[j] !== 'missing') { load(j, want, full); return; }
      }
      want = false;
      setPlaying(false);
      if (!priming) toast('No songs here yet ♫');
    }

    function step(dir, auto) {
      if (!n) return;
      const playing = auto || want || !audio.paused;
      for (let k = 1; k <= n; k++) {
        const j = (((idx + dir * k) % n) + n) % n;
        if (status[j] !== 'missing') { load(j, playing, whole && playable() < 2); return; }
      }
    }

    // next or back on her lock screen or her earphones: along the envelope's songs while they
    // play, and otherwise from piece to piece
    function skip(dir) {
      const j = following(idx, dir);
      if (whole && started && j !== idx) load(j, want || !audio.paused, true);
      else step(dir);
    }

    // the envelope song goes on, right from where it paused
    function home(play) {
      const ok = kept >= 0 && status[kept] !== 'missing' && !main.ended;
      load(ok ? kept : following(kept), play, true, ok && !silent(main) ? main.currentTime : 0);
    }
    // a piece has ended: the next song's piece while she's here with the covers
    function pieceDone() {
      if (doneToken === token) return;
      doneToken = token;
      if (flowVisible && playable() > 1) step(1, true);
      else home(true);
    }

    // the next of the envelope's songs gets ready while this one plays its last seconds,
    // so it can start right away
    let ahead = null;
    function getAhead() {
      if (!whole || !(audio.duration - audio.currentTime < 20)) return;
      const j = following(idx);
      if (j === idx || (ahead && ahead.j === j) || isBox(TRACKS[j])) return;
      letGo();
      const a = new Audio();
      a.preload = 'auto';
      a.muted = true;
      a.src = TRACKS[j].src;
      ahead = { j, a, by: token };
    }
    function letGo() {
      if (!ahead) return;
      ahead.a.removeAttribute('src');
      ahead.a.load();
      ahead = null;
    }

    // her "Yes" is the tap that lets phones play music: the first envelope song gets ready
    // then, without a sound, and waits at its beginning until the padlock opens
    function prime() {
      if (started || priming || !n) return;
      priming = true;
      load(opening(), false, true);
      audio.muted = true;
      if (!audio.getAttribute('src') && window.MusicBox) audio.src = window.MusicBox.silentUrl();
      const p = audio.play();
      if (p && p.then) p.then(() => { if (priming) { audio.pause(); if (!silentNow()) moveTo(0); } }, () => { /* start() tries again */ });
      if (!window.MusicBox) return;               // the covers' player needs that same tap (a moment of silence)
      clip.src = window.MusicBox.silentUrl();
      const q = clip.play();
      if (q && q.catch) q.catch(() => { /* then her tap on a cover does it */ });
    }
    function start() {
      if (started || !n) return;
      started = true;
      const ready = priming && status[idx] !== 'missing';
      priming = false;
      audio.muted = false;
      if (!ready) { load(opening(), true, true); return; }
      want = true;
      if (silentNow()) return;             // the music box is still warming up, and then starts by itself
      moveTo(0);
      go();
    }

    // cover = with a tap on its cover: then only that piece stops, and the envelope song still
    // goes on when she leaves. With the music button everything is quiet until she wants it back.
    function toggle(cover) {
      if (!n) return;
      if (!started) { start(); return; }
      if (audio.paused) {
        want = true;
        held = pausedByDuck = false;
        if (!audio.getAttribute('src') || silentNow()) load(idx, true, whole, beginAt);
        else go();
      } else {
        want = false;
        held = !!cover;
        audio.pause();
      }
    }

    /* ---------- how loud: softer while your voice note plays, and every piece fades in and out ---------- */
    let ducked = false, pausedByDuck = false, vol = 1, volRaf = 0, piece = 1, rise = 0, roseAt = 0, watch = 0;
    function loud() {
      if (!VOLUME_OK) return;
      try { audio.volume = clamp(vol * piece, 0, 1); } catch (_) { /* fine */ }
    }
    function soften(ms) {
      rise = ms;
      roseAt = 0;
      piece = ms ? 0 : 1;
      loud();
    }
    function listen() {
      if (audio.paused || priming || silentNow()) return;
      const now = performance.now();
      if (!roseAt) {
        if (audio.readyState < 3) return;                                    // (still loading)
        roseAt = now;
      }
      let k = rise ? clamp((now - roseAt) / rise, 0, 1) : 1;
      if (!whole) {
        const [from, to] = span();
        const at = audio.currentTime;
        // (some phones forget to jump to the start of the piece the first time)
        if (at < from - .6) {
          if (++seeks > 4) noJump = true;
          else moveTo(from);
          return;
        }
        k = Math.min(k, clamp((to - at) / 1.7, 0, 1));
        if (to - at <= .06) { pieceDone(); return; }
      }
      if (k !== piece) { piece = k; loud(); }
      if (whole && k === 1) { clearInterval(watch); watch = 0; }             // nothing left to watch
    }
    function keepListening(on) {
      clearInterval(watch);
      watch = on ? setInterval(listen, 80) : 0;
    }
    function fadeTo(v) {
      cancelAnimationFrame(volRaf);
      const from = vol, t0 = performance.now();
      const stepV = t => {
        const k = Math.min(1, (t - t0) / 450);
        vol = from + (v - from) * k;
        loud();
        if (k < 1) volRaf = requestAnimationFrame(stepV);
      };
      volRaf = requestAnimationFrame(stepV);
    }
    function duck(on) {
      if (on === ducked) return;
      ducked = on;
      if (VOLUME_OK) { fadeTo(on ? .2 : 1); return; }
      if (on) {
        if (!audio.paused) { pausedByDuck = true; audio.pause(); }
      } else if (pausedByDuck) {
        pausedByDuck = false;
        if (want) go();
      }
    }

    /* ---------- what the two players tell (only the one she hears counts) ---------- */
    const when = (what, f) => [main, clip].forEach(a => a.addEventListener(what, () => { if (a === audio) f(); }));
    when('play', () => {
      if (priming) return;
      setPlaying(true);
      if (!silentNow() && shownToken !== token) {
        shownToken = token;
        const t = TRACKS[idx];
        Mini.label(`${t.title || 'Our song'}${t.artist ? ' · ' + t.artist : ''}`);
      }
    });
    when('playing', () => {
      if (priming) return;
      if (ahead && ahead.by !== token) letGo();                 // that song plays now
      keepListening(true);
    });
    when('pause', () => {
      if (!audio.paused) return;                                // (it goes on already)
      keepListening(false);
      if (audio.ended && want && !priming) return;              // the next song starts right now: nothing stops
      if (!priming && !silentNow()) setPlaying(false);
    });
    when('ended', () => {
      if (priming || silentNow() || !audio.ended) return;
      if (!whole) { pieceDone(); return; }
      const j = following(idx);                                 // 1 → 2 → 3 → … → 1
      if (j === idx) { moveTo(0); go(); }
      else load(j, true, true);
    });
    when('timeupdate', () => {
      if (whole && started && !priming) getAhead();
      if (watch) listen();                       // (timers slow down when she looks at another tab)
    });
    when('loadedmetadata', () => {
      if (silentNow()) return;
      status[idx] = 'ok';
      const from = whole ? beginAt : span()[0];
      if (from > .05) moveTo(from);
      render();
    });
    when('error', () => {
      if (silentNow() || !audio.getAttribute('src')) return;
      gone();
    });

    if ('mediaSession' in navigator) {
      try {
        navigator.mediaSession.setActionHandler('play', () => { want = true; go(); });
        navigator.mediaSession.setActionHandler('pause', () => { want = false; audio.pause(); });
        navigator.mediaSession.setActionHandler('nexttrack', () => skip(1));
        navigator.mediaSession.setActionHandler('previoustrack', () => skip(-1));
      } catch (_) { /* fine */ }
    }

    /* ---------- she's here with the covers, or she leaves them ---------- */
    function watchCovers() {
      const MOST = .35;                          // (with less of them on her screen, she has left)
      let here = false;
      new IntersectionObserver(es => {
        const e = es[es.length - 1], was = here;
        flowVisible = e.isIntersecting;
        here = flowVisible && e.intersectionRatio >= MOST;
        if (!here && (was || !flowVisible) && started && !whole) home(want || held);
      }, { threshold: [0, MOST] }).observe(ui.stage);
    }

    /* ---------- little notes floating up ---------- */
    function startNotes() {
      // little notes float up one after the other, round and round, while a song plays
      if (REDUCED) return;
      const N = 10, EACH = .65;
      ui.notes.innerHTML = Array.from({ length: N }, (_, i) =>
        `<span class="m-note" style="left:${rand(42, 74).toFixed(0)}%;color:${['#ffd1dc', '#ff8fab', '#ffe2a6', '#ffffff'][i % 4]};` +
        `--dx:${rand(-70, 70).toFixed(0)}px;--r:${rand(-35, 35).toFixed(0)}deg;--all:${(N * EACH).toFixed(2)}s;--dl:${(-i * EACH).toFixed(2)}s">` +
        `${pick(['♪', '♫', '♩', '♬', '♡'])}</span>`).join('');
    }

    // before anything plays, the first envelope song sits in the middle
    function center() {
      idx = opening();
      stop();
      target = cur = idx;
      place();
      showSong();
    }

    // find out which song files really exist
    function preflight() {
      TRACKS.forEach((t, i) => {
        if (isBox(t)) { status[i] = window.MusicBox ? 'ok' : 'missing'; return; }
        const a = new Audio();
        a.preload = 'metadata';
        a.addEventListener('loadedmetadata', () => {
          status[i] = 'ok';
          render();
          a.removeAttribute('src');
          a.load();
        }, { once: true });
        a.addEventListener('error', () => {
          if (status[i] === 'ok') return;
          status[i] = 'missing';
          render();
          if (i === idx && !started && !priming) center();
        }, { once: true });
        a.src = t.src;
      });
      render();
    }

    function init() {
      if (!n) { $('#music').hidden = true; return; }
      idx = opening();
      cur = target = idx;
      buildFlow();
      bindFlow();
      watchCovers();
      startNotes();
      showSong();
      preflight();
      if (TRACKS.some(isBox) && window.MusicBox) {
        const warm = () => window.MusicBox.getUrl().catch(() => { /* no web audio here */ });
        if (window.requestIdleCallback) requestIdleCallback(warm, { timeout: 2500 });
        else setTimeout(warm, 1200);
      }
    }

    return { init, prime, start, toggle, duck, refresh: again, get count() { return n; } };
  })();

  /* ------------------------------------------------------------------ */
  /*  your voice notes (the letter read out loud, a little "I love you") */
  /* ------------------------------------------------------------------ */
  const Voice = (() => {
    const v = $('#voice');
    let btn = null;
    const set = on => { if (btn) btn.classList.toggle('is-playing', on); };
    const done = () => { set(false); Player.duck(false); };
    v.addEventListener('playing', () => { set(true); Player.duck(true); });
    v.addEventListener('pause', done);
    v.addEventListener('ended', done);
    v.addEventListener('error', () => {
      done();
      if (v.getAttribute('src')) toast(`I couldn't find "${v.dataset.src}" ♡`);
    });
    function play(src, b, restart) {
      if (!src) return;
      if (btn !== b) { set(false); btn = b; }
      if (v.dataset.src !== src) { v.dataset.src = src; v.src = src; }
      else if (restart) { try { v.currentTime = 0; } catch (_) { /* fine */ } }
      const p = v.play();
      if (p && p.catch) p.catch(() => {});
    }
    function toggle(src, b) {
      if (btn === b && !v.paused) v.pause();
      else play(src, b, false);
    }
    return { play, toggle };
  })();

  const letterVoice = String((CFG.letter || {}).voice || '').trim();
  if (letterVoice) {
    $('#letterVoiceWrap').hidden = false;
    $('#letterVoice').addEventListener('click', e => Voice.toggle(letterVoice, e.currentTarget));
  }

  Object.assign(L, { Mini, Player, Voice });
});
