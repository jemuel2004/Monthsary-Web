/* ==========================================================================
   For You ♡ — the little server behind your admin page
   Runs on Cloudflare, inside the Worker (see worker/index.js). Photos, songs,
   words and codes are kept in Cloudflare KV storage, connected to the Worker
   as "LOVE". One storage holds every website, each in its own drawer:

     auth, content, public, m:<id>        the first website: yours
     s:<name>:auth, s:<name>:content, …   a website made from a link
     n:<name>                             the names that are taken
     i:<key>                              the accounts: each one is a link that
                                          makes one website
     main                                 the login of the main admin, once you
                                          chose your own

   (No need to edit this file.)
   ========================================================================== */

const MB = 1024 * 1024;
const MAX_MEDIA = 25 * MB;        // Cloudflare KV holds up to 25 MB per file
const MAX_CONTENT = 2 * MB;
const SITE_MAX = 150 * MB;        // the photos and songs of one website made from a link
const ALL_MAX = 1024 * MB;        // the free storage, for all websites together
const WEEK = 7 * 86400;
const CODE_RE = /^\d{4,8}$/;
const COOKIE = { client: 'lv_c', admin: 'lv_a', main: 'lv_m' };
const enc = new TextEncoder();

// site: '' for the first website, or the name of one made from a link
export async function onRequest({ request, env, params, site = '' }) {
  const parts = [].concat(params.path || []).map(String);
  try {
    const res = await route(request, env, site, parts);
    return request.method === 'HEAD' ? new Response(null, res) : res;
  } catch (err) {
    const message = String((err && err.message) || err);
    // the free storage takes 1,000 changes a day, for all websites together
    if (/limit/i.test(message)) return json({ ok: false, error: 'day', message }, 503);
    return json({ ok: false, error: 'server', message }, 500);
  }
}

async function route(req, env, site, [a, b, c, d]) {
  const m = req.method === 'HEAD' ? 'GET' : req.method;
  const db = env.LOVE ? drawer(env.LOVE, site) : null;
  if (a === 'hello' && m === 'GET') return hello(db);
  if (!db) return json({ ok: false, error: 'no-kv' }, 503);

  if (a === 'unlock' && m === 'POST') return unlock(req, db);
  if (a === 'logout' && m === 'POST') return logout(req, db);
  if (a === 'content' && m === 'GET') {
    if (!(await session(req, db))) return locked();
    return json({ ok: true, content: await readContent(db) });
  }
  if (a === 'media' && b && m === 'GET') {
    if (!(await session(req, db))) return locked();
    return media(req, db, b);
  }
  if (a === 'new' && b && !site) return newSite(req, env.LOVE, m, b, c);
  if (a === 'main' && !site) return mainAdmin(req, db, env.LOVE, m, b, c, d);

  if (a === 'admin') {
    if (b === 'setup' && m === 'POST') return site ? notFound() : setup(req, db);      // (the others start from a link)
    const admin = await session(req, db, 'admin');
    if (b === 'me' && m === 'GET') return json({ ok: true, admin: !!admin, ready: !!(await getAuth(db, true)) });
    if (!admin) return locked();
    if (b === 'content' && m === 'GET') {
      const saved = await db.get('content');
      return json({ ok: true, content: saved || firstContent(db), fresh: !saved });
    }
    if (b === 'content' && m === 'PUT') return saveContent(req, db);
    if (b === 'media' && !c && m === 'POST') return upload(req, db);
    if (b === 'media' && !c && m === 'GET') return json({ ok: true, media: await listMedia(db) });
    if (b === 'media' && c && m === 'DELETE') {
      if (validId(c)) await db.delete('m:' + c);
      space.delete(site);
      return json({ ok: true });
    }
    if (b === 'codes' && m === 'POST') return changeCodes(req, db);
  }
  return notFound();
}

