/* ==========================================================================
   For You ♡ — the main admin page
   Creates and deletes the accounts of the other admins, and shows the link of
   every website. Photos, songs and words are not here: each website has its
   own admin page for those. (No need to edit this file.)
   ========================================================================== */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const MB = 1024 * 1024;
  const HOME = location.origin + '/';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nice = link => link.replace(/^https?:\/\//, '');
  const size = n => (n >= 1e6 ? Math.round(n / MB) + ' MB' : n ? 'under 1 MB' : 'empty');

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
  let toastT = 0;
  function toast(msg, kind) {
    const t = $('toast');
    t.textContent = msg;
    t.className = 'toast is-shown' + (kind ? ' is-' + kind : '');
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove('is-shown'), kind === 'err' ? 5200 : 3600);
  }
  async function copy(link) {
    try { await navigator.clipboard.writeText(link); toast('Link copied ♡ ' + nice(link), 'ok'); }
    catch (_) { prompt('Copy this link:', link); }
  }

  /* ---------- talking to the little server ---------- */
  async function call(path, method = 'GET', body) {
    try {
      const r = await fetch('/api/main/' + path, {
        method, cache: 'no-store', credentials: 'same-origin',
        ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {})
      });
      const j = await r.json().catch(() => ({}));
      return { status: r.status, ok: r.ok && j.ok === true, j };
    } catch (_) {
      return { status: 0, ok: false, j: {} };
    }
  }
  const whyNot = r => (r.status === 0 ? 'No internet connection. Please try again.'
    : r.j.error === 'day' ? "The free storage can't take more today. Please try again tomorrow."
      : 'Something went wrong. Please try again.');
  // for everything after logging in: gives the answer, or says why there is none
  async function ask(path, method, body) {
    const r = await call('accounts' + path, method, body);
    if (r.ok) return r.j;
    if (r.status === 401) relogin();
    else toast(whyNot(r), 'err');
    return null;
  }

  // The password never leaves this page the way you type it. It's scrambled first, and slowly on
  // purpose, so that trying out many passwords takes very long. The server only gets the result.
  async function scramble(password) {
    const bytes = t => new TextEncoder().encode(t);
    const key = await crypto.subtle.importKey('raw', bytes(password.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes('for-you/main-admin'), iterations: 600000 }, key, 256);
    return Array.from(new Uint8Array(bits), b => b.toString(16).padStart(2, '0')).join('');
  }

  /* ---------- logging in ---------- */
  function show(name) {
    ['Loading', 'Login', 'First', 'Error'].forEach(s => { $('screen' + s).hidden = s !== name; });
    $('home').hidden = name !== 'Home';
    $('logoutBtn').hidden = name !== 'Home';
    if (name === 'Login') setTimeout(() => $($('user').value ? 'pass' : 'user').focus(), 60);
  }
  function fail(text) {
    $('errorText').textContent = text;
    show('Error');
  }
  async function start() {
    const r = await call('me');
    if (r.status === 0) return fail("Can't reach the website right now. Check your internet and try again.");
    if (!r.ok) return fail('Something went wrong. Please try again in a moment.');
    if (r.j.main) open(r.j); else show('Login');
  }
  function open(me) {
    show('Home');
    about(me);
    load();
  }
  function about(me) {
    $('firstPass').hidden = !me.first;
    $('who').textContent = `you log in as “${me.user}”`;
    $('newUser').value = me.user;
  }
  function relogin() {
    show('Login');
    $('loginMsg').textContent = 'Please log in again.';
  }
  // a button that is busy for a moment
  async function busy(b, text, work) {
    const was = b.textContent;
    b.disabled = true;
    b.textContent = text;
    try { return await work(); } finally { b.disabled = false; b.textContent = was; }
  }

  $('loginForm').addEventListener('submit', async e => {
    e.preventDefault();
    const user = $('user').value.trim(), pass = $('pass').value, msg = $('loginMsg');
    msg.textContent = '';
    if (!user || !pass) { msg.textContent = 'Type your username and your password.'; return; }
    if (!window.crypto || !crypto.subtle) { msg.textContent = 'This page only works on a link that starts with https.'; return; }
    const r = await busy($('loginGo'), 'Opening…', async () => call('login', 'POST', { user, key: await scramble(pass) }));
    if (r.ok) {
      $('pass').value = '';
      return open(r.j);
    }
    if (r.j.error === 'setup') return show('First');
    msg.textContent = r.j.error === 'wrong' ? 'Wrong username or password.'
      : r.status === 429 ? 'Too many tries. Please wait 10 minutes.' : whyNot(r);
  });
  $('logoutBtn').addEventListener('click', async () => {
    await call('logout', 'POST', {});
    location.reload();
  });
  $('againBtn').addEventListener('click', () => location.reload());
  document.querySelectorAll('[data-show]').forEach(b => b.addEventListener('click', () => {
    const f = $(b.dataset.show), on = f.type === 'password';
    f.type = on ? 'text' : 'password';
    b.textContent = on ? 'Hide' : 'Show';
  }));

  /* ---------- your own username and password ---------- */
  $('toChange').addEventListener('click', () => {
    $('change').open = true;
    $('change').scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => $('newPass').focus({ preventScroll: true }), 500);
  });
  $('changeForm').addEventListener('submit', async e => {
    e.preventDefault();
    const user = $('newUser').value.trim(), next = $('newPass').value, old = $('oldPass').value, msg = $('changeMsg');
    msg.textContent = '';
    if (!/^\S{3,40}$/.test(user)) { msg.textContent = 'Your username needs at least 3 letters or numbers, without spaces.'; return; }
    if (next && next.length < 8) { msg.textContent = 'Your new password needs at least 8 letters, numbers or signs.'; return; }
    if (!old) { msg.textContent = 'Type the password you have now, too.'; return; }
    const r = await busy($('changeGo'), 'Saving…', async () =>
      call('change', 'POST', { user, key: await scramble(old), ...(next ? { next: await scramble(next) } : {}) }));
    if (r.ok) {
      $('newPass').value = $('oldPass').value = '';
      $('change').open = false;
      about(r.j);
      return toast('Saved ♡ Use it the next time you log in.', 'ok');
    }
    if (r.status === 401 && r.j.error !== 'wrong') return relogin();
    msg.textContent = r.j.error === 'wrong' ? "That's not the password you have now."
      : r.j.error === 'same' ? 'Choose a password that is new.' : whyNot(r);
  });

  /* ---------- the accounts ---------- */
  const gone = new Set();                 // (the list can be a minute behind)
  let links = null, loading = false;

  async function load() {
    if (loading) return;
    loading = true;
    if (!links) $('list').innerHTML = '<p class="muted">Looking for the accounts…</p>';
    const j = await ask('', 'GET');
    loading = false;
    if (!j) { if (!links) $('list').innerHTML = ''; return; }
    // (an account you made a moment ago may not be in the list yet)
    const now = (j.links || []).filter(l => !gone.has(l.key));
    const late = (links || []).filter(l => Date.now() - l.at < 9e4 && !now.some(x => x.key === l.key));
    links = late.concat(now);
    draw();
    const mine = el('div', 'card site-card', `<div class="site-top"><b>The first website</b><span class="site-state is-ok">✓ yours${j.own ? ' · ' + size(j.own) : ''}</span></div>`);
    mine.append(twoLinks(HOME), el('p', 'f-help site-note', "It can't be deleted here. You change its codes on its own admin page."));
    $('own').replaceChildren(mine);
    $('space').textContent = `All websites share your free storage of 1 GB: ${j.all ? size(j.all) + ' is used' : 'nothing is used yet'}. The website of an account can use ${Math.round(j.each / MB)} MB.`;
  }

  function draw() {
    $('count').textContent = links.length ? `(${links.length})` : '';
    $('list').replaceChildren(...(links.length ? links.map(card) : [el('p', 'muted', 'No accounts yet. Create the first one above ♡')]));
  }

  // every website has two links: the website, and the admin page where its photos, songs and words are set
  function twoLinks(home) {
    const box = el('div', 'links');
    [['The website', 'opens with the website code', home], ['Its admin page', 'opens with the admin code', home + 'admin/']].forEach(([what, how, link]) => {
      const row = el('div', 'link-row', `<span class="link-for">${what}<small>${how}</small></span><a class="link-url" href="${esc(link)}" target="_blank" rel="noopener">${esc(nice(link))}</a>`);
      row.appendChild(btn('Copy', 'btn btn-soft btn-sm', () => copy(link)));
      box.appendChild(row);
    });
    return box;
  }

  function card(l) {
    const who = l.label || 'Someone', start = `${HOME}new/${l.key}`, home = l.site ? `${HOME}${l.site}/` : '';
    const waiting = !l.site || l.again;
    const state = !l.site ? 'waiting for them' : l.again ? 'waiting for new codes' : `✓ ready · ${size(l.bytes)}`;
    const c = el('div', 'card site-card', `<div class="site-top"><b>${esc(who)}</b><span class="site-state${waiting ? '' : ' is-ok'}">${esc(state)}</span></div>`);
    if (waiting) {
      c.append(el('p', 'f-help', l.site ? 'Send them this link again. Their photos, songs and words stay.' : 'Send them this link, so they can make their website:'), el('code', 'site-url', esc(nice(start))));
      const row = el('div', 'row');
      row.appendChild(btn('Copy link', 'btn btn-primary btn-sm', () => copy(start)));
      if (navigator.share) {
        row.appendChild(btn('Share…', 'btn btn-soft btn-sm', () => {
          navigator.share({ text: 'Make your own website here ♡', url: start }).catch(() => { /* changed your mind */ });
        }));
      }
      c.appendChild(row);
    }
    if (l.site) c.appendChild(twoLinks(home));
    const rare = el('div', 'row site-rare');
    if (!waiting) rare.appendChild(btn('They forgot their code', 'btn-text', () => again(l, who)));
    rare.appendChild(btn('Delete account', 'btn-text', () => remove(l, who)));
    c.appendChild(rare);
    return c;
  }

  async function again(l, who) {
    if (!confirm(`Let ${who} make new codes? Then send them the link you will see here. Their photos, songs and words stay.`)) return;
    if (!(await ask('/' + l.key, 'POST', { again: true }))) return;
    l.again = true;
    draw();
    toast(`Now send ${who} the link again ♡`, 'ok');
  }

  async function remove(l, who) {
    if (!l.site) {
      if (!confirm(`Delete the account of ${who}? The link you sent will stop working.`)) return;
    } else {
      const typed = prompt(`This deletes the account of ${who}, and the website with all its photos, songs and words. It can't be undone.\n\nTo delete it, type the name of the website: ${l.site}`);
      if (typed == null) return;
      if (typed.trim().toLowerCase() !== l.site) { toast('Nothing was deleted: the name is different.'); return; }
    }
    const r = await call('accounts/' + l.key + (l.site ? '/' + l.site : ''), 'DELETE');
    if (r.ok || r.status === 404) {
      gone.add(l.key);
      links = links.filter(x => x !== l);
      draw();
      toast(`The account of ${who} is deleted.`, 'ok');
    } else if (r.j.error === 'name') {            // they made their website just now
      l.site = r.j.site;
      draw();
      toast(`${who} made a website just now, so nothing was deleted.`);
    } else if (r.status === 401) relogin();
    else toast(whyNot(r), 'err');
  }

  $('newForm').addEventListener('submit', async e => {
    e.preventDefault();
    const label = $('newName').value.trim();
    if (!label) { toast('Write who it is for first ♡'); $('newName').focus(); return; }
    const j = await busy($('newGo'), 'Creating…', () => ask('', 'POST', { label }));
    if (!j) return;
    $('newName').value = '';
    links = [j.link].concat(links || []);
    draw();
    toast(`The account for ${label} is ready. Copy the link and send it ♡`, 'ok');
  });

  start();
})();
