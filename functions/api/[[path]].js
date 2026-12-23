/* ==========================================================================
   For You ♡ — the little server behind your admin page
   Runs on Cloudflare, inside the Worker (see worker/index.js). Your photos,
   songs, words and both codes are kept in Cloudflare KV storage, connected to
   the Worker as "LOVE".
   (No need to edit this file.)
   ========================================================================== */

const MB = 1024 * 1024;
const MAX_MEDIA = 25 * MB;        // Cloudflare KV holds up to 25 MB per file
const MAX_CONTENT = 2 * MB;
const WEEK = 7 * 86400;
const CODE_RE = /^\d{4,8}$/;
const COOKIE = { client: 'lv_c', admin: 'lv_a' };
const enc = new TextEncoder();

export async function onRequest({ request, env, params }) {
  const parts = [].concat(params.path || []).map(String);
  try {
    const res = await route(request, env, parts);
    return request.method === 'HEAD' ? new Response(null, res) : res;
  } catch (err) {
    return json({ ok: false, error: 'server', message: String((err && err.message) || err) }, 500);
  }
}

async function route(req, env, [a, b, c]) {
  const m = req.method === 'HEAD' ? 'GET' : req.method;
  if (a === 'hello' && m === 'GET') return hello(env);
  if (!env.LOVE) return json({ ok: false, error: 'no-kv' }, 503);

  if (a === 'unlock' && m === 'POST') return unlock(req, env);
  if (a === 'logout' && m === 'POST') return logout(req);
  if (a === 'content' && m === 'GET') {
    if (!(await session(req, env))) return locked();
    return json({ ok: true, content: await readContent(env) });
  }
  if (a === 'media' && b && m === 'GET') {
    if (!(await session(req, env))) return locked();
    return media(req, env, b);
  }

  if (a === 'admin') {
    if (b === 'setup' && m === 'POST') return setup(req, env);
    const admin = await session(req, env, 'admin');
    if (b === 'me' && m === 'GET') return json({ ok: true, admin: !!admin, ready: !!(await getAuth(env, true)) });
    if (!admin) return locked();
    if (b === 'content' && m === 'GET') return json({ ok: true, content: await readContent(env) });
    if (b === 'content' && m === 'PUT') return saveContent(req, env);
    if (b === 'media' && !c && m === 'POST') return upload(req, env);
    if (b === 'media' && !c && m === 'GET') return json({ ok: true, media: await listMedia(env) });
    if (b === 'media' && c && m === 'DELETE') {
      if (validId(c)) await env.LOVE.delete('m:' + c);
      return json({ ok: true });
    }
    if (b === 'codes' && m === 'POST') return changeCodes(req, env);
  }
  return json({ ok: false, error: 'not-found' }, 404);
}

/* ---------- what the lock screen needs before she types ---------- */
async function hello(env) {
  if (!env.LOVE) return json({ api: 1, kv: false, ready: false, codeLength: 6, public: null });
  const [auth, pub] = await Promise.all([getAuth(env, true), env.LOVE.get('public', { type: 'json' })]);
  return json({ api: 1, kv: true, ready: !!auth, codeLength: auth ? auth.client.len : 6, public: pub || null });
}

/* ---------- the codes ---------- */
const tries = new Map();
const WINDOW = 10 * 60e3, MAX_TRIES = 12;
const tooMany = ip => { const t = tries.get(ip); return !!t && t.n >= MAX_TRIES && Date.now() - t.at < WINDOW; };
function missed(ip) {
  const t = tries.get(ip);
  if (!t || Date.now() - t.at > WINDOW) tries.set(ip, { n: 1, at: Date.now() });
  else t.n++;
  if (tries.size > 5000) tries.clear();
}

async function unlock(req, env) {
  const ip = req.headers.get('CF-Connecting-IP') || 'here';
  if (tooMany(ip)) return json({ ok: false, error: 'slow' }, 429);
  const code = cleanCode((await readJson(req)).code);
  const auth = await getAuth(env, true);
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
  const content = role === 'client' ? await readContent(env) : undefined;
  return json({ ok: true, role, content }, 200, [cookie(req, COOKIE[role], await makeToken(auth, role))]);
}

async function setup(req, env) {
  if (await getAuth(env, true)) return json({ ok: false, error: 'already' }, 409);
  const body = await readJson(req);
  const admin = cleanCode(body.admin), client = cleanCode(body.client);
  if (!CODE_RE.test(admin) || !CODE_RE.test(client)) return json({ ok: false, error: 'format' }, 400);
  if (admin === client) return json({ ok: false, error: 'same' }, 400);
  const auth = {
    secret: toB64(randomBytes(32)),
    admin: await codeRecord(admin),
    client: await codeRecord(client),
    av: 1, cv: 1, at: Date.now()
  };
  await env.LOVE.put('auth', JSON.stringify(auth));
  remember(auth);
  return json({ ok: true }, 200, [cookie(req, COOKIE.admin, await makeToken(auth, 'admin'))]);
}