/* ---------- every website has its own drawer in the storage ---------- */
function drawer(kv, site) {
  const pre = site ? `s:${site}:` : '';
  return {
    site,
    home: site ? `/${site}/` : '/',
    get: k => kv.get(pre + k, { type: 'json' }),
    file: k => kv.getWithMetadata(pre + k, { type: 'arrayBuffer', cacheTtl: 86400 }),
    put: (k, v, o) => kv.put(pre + k, v, o),
    delete: k => kv.delete(pre + k),
    list: async start => (await allKeys(kv, pre + start)).map(k => ({ id: k.name.slice((pre + start).length), ...(k.metadata || {}) }))
  };
}
async function allKeys(kv, prefix) {
  const out = [];
  let cursor;
  do {
    const r = await kv.list({ prefix, cursor });
    out.push(...r.keys);
    cursor = r.list_complete ? null : r.cursor;
  } while (cursor);
  return out;
}

/* ---------- what the lock screen needs before she types ---------- */
async function hello(db) {
  if (!db) return json({ api: 1, kv: false, ready: false, codeLength: 6, public: null });
  const [auth, pub] = await Promise.all([getAuth(db, true), db.get('public')]);
  return json({ api: 1, kv: true, ready: !!auth, codeLength: auth ? auth.client.len : 6, public: pub || null });
}

/* ---------- the codes ---------- */
const tries = new Map();
const WINDOW = 10 * 60e3, MAX_TRIES = 12;
const tooMany = (ip, most = MAX_TRIES) => { const t = tries.get(ip); return !!t && t.n >= most && Date.now() - t.at < WINDOW; };
function missed(ip) {
  const t = tries.get(ip);
  if (!t || Date.now() - t.at > WINDOW) tries.set(ip, { n: 1, at: Date.now() });
  else t.n++;
  if (tries.size > 5000) tries.clear();
}

async function unlock(req, db) {
  const ip = (req.headers.get('CF-Connecting-IP') || 'here') + '/' + db.site;       // (each website counts its own)
  if (tooMany(ip)) return json({ ok: false, error: 'slow' }, 429);
  const code = cleanCode((await readJson(req)).code);
  const auth = await getAuth(db, true);
  if (!auth) return json({ ok: false, error: 'setup' }, 409);
  let role = null;
  if (CODE_RE.test(code)) {
    if (await codeIs(auth.client, code)) role = 'client';
    else if (await codeIs(auth.admin, code)) role = 'admin';
  }
  if (!role) {
    missed(ip);
    await new Promise(r => setTimeout(r, 300));
    return json({ ok: false, error: 'wrong' }, 401);
  }
  tries.delete(ip);
  const content = role === 'client' ? await readContent(db) : undefined;
  return json({ ok: true, role, content }, 200, [cookie(req, db, role, await makeToken(auth, role))]);
}

async function setup(req, db) {
  if (await getAuth(db, true)) return json({ ok: false, error: 'already' }, 409);
  const { admin, client, bad } = twoCodes(await readJson(req));
  if (bad) return json({ ok: false, error: bad }, 400);
  const auth = await newAuth(admin, client);
  await db.put('auth', JSON.stringify(auth));
  remember(db, auth);
  return json({ ok: true }, 200, [cookie(req, db, 'admin', await makeToken(auth, 'admin'))]);
}

function twoCodes(body) {
  const admin = cleanCode(body.admin), client = cleanCode(body.client);
  const bad = !CODE_RE.test(admin) || !CODE_RE.test(client) ? 'format' : admin === client ? 'same' : '';
  return { admin, client, bad };
}
// (new codes for a website that has some already: the version goes up, so everyone logs in again)
async function newAuth(admin, client, old) {
  return {
    secret: toB64(randomBytes(32)),
    admin: await codeRecord(admin),
    client: await codeRecord(client),
    av: ((old && old.av) || 0) + 1, cv: ((old && old.cv) || 0) + 1, at: Date.now()
  };
}

