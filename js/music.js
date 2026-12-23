/* ==========================================================================
   For You ♡ — our songs (and your voice)
   (No need to edit this file — choose your songs in js/config.js)
   ========================================================================== */
// waits for her code (see "later" in core.js), then sets everything up
window.Love.later(() => {
  'use strict';
  const L = window.Love;
  const { CFG, $, $$, rand, pick, clamp, esc, fmtTime, REDUCED, small, herName,
    placeholderFor, smartImg, resolveImg, thumbOf, cssUrl, toast, sfx } = L;

  /* ------------------------------------------------------------------ */
  /*  the floating music button                                          */
  /* ------------------------------------------------------------------ */
  const Mini = (() => {
    const el = $('#mini');
    const title = $('#miniTitle');
    let t = 0;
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
      cover(url) { $('#miniCover').style.backgroundImage = url ? cssUrl(url) : ''; }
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
  /*  · the song for the envelope (chosen on the admin page) plays in    */
  /*    full, and goes on while she scrolls                              */
  /*  · here among the covers, each song plays only the piece you chose, */
  /*    30 seconds at most                                               */
  /* ------------------------------------------------------------------ */
  const Player = (() => {
    const audio = $('#audio');
    const TRACKS = (CFG.songs || []).filter(s => s && s.src);
    const n = TRACKS.length;
    const status = TRACKS.map(() => 'unknown');
    const durs = TRACKS.map(() => 0);
    const CUT = 30;
    const cuts = TRACKS.map(t => ({ at: Math.max(0, +t.clipStart || 0), len: clamp(+t.clipLen || CUT, 5, CUT) }));
    const isBox = t => /^(musicbox|built-?in)$/i.test(String(t.src).trim());
    // the cover added for that song (its small size when there is one); no cover = a pink one
    const covers = TRACKS.map(t => String(t.coverThumb || '').trim() || thumbOf(String(t.cover || '').trim()));
    const coverUrl = [];
    const ui = {
      title: $('#trackTitle'), artist: $('#trackArtist'), note: $('#trackNote'), lyric: $('#trackLyric'),
      seek: $('#seek'), cur: $('#tCur'), dur: $('#tDur'), viz: $('#viz'), notes: $('#musicNotes'),
      stage: $('#cfStage'), track: $('#cfTrack'), dots: $('#cfDots'), bg: $$('#musicBg i')
    };
    const VOLUME_OK = (() => {
      try { const a = document.createElement('audio'); a.volume = .5; return Math.abs(a.volume - .5) < .01; } catch (_) { return false; }
    })();
    let idx = 0, want = false, started = false, seeking = false, token = 0, shownToken = -1, playingNow = false;
    let whole = true, priming = false;              // whole = the envelope song, all of it
    let beginAt = 0, keptAt = 0, doneToken = -1, seeks = 0, noJump = false;

    const silentNow = () => !!window.MusicBox && window.MusicBox.isSilent(audio.src);

    // the song for the envelope: the one you chose, or else the first one that has a file
    function opening() {
      let i = TRACKS.findIndex((t, k) => t.opening === true && status[k] !== 'missing');
      if (i < 0) i = status.findIndex(s => s !== 'missing');
      return Math.max(0, i);
    }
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
    const lengthNow = d => { const [a, b] = span(d); return b - a; };

    /* ---------- the coverflow ---------- */
    let items = [], cur = 0, target = 0, shift = 0, raf = 0, last = 0, w = 240, dotK = -1, bounceT = 0;
    let dragging = false, moved = false, x0 = 0, c0 = 0, pid = null, tDown = 0, lastUp = 0;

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
        const setUrl = u => {
          coverUrl[i] = u;
          $('.cf-label', it).style.backgroundImage = cssUrl(u);
          if (i === idx) paintCover();
        };
        if (covers[i]) resolveImg(covers[i]).then(u => setUrl(u || ph));
        else setUrl(ph);
      });
      ui.dots.innerHTML = TRACKS.map(() => '<i></i>').join('');
      measure();
      place();
    }

    function measure() { if (items[0]) w = items[0].offsetWidth || w; }

    function place() {
      items.forEach((it, i) => {
        const o = i - cur;
        const a = Math.abs(o), s = Math.sign(o);
        let x, z, r;
        if (a <= 1) { x = o * w * .78; r = -o * 48; z = -a * 170; }
        else { x = s * (w * .78 + (a - 1) * w * .34); r = -s * 48; z = -170 - (a - 1) * 90; }
        if (i === idx && a < .5) x -= w * .17 * shift * (1 - a * 2);
        it.style.transform = `translate(-50%,-50%) translate3d(${x.toFixed(1)}px,0,${z.toFixed(1)}px) rotateY(${r.toFixed(2)}deg)`;
        it.style.opacity = a > 2.5 ? Math.max(0, 1 - (a - 2.5) * 1.6).toFixed(3) : '';
        it.style.zIndex = String(100 - Math.round(a * 10));
        it.classList.toggle('is-center', a < .5);
      });
      const k = Math.round(clamp(cur, 0, n - 1));
      if (k !== dotK) {
        dotK = k;
        Array.from(ui.dots.children).forEach((d, i) => d.classList.toggle('is-on', i === k));
      }
    }

    function tick(t) {
      raf = 0;
      const dt = Math.min(3, (t - (last || t)) / 16.67) || 1;
      last = t;
      if (!dragging) {
        cur += (target - cur) * (1 - Math.pow(.8, dt));
        if (Math.abs(target - cur) < .0015) cur = target;
      }
      const st = playingNow ? 1 : 0;
      shift += (st - shift) * (1 - Math.pow(.86, dt));
      if (Math.abs(st - shift) < .002) shift = st;
      place();
      if (dragging || cur !== target || shift !== st) raf = requestAnimationFrame(tick);
      else last = 0;
    }
    const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
    function goTo(k) { target = clamp(k, 0, n - 1); kick(); }

    function choose(k) {
      k = clamp(k, 0, n - 1);
      clearTimeout(bounceT);
      if (status[k] === 'missing') {
        toast("This song isn't here yet ♫");
        goTo(k);
        bounceT = setTimeout(() => goTo(idx), 700);
        return;
      }
      goTo(k);
      if (k === idx && started && !silentNow()) {          // the same song: it just goes on
        if (audio.paused) { want = true; go(); }
        return;
      }
      started = true;
      load(k, true, playable() < 2);
    }

    function bindFlow() {
      const st = ui.stage;
      st.addEventListener('pointerdown', e => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        dragging = true;
        moved = false;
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
        if (moved) { cur = clamp(c0 - dx / (w * .78), -.45, n - .55); kick(); }
      });
      st.addEventListener('pointerup', e => {
        if (!dragging || e.pointerId !== pid) return;
        dragging = false;
        st.classList.remove('is-dragging');
        if (!moved) return;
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
        goTo(Math.round(cur));
      });
      st.addEventListener('click', e => {
        if (performance.now() - lastUp < 120) return;
        const it = e.target.closest('.cf-item');
        if (!it) return;
        const i = +it.dataset.i;
        if (i === idx && started && status[i] !== 'missing') toggle();
        else choose(i);
      });
      st.addEventListener('keydown', e => {
        if (e.key === 'ArrowRight') { e.preventDefault(); choose(Math.round(target) + 1); }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); choose(Math.round(target) - 1); }
      });
      addEventListener('resize', () => { measure(); kick(); });
    }

    /* ---------- the glow of the photo behind everything ---------- */
    let bgOn = 0, bgUrl = '';
    function paintCover() {
      const u = coverUrl[idx];
      if (!u) return;
      Mini.cover(u);
      if (u === bgUrl || !ui.bg.length) return;
      bgUrl = u;
      bgOn = 1 - bgOn;
      ui.bg[bgOn].style.backgroundImage = cssUrl(u);
      ui.bg[bgOn].classList.add('is-on');
      ui.bg[1 - bgOn].classList.remove('is-on');
    }

    function render() {
      items.forEach((it, i) => it.classList.toggle('is-missing', status[i] === 'missing'));
    }

    function showInfo() {
      const t = TRACKS[idx];
      ui.title.textContent = t.title || 'Untitled';
      ui.artist.textContent = t.artist || '';
      ui.note.textContent = t.note || '';
      const ly = String(t.lyric || '').trim();
      ui.lyric.hidden = !ly;
      ui.lyric.textContent = ly ? `“${ly}”` : '';
      ui.seek.value = 0;
      ui.seek.style.setProperty('--p', '0%');
      ui.cur.textContent = '0:00';
      ui.dur.textContent = durs[idx] ? fmtTime(lengthNow(durs[idx])) : '0:00';
      items.forEach((it, i) => {
        it.classList.toggle('is-current', i === idx);
        it.classList.toggle('is-playing', playingNow && i === idx);
      });
      paintCover();
      render();
      if (!REDUCED) {
        [ui.title, ui.artist, ui.note].forEach((el, k) => el.animate(
          [{ opacity: 0, transform: 'translateY(10px)', filter: 'blur(4px)' }, { opacity: 1, transform: 'none', filter: 'blur(0)' }],
          { duration: 600, delay: k * 70, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards' }));
      }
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
      $('#btnPlay').setAttribute('aria-label', on ? 'Pause' : 'Play');
      $('#miniBtn').setAttribute('aria-label', on ? 'Pause music' : 'Play music');
      if (on) Mini.nudge(false);
      if ('mediaSession' in navigator) {
        try { navigator.mediaSession.playbackState = on ? 'playing' : 'paused'; } catch (_) { /* fine */ }
      }
      kick();
    }

    function go() {
      if (ducked && !VOLUME_OK) return;          // your voice is talking; the song waits
      const p = audio.play();
      if (p && p.catch) {
        p.catch(err => {
          if (err && err.name === 'NotAllowedError') {
            want = false;
            setPlaying(false);
            Mini.nudge(true);
          }
        });
      }
    }

    const playable = () => status.filter(s => s !== 'missing').length;
    function moveTo(t) { try { audio.currentTime = t; } catch (_) { /* not loaded yet: see loadedmetadata */ } }
    function setSrc(url) {
      // the same song again (its piece, or all of it): no need to load it twice
      if (audio.getAttribute('src') === url && !audio.error) { if (audio.readyState > 0) moveTo(whole ? beginAt : span()[0]); }
      else audio.src = url;
    }

    // full = all of the song (from "at"), otherwise only its piece
    function load(i, play, full = false, at = 0) {
      if (!n) return;
      if (whole && started && !silentNow()) keptAt = audio.currentTime || 0;       // the envelope song waits right there
      idx = ((i % n) + n) % n;
      const t = TRACKS[idx];
      const my = ++token;
      want = play;
      whole = full;
      beginAt = full ? at : 0;
      seeks = 0;
      noJump = false;
      audio.loop = full;
      soften(full ? (at > 1 ? 1600 : 0) : 700);
      goTo(idx);
      showInfo();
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
        const o = opening();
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
        if (status[j] !== 'missing') { load(j, playing, playable() < 2); return; }
      }
    }

    // a piece has ended: the next song's piece while she's here with the covers, and anywhere
    // else the envelope song comes back, from where it stopped
    function pieceDone() {
      if (doneToken === token) return;
      doneToken = token;
      if (flowVisible && playable() > 1) step(1, true);
      else load(opening(), true, true, keptAt);
    }

    function progress() {
      if (seeking || priming || silentNow()) return;
      const [from, to] = span();
      const len = to - from, at = Math.max(0, audio.currentTime - from);
      const p = len > 0 ? Math.min(1, at / len) : 0;
      ui.seek.value = Math.round(p * 1000);
      ui.seek.style.setProperty('--p', (p * 100).toFixed(2) + '%');
      ui.cur.textContent = fmtTime(len > 0 ? Math.min(at, len) : at);
      if (len > 0) ui.dur.textContent = fmtTime(len);
    }

    // her "Yes" is the tap that lets phones play music: the envelope song gets ready then,
    // without a sound, and waits at its beginning until the padlock opens
    function prime() {
      if (started || priming || !n) return;
      priming = true;
      load(opening(), false, true);
      audio.muted = true;
      if (!audio.getAttribute('src') && window.MusicBox) audio.src = window.MusicBox.silentUrl();
      const p = audio.play();
      if (p && p.then) p.then(() => { if (priming) { audio.pause(); if (!silentNow()) moveTo(0); } }, () => { /* start() tries again */ });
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

    function toggle() {
      if (!n) return;
      if (!started) { start(); return; }
      if (audio.paused) {
        want = true;
        pausedByDuck = false;
        if (!audio.getAttribute('src') || silentNow()) load(idx, true, whole, beginAt);
        else go();
      } else {
        want = false;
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
      if (audio.paused || priming || seeking || silentNow()) return;
      const now = performance.now();
      if (!roseAt) roseAt = now;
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

    /* ---------- audio events ---------- */
    audio.addEventListener('play', () => {
      if (priming) return;
      setPlaying(true);
      if (!silentNow() && shownToken !== token) {
        shownToken = token;
        const t = TRACKS[idx];
        Mini.label(`${t.title || 'Our song'}${t.artist ? ' · ' + t.artist : ''}`);
      }
    });
    audio.addEventListener('playing', () => { if (!priming) keepListening(true); });
    audio.addEventListener('pause', () => {
      keepListening(false);
      if (!priming && !silentNow()) setPlaying(false);
    });
    audio.addEventListener('ended', () => {
      if (priming || silentNow() || !audio.ended) return;
      if (whole) { moveTo(0); go(); }
      else pieceDone();
    });
    audio.addEventListener('timeupdate', () => {
      progress();
      if (watch) listen();                       // (timers slow down when she looks at another tab)
    });
    audio.addEventListener('loadedmetadata', () => {
      if (silentNow()) return;
      status[idx] = 'ok';
      durs[idx] = audio.duration;
      const from = whole ? beginAt : span()[0];
      if (from > .05) moveTo(from);
      render();
      progress();
    });
    audio.addEventListener('error', () => {
      if (silentNow() || !audio.getAttribute('src')) return;
      gone();
    });

    /* ---------- controls ---------- */
    $('#btnPlay').addEventListener('click', toggle);
    $('#btnNext').addEventListener('click', () => { started = true; step(1); });
    $('#btnPrev').addEventListener('click', () => {
      started = true;
      const from = span()[0];
      if (audio.currentTime - from > 3) { moveTo(from); return; }
      step(-1);
    });
    ui.seek.addEventListener('input', () => {
      seeking = true;
      const p = ui.seek.value / 1000;
      ui.seek.style.setProperty('--p', (p * 100).toFixed(2) + '%');
      ui.cur.textContent = fmtTime(p * lengthNow());
    });
    ui.seek.addEventListener('change', () => {
      const [from, to] = span();
      if (audio.duration && isFinite(audio.duration)) moveTo(Math.min(from + ui.seek.value / 1000 * (to - from), to - .4));
      seeking = false;
    });

    if ('mediaSession' in navigator) {
      try {
        navigator.mediaSession.setActionHandler('play', () => { want = true; go(); });
        navigator.mediaSession.setActionHandler('pause', () => { want = false; audio.pause(); });
        navigator.mediaSession.setActionHandler('nexttrack', () => step(1));
        navigator.mediaSession.setActionHandler('previoustrack', () => step(-1));
      } catch (_) { /* fine */ }
    }

    /* ---------- dancing light bars + little notes floating up ---------- */
    function buildViz() {
      const NB = small() ? 18 : 28;
      ui.viz.innerHTML = Array.from({ length: NB }, (_, i) => {
        const mid = 1 - Math.abs(i / (NB - 1) - .5) * 1.15;
        return `<i style="--h:${(rand(.3, 1) * mid + .18).toFixed(2)};--d:${rand(.45, 1.05).toFixed(2)}s;--dl:${(-rand(0, 1)).toFixed(2)}s"></i>`;
      }).join('');
    }
    let flowVisible = false;
    function startNotes() {
      new IntersectionObserver(es => es.forEach(e => (flowVisible = e.isIntersecting))).observe(ui.stage);
      setInterval(() => {
        if (REDUCED || !flowVisible || audio.paused || document.hidden) return;
        const el = document.createElement('span');
        el.className = 'm-note';
        el.textContent = pick(['♪', '♫', '♩', '♬', '♡']);
        el.style.left = rand(42, 74).toFixed(0) + '%';
        el.style.color = pick(['#ffd1dc', '#ff8fab', '#ffe2a6', '#ffffff']);
        el.style.setProperty('--dx', rand(-70, 70).toFixed(0) + 'px');
        el.style.setProperty('--r', rand(-35, 35).toFixed(0) + 'deg');
        ui.notes.appendChild(el);
        setTimeout(() => el.remove(), 3300);
      }, 650);
    }

    // before anything plays, the envelope song sits in the middle
    function center() {
      idx = opening();
      target = cur = idx;
      kick();
      showInfo();
    }

    // find out which song files really exist
    function preflight() {
      TRACKS.forEach((t, i) => {
        if (isBox(t)) { status[i] = window.MusicBox ? 'ok' : 'missing'; durs[i] = window.MusicBox ? window.MusicBox.duration : 0; return; }
        const a = new Audio();
        a.preload = 'metadata';
        a.addEventListener('loadedmetadata', () => {
          status[i] = 'ok';
          durs[i] = a.duration;
          render();
          if (i === idx && !playingNow) ui.dur.textContent = fmtTime(lengthNow(a.duration));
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
      buildViz();
      startNotes();
      showInfo();
      preflight();
      if (TRACKS.some(isBox) && window.MusicBox) {
        const warm = () => window.MusicBox.getUrl().catch(() => { /* no web audio here */ });
        if (window.requestIdleCallback) requestIdleCallback(warm, { timeout: 2500 });
        else setTimeout(warm, 1200);
      }
    }

    return { init, prime, start, toggle, duck, refresh: () => { measure(); kick(); }, get count() { return n; } };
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