async function changeCodes(req, env) {
  const body = await readJson(req);
  const auth = await getAuth(env, true);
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
  await env.LOVE.put('auth', JSON.stringify(next));
  remember(next);
  return json({ ok: true }, 200, [cookie(req, COOKIE.admin, await makeToken(next, 'admin'))]);
}

function logout(req) {
  return json({ ok: true }, 200, [cookie(req, COOKIE.client, '', 0), cookie(req, COOKIE.admin, '', 0)]);
}

/* ---------- words ---------- */
async function readContent(env) {
  return (await env.LOVE.get('content', { type: 'json' })) || {};
}

async function saveContent(req, env) {
  const text = await req.text();
  if (text.length > MAX_CONTENT) return json({ ok: false, error: 'too-big' }, 413);
  let content;
  try { content = JSON.parse(text); } catch (_) { content = null; }
  if (!content || typeof content !== 'object' || Array.isArray(content)) return json({ ok: false, error: 'bad-json' }, 400);
  await env.LOVE.put('content', JSON.stringify(content));
  await env.LOVE.put('public', JSON.stringify(publicPart(content)));
  const removed = await tidy(env, text);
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

async function upload(req, env) {
  const type = (req.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
  if (!/^(image|audio)\/[\w.+-]+$/.test(type)) return json({ ok: false, error: 'type' }, 415);
  if (+(req.headers.get('Content-Length') || 0) > MAX_MEDIA) return json({ ok: false, error: 'too-big' }, 413);
  const buf = await req.arrayBuffer();
  if (!buf.byteLength) return json({ ok: false, error: 'empty' }, 400);
  if (buf.byteLength > MAX_MEDIA) return json({ ok: false, error: 'too-big' }, 413);
  let name = '';
  try { name = decodeURIComponent(req.headers.get('X-Name') || '').slice(0, 100); } catch (_) { /* fine */ }
  const id = hex(randomBytes(9));
  const meta = { type, size: buf.byteLength, name, at: Date.now() };
  await env.LOVE.put('m:' + id, buf, { metadata: meta });
  return json({ ok: true, id, url: '/api/media/' + id, ...meta });
}

async function media(req, env, id) {
  if (!validId(id)) return json({ ok: false, error: 'not-found' }, 404);
  const { value, metadata } = await env.LOVE.getWithMetadata('m:' + id, { type: 'arrayBuffer', cacheTtl: 86400 });
  if (!value) return json({ ok: false, error: 'not-found' }, 404);
  const size = value.byteLength;
  const headers = {
    'Content-Type': (metadata && metadata.type) || 'application/octet-stream',
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'private, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff'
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

async function listMedia(env) {
  const out = [];
  let cursor;
  do {
    const r = await env.LOVE.list({ prefix: 'm:', cursor });
    r.keys.forEach(k => out.push({ id: k.name.slice(2), ...(k.metadata || {}) }));
    cursor = r.list_complete ? null : r.cursor;
  } while (cursor);
  return out;
}

// throw away files that nothing uses any more (but never ones added in the last 15 minutes)
async function tidy(env, text) {
  const used = new Set();
  text.replace(/\/api\/media\/([a-z0-9]+)/g, (_, id) => used.add(id));
  const old = Date.now() - 15 * 60e3;
  const gone = (await listMedia(env)).filter(f => !used.has(f.id) && (f.at || 0) < old);
  await Promise.all(gone.map(f => env.LOVE.delete('m:' + f.id)));
  return gone.length;
}

/* ---------- sessions ---------- */
let authMemo = null, authAt = 0;
async function getAuth(env, fresh) {
  if (fresh || !authMemo || Date.now() - authAt > 30e3) {
    authMemo = await env.LOVE.get('auth', { type: 'json' });
    authAt = Date.now();
  }
  return authMemo;
}
function remember(auth) { authMemo = auth; authAt = Date.now(); }

async function session(req, env, only) {
  const jar = cookies(req);
  const roles = (only ? [only] : ['client', 'admin']).filter(r => jar[COOKIE[r]]);
  if (!roles.length) return null;
  let auth = (await getAuth(env)) || (await getAuth(env, true));
  if (!auth) return null;
  for (const role of roles) {
    let ok = await tokenOk(auth, role, jar[COOKIE[role]]);
    if (ok === 'stale') {          // the codes just changed somewhere else: look again
      auth = await getAuth(env, true);
      ok = await tokenOk(auth, role, jar[COOKIE[role]]);
    }
    if (ok === true) return role;
  }
  return null;
}

async function makeToken(auth, role) {
  const exp = Math.floor(Date.now() / 1000) + WEEK;
  const ver = role === 'admin' ? auth.av : auth.cv;
  return `${exp}.${ver}.${await sign(auth.secret, `${role}.${exp}.${ver}`)}`;
}

async function tokenOk(auth, role, tok) {
  const [exp, ver, sig] = String(tok || '').split('.');
  if (!sig || !(+exp > Date.now() / 1000)) return false;
  const want = role === 'admin' ? auth.av : auth.cv;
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

function cookie(req, name, value, maxAge = WEEK) {
  const secure = new URL(req.url).protocol === 'https:' ? '; Secure' : '';
  return `${name}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Lax${secure}`;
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