async function changeCodes(req, db) {
  const body = await readJson(req);
  const auth = await getAuth(db, true);
  if (!(await codeIs(auth.admin, cleanCode(body.current)))) return json({ ok: false, error: 'wrong' }, 401);
  const admin = cleanCode(body.admin), client = cleanCode(body.client);
  if ((admin && !CODE_RE.test(admin)) || (client && !CODE_RE.test(client))) return json({ ok: false, error: 'format' }, 400);
  if (!admin && !client) return json({ ok: true });
  // the two codes must stay different
  if ((admin && client && admin === client) ||
      (admin && !client && (await codeIs(auth.client, admin))) ||
      (client && !admin && (await codeIs(auth.admin, client)))) return json({ ok: false, error: 'same' }, 400);
  const next = { ...auth };
  if (admin) { next.admin = await codeRecord(admin); next.av = (auth.av || 1) + 1; }
  if (client) { next.client = await codeRecord(client); next.cv = (auth.cv || 1) + 1; }
  await db.put('auth', JSON.stringify(next));
  remember(db, next);
  return json({ ok: true }, 200, [cookie(req, db, 'admin', await makeToken(next, 'admin'))]);
}

function logout(req, db) {
  return json({ ok: true }, 200, [cookie(req, db, 'client', '', 0), cookie(req, db, 'admin', '', 0)]);
}

/* ---------- words ---------- */
// Until something is saved, the starting words in js/config.js show. A website made from a link
// starts clean: without the sample photos and songs there, and without your date.
const firstContent = db => (!db.site ? {} : {
  startDate: '', photos: [],
  songs: [{ title: 'A Little Lullaby', artist: 'music box ♡', src: 'musicbox', cover: '' }]
});
const readContent = async db => (await db.get('content')) || firstContent(db);

async function saveContent(req, db) {
  const text = await req.text();
  if (text.length > MAX_CONTENT) return json({ ok: false, error: 'too-big' }, 413);
  let content;
  try { content = JSON.parse(text, (k, v) => (k === '__proto__' ? undefined : v)); } catch (_) { content = null; }
  if (!content || typeof content !== 'object' || Array.isArray(content)) return json({ ok: false, error: 'bad-json' }, 400);
  await db.put('content', JSON.stringify(content));
  await db.put('public', JSON.stringify(publicPart(content)));
  const removed = await tidy(db, text, (new URL(req.url).searchParams.get('gone') || '').split(','));
  return json({ ok: true, removed });
}

// only the lock screen texts may be read before the code is right
function publicPart(c) {
  const lock = c.lock && typeof c.lock === 'object' ? c.lock : {};
  const s = v => (typeof v === 'string' ? v.slice(0, 500) : undefined);
  const list = v => (Array.isArray(v) ? v.filter(x => typeof x === 'string').slice(0, 20).map(x => x.slice(0, 300)) : undefined);
  return {
    lock: {
      eyebrow: s(lock.eyebrow), title: s(lock.title), subtitle: s(lock.subtitle),
      successMessage: s(lock.successMessage), wrongMessages: list(lock.wrongMessages)
    },
    passwordHint: s(c.passwordHint)
  };
}

/* ---------- photos, songs and voice notes ---------- */
const validId = id => /^[a-z0-9]{6,40}$/.test(String(id || ''));

