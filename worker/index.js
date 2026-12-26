/* ==========================================================================
   For You ♡ — the Cloudflare Worker that puts the site online
   Every page, picture and script is served straight from the files in this
   folder. Only the other addresses come here:

     /api/…             the little server behind the admin pages
                        (functions/api/[[path]].js)
     /new/<key>         the link of an account, to make a website
     /<name>/…          a website made from such a link: the same pages as
                        yours, with its own photos, songs, words and codes

   (No need to edit this file.)
   ========================================================================== */

import { onRequest, goodName, siteIsThere } from '../functions/api/[[path]].js';

const piece = s => { try { return decodeURIComponent(s); } catch { return s; } };

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const [first, ...rest] = url.pathname.slice(1).split('/');
    // "/api/admin/setup" -> ["admin", "setup"]: the same pieces Cloudflare Pages would pass
    const server = (site, parts) => onRequest({
      request, env, site, params: { path: parts.filter(Boolean).map(piece) }, waitUntil: p => ctx.waitUntil(p)
    });
    const file = path => env.ASSETS.fetch(new Request(url.origin + path, request));
    const go = path => new Response(null, { status: 302, headers: { Location: path + url.search, 'Cache-Control': 'no-store' } });

    if (first === 'api') return server('', rest);
    // your two admin pages, also when typed as "Admin" or "main"
    const own = rest.join('') ? '' : /^admin$/i.test(first) ? '/admin/' : /^main(-?admin)?$/i.test(first) ? '/main-admin/' : '';
    if (own && url.pathname !== own) return go(own);
    // every link opens the same page: it reads its key from the address
    if (first === 'new' && rest[0]) return rest.length > 1 ? go('/new/' + rest[0]) : safe(await file('/new/'), true);

    const site = first.toLowerCase();               // (phones like to start with a capital letter)
    if (goodName(site)) {
      const path = rest.join('/');
      if (rest[0] === 'api') return server(site, rest.slice(1));
      if (!rest.length || first !== site) return go(`/${site}/${path}`);
      if (path === 'index.html') return go(`/${site}/`);
      if (path === 'admin' || path === 'admin/index.html') return go(`/${site}/admin/`);
      if (path === '' || path === 'admin/') {
        const [there, res] = await Promise.all([siteIsThere(env, site), file('/' + path)]);
        return there ? safe(res, !!path) : nothingHere(request);
      }
      if (!/^(css|js|admin)\/[^/]+$/.test(path)) return nothingHere(request);
      const res = await file('/' + path);
      return res.status < 300 || res.status === 304 ? res : nothingHere(request);
    }
    const res = await env.ASSETS.fetch(request);
    return res.status === 404 ? nothingHere(request) : res;
  }
};

// the pages of the other websites get the same protection as yours (see _headers)
const SAFE = {
  'X-Robots-Tag': 'noindex, nofollow',
  'Referrer-Policy': 'same-origin',
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "script-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'"
};
function safe(res, secret) {
  const out = new Response(res.body, res);
  Object.keys(SAFE).forEach(k => out.headers.set(k, SAFE[k]));
  if (secret) out.headers.set('Cache-Control', 'no-store');       // (set-up pages are never kept by a browser)
  return out;
}

function nothingHere(request) {
  const asked = (request.headers.get('Accept') || '').includes('text/html');      // a person, not a missing picture
  return new Response(asked ? NOTHING : null, {
    status: 404, headers: { ...SAFE, 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }
  });
}
const NOTHING = `<!DOCTYPE html>
<html lang="en">
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Nothing here ♡</title>
<style>
  body { min-height: 100vh; margin: 0; display: grid; place-content: center; justify-items: center; padding: 24px; box-sizing: border-box;
    background: #fff4f6; color: #3a1530; font: 17px/1.55 -apple-system, 'Segoe UI', Roboto, Arial, sans-serif; text-align: center; }
  h1 { margin: 0 0 8px; font: italic 600 2rem/1.2 Georgia, serif; color: #c2185b; }
  p { max-width: 22em; margin: 0; }
</style>
<h1>There's no website here</h1>
<p>Check the link: one letter may be missing. If the website was made just now, wait a minute and open the link again ♡</p>
</html>
`;
