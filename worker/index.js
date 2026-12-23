/* ==========================================================================
   For You ♡ — the Cloudflare Worker that puts the site online
   Every page, picture and script is served straight from the files in this
   folder. Only addresses that start with /api come here, and they go on to the
   little server behind your admin page (functions/api/[[path]].js).
   (No need to edit this file.)
   ========================================================================== */

import { onRequest } from '../functions/api/[[path]].js';

const piece = s => { try { return decodeURIComponent(s); } catch { return s; } };

export default {
  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);
    if (pathname === '/api' || pathname.startsWith('/api/')) {
      // "/api/admin/setup" -> ["admin", "setup"]: the same pieces Cloudflare Pages would pass
      const path = pathname.slice(5).split('/').filter(Boolean).map(piece);
      return onRequest({ request, env, params: { path }, waitUntil: p => ctx.waitUntil(p) });
    }
    return env.ASSETS.fetch(request);
  }
};