async function upload(req, db) {
  const type = (req.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
  // (pictures made of code, like SVG, can carry a script: they stay out)
  if (!/^(image|audio)\/[\w.+-]+$/.test(type) || /svg|xml|html/.test(type)) return json({ ok: false, error: 'type' }, 415);
  if (+(req.headers.get('Content-Length') || 0) > MAX_MEDIA) return json({ ok: false, error: 'too-big' }, 413);
  const buf = await req.arrayBuffer();
  if (!buf.byteLength) return json({ ok: false, error: 'empty' }, 400);
  if (buf.byteLength > MAX_MEDIA) return json({ ok: false, error: 'too-big' }, 413);
  if (db.site && !(await fits(db, buf.byteLength))) return json({ ok: false, error: 'full', max: SITE_MAX }, 413);
  let name = '';
  try { name = decodeURIComponent(req.headers.get('X-Name') || '').slice(0, 100); } catch (_) { /* fine */ }
  const id = hex(randomBytes(9));
  const meta = { type, size: buf.byteLength, name, at: Date.now() };
  await db.put('m:' + id, buf, { metadata: meta });
  return json({ ok: true, id, url: db.home + 'api/media/' + id, ...meta });
}

// how much a website made from a link holds: counted now and then, and added up in between
const space = new Map();             // website -> { bytes, at }
async function fits(db, more) {
  for (const again of [false, true]) {
    let s = space.get(db.site);
    if (again || !s || Date.now() - s.at > 10 * 60e3) {
      s = { bytes: (await listMedia(db)).reduce((n, f) => n + (f.size || 0), 0), at: Date.now() };
      space.set(db.site, s);
    }
    if (s.bytes + more <= SITE_MAX) { s.bytes += more; return true; }
  }
  return false;
}

async function media(req, db, id) {
  if (!validId(id)) return notFound();
  const { value, metadata } = await db.file('m:' + id);
  if (!value) return notFound();
  const size = value.byteLength;
  const headers = {
    'Content-Type': (metadata && metadata.type) || 'application/octet-stream',
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'private, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'; sandbox"        // a picture or a song, never a page
  };
  // phones ask for songs in pieces, and iPhones won't play them otherwise
  const m = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.get('Range') || '').trim());
  if (!m || (m[1] === '' && m[2] === '')) return new Response(value, { headers });
  let start, end;
  if (m[1] === '') { start = Math.max(0, size - +m[2]); end = size - 1; }
  else { start = +m[1]; end = m[2] === '' ? size - 1 : Math.min(+m[2], size - 1); }
  if (start >= size || start > end) {
    return new Response(null, { status: 416, headers: { ...headers, 'Content-Range': `bytes */${size}` } });
  }
  return new Response(value.slice(start, end + 1), {
    status: 206,
    headers: { ...headers, 'Content-Range': `bytes ${start}-${end}/${size}` }
  });
}

const listMedia = db => db.list('m:');

// Throw away files that nothing uses any more: the ones this page uploaded and took out again
// (out), and older ones. Other files from the last 15 minutes stay: they may belong to a page
// that isn't saved yet.
async function tidy(db, text, out) {
  const used = new Set();
  text.replace(/\/api\/media\/([a-z0-9]+)/g, (_, id) => used.add(id));
  const old = Date.now() - 15 * 60e3;
  let bytes = 0;
  const gone = (await listMedia(db)).filter(f => {
    const go = !used.has(f.id) && ((f.at || 0) < old || out.includes(f.id));
    if (!go) bytes += f.size || 0;
    return go;
  });
  await Promise.all(gone.map(f => db.delete('m:' + f.id)));
  if (db.site) space.set(db.site, { bytes, at: Date.now() });
  return gone.length;
}

/* ---------- the main admin: makes and deletes the accounts, and sees the link of every website ---------- */
// The first username and password, until you choose your own on the main admin page. Everyone can
// read this file, so the password is only here in scrambled form. Never write the real one here.
const FIRST_LOGIN = {
  user: 'admin', v: 0,
  salt: 'c8cce05eed46502169c69aa06e1b15e9',
  hash: '61d6a0097fd5fa0dbd816227e5b9f8bd99150cce69f03204e735682df9450302'
};
const MAIN_TRIES = 8;
// the page scrambles the password before it's sent (see main-admin/main.js), so this is all that arrives
const passIs = async (login, key) => /^[0-9a-f]{64}$/.test(String(key || '')) && same(login.hash, await digest(login.salt, key));
const aboutMain = login => ({ user: login.user, first: login.hash === FIRST_LOGIN.hash });
const mainCookie = async (req, db, auth, login) => cookie(req, db, 'main', await makeToken({ secret: auth.secret, mv: login.v }, 'main'));

async function mainAdmin(req, db, kv, m, b, c, d) {
  if (b === 'login' && m === 'POST') return mainLogin(req, db);
  if (b === 'logout' && m === 'POST') return json({ ok: true }, 200, [cookie(req, db, 'main', '', 0)]);
  const me = await mainSession(req, db);
  if (b === 'me' && m === 'GET') return json({ ok: true, main: !!me, ...(me ? aboutMain(me.login) : {}) });
  if (!me) return locked();
  if (b === 'accounts') return accounts(req, kv, m, c, d);
  if (b === 'change' && m === 'POST') return changeMain(req, db, me.auth);
  return notFound();
}

