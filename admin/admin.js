/* ==========================================================================
   For You ♡ — your admin page
   Change photos, songs, words, sounds and codes, in the same order as they
   show on the website. Press Save and it's live. The websites made from a
   link use this same page. (No need to edit this file.)
   ========================================================================== */
(() => {
  'use strict';

  const DEFAULTS = window.LOVE_CONFIG || {};
  // this page lives one step inside its website: "/admin/" for the first one, "/juan-maria/admin/" for another
  const HOME = new URL('../', location.href).pathname;
  const API = HOME + 'api/';
  const SITE = HOME.slice(1, -1);        // '' = the first website
  const MB = 1024 * 1024;
  const MAX_FILE = 25 * MB;              // Cloudflare's limit per file
  const PHOTO_MAX = 1600, THUMB_MAX = 640;
  const HEART_SPOTS = 46;                // the spots in the heart of photos (see js/chapters.js)
  const HANG_SPOTS = 8;                  // the photos that fit around "Happy Monthsary" (also there)
  const CUT = 30, CUTS = [10, 15, 20, 25, 30];      // a piece of a song: 30 seconds at most (see js/music.js)
  // the places on the website that have their own photos ("Move to…" sends a photo between them)
  const PHOTO_PLACES = [
    { path: 'heroPhotos', name: 'the hanging photos' },
    { path: 'photos', name: 'the 3D photo walk' },
    { path: 'wallPhotos', name: 'the photo wall' },
    { path: 'heartPhotos', name: 'the heart of photos' }
  ];

  /* ------------------------------------------------------------------ */
  /*  little helpers                                                     */
  /* ------------------------------------------------------------------ */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clone = v => JSON.parse(JSON.stringify(v == null ? {} : v));
  const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
  const get = (o, p) => p.split('.').reduce((v, k) => (v == null ? undefined : v[k]), o);
  function put(o, p, val) {
    const ks = p.split('.');
    const last = ks.pop();
    const t = ks.reduce((v, k) => (isObj(v[k]) ? v[k] : (v[k] = {})), o);
    t[last] = val;
  }
  function merge(into, from) {
    Object.keys(from || {}).forEach(k => {
      const v = from[k];
      if (v === undefined || v === null || k === '__proto__') return;
      if (isObj(v)) merge(isObj(into[k]) ? into[k] : (into[k] = {}), v);
      else into[k] = v;
    });
    return into;
  }
  function el(tag, cls, html) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }
  function btn(text, cls, fn) {
    const b = el('button', cls, esc(text));
    b.type = 'button';
    b.addEventListener('click', fn);
    return b;
  }
  const isMedia = src => /^\/([a-z0-9-]+\/)?api\/media\//.test(String(src || ''));
  // paths like "photos/1.jpg" live next to the website, one folder up from here
  const siteUrl = src => (!src ? '' : /^(https?:|data:|blob:|\/)/i.test(src) ? src : '../' + src);
  const baseName = n => String(n || '').replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[_]+/g, ' ').trim();
  function autosize(t) {
    if (!t.scrollHeight) return;          // still folded away
    t.style.height = 'auto';
    t.style.height = Math.min(t.scrollHeight + 2, 640) + 'px';
  }

  let toastT = 0;
  function toast(msg, kind) {
    const t = $('#toast');
    t.textContent = msg;
    t.className = 'toast is-shown' + (kind ? ' is-' + kind : '');
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove('is-shown'), kind === 'err' ? 5200 : 3600);
  }

  /* ------------------------------------------------------------------ */
  /*  talking to the little server                                       */
  /* ------------------------------------------------------------------ */
  async function call(path, opts = {}) {
    let r;
    try {
      r = await fetch(API + path, Object.assign({ cache: 'no-store', credentials: 'same-origin' }, opts));
    } catch (_) {
      return { status: 0, ok: false, j: { error: 'offline' } };
    }
    let j = {};
    try { j = await r.json(); } catch (_) { /* not json */ }
    return { status: r.status, ok: r.ok && j && j.ok !== false, j: j || {} };
  }
  const send = (path, body, method = 'POST') =>
    call(path, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

  let uploading = 0;
  const mine = new Set();                // the files this page uploaded
  function upload(blob, name, onProgress) {
    uploading++;
    return new Promise((resolve, reject) => {
      const x = new XMLHttpRequest();
      x.open('POST', API + 'admin/media');
      x.setRequestHeader('Content-Type', blob.type);
      x.setRequestHeader('X-Name', encodeURIComponent(String(name || '').slice(0, 90)));
      x.upload.onprogress = e => { if (e.lengthComputable && onProgress) onProgress(e.loaded / e.total); };
      x.onload = () => {
        let j = null;
        try { j = JSON.parse(x.responseText); } catch (_) { /* not json */ }
        if (x.status === 200 && j && j.ok) { mine.add(j.id); resolve(j); }
        else reject(new Error(x.status === 401 ? 'locked' : j && /^(full|day)$/.test(j.error) ? j.error
          : x.status === 413 ? 'too-big' : x.status === 415 ? 'type' : 'failed'));
      };
      x.onerror = () => reject(new Error('offline'));
      x.send(blob);
    }).finally(() => { uploading--; });
  }

  function whyFailed(e) {
    const m = String((e && e.message) || e);
    if (m === 'too-big') return 'That file is too big. Each file can be 25 MB at most.';
    if (m === 'full') return 'The space for this website is full (150 MB). Remove some songs or photos, press Save, and try again.';
    if (m === 'day') return "The free storage can't take more today. Please try again tomorrow.";
    if (m === 'offline') return 'No internet connection. Please try again.';
    if (m === 'locked') return 'You were logged out. Enter your admin code again.';
    if (m === 'type') return "That kind of file can't be used here.";
    if (m === 'decode') return "Couldn't open that photo. If it's an iPhone photo (HEIC), save it as a JPG first.";
    return 'Upload failed. Please try again.';
  }

  /* ------------------------------------------------------------------ */
  /*  photos are made smaller on your phone before they're uploaded      */
  /* ------------------------------------------------------------------ */
  async function decodeImage(file) {
    if (window.createImageBitmap) {
      try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (_) { /* try the old way */ }
    }
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => { resolve(img); setTimeout(() => URL.revokeObjectURL(url), 2000); };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('decode')); };
      img.src = url;
    });
  }
  function drawTo(src, max) {
    const w0 = src.width, h0 = src.height;
    const k = Math.min(1, max / Math.max(w0, h0));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w0 * k));
    c.height = Math.max(1, Math.round(h0 * k));
    const g = c.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, c.width, c.height);
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    g.drawImage(src, 0, 0, c.width, c.height);
    return c;
  }
  const toJpeg = (c, q) => new Promise((resolve, reject) =>
    c.toBlob(b => (b ? resolve(b) : reject(new Error('decode'))), 'image/jpeg', q));

  async function preparePhoto(file) {
    if (file.type && !/^image\//.test(file.type)) throw new Error('type');
    const img = await decodeImage(file);
    if (!img.width) throw new Error('decode');
    const big = drawTo(img, PHOTO_MAX);
    if (img.close) img.close();
    const small = drawTo(big, THUMB_MAX);
    const [full, thumb] = await Promise.all([toJpeg(big, 0.86), toJpeg(small, 0.82)]);
    big.width = big.height = small.width = small.height = 0;      // phones like their memory back
    return { full, thumb };
  }

  const AUDIO_TYPES = { mp3: 'audio/mpeg', m4a: 'audio/mp4', mp4: 'audio/mp4', aac: 'audio/aac', wav: 'audio/wav', ogg: 'audio/ogg', oga: 'audio/ogg', opus: 'audio/ogg', webm: 'audio/webm', flac: 'audio/flac' };
  function audioBlob(file) {
    if (file.size > MAX_FILE) throw new Error('too-big');
    const ext = ((/\.([a-z0-9]+)$/i.exec(file.name) || [])[1] || '').toLowerCase();
    let type = /^audio\//.test(file.type) ? file.type : AUDIO_TYPES[ext];
    if (!type) throw new Error('type');
    return type === file.type ? file : new Blob([file], { type });
  }

  function pickFiles(accept, multiple) {
    return new Promise(resolve => {
      const inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = accept;
      inp.multiple = !!multiple;
      inp.hidden = true;
      document.body.appendChild(inp);
      const done = files => { resolve(files); inp.remove(); };
      inp.addEventListener('change', () => done(Array.from(inp.files || [])), { once: true });
      inp.addEventListener('cancel', () => done([]), { once: true });
      inp.click();
    });
  }

  function progress(host, text) {
    const p = el('div', 'progress', `<i></i>${text ? `<span>${esc(text)}</span>` : ''}`);
    host.appendChild(p);
    return { set: k => { $('i', p).style.width = Math.round(Math.max(0, Math.min(1, k)) * 100) + '%'; }, remove: () => p.remove() };
  }

  /* ------------------------------------------------------------------ */
  /*  screens                                                            */
  /* ------------------------------------------------------------------ */
  const SCREENS = ['Loading', 'Local', 'NoServer', 'NoKv', 'Setup', 'Login', 'Error'];
  function show(name) {
    SCREENS.forEach(s => { $('#screen' + s).hidden = s !== name; });
    const ed = name === 'Editor';
    $('#editor').hidden = !ed;
    $('#saveBtn').hidden = !ed;
    $('#menuBtn').hidden = !ed;
    $('#status').hidden = !ed;
    if (name === 'Login') setTimeout(() => $('#loginCode').focus(), 60);
    if (name === 'Setup') setTimeout(() => $('#setupAdmin').focus(), 60);
  }
  function fail(text) {
    $('#errorText').textContent = text;
    show('Error');
  }

  let data = null;            // everything you can change
  let dirty = false, saving = false, resume = false;

  async function boot() {
    if (!/^https?:$/.test(location.protocol)) return show('Local');
    if (SITE) {
      $('#brandSite').textContent = SITE;
      $('#brandSite').hidden = false;
      $('#loginHelp').hidden = false;
      document.title = `Admin ♡ ${SITE}`;
    }
    const h = await call('hello');
    if (h.status === 0) return fail("Can't reach your site right now. Check your internet and try again.");
    if (!h.j || h.j.api !== 1) return show('NoServer');
    if (!h.j.kv) return show('NoKv');
    if (!h.j.ready) return SITE ? fail("There's no website here yet. If you made it just now, wait a minute and try again.") : show('Setup');
    const me = await call('admin/me');
    if (me.j && me.j.admin) return openEditor();
    show('Login');
  }

  async function openEditor() {
    show('Loading');
    const r = await call('admin/content');
    if (r.status === 401) return show('Login');
    if (!r.ok) return fail("Couldn't load your saved things. Please try again.");
    data = merge(clone(DEFAULTS), r.j.content || {});
    delete data.previewCode;
    // the old last words of "No" were a yes: it never gives up any more, so they are gone
    const no = get(data, 'envelope.noTexts');
    if (Array.isArray(no)) data.envelope.noTexts = no.filter(t => !/^\s*okay fine\W*yes\b/i.test(t));
    render();
    show('Editor');
    setDirty(false);
    $('#welcome').hidden = !(r.j.fresh && SITE);
    if (r.j.fresh) $('#sec-names').open = true;
  }

  function relogin() {
    resume = true;
    show('Login');
  }

  $('#setupForm').addEventListener('submit', async e => {
    e.preventDefault();
    const a = $('#setupAdmin').value.trim(), c = $('#setupClient').value.trim();
    const msg = $('#setupMsg');
    if (!/^\d{4,8}$/.test(a) || !/^\d{4,8}$/.test(c)) { msg.textContent = 'Each code needs 4 to 8 numbers.'; return; }
    if (a === c) { msg.textContent = 'The two codes need to be different.'; return; }
    msg.textContent = '';
    const r = await send('admin/setup', { admin: a, client: c });
    if (r.ok) { toast('Codes saved ♡ Remember them!', 'ok'); openEditor(); return; }
    if (r.j.error === 'already') { show('Login'); $('#loginMsg').textContent = 'Your codes were already made. Enter your admin code.'; return; }
    msg.textContent = r.status === 0 ? 'No internet connection.' : 'Something went wrong. Please try again.';
  });

  $('#loginForm').addEventListener('submit', async e => {
    e.preventDefault();
    const code = $('#loginCode').value.trim();
    const msg = $('#loginMsg');
    msg.textContent = '';
    const r = await send('unlock', { code });
    if (r.ok && r.j.role === 'admin') {
      $('#loginCode').value = '';
      if (resume && data) {
        resume = false;
        show('Editor');
        toast(dirty ? "You're back ♡ Press Save to keep your changes." : "You're back ♡");
        return;
      }
      openEditor();
      return;
    }
    if (r.ok && r.j.role === 'client') msg.textContent = "That's the website code ♡ Use your admin code here.";
    else if (r.status === 429) msg.textContent = 'Too many tries. Please wait a few minutes.';
    else if (r.status === 0) msg.textContent = 'No internet connection.';
    else msg.textContent = "That's not your admin code.";
  });

  /* ------------------------------------------------------------------ */
  /*  saving                                                             */
  /* ------------------------------------------------------------------ */
  function setDirty(on) {
    dirty = on;
    $('#saveBtn').disabled = !on || saving;
    const s = $('#status');
    s.textContent = saving ? 'Saving…' : on ? 'Not saved yet' : 'All saved ♡';
    s.classList.toggle('is-dirty', on && !saving);
  }
  let tellT = 0;
  function changed() {
    setDirty(true);
    if (!tellT) tellT = requestAnimationFrame(() => { tellT = 0; tellAll(); });
  }

  async function save() {
    if (!data || saving || !dirty) return;
    if (uploading > 0) { toast('Wait for the uploads to finish, then Save ♡'); return; }
    saving = true;
    setDirty(true);
    const text = JSON.stringify(data);
    // what you uploaded here and took out again doesn't have to stay in the storage
    const gone = [...mine].filter(id => !text.includes(id)).slice(0, 200);
    const r = await call('admin/content' + (gone.length ? '?gone=' + gone.join(',') : ''), {
      method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: text
    });
    saving = false;
    if (r.ok) {
      gone.forEach(id => mine.delete(id));
      setDirty(JSON.stringify(data) !== text);          // (you may have typed on in the meantime)
      toast('Saved ♡ It shows the next time the website is opened.', 'ok');
      return;
    }
    setDirty(true);
    if (r.status === 401) { relogin(); toast('Enter your admin code again, then press Save.'); return; }
    toast(r.status === 0 ? 'No internet. Your changes are still here, so press Save again in a moment.'
      : r.j.error === 'day' ? "The free storage can't take more today. Keep this page open and press Save again tomorrow."
        : 'Saving failed. Please try again.', 'err');
  }
  $('#saveBtn').addEventListener('click', save);
  addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(); }
  });
  addEventListener('beforeunload', e => {
    if (dirty || uploading > 0) { e.preventDefault(); e.returnValue = ''; }
  });

  /* ---------- the ⋯ menu ---------- */
  const menu = $('#menu');
  function toggleMenu(on) {
    const open = on == null ? menu.hidden : on;
    menu.hidden = !open;
    $('#menuBtn').setAttribute('aria-expanded', String(open));
  }
  $('#menuBtn').addEventListener('click', e => { e.stopPropagation(); toggleMenu(); });
  document.addEventListener('click', e => { if (!menu.hidden && !menu.contains(e.target)) toggleMenu(false); });
  async function copy(link) {
    try { await navigator.clipboard.writeText(link); toast('Link copied ♡ ' + link, 'ok'); }
    catch (_) { prompt('Copy this link:', link); }
  }
  const nice = link => link.replace(/^https?:\/\//, '');
  [['siteLink', HOME], ['pageLink', HOME + 'admin/']].forEach(([id, path]) => {
    const a = $('#' + id);
    a.href = location.origin + path;
    a.textContent = nice(a.href);
  });
  $$('[data-copy]').forEach(b => b.addEventListener('click', () => copy($('#' + b.dataset.copy).href)));
  $('#copyLink').addEventListener('click', () => { toggleMenu(false); copy(location.origin + HOME); });
  $('#moreSites').hidden = !!SITE;
  $('#moreSites').addEventListener('click', () => { toggleMenu(false); openPart('sites'); });
  $('#againBtn').addEventListener('click', () => location.reload());
  $('#logoutBtn').addEventListener('click', async () => {
    if (dirty && !confirm("You have changes that aren't saved. Log out anyway?")) return;
    dirty = false;
    await send('logout', {});
    location.reload();
  });

  /* ------------------------------------------------------------------ */
  /*  what you can change                                                */
  /* ------------------------------------------------------------------ */
  const SOUND_LABELS = {
    tap: 'Keypad buttons', wrong: 'Wrong code', unlock: 'Right code', heartbeat: 'The glowing heart beating',
    boing: 'The "No" button running away', key: 'The key falling', padlock: 'The padlock opening',
    envelope: 'The envelope opening', unfold: 'The letter unfolding',
    sparkle: '"Happy Monthsary" appearing', whoosh: 'Moving to a new chapter', photo: 'Opening a photo',
    flip: 'Reason cards turning', blow: 'Blowing out the candles', wish: 'Wish granted', kiss: 'The kiss button',
    fireworks: 'Fireworks'
  };

  /* The parts come in the same order as on the website, and the numbers follow it, too.
     Each place has its own photos, so no photo repeats from one place to another.
     tell = the small line under the title: it says what is inside, so you don't have to open every
     part to see what is still missing (a line that starts with "!" still needs you). */
  const many = (a, one) => { const n = Array.isArray(a) ? a.length : 0; return `${n} ${one}${n === 1 ? '' : 's'}`; };
  const dayOf = v => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(String(v || '')); return m ? new Date(+m[1], m[2] - 1, +m[3]) : null; };
  const PARTS = [
    { head: 'Start here', parts: [
      { id: 'names', icon: '💕', title: 'Names',
        tell: d => (!d.herName || d.herName === DEFAULTS.herName ? '!write your names' : [d.herName, d.yourName].filter(Boolean).join(' & ')),
        hint: 'They show in many places: the lock, the envelope, the greeting, the letter and the ending.',
        fields: [
          { type: 'text', path: 'herName', label: 'The name or nickname of your love' },
          { type: 'text', path: 'yourName', label: 'Your name', help: 'It signs the letter.' }
        ] }
    ] },
    { head: 'The website, from start to end', steps: true, parts: [
      { id: 'lock', icon: '🔒', title: 'The lock screen', short: 'Lock',
        tell: d => (String(d.passwordHint || '').trim() ? `the hint for the code: “${d.passwordHint}”` : 'no hint for the code'),
        hint: 'Everyone who opens the link can read these words, even without the code. So keep private things out of them.',
        fields: [
          { type: 'text', path: 'lock.eyebrow', label: 'Small line at the top' },
          { type: 'text', path: 'lock.title', label: 'Title' },
          { type: 'textarea', path: 'lock.subtitle', label: 'Line under the title' },
          { type: 'strings', path: 'lock.wrongMessages', label: 'When the code is wrong', item: 'message' },
          { type: 'text', path: 'passwordHint', label: 'Hint for the code', help: 'Shows after 3 wrong tries, or after a tap on "need a little hint?". Leave it empty for no hint.' },
          { type: 'text', path: 'lock.successMessage', label: 'When the code is right' }
        ] },
      { id: 'envelope', icon: '💌', title: 'The envelope', short: 'Envelope',
        tell: d => {
          const all = (d.songs || []).filter(hasFile), order = chosen().filter(hasFile), first = order[0] || all[0];
          if (!first) return '!no song for it yet';
          return `opens with “${nameOf(first)}”` + (order.length > 1 ? `, then ${order.length - 1} more` : '');
        },
        hint: 'It comes after the right code. "Yes" drops a key, the key opens the padlock, and "No" never stops running away.',
        fields: [
          { type: 'opensongs' },
          { type: 'heading', label: 'The words' },
          { type: 'text', path: 'envelope.eyebrow', label: 'Small line above the name' },
          { type: 'text', path: 'envelope.question', label: 'The question' },
          { type: 'strings', path: 'envelope.noTexts', label: 'What the "No" button says each time', item: 'text', help: 'It never stops moving and never becomes a yes. After the last one it starts again.' },
          { type: 'strings', path: 'envelope.teases', label: 'Teasing messages after a tap on "No"', item: 'message' },
          { type: 'text', path: 'envelope.locked', label: 'After a tap on the padlock, before "Yes"' },
          { type: 'text', path: 'envelope.keyTitle', label: 'After "Yes", when the key falls' },
          { type: 'text', path: 'envelope.keyHint', label: 'How to use the key' }
        ] },
      { id: 'greeting', icon: '🎉', title: 'The greeting', short: 'Greeting',
        tell: d => {
          const n = (d.heroPhotos || []).length;
          return `${n ? '' : '!'}“${(d.hero || {}).title || 'Happy Monthsary'}”, ${n ? many(d.heroPhotos, 'hanging photo') : 'no hanging photos yet'}`;
        },
        hint: `It shows when the letter unfolds. Little photos hang around it on strings, like decorations, and a tap opens one big. ${HANG_SPOTS} fit on a computer and about 5 on a phone. They only show here.`,
        fields: [
          { type: 'photos', path: 'heroPhotos', spots: HANG_SPOTS, over: `only the first ${HANG_SPOTS} hang there` },
          { type: 'heading', label: 'The words' },
          { type: 'text', path: 'hero.eyebrow', label: 'Small line above the title' },
          { type: 'text', path: 'hero.title', label: 'Big title', help: 'The first word is written in script, the rest in big letters.' },
          { type: 'textarea', path: 'hero.line', label: 'Line under the title' },
          { type: 'text', path: 'hero.scrollHint', label: 'Scroll hint' }
        ] },
      { id: 'together', icon: '⏳', title: 'Together for…', short: 'Clock',
        tell: d => {
          const t = dayOf(d.startDate);
          if (!t) return '!no date yet, so this part is skipped';
          return t > new Date() ? '!this date is still to come, so this part is skipped until then'
            : 'since ' + t.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
        },
        hint: 'The clock that counts your days, and the countdown to your next monthsary.',
        fields: [
          { type: 'date', path: 'startDate', label: 'The day your story began' },
          { type: 'text', path: 'together.title', label: 'Title above the clock' }
        ] },
      { id: 'story', icon: '📖', title: 'Our story', short: 'Story',
        tell: d => ((d.timeline || []).length ? many(d.timeline, 'moment') : '!no moments yet, so this part is skipped'),
        fields: [
          { type: 'text', path: 'story.title', label: 'Title' },
          { type: 'text', path: 'story.subtitle', label: 'Subtitle' },
          { type: 'list', path: 'timeline', label: 'Moments', item: 'Moment', blank: { date: '', title: '', text: '' },
            fields: [
              { type: 'text', path: 'date', label: 'Date', help: 'Any words, or "start" for the day your story began, or "today".' },
              { type: 'text', path: 'title', label: 'Title' },
              { type: 'textarea', path: 'text', label: 'What happened' },
              { type: 'image', path: 'photo', thumbPath: 'photoThumb', label: 'Photo (optional)', help: 'Its own photo: it only shows in this moment. The whole photo shows, and a tap opens it big.' }
            ] }
        ] },
      { id: 'letter', icon: '✍️', title: 'The love letter', short: 'Letter',
        tell: d => many((d.letter || {}).paragraphs, 'paragraph') + ((d.letter || {}).voice ? ', and your voice' : ''),
        fields: [
          { type: 'text', path: 'letter.date', label: 'Date', help: 'Leave it empty to show the day it is opened.' },
          { type: 'text', path: 'letter.greeting', label: 'Greeting' },
          { type: 'strings', path: 'letter.paragraphs', label: 'Paragraphs', item: 'paragraph', textarea: true },
          { type: 'text', path: 'letter.closing', label: 'Closing' },
          { type: 'textarea', path: 'letter.ps', label: 'P.S.' },
          { type: 'audio', path: 'letter.voice', label: 'Your voice reading it (optional)', help: 'Record it with your phone\'s voice recorder and upload it. A button appears above the letter.' },
          { type: 'text', path: 'letter.voiceLabel', label: 'Text on that button' }
        ] },
      { id: 'photos', icon: '📸', title: 'The 3D photo walk', short: '3D walk',
        tell: d => ((d.photos || []).length ? many(d.photos, 'photo') : '!no photos yet, so this part is skipped'),
        hint: 'Photos to fly through in 3D. They only show here. They are made smaller before uploading, so they load fast on a phone.',
        fields: [
          { type: 'photos', path: 'photos' },
          { type: 'heading', label: 'The words' },
          { type: 'text', path: 'gallery.title', label: 'Title' },
          { type: 'text', path: 'gallery.subtitle', label: 'Line under the title' }
        ] },
      { id: 'wall', icon: '🖼️', title: 'The photo wall', short: 'Wall',
        tell: d => ((d.wallPhotos || []).length ? many(d.wallPhotos, 'photo') : '!no photos yet, so this part is skipped'),
        hint: 'Photos hanging on fairy lights. They only show here.',
        fields: [
          { type: 'photos', path: 'wallPhotos' },
          { type: 'heading', label: 'The words' },
          { type: 'text', path: 'gallery.wallTitle', label: 'Title' }
        ] },
      { id: 'songs', icon: '🎶', title: 'Our songs', short: 'Songs',
        tell: d => {
          const all = d.songs || [], no = all.filter(s => !hasFile(s)).length;
          return !all.length ? '!no songs yet, so this part is skipped' : no ? `!${many(all, 'song')}, ${no} without a song file` : many(all, 'song');
        },
        hint: 'All your songs, as covers. A tap on a cover plays only the piece you choose, 30 seconds at most, and the envelope song waits for it. The songs that play in full are chosen in part 2, "The envelope". mp3 or m4a, 25 MB at most each.',
        fields: [
          { type: 'songs' },
          { type: 'heading', label: 'The words' },
          { type: 'text', path: 'music.subtitle', label: 'Line under the title' }
        ] },
      { id: 'reasons', icon: '💗', title: 'Reasons I love you', short: 'Reasons',
        tell: d => ((d.reasons || []).length ? many(d.reasons, 'card') : '!no reasons yet, so this part is skipped'),
        fields: [
          { type: 'strings', path: 'reasons', label: 'Reasons (one card each)', item: 'reason', textarea: true },
          { type: 'textarea', path: 'reasonsEnding', label: 'After the last card' }
        ] },
      { id: 'wish', icon: '🎂', title: 'Make a wish', short: 'Wish',
        tell: d => `a cake with ${(d.wish || {}).candles === 1 ? '1 candle' : ((d.wish || {}).candles || 3) + ' candles'}`,
        fields: [
          { type: 'text', path: 'wish.title', label: 'Title' },
          { type: 'textarea', path: 'wish.subtitle', label: 'Subtitle' },
          { type: 'number', path: 'wish.candles', label: 'Candles', help: '1 to 9', min: 1, max: 9 },
          { type: 'text', path: 'wish.button', label: 'Button text' },
          { type: 'text', path: 'wish.granted', label: 'After the candles are out' },
          { type: 'text', path: 'wish.grantedLine', label: 'Small line after that' }
        ] },
      { id: 'finale', icon: '✨', title: 'The ending', short: 'Ending',
        tell: d => ((d.heartPhotos || []).length ? many(d.heartPhotos, 'photo') + ' in the heart' : '!no photos in the heart yet'),
        hint: `Photos fly together into a big heart, each one once. They only show here. The heart has ${HEART_SPOTS} spots, and the spots without a photo stay pink.`,
        fields: [
          { type: 'photos', path: 'heartPhotos', spots: HEART_SPOTS, over: `only ${HEART_SPOTS} fit in the heart` },
          { type: 'heading', label: 'The words' },
          { type: 'text', path: 'finale.title', label: 'Title' },
          { type: 'textarea', path: 'finale.line', label: 'Line under it' },
          { type: 'strings', path: 'finale.kissMessages', label: 'Messages after a tap on the kiss button', item: 'message' },
          { type: 'audio', path: 'finale.kissVoice', label: 'Your voice for the kiss button (optional)', help: 'For example you saying "I love you".' },
          { type: 'text', path: 'finale.closingTitle', label: 'Last title' },
          { type: 'text', path: 'finale.closingLine', label: 'Last line' }
        ] }
    ] },
    { head: 'For the whole website', parts: [
      { id: 'sounds', icon: '🔊', title: 'Sound effects', short: 'Sounds',
        tell: d => ((d.sounds || {}).enabled === false ? 'off at the start' : 'on'),
        hint: 'Built-in = the site\'s own soft sound. My sound = upload a short sound (under 2 seconds is best). Off = silent.',
        fields: [
          { type: 'toggle', path: 'sounds.enabled', label: 'Sound effects are on when the website opens' },
          { type: 'range', path: 'sounds.volume', label: 'Volume', min: 0, max: 1, step: 0.05, dflt: 0.7 },
          ...Object.keys(SOUND_LABELS).map(n => ({ type: 'sound', path: 'sounds.' + n, label: SOUND_LABELS[n] }))
        ] },
      { id: 'codes', icon: '🔑', title: 'Codes', tell: () => 'change your two codes', fields: [{ type: 'codes' }] }
    ] },
    { head: 'More websites', mine: true, parts: [
      { id: 'sites', icon: '🎁', title: 'Make another website', short: 'Another website',
        tell: () => 'for a friend, or one more for you', onOpen: () => showSites(), fields: [{ type: 'sites' }] }
    ] }
  ];

  const tells = [];
  function tellAll() { if (data) tells.forEach(f => f()); }

  function render() {
    const host = $('#sections'), chips = $('#chips');
    host.innerHTML = '';
    chips.innerHTML = '';
    tells.length = 0;
    let n = 0;
    PARTS.filter(g => !g.mine || !SITE).forEach(g => {          // (only the first website makes more of them)
      const box = el('section', 'group' + (g.steps ? ' is-steps' : ''), `<h2 class="group-head">${esc(g.head)}</h2>`);
      g.parts.forEach(s => {
        const num = g.steps ? ++n : 0;
        box.appendChild(part(s, num));
        const chip = btn('', 'chip', () => openPart(s.id));
        chip.innerHTML = `${num ? `<b>${num}</b>` : s.icon} ${esc(s.short || s.title)}`;
        chips.appendChild(chip);
      });
      host.appendChild(box);
    });
    tellAll();
    requestAnimationFrame(() => $$('textarea', host).forEach(autosize));
  }

  function part(s, num) {
    const d = el('details', 'sec card');
    d.id = 'sec-' + s.id;
    d.innerHTML = `<summary>${num ? `<b class="sec-num">${num}</b>` : ''}<span class="sec-icon" aria-hidden="true">${s.icon}</span>` +
      `<span class="sec-name"><span class="sec-title">${esc(s.title)}</span><small class="sec-tell"></small></span><span class="sec-arrow" aria-hidden="true"></span></summary>`;
    const line = $('.sec-tell', d);
    tells.push(() => {
      const t = s.tell(data), todo = t[0] === '!';
      line.textContent = todo ? t.slice(1) : t;
      line.classList.toggle('is-todo', todo);
    });
    const body = el('div', 'sec-body');
    if (s.hint) body.appendChild(el('p', 'sec-hint', esc(s.hint)));
    s.fields.forEach(f => body.appendChild(field(f, data)));
    d.appendChild(body);
    d.addEventListener('toggle', () => {
      if (!d.open) return;
      $$('textarea', d).forEach(autosize);
      if (s.onOpen) s.onOpen();
    });
    return d;
  }

  function openPart(id) {
    const d = $('#sec-' + id);
    d.open = true;
    requestAnimationFrame(() => d.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }

  function field(def, root) {
    switch (def.type) {
      case 'text': case 'textarea': case 'date': return textField(def, root);
      case 'number': return numberField(def, root);
      case 'toggle': return toggleField(def, root);
      case 'range': return rangeField(def, root);
      case 'strings': return stringsField(def, root);
      case 'list': return listField(def, root);
      case 'photos': return photosField(def);
      case 'songs': return songsField();
      case 'opensongs': return openSongsField();
      case 'image': return imageField(def, root);
      case 'audio': return audioField(def, root);
      case 'sound': return soundField(def, root);
      case 'codes': return codesField();
      case 'sites': return sitesField();
      case 'heading': return el('h3', 'f-heading', esc(def.label));
      default: return el('div');
    }
  }

  const labelHtml = def => `<span class="f-label">${esc(def.label || '')}</span>${def.help ? `<span class="f-help">${esc(def.help)}</span>` : ''}`;

  function textField(def, root) {
    const wrap = el('label', 'field', labelHtml(def));
    const multi = def.type === 'textarea';
    const input = el(multi ? 'textarea' : 'input', 'f-input');
    if (multi) input.rows = 2;
    else input.type = def.type === 'date' ? 'date' : 'text';
    const v = get(root, def.path);
    input.value = v == null ? '' : String(v);
    input.addEventListener('input', () => {
      put(root, def.path, input.value);
      changed();
      if (multi) autosize(input);
    });
    wrap.appendChild(input);
    return wrap;
  }

  function numberField(def, root) {
    const wrap = el('label', 'field', labelHtml(def));
    const input = el('input', 'f-input f-num');
    input.type = 'number';
    input.min = def.min;
    input.max = def.max;
    input.inputMode = 'numeric';
    const v = get(root, def.path);
    input.value = v == null ? '' : v;
    input.addEventListener('input', () => {
      const n = Math.round(+input.value);
      if (!input.value || !isFinite(n)) return;
      put(root, def.path, Math.max(def.min, Math.min(def.max, n)));
      changed();
    });
    input.addEventListener('blur', () => { input.value = get(root, def.path); });
    wrap.appendChild(input);
    return wrap;
  }

  function toggleField(def, root) {
    const wrap = el('label', 'field f-toggle', `<input type="checkbox"><span class="switch" aria-hidden="true"></span><span>${labelHtml(def)}</span>`);
    const cb = $('input', wrap);
    cb.checked = get(root, def.path) !== false;
    cb.addEventListener('change', () => { put(root, def.path, cb.checked); changed(); });
    return wrap;
  }

  function rangeField(def, root) {
    const wrap = el('label', 'field', labelHtml(def));
    const row = el('div', 'f-range');
    const input = el('input');
    input.type = 'range';
    input.min = def.min;
    input.max = def.max;
    input.step = def.step;
    const v = get(root, def.path);
    input.value = v == null ? def.dflt : v;
    const out = el('span', 'f-range-out');
    const showV = () => { out.textContent = Math.round(input.value * 100) + '%'; };
    showV();
    input.addEventListener('input', () => { put(root, def.path, +input.value); showV(); changed(); });
    row.append(input, out);
    wrap.appendChild(row);
    return wrap;
  }

  // ↑ ↓ ✕ for anything in a list
  function tools(arr, i, redraw, o = {}) {
    const box = el('div', 'tools');
    const mk = (text, title, fn, off) => {
      const b = btn(text, 'tool', fn);
      b.title = title;
      b.setAttribute('aria-label', title);
      b.disabled = !!off;
      box.appendChild(b);
    };
    mk(o.sideways ? '‹' : '↑', o.sideways ? 'Move left' : 'Move up', () => {
      [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]];
      changed();
      redraw();
    }, i === 0);
    mk(o.sideways ? '›' : '↓', o.sideways ? 'Move right' : 'Move down', () => {
      [arr[i + 1], arr[i]] = [arr[i], arr[i + 1]];
      changed();
      redraw();
    }, i === arr.length - 1);
    mk('✕', 'Remove', () => {
      if (o.confirm && !confirm(o.confirm)) return;
      const [gone] = arr.splice(i, 1);
      if (o.onRemove) o.onRemove(gone);
      changed();
      redraw();
    });
    return box;
  }

  function listOf(root, path) {
    let a = get(root, path);
    if (!Array.isArray(a)) { a = []; put(root, path, a); }
    return a;
  }

  function stringsField(def, root) {
    const box = el('div', 'field', labelHtml(def));
    const list = el('div', 'str-list');
    const add = btn('+ Add ' + (def.item || 'line'), 'btn btn-soft btn-sm', () => {
      listOf(root, def.path).push('');
      changed();
      draw();
      const all = $$('.f-input', list);
      if (all.length) all[all.length - 1].focus();
    });
    function draw() {
      const arr = listOf(root, def.path);
      list.innerHTML = '';
      arr.forEach((s, i) => {
        const row = el('div', 'str-row');
        const t = el(def.textarea ? 'textarea' : 'input', 'f-input');
        if (def.textarea) t.rows = 2; else t.type = 'text';
        t.value = s == null ? '' : String(s);
        t.setAttribute('aria-label', `${def.item || 'line'} ${i + 1}`);
        t.addEventListener('input', () => {
          arr[i] = t.value;
          changed();
          if (def.textarea) autosize(t);
        });
        row.append(el('span', 'str-num', String(i + 1)), t, tools(arr, i, draw));
        list.appendChild(row);
      });
      requestAnimationFrame(() => $$('textarea', list).forEach(autosize));
    }
    draw();
    box.append(list, add);
    return box;
  }

  function listField(def, root) {
    const box = el('div', 'field', labelHtml(def));
    const list = el('div', 'obj-list');
    const add = btn('+ Add ' + (def.item || 'item').toLowerCase(), 'btn btn-soft btn-sm', () => {
      listOf(root, def.path).push(clone(def.blank || {}));
      changed();
      draw();
    });
    function draw() {
      const arr = listOf(root, def.path);
      list.innerHTML = '';
      arr.forEach((item, i) => {
        if (!isObj(item)) arr[i] = item = {};
        const card = el('div', 'obj-card');
        const head = el('div', 'obj-head', `<span class="obj-num">${esc(def.item || 'Item')} ${i + 1}</span>`);
        head.appendChild(tools(arr, i, draw, { confirm: 'Remove this ' + (def.item || 'item').toLowerCase() + '?' }));
        card.appendChild(head);
        def.fields.forEach(f => card.appendChild(field(f, item)));
        list.appendChild(card);
      });
      requestAnimationFrame(() => $$('textarea', list).forEach(autosize));
    }
    draw();
    box.append(list, add);
    return box;
  }

  /* ---------- one photo of its own (a moment of your story, a song's cover) ---------- */
  function imageField(def, root) {
    const wrap = el('div', 'field', labelHtml(def));
    const box = el('div', 'one-photo');
    wrap.appendChild(box);
    let busy = null;

    function draw() {
      const src = String(get(root, def.path) || '');
      const small = def.thumbPath ? String(get(root, def.thumbPath) || '') : '';
      box.innerHTML = '';
      const pic = btn('', 'one-pic' + (src ? '' : ' is-empty'), () => { if (!busy) choose(); });
      pic.setAttribute('aria-label', src ? 'Replace this photo' : 'Add a photo');
      if (src) {
        const img = el('img');
        img.alt = '';
        img.loading = 'lazy';
        img.src = siteUrl(small || src);
        img.onerror = () => { img.remove(); pic.classList.add('is-missing'); };
        pic.appendChild(img);
        if (!isMedia(src)) pic.appendChild(el('span', 'ph-sample', 'sample'));
      } else {
        pic.innerHTML = '<span aria-hidden="true">+</span>';
      }
      box.appendChild(pic);
      const acts = el('div', 'one-acts');
      if (busy) acts.appendChild(busy);
      else {
        acts.appendChild(btn(src ? 'Replace' : 'Add a photo', src ? 'btn btn-soft btn-sm' : 'btn btn-primary btn-sm', choose));
        if (src) {
          acts.appendChild(btn('Remove', 'btn btn-soft btn-sm', () => {
            put(root, def.path, '');
            if (def.thumbPath) put(root, def.thumbPath, '');
            changed();
            draw();
          }));
        }
      }
      box.appendChild(acts);
    }

    function choose() {
      pickFiles('image/*', false).then(files => { if (files[0]) addFile(files[0]); });
    }

    async function addFile(f) {
      busy = el('div', 'one-busy');
      const bar = progress(busy, 'Uploading…');
      draw();
      try {
        bar.set(0.04);
        const { full, thumb } = await preparePhoto(f);
        bar.set(0.12);
        const [big, small] = await Promise.all([
          upload(full, f.name, k => bar.set(0.12 + k * 0.84)),
          upload(thumb, 'small ' + f.name)
        ]);
        put(root, def.path, big.url);
        if (def.thumbPath) put(root, def.thumbPath, small.url);
        changed();
        toast('Photo added ♡ Remember to Save.', 'ok');
      } catch (e) {
        toast(whyFailed(e), 'err');
        if (e && e.message === 'locked') relogin();
      }
      busy = null;
      draw();
    }

    draw();
    return wrap;
  }

  /* ---------- the photos of one place (hanging, the 3D walk, the wall or the heart) ---------- */
  const photoGrids = {};       // place -> redraw, so a photo moved to another place shows up there

  function photosField(def) {
    const place = def.path;
    const list = () => listOf(data, place);
    const wrap = el('div', 'photos');
    const top = el('div', 'ph-top');
    const count = el('span', 'ph-count');
    top.append(count, btn('+ Add photos', 'btn btn-primary', () => choose()));
    const grid = el('div', 'ph-grid');
    wrap.append(top, grid);
    const busy = [];

    function draw() {
      const arr = list();
      grid.innerHTML = '';
      arr.forEach((p, i) => grid.appendChild(card(p, i)));
      busy.forEach(b => grid.appendChild(b.el));
      const addTile = btn('', 'ph-add', () => choose());
      addTile.innerHTML = '<span aria-hidden="true">+</span>Add photos';
      grid.appendChild(addTile);
      const n = arr.length;
      let label = n === 1 ? '1 photo' : `${n} photos`;
      if (def.spots) label = n > def.spots ? `${n} photos · ${def.over}` : `${n} of ${def.spots} spots`;
      count.textContent = label;
    }
    photoGrids[place] = draw;

    function card(p, i) {
      const c = el('div', 'ph-card');
      const sample = !isMedia(p.src);
      c.innerHTML = `
        <div class="ph-img"><span class="ph-num">${i + 1}</span>${sample ? '<span class="ph-sample">sample · replace me</span>' : ''}</div>
        <textarea class="f-input ph-cap" rows="2" placeholder="a little caption…" aria-label="Caption for photo ${i + 1}"></textarea>
        <label class="ph-pos"><span>Keep in view</span><select class="f-input"><option value="">Middle</option><option value="top">Top (faces)</option><option value="bottom">Bottom</option></select></label>`;
      const img = el('img');
      img.alt = '';
      img.loading = 'lazy';
      img.decoding = 'async';
      img.src = siteUrl(p.thumb || p.src);
      img.onerror = () => { img.remove(); c.classList.add('is-missing'); };
      $('.ph-img', c).prepend(img);
      const cap = $('.ph-cap', c);
      cap.value = p.caption || '';
      cap.addEventListener('input', () => { p.caption = cap.value; changed(); autosize(cap); });
      const pos = $('select', c);
      pos.value = /^(top|bottom)$/.test(p.position) ? p.position : '';
      pos.addEventListener('change', () => {
        if (pos.value) p.position = pos.value; else delete p.position;
        changed();
      });
      const row = el('div', 'ph-tools');
      row.appendChild(btn('Replace', 'btn btn-soft btn-sm', () => choose(i)));
      row.appendChild(tools(list(), i, draw, { sideways: true, confirm: 'Remove this photo?' }));
      c.appendChild(row);
      // put it in another place instead: it moves, so it still shows only once
      const move = el('select', 'f-input ph-move');
      move.setAttribute('aria-label', `Move photo ${i + 1} to another place`);
      move.innerHTML = '<option value="">Move to…</option>' + PHOTO_PLACES.filter(x => x.path !== place)
        .map(x => `<option value="${x.path}">${esc(x.name)}</option>`).join('');
      move.addEventListener('change', () => {
        const to = PHOTO_PLACES.find(x => x.path === move.value);
        const arr = list();
        const k = arr.indexOf(p);
        if (!to || k < 0) return;
        arr.splice(k, 1);
        listOf(data, to.path).push(p);
        changed();
        draw();
        if (photoGrids[to.path]) photoGrids[to.path]();
        toast(`Moved to ${to.name} ♡ Remember to Save.`, 'ok');
      });
      c.appendChild(move);
      return c;
    }

    function choose(at) {
      pickFiles('image/*', at == null).then(files => addFiles(files, at));
    }

    async function addFiles(files, at) {
      if (!files.length) return;
      const target = at != null ? list()[at] : null;      // the photo being replaced, wherever it goes meanwhile
      const jobs = files.map(f => {
        const b = { el: el('div', 'ph-card is-busy', `<div class="ph-img"><span class="ph-busy-txt">${esc(f.name || 'photo')}</span></div>`) };
        const bar = progress($('.ph-img', b.el));
        b.set = bar.set;
        return { f, b };
      });
      if (target) busy.push(jobs[0].b);
      else jobs.forEach(j => busy.push(j.b));
      draw();
      let added = 0;
      for (const { f, b } of jobs) {
        try {
          b.set(0.04);
          const { full, thumb } = await preparePhoto(f);
          b.set(0.12);
          const [big, small] = await Promise.all([
            upload(full, f.name, k => b.set(0.12 + k * 0.84)),
            upload(thumb, 'small ' + f.name)
          ]);
          if (target) {
            target.src = big.url;
            target.thumb = small.url;
          } else {
            list().push({ src: big.url, thumb: small.url, caption: '' });
          }
          added++;
          changed();
        } catch (e) {
          toast(whyFailed(e), 'err');
          if (e && e.message === 'locked') relogin();
        }
        const k = busy.indexOf(b);
        if (k >= 0) busy.splice(k, 1);
        draw();
        if (target) break;
      }
      if (added) toast(target ? 'Photo replaced ♡ Remember to Save.' : `${added} photo${added > 1 ? 's' : ''} added ♡ Write captions, then Save.`, 'ok');
    }

    draw();
    return wrap;
  }

  /* ---------- songs ---------- */
  const isBox = s => /^(musicbox|built-?in)$/i.test(String((s && s.src) || '').trim());
  const mmss = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  let hush = null;            // stops the piece you're listening to

  const hasFile = s => isMedia(s.src) || isBox(s);
  const nameOf = s => s.title || 'Untitled';
  const nth = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');

  // Two parts of this page show your songs: "The envelope" (which ones play there, and in what
  // order) and "Our songs" (all of them). What you change in one shows in the other.
  let drawSongs = () => {}, drawOpen = () => {};
  const badges = new Map();             // song -> its little "plays 1st" on its card

  /* the songs for the envelope, in the order you choose them. Each song keeps its place in
     that order: opening: 1, 2, 3… (true is from before there was an order: it counts as 1) */
  const turn = s => (s.opening === true ? 1 : +s.opening || 0);
  const chosen = () => (data.songs || []).filter(s => turn(s) > 0).sort((a, b) => turn(a) - turn(b));
  function number(order) {
    data.songs.forEach(s => delete s.opening);
    order.forEach((s, i) => { s.opening = i + 1; });
  }

  function openSongsField() {
    const box = el('div', 'field open-songs', `<span class="f-label">🎶 Songs when the envelope opens</span><span class="f-help">Choose the 1st song, then the 2nd, then the 3rd… Each one plays from the beginning to the end, then the next one starts by itself. After the last one, the 1st plays again.</span>`);
    const list = el('ol', 'open-list'), sel = el('select', 'f-input'), busy = el('div', 'open-busy');
    sel.addEventListener('change', () => {
      const s = data.songs[+sel.value];
      if (sel.value === '' || !s) return;
      const order = chosen().concat(s);
      number(order);
      changed();
      drawOpen();
      toast(`${nth(order.length)} song for the envelope chosen ♡ Remember to Save.`, 'ok');
    });
    const up = btn('+ Upload a song', 'btn btn-soft btn-sm', () => pickSongs(true).then(files => addSongs(files, busy, { open: true })));
    box.append(list, sel, busy, up);

    drawOpen = () => {
      const songs = data.songs || (data.songs = []), order = chosen(), first = songs.find(hasFile);
      number(order);                      // always 1, 2, 3… without a gap
      list.innerHTML = '';
      order.forEach((s, i) => {
        const row = el('li', 'open-row', `<b class="open-num">${i + 1}</b><span class="open-name">${esc(nameOf(s))}<small>${hasFile(s) ? esc(s.artist || '') : 'no song file yet, so it is skipped'}</small></span>`);
        row.appendChild(tools(order, i, () => { number(order); drawOpen(); }));
        list.appendChild(row);
      });
      if (!order.length) {
        list.appendChild(el('li', 'open-none', first
          ? `Nothing chosen yet, so “${esc(nameOf(first))}” plays, again and again.`
          : 'No songs yet. Upload the first one here ♫'));
      }
      const free = songs.map((s, i) => [s, i]).filter(([s]) => !turn(s));
      sel.innerHTML = `<option value="">${free.length ? `＋ Choose the ${nth(order.length + 1)} song…` : 'All your songs are in the list ♡'}</option>` +
        free.map(([s, i]) => `<option value="${i}"${hasFile(s) ? '' : ' disabled'}>${esc(nameOf(s) + (hasFile(s) ? '' : ' (no song file yet)'))}</option>`).join('');
      sel.value = '';
      sel.setAttribute('aria-label', `Choose the ${nth(order.length + 1)} song for the envelope`);
      sel.disabled = !free.some(([s]) => hasFile(s));
      sel.hidden = !songs.length;
      badges.forEach((b, s) => {
        const at = order.indexOf(s);
        const say = at >= 0 ? `💌 plays ${nth(at + 1)}` : !order.length && s === first ? '💌 opens the envelope' : '';
        b.textContent = say;
        b.hidden = !say;
      });
    };
    drawOpen();
    return box;
  }

  const pickSongs = multiple => pickFiles('audio/*,.mp3,.m4a,.aac,.wav,.ogg', multiple);
  // host = where you see it uploading. o.into = the song that gets this file, o.open = it plays
  // when the envelope opens, too
  async function addSongs(files, host, o = {}) {
    for (const f of files) {
      let blob;
      try { blob = audioBlob(f); } catch (e) { toast(whyFailed(e), 'err'); continue; }
      const busy = el('div', 'song-card is-busy', `<span class="muted">Uploading ${esc(f.name)}…</span>`);
      host.appendChild(busy);
      try {
        const r = await upload(blob, f.name, progress(busy).set);
        let s = o.into;
        if (s && data.songs.includes(s)) {
          const wasBox = isBox(s);
          s.src = r.url;
          delete s.clipStart;                 // a new song: choose its piece again
          if (wasBox || !s.title) {          // the music box's name doesn't fit a real song
            s.title = baseName(f.name) || 'Our song';
            if (wasBox) s.artist = '';
          }
        } else {
          s = { title: baseName(f.name) || 'Our song', artist: '', src: r.url, cover: '' };
          data.songs.push(s);
        }
        if (o.open) number(chosen().concat(s));
        changed();
        toast(o.open ? `${nth(turn(s))} song for the envelope added ♡ Remember to Save.` : 'Song added ♡ Remember to Save.', 'ok');
      } catch (e) {
        toast(whyFailed(e), 'err');
        if (e && e.message === 'locked') relogin();
      }
      busy.remove();
      drawSongs();
    }
  }

  function songsField() {
    const wrap = el('div', 'songs');
    const list = el('div', 'song-list'), busy = el('div', 'song-list');
    const addBox = btn('+ Add the music box', 'btn btn-soft', () => {
      data.songs.push({ title: 'A Little Lullaby', artist: 'music box ♡', src: 'musicbox', cover: '' });
      changed();
      draw();
    });
    const actions = el('div', 'song-actions');
    actions.append(btn('+ Add a song', 'btn btn-primary', () => choose()), addBox);
    wrap.append(list, busy, actions);

    function draw() {
      const songs = data.songs || (data.songs = []);
      if (hush) hush();
      list.innerHTML = '';
      badges.clear();
      songs.forEach((s, i) => list.appendChild(card(s, i)));
      drawOpen();
      addBox.hidden = songs.some(isBox);
      if (!songs.length) list.appendChild(el('p', 'muted', 'No songs yet. Add one below ♫'));
    }
    drawSongs = draw;
    const choose = s => pickSongs(!s).then(files => addSongs(files, busy, { into: s }));

    function card(s, i) {
      const c = el('div', 'song-card');
      const ok = isMedia(s.src) || isBox(s);
      const fileTxt = isBox(s) ? '♫ Built-in music box (no file needed)'
        : isMedia(s.src) ? '✓ Song uploaded'
          : `✗ No song file yet${s.src ? ` <span class="muted">(${esc(s.src)})</span>` : ''}`;
      c.innerHTML = `
        <div class="obj-head"><span class="obj-num">Song ${i + 1} <span class="badge" hidden></span></span></div>
        <div class="two">
          <label class="field"><span class="f-label">Title</span><input class="f-input" data-k="title"></label>
          <label class="field"><span class="f-label">Artist</span><input class="f-input" data-k="artist"></label>
        </div>
        <div class="song-file ${ok ? 'is-ok' : 'is-missing'}"><span class="song-file-txt">${fileTxt}</span></div>`;
      $$('[data-k]', c).forEach(inp => {
        const k = inp.dataset.k;
        inp.value = s[k] || '';
        inp.addEventListener('input', () => { s[k] = inp.value; changed(); if (k === 'title' || k === 'artist') drawOpen(); });
      });
      badges.set(s, $('.badge', c));
      const fileRow = $('.song-file', c);
      if (isMedia(s.src)) {
        const a = el('audio');
        a.controls = true;
        a.preload = 'metadata';
        a.src = s.src;
        fileRow.appendChild(a);
        fileRow.after(cutter(s, a));
      }
      fileRow.appendChild(btn(isMedia(s.src) ? 'Replace song' : isBox(s) ? 'Use my own song instead' : 'Choose song file', 'btn btn-soft btn-sm', () => choose(s)));
      c.appendChild(imageField({ label: 'Cover photo (optional)', path: 'cover', thumbPath: 'coverThumb', help: 'Its own photo. Without one, the song gets a pink cover.' }, s));
      $('.obj-head', c).appendChild(tools(data.songs, i, draw, { confirm: 'Remove this song?' }));
      return c;
    }

    // which piece of the song plays among the covers: slide the window over the song
    function cutter(s, a) {
      const box = el('div', 'cut', `
        <span class="f-label">✂️ The piece that plays in "The Soundtrack of Us"</span>
        <span class="f-help">Slide the pink window to the best part of the song.</span>
        <div class="cut-strip"><input type="range" min="0" step="1" aria-label="Where the piece starts"><i></i></div>
        <div class="cut-row"><b class="cut-time"></b><span class="cut-tools"></span></div>
        <div class="cut-row cut-lens"><span class="muted">How long</span><div class="seg" role="group" aria-label="How long the piece is"></div></div>
        <p class="f-help cut-short" hidden></p>`);
      const strip = $('.cut-strip', box), range = $('input', box), head = $('i', strip), seg = $('.seg', box);
      let dur = 0, listening = false, slow = false;
      const len = () => Math.max(5, Math.min(CUT, +s.clipLen || CUT));
      const most = () => Math.max(0, Math.floor(dur - len()));
      const from = () => Math.min(Math.max(0, +s.clipStart || 0), dur ? most() : Infinity);

      const listen = btn('▶ Listen', 'btn btn-soft btn-sm', () => (listening ? stop() : play()));
      const tools = $('.cut-tools', box);
      const nudge = (text, title, by) => {
        const b = btn(text, 'tool', () => setFrom(from() + by, true));
        b.title = title;
        b.setAttribute('aria-label', title);
        tools.appendChild(b);
      };
      nudge('‹', 'One second earlier', -1);
      nudge('›', 'One second later', 1);
      tools.appendChild(listen);

      function show() {
        const L = len(), f = from();
        box.classList.toggle('is-waiting', !dur);
        const all = dur > 0 && dur <= L + .5;
        $('.cut-short', box).hidden = !all;
        $('.cut-short', box).textContent = all ? `This song is only ${Math.round(dur)} seconds long, so all of it plays.` : '';
        strip.hidden = all;
        range.max = String(most() || 1);
        range.value = String(f);
        range.disabled = !dur;
        strip.style.setProperty('--w', dur ? Math.max(4, L / dur * 100).toFixed(2) + '%' : '20%');
        $('.cut-time', box).textContent = !dur ? (slow ? 'Press ▶ Listen to open the song' : 'Opening the song…') : all ? 'The whole song' : `${mmss(f)} to ${mmss(f + L)}`;
        seg.innerHTML = '';
        CUTS.forEach(n => seg.appendChild(btn(n + 's', 'seg-btn' + (n === L ? ' is-on' : ''), () => {
          s.clipLen = n;
          if (dur) s.clipStart = Math.round(from());
          changed();
          show();
          if (listening) play();
        })));
      }
      function setFrom(v, again) {
        s.clipStart = Math.round(Math.max(0, Math.min(v, most())));
        changed();
        show();
        if (listening && again) play();
      }
      range.addEventListener('input', () => setFrom(+range.value, false));
      range.addEventListener('change', () => { if (listening) play(); });

      // it plays exactly what will be heard on the website
      function play() {
        if (hush && hush !== stop) hush();
        hush = stop;
        listening = true;
        listen.textContent = '■ Stop';
        a.currentTime = from();
        a.play().catch(() => { stop(); toast("Couldn't play that song.", 'err'); });
      }
      function stop() {
        if (hush === stop) hush = null;
        if (!listening) return;
        listening = false;
        listen.textContent = '▶ Listen';
        head.style.opacity = '0';
        a.pause();
      }
      a.addEventListener('timeupdate', () => {
        if (!listening) return;
        const t = a.currentTime;
        head.style.left = (t / (dur || 1) * 100).toFixed(2) + '%';
        head.style.opacity = '1';
        if (t >= from() + len() - .05) stop();
      });
      a.addEventListener('pause', () => { if (listening && !a.seeking) stop(); });
      a.addEventListener('loadedmetadata', () => { if (isFinite(a.duration)) { dur = a.duration; show(); } });
      a.addEventListener('error', () => { $('.cut-time', box).textContent = "This song file can't be opened"; });
      setTimeout(() => { if (!dur && !a.error) { slow = true; show(); } }, 5000);     // (iPhones may wait for a tap first)
      show();
      return box;
    }

    draw();
    return wrap;
  }

  /* ---------- your voice ---------- */
  function audioField(def, root) {
    const wrap = el('div', 'field', labelHtml(def));
    const box = el('div', 'audio-box');
    wrap.appendChild(box);
    function draw() {
      const v = get(root, def.path) || '';
      box.innerHTML = '';
      if (v) {
        const a = el('audio');
        a.controls = true;
        a.preload = 'none';
        a.src = siteUrl(v);
        const row = el('div', 'row');
        row.append(btn('Replace', 'btn btn-soft btn-sm', choose), btn('Remove', 'btn btn-soft btn-sm', () => {
          put(root, def.path, '');
          changed();
          draw();
        }));
        box.append(a, row);
      } else {
        box.appendChild(btn('🎙️ Upload a recording', 'btn btn-soft', choose));
      }
    }
    function choose() {
      pickFiles('audio/*,.mp3,.m4a,.aac,.wav,.ogg', false).then(async ([f]) => {
        if (!f) return;
        let blob;
        try { blob = audioBlob(f); } catch (e) { toast(whyFailed(e), 'err'); return; }
        const bar = progress(box, 'Uploading…');
        try {
          const r = await upload(blob, f.name, bar.set);
          put(root, def.path, r.url);
          changed();
          draw();
          toast('Your voice is added ♡ Remember to Save.', 'ok');
        } catch (e) {
          bar.remove();
          toast(whyFailed(e), 'err');
          if (e && e.message === 'locked') relogin();
        }
      });
    }
    draw();
    return wrap;
  }

  /* ---------- sound effects ---------- */
  function soundField(def, root) {
    const name = def.path.split('.').pop();
    const row = el('div', 'snd', `<span class="snd-label">${esc(def.label)}</span><div class="seg" role="group" aria-label="${esc(def.label)}"></div>`);
    const seg = $('.seg', row);
    const play = btn('▶', 'tool snd-play', () => {
      const v = value();
      if (v === 'built-in') { if (window.SFX && window.SFX.preview) window.SFX.preview(name); }
      else if (v) {
        const a = new Audio(siteUrl(v));
        a.volume = 0.8;
        a.play().catch(() => toast("Couldn't play that sound.", 'err'));
      }
    });
    play.setAttribute('aria-label', 'Listen');
    row.appendChild(play);
    function value() {
      const v = get(root, def.path);
      if (v === undefined || v === null || v === true || /^(built-?in|default)$/i.test(String(v).trim())) return 'built-in';
      if (v === false) return '';
      return String(v).trim();
    }
    function draw() {
      const v = value();
      const mine = !!v && v !== 'built-in';
      seg.innerHTML = '';
      seg.appendChild(btn('Built-in', 'seg-btn' + (v === 'built-in' ? ' is-on' : ''), () => { put(root, def.path, 'built-in'); changed(); draw(); }));
      seg.appendChild(btn('Off', 'seg-btn' + (v === '' ? ' is-on' : ''), () => { put(root, def.path, ''); changed(); draw(); }));
      seg.appendChild(btn(mine ? 'My sound ✓' : 'My sound…', 'seg-btn' + (mine ? ' is-on' : ''), choose));
      play.disabled = !v;
    }
    function choose() {
      pickFiles('audio/*,.mp3,.m4a,.aac,.wav,.ogg', false).then(async ([f]) => {
        if (!f) return;
        let blob;
        try { blob = audioBlob(f); } catch (e) { toast(whyFailed(e), 'err'); return; }
        const bar = progress(row);
        try {
          const r = await upload(blob, f.name, bar.set);
          put(root, def.path, r.url);
          changed();
          toast('Sound added ♡ Remember to Save.', 'ok');
        } catch (e) {
          toast(whyFailed(e), 'err');
          if (e && e.message === 'locked') relogin();
        }
        bar.remove();
        draw();
      });
    }
    draw();
    return row;
  }

  /* ---------- codes ---------- */
  function codesField() {
    const f = el('form', 'form codes');
    f.autocomplete = 'off';
    f.innerHTML = `
      <p class="muted">The website code opens the website: you give that one to your love. Your admin code opens this page. Each one is 4 to 8 numbers. Leave a box empty to keep that code as it is.</p>
      <label class="field"><span class="f-label">New website code</span><input class="f-input code" data-k="client" inputmode="numeric" pattern="[0-9]*" maxlength="8"></label>
      <label class="field"><span class="f-label">New admin code, only for you</span><input class="f-input code" data-k="admin" inputmode="numeric" pattern="[0-9]*" maxlength="8"></label>
      <label class="field"><span class="f-label">Your current admin code</span><span class="f-help">To make sure it's really you.</span><input class="f-input code" data-k="current" inputmode="numeric" pattern="[0-9]*" maxlength="8" required></label>
      <p class="form-msg" role="alert"></p>
      <button class="btn btn-primary" type="submit">Change codes</button>`;
    f.addEventListener('submit', async e => {
      e.preventDefault();
      const v = k => $(`[data-k="${k}"]`, f).value.trim();
      const msg = $('.form-msg', f);
      const body = { current: v('current'), admin: v('admin'), client: v('client') };
      if (!body.admin && !body.client) { msg.textContent = 'Type a new code first.'; return; }
      if ([body.admin, body.client].some(c => c && !/^\d{4,8}$/.test(c))) { msg.textContent = 'Codes need 4 to 8 numbers.'; return; }
      msg.textContent = '';
      const r = await send('admin/codes', body);
      if (r.ok) {
        $$('input', f).forEach(i => { i.value = ''; });
        toast('Codes changed ♡ Remember the new ones!', 'ok');
        return;
      }
      msg.textContent = r.j.error === 'wrong' ? "That's not your current admin code."
        : r.j.error === 'same' ? 'The two codes must be different.'
          : r.status === 401 ? 'Please log in again.' : 'Something went wrong. Please try again.';
    });
    return f;
  }

  /* ---------- more websites, each one made from a link ---------- */
  let showSites = () => {};
  const mb = n => (n >= 1e6 ? Math.round(n / MB) + ' MB' : n ? 'under 1 MB' : 'empty');

  function sitesField() {
    const wrap = el('div', 'sites', `
      <p class="sec-hint">Your own website stays exactly as it is. The new one is separate: it has its own link, its own codes, and its own photos, songs and words.</p>
      <ol class="steps">
        <li>Write who it is for, and make a link.</li>
        <li>Send them the link. When they open it, they choose the name of their website and their codes.</li>
        <li>Then they get a page like this one, where they add their own photos, songs and words.</li>
      </ol>
      <form class="site-form" autocomplete="off">
        <label class="field"><span class="f-label">Who is it for?</span><span class="f-help">They see this name when they open the link.</span><input class="f-input" maxlength="40" placeholder="for example Juan"></label>
        <button class="btn btn-primary" type="submit">Make a link</button>
      </form>
      <div class="site-list"></div>
      <p class="f-help site-space"></p>`);
    const list = $('.site-list', wrap), name = $('input', wrap), make = $('button', wrap);
    const gone = new Set();               // (the list can be a minute behind)
    let links = null, busy = false;

    async function ask(path, method, body) {
      const r = await call('admin/sites' + path, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
      if (r.ok) return r.j;
      if (r.status === 401) { relogin(); toast('Enter your admin code again.'); } else {
        toast(r.status === 0 ? 'No internet connection. Please try again.' : r.j.error === 'day' ? whyFailed('day') : 'Something went wrong. Please try again.', 'err');
      }
      return null;
    }
    showSites = async () => {
      if (busy) return;
      busy = true;
      if (!links) list.innerHTML = '<p class="muted">Looking for your links…</p>';
      const j = await ask('', 'GET');
      busy = false;
      if (!j) { if (!links) list.innerHTML = ''; return; }
      // (a link you made a moment ago may not be in the list yet)
      const now = (j.links || []).filter(l => !gone.has(l.key)), late = (links || []).filter(l => Date.now() - l.at < 9e4 && !now.some(x => x.key === l.key));
      links = late.concat(now);
      draw();
      $('.site-space', wrap).textContent = `All websites share your free storage: ${mb(j.all)} of 1 GB is used, ${mb(j.own)} of it by your own website. A website made from a link can use ${Math.round(j.each / MB)} MB.`;
    };

    function draw() {
      list.innerHTML = '';
      links.forEach(l => list.appendChild(card(l)));
    }

    function card(l) {
      const who = l.label || 'Someone', start = `${location.origin}/new/${l.key}`, home = `${location.origin}/${l.site}/`;
      const link = l.site && !l.again ? home : start;
      const state = !l.site ? 'waiting for them' : l.again ? 'waiting for new codes' : `✓ made · ${mb(l.bytes)}`;
      const c = el('div', 'obj-card site-card', `
        <div class="site-top"><b>${esc(who)}</b><span class="site-state${l.site && !l.again ? ' is-ok' : ''}">${esc(state)}</span></div>
        <p class="f-help">${!l.site ? 'Send this link:' : l.again ? `Send this link again. The photos, songs and words of ${esc(nice(home))} stay.` : 'Their website:'}</p>
        <code class="site-url">${esc(nice(link))}</code>`);
      const row = el('div', 'row');
      row.appendChild(btn('Copy link', 'btn btn-primary btn-sm', () => copy(link)));
      if (navigator.share) {
        row.appendChild(btn('Share…', 'btn btn-soft btn-sm', () => {
          navigator.share(l.site && !l.again ? { url: link } : { text: 'Make your own website here ♡', url: link }).catch(() => { /* changed your mind */ });
        }));
      }
      const rare = el('div', 'row site-rare');
      if (!l.site) rare.appendChild(btn('Cancel this link', 'btn-text', () => remove(l, who)));
      else {
        if (!l.again) rare.appendChild(btn('They forgot their code', 'btn-text', () => again(l, who)));
        rare.appendChild(btn('Delete website', 'btn-text', () => remove(l, who)));
      }
      c.append(row, rare);
      return c;
    }

    async function again(l, who) {
      if (!confirm(`Let ${who} make new codes? Then send them the link you will see here. Their photos, songs and words stay.`)) return;
      const j = await ask('/' + l.key, 'POST', { again: true });
      if (!j) return;
      l.again = true;
      draw();
      toast(`Now send ${who} the link again ♡`, 'ok');
    }

    async function remove(l, who) {
      if (!l.site) {
        if (!confirm(`Cancel the link for ${who}? It will stop working.`)) return;
      } else {
        const typed = prompt(`This deletes the website of ${who} with all its photos, songs and words. It can't be undone.\n\nTo delete it, type its name: ${l.site}`);
        if (typed == null) return;
        if (typed.trim().toLowerCase() !== l.site) { toast('Nothing was deleted: the name is different.'); return; }
      }
      const r = await call('admin/sites/' + l.key + (l.site ? '/' + l.site : ''), { method: 'DELETE' });
      if (r.ok || r.status === 404) {
        gone.add(l.key);
        links = links.filter(x => x !== l);
        draw();
        toast(l.site ? 'The website is deleted.' : 'The link is cancelled.', 'ok');
      } else if (r.j.error === 'name') {          // they made it just now
        l.site = r.j.site;
        draw();
        toast(`${who} made the website just now, so the link wasn't cancelled.`);
      } else if (r.status === 401) { relogin(); toast('Enter your admin code again.'); } else toast(r.j.error === 'day' ? whyFailed('day') : 'Something went wrong. Please try again.', 'err');
    }

    $('form', wrap).addEventListener('submit', async e => {
      e.preventDefault();
      const label = name.value.trim();
      if (!label) { toast('Write who it is for first ♡'); name.focus(); return; }
      make.disabled = true;
      const j = await ask('', 'POST', { label });
      make.disabled = false;
      if (!j) return;
      name.value = '';
      links = [j.link].concat(links || []);
      draw();
      toast(`The link for ${label} is ready. Copy it and send it ♡`, 'ok');
    });
    return wrap;
  }

  boot();
})();
