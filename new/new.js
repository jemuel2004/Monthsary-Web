/* ==========================================================================
   For You ♡ — the page behind a link you send to a friend
   They choose the name of their website and two codes. Then the website is
   there, and they go on to its own admin page to add photos, songs and words.
   (No need to edit this file.)
   ========================================================================== */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const key = location.pathname.split('/').filter(Boolean)[1] || '';
  const API = '/api/new/' + encodeURIComponent(key);
  function write(el, name) {                     // (a long address breaks before the name, not inside it)
    const b = document.createElement('b');
    b.textContent = name + '/';
    el.replaceChildren(location.host + '/', document.createElement('wbr'), b);
  }
  let site = '';                   // set = this link has a website already (then it only makes new codes)

  function show(name) {
    ['Loading', 'Form', 'Made', 'Gone'].forEach(s => { $('screen' + s).hidden = s !== name; });
  }
  async function call(path = '', body) {
    try {
      const r = await fetch(API + path, body ? {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
      } : { cache: 'no-store' });
      return { status: r.status, j: await r.json().catch(() => ({})) };
    } catch (_) {
      return { status: 0, j: {} };
    }
  }
  function made(name) {
    write($('madeUrl'), name);
    $('toAdmin').href = `/${name}/admin/`;
    $('toSite').href = `/${name}/`;
    show('Made');
  }

  async function start() {
    const r = key ? await call() : { status: 404 };
    if (r.status === 200 && r.j.ok) {
      if (!r.j.open) return made(r.j.site);
      if (r.j.label) { $('hello').textContent = `Hi ${r.j.label} ♡`; $('hello').hidden = false; }
      if (r.j.site) {
        site = r.j.site;
        $('formTitle').textContent = 'Make new codes';
        $('lead').textContent = 'For your website below. Your photos, songs and words are all still there.';
        write($('againUrl'), site);
        $('againBox').hidden = false;
        $('nameBox').hidden = true;
        $('go').textContent = 'Save my new codes ♡';
      }
      drawUrl();
      return show('Form');
    }
    if (r.status !== 404) {
      $('goneText').textContent = r.status === 0 ? 'No internet connection. Check it and try again.' : 'Something went wrong. Please try again in a moment.';
    }
    show('Gone');
  }

  /* ---------- the name becomes the link: "Juan & Maria" -> juan-and-maria ---------- */
  const slug = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’]/g, '').replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+/, '').slice(0, 30).replace(/-+$/, '');
  let askT = 0, asked = '', state = '';          // state: '' | 'free' | 'taken' | 'bad'
  function say(text, kind) {
    $('free').textContent = text;
    $('free').className = 'new-free' + (kind ? ' is-' + kind : '');
  }
  const drawUrl = () => write($('url'), slug($('name').value) || 'your-name');
  $('name').addEventListener('input', () => {
    drawUrl();
    clearTimeout(askT);
    const n = slug($('name').value);
    if (n === asked && state) return;
    asked = n;
    state = '';
    if (!n) return say("This will be its link. It can't be changed later.");
    if (n.length < 3) return say('Use at least 3 letters or numbers.');
    say('Looking if this name is free…');
    askT = setTimeout(async () => {
      const r = await call('/' + n);
      if (n !== asked) return;                    // (they typed on)
      if (r.status !== 200) return say('');
      state = r.j.free ? 'free' : r.j.good ? 'taken' : 'bad';
      if (r.j.free) say('✓ This name is free', 'ok');
      else say(r.j.good ? 'This name is taken. Try another one.' : "This name can't be used. Try another one.", 'no');
    }, 350);
  });

  $('form').addEventListener('submit', async e => {
    e.preventDefault();
    const name = site || slug($('name').value), admin = $('admin').value.trim(), client = $('client').value.trim(), msg = $('msg');
    const wrong = (text, id) => { msg.textContent = text; if (id) $(id).focus(); };
    msg.textContent = '';
    if (name.length < 3) return wrong('Give your website a name, with at least 3 letters or numbers.', 'name');
    if (!site && name === asked && (state === 'taken' || state === 'bad')) return wrong('Choose another name for your website first.', 'name');
    if (!/^\d{4,8}$/.test(admin)) return wrong('Your admin code needs 4 to 8 numbers.', 'admin');
    if (!/^\d{4,8}$/.test(client)) return wrong('The website code needs 4 to 8 numbers.', 'client');
    if (admin === client) return wrong('The two codes need to be different.', 'client');
    $('go').disabled = true;
    const r = await call('', { name, admin, client });
    if (r.status === 200 && r.j.ok) { location.replace(`/${r.j.site}/admin/`); return; }
    $('go').disabled = false;
    if (r.j.error === 'made') return made(r.j.site);
    if (r.j.error === 'gone') return show('Gone');
    if (r.j.error === 'taken' || r.j.error === 'name') {
      asked = name;
      state = 'taken';
      say('This name is taken. Try another one.', 'no');
      return wrong('Someone has this name already. Choose another one.', 'name');
    }
    wrong(r.status === 0 ? 'No internet connection. Please try again.'
      : r.j.error === 'day' ? "The free storage can't take more today. Please try again tomorrow."
        : 'Something went wrong. Please try again.');
  });
  $('againBtn').addEventListener('click', () => location.reload());

  start();
})();