async function mainLogin(req, db) {
  const ip = (req.headers.get('CF-Connecting-IP') || 'here') + '/main';
  if (tooMany(ip, MAIN_TRIES)) return json({ ok: false, error: 'slow' }, 429);
  const { user, key } = await readJson(req);
  const [auth, login] = await Promise.all([getAuth(db, true), getMain(db, true)]);
  if (!auth) return json({ ok: false, error: 'setup' }, 409);          // (your own website comes first)
  const right = await passIs(login, key);
  if (!right || oneLine(user, 40).toLowerCase() !== login.user.toLowerCase()) {
    missed(ip);
    await new Promise(r => setTimeout(r, 600));
    return json({ ok: false, error: 'wrong' }, 401);
  }
  tries.delete(ip);
  return json({ ok: true, ...aboutMain(login) }, 200, [await mainCookie(req, db, auth, login)]);
}

// your own username and password, instead of the first ones
async function changeMain(req, db, auth) {
  const { key, user, next } = await readJson(req);
  const login = await getMain(db, true);
  if (!(await passIs(login, key))) return json({ ok: false, error: 'wrong' }, 401);
  const name = oneLine(user, 40);
  if (!/^\S{3,40}$/.test(name) || (next && !/^[0-9a-f]{64}$/.test(String(next)))) return json({ ok: false, error: 'format' }, 400);
  if (next && (next === key || await passIs(FIRST_LOGIN, next))) return json({ ok: false, error: 'same' }, 400);
  const salt = next ? hex(randomBytes(16)) : login.salt;
  const now = { user: name, v: (login.v || 0) + 1, salt, hash: next ? await digest(salt, next) : login.hash, at: Date.now() };
  await db.put('main', JSON.stringify(now));
  mainNow = { login: now, at: Date.now() };
  return json({ ok: true, ...aboutMain(now) }, 200, [await mainCookie(req, db, auth, now)]);
}

let mainNow = null;                  // { login, at }
async function getMain(db, fresh) {
  if (!fresh && mainNow && Date.now() - mainNow.at < 30e3) return mainNow.login;
  mainNow = { login: (await db.get('main')) || FIRST_LOGIN, at: Date.now() };
  return mainNow.login;
}
async function mainSession(req, db) {
  const token = cookies(req)[cookieName(db, 'main')];
  if (!token) return null;
  for (const fresh of [false, true]) {
    const [auth, login] = await Promise.all([getAuth(db, fresh), getMain(db, fresh)]);
    const ok = !!auth && await tokenOk({ secret: auth.secret, mv: login.v }, 'main', token);
    if (ok === true) return { auth, login };
    if (ok !== 'stale') return null;                // (stale: the login just changed somewhere else, so look again)
  }
  return null;
}

/* ---------- the accounts: each one is a link you send, and it makes one website ---------- */
const KEY_RE = /^[a-z0-9]{10,40}$/;
// words that can't be the name of a website: they are (or may become) addresses of the site itself
const KEPT = new Set(('admin main main-admin mainadmin api css js new photos songs sounds functions worker index home assets static public img images ' +
  'image media font fonts file files login logout setup start make help about site sites website websites www mail test').split(' '));
export const goodName = n => typeof n === 'string' && n.length >= 3 && n.length <= 30 && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(n) && !KEPT.has(n);
export const siteIsThere = async (env, site) => !!env.LOVE && !!(await getAuth(drawer(env.LOVE, site)));

const saveLink = (kv, key, link) => kv.put('i:' + key, JSON.stringify(link), { metadata: link });
const oneLine = (v, most) => Array.from(String(v == null ? '' : v).replace(/\s+/g, ' ').trim()).slice(0, most).join('');

// the main admin's side: only names, links and sizes, nothing that is inside a website
async function accounts(req, kv, m, key, name) {
  if (!key && m === 'GET') {
    let own = 0, all = 0;
    const per = {}, links = [];
    for (const k of await allKeys(kv, '')) {
      const size = (k.metadata && k.metadata.size) || 0, at = /^s:([a-z0-9-]+):m:/.exec(k.name);
      if (k.name.startsWith('i:')) links.push({ key: k.name.slice(2), ...(k.metadata || {}) });
      else if (k.name.startsWith('m:')) own += size;
      else if (at) per[at[1]] = (per[at[1]] || 0) + size;
      all += size;
    }
    links.sort((x, y) => (y.at || 0) - (x.at || 0)).forEach(l => { l.bytes = per[l.site] || 0; });
    return json({ ok: true, links, own, all, max: ALL_MAX, each: SITE_MAX });
  }
  if (!key && m === 'POST') {
    const link = { label: oneLine((await readJson(req)).label, 40), at: Date.now() };
    const id = Array.from(randomBytes(16), x => 'abcdefghjkmnpqrstuvwxyz23456789'[x % 31]).join('');
    await saveLink(kv, id, link);
    return json({ ok: true, link: { key: id, ...link, bytes: 0 } });
  }
  const link = KEY_RE.test(String(key || '')) ? await kv.get('i:' + key, { type: 'json' }) : null;
  if (!link) return notFound();
  if (m === 'POST' && link.site) {              // they forgot their code: the same link makes new ones
    const next = { ...link, again: true };
    await saveLink(kv, key, next);
    return json({ ok: true, link: { key, ...next } });
  }
  if (m === 'DELETE') {
    if (link.site) {                            // a whole website: only together with its name
      if (name !== link.site) return json({ ok: false, error: 'name', site: link.site }, 400);
      await kv.delete(`s:${link.site}:auth`);   // it closes first, then it's emptied
      forget(link.site);
      const left = await allKeys(kv, `s:${link.site}:`);
      while (left.length) await Promise.all(left.splice(0, 40).map(k => kv.delete(k.name)));
      await kv.delete('n:' + link.site);
    }
    await kv.delete('i:' + key);
    return json({ ok: true });
  }
  return notFound();
}

// their side: they open the link, choose a name and two codes, and the website is there
async function newSite(req, kv, m, key, name) {
  const link = KEY_RE.test(key) ? await kv.get('i:' + key, { type: 'json' }) : null;
  if (!link) return json({ ok: false, error: 'gone' }, 404);
  const open = !link.site || !!link.again;
  if (m === 'GET' && !name) return json({ ok: true, label: link.label || '', site: link.site || '', open });
  if (m === 'GET') return json({ ok: true, good: goodName(name), free: goodName(name) && [null, key].includes(await kv.get('n:' + name)) });
  if (m !== 'POST') return notFound();
  if (!open) return json({ ok: false, error: 'made', site: link.site }, 409);

  const body = await readJson(req), { admin, client, bad } = twoCodes(body);
  if (bad) return json({ ok: false, error: bad }, 400);
  const site = link.site || String(body.name || '').trim().toLowerCase();
  if (!goodName(site)) return json({ ok: false, error: 'name' }, 400);
  if (!link.site) {
    const holder = await kv.get('n:' + site);
    if (holder ? holder !== key : (await kv.list({ prefix: `s:${site}:`, limit: 1 })).keys.length) return json({ ok: false, error: 'taken' }, 409);
    await kv.put('n:' + site, key);
  }
  const db = drawer(kv, site);
  const auth = await newAuth(admin, client, link.site ? await getAuth(db, true) : null);
  await db.put('auth', JSON.stringify(auth));
  remember(db, auth);
  await saveLink(kv, key, { label: link.label, at: link.at, site, made: link.made || Date.now() });
  return json({ ok: true, site }, 200, [cookie(req, db, 'admin', await makeToken(auth, 'admin'))]);
}

/* ---------- sessions ---------- */
const known = new Map();             // website -> { auth, at }
async function getAuth(db, fresh) {
  const had = known.get(db.site);
  if (!fresh && had && had.auth && Date.now() - had.at < 30e3) return had.auth;
  const auth = await db.get('auth');
  remember(db, auth);
  return auth;
}
function remember(db, auth) {
  if (known.size > 500) known.clear();
  known.set(db.site, { auth, at: Date.now() });
}
function forget(site) { known.delete(site); space.delete(site); }

async function session(req, db, only) {
  const jar = cookies(req);
  const roles = (only ? [only] : ['client', 'admin']).filter(r => jar[cookieName(db, r)]);
  if (!roles.length) return null;
  let auth = await getAuth(db);
  if (!auth) return null;
  for (const role of roles) {
    const token = jar[cookieName(db, role)];
    let ok = await tokenOk(auth, role, token);
    if (ok === 'stale') {          // the codes just changed somewhere else: look again
      auth = await getAuth(db, true);
      ok = !!auth && await tokenOk(auth, role, token);
    }
    if (ok === true) return role;
  }
  return null;
}

// (it goes up with every change, so everyone logs in again)
const version = (auth, role) => ({ client: auth.cv, admin: auth.av, main: auth.mv })[role];
async function makeToken(auth, role) {
  const exp = Math.floor(Date.now() / 1000) + WEEK;
  const ver = version(auth, role);
  return `${exp}.${ver}.${await sign(auth.secret, `${role}.${exp}.${ver}`)}`;
}

async function tokenOk(auth, role, tok) {
  const [exp, ver, sig] = String(tok || '').split('.');
  if (!sig || !(+exp > Date.now() / 1000)) return false;
  const want = version(auth, role);
  if (+ver !== want) return +ver > want ? 'stale' : false;
  return same(sig, await sign(auth.secret, `${role}.${exp}.${ver}`));
}

const keys = new Map();
async function sign(secret, msg) {
  let key = keys.get(secret);
  if (!key) {
    key = await crypto.subtle.importKey('raw', fromB64(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    keys.set(secret, key);
  }
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(msg)));
  return toB64(sig).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
}

async function codeRecord(code) {
  const salt = hex(randomBytes(16));
  return { salt, hash: await digest(salt, code), len: code.length };
}
async function digest(salt, code) {
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(`${salt}:${code}`))));
}
async function codeIs(rec, code) {
  return !!rec && !!code && same(rec.hash, await digest(rec.salt, code));
}

/* ---------- little helpers ---------- */
const cleanCode = v => String(v == null ? '' : v).replace(/\s+/g, '');
const randomBytes = n => crypto.getRandomValues(new Uint8Array(n));
const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
const toB64 = bytes => btoa(String.fromCharCode(...bytes));
const fromB64 = s => Uint8Array.from(atob(s), ch => ch.charCodeAt(0));

function same(a, b) {
  a = String(a); b = String(b);
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

function cookies(req) {
  const out = {};
  (req.headers.get('Cookie') || '').split(';').forEach(p => {
    const i = p.indexOf('=');
    if (i > 0) out[p.slice(0, i).trim()] = p.slice(i + 1).trim();
  });
  return out;
}

// each website has cookies of its own, and the browser only shows them to that website
const cookieName = (db, role) => COOKIE[role] + (db.site ? '_' + db.site : '');
function cookie(req, db, role, value, maxAge = WEEK) {
  const secure = new URL(req.url).protocol === 'https:' ? '; Secure' : '';
  const path = role === 'main' ? '/api/main' : db.home;
  return `${cookieName(db, role)}=${value}; Path=${path}; Max-Age=${maxAge}; HttpOnly; SameSite=Lax${secure}`;
}

async function readJson(req) {
  const t = await req.text();
  if (t.length > 64 * 1024) return {};
  try { const v = JSON.parse(t); return v && typeof v === 'object' ? v : {}; } catch (_) { return {}; }
}

function json(obj, status = 200, setCookies = []) {
  const headers = new Headers({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  setCookies.forEach(c => headers.append('Set-Cookie', c));
  return new Response(JSON.stringify(obj), { status, headers });
}

const locked = () => json({ ok: false, error: 'locked' }, 401);
const notFound = () => json({ ok: false, error: 'not-found' }, 404);
