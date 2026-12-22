const SB = 'https://vpafkqvtnjcnawfoervl.supabase.co';
const KEY = 'sb_publishable_rbkYXBf2uODYKoxOdxgc6g_C2rKBLQI';
const H = { apikey: KEY, Authorization: 'Bearer ' + KEY, Accept: 'application/json' };
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS'
};
const PROD = '/rest/v1/products?select=id,name,section,price,old_price,note,photo,sort,offer_start,offer_end,unit,allow_amount,carton_qty,carton_price,carton_grams,price_after_weight,photos&order=sort.asc,created_at.asc';
const BUND = '/rest/v1/bundles?select=id,name,price,items,active,starts_at,ends_at,sort&order=sort.asc,created_at.asc';
const COUNTER_OVERHEAD = 600; // bytes the counter call itself costs on Supabase egress

function imgUrl(u) {
  if (!u) return '';
  const m = String(u).match(/\/storage\/v1\/object\/public\/photos\/([^?#]+)/);
  return m ? '/api/img?n=' + encodeURIComponent(m[1]) : u;
}

function stat(ctx, kind) {
  ctx.waitUntil(fetch(SB + '/rest/v1/rpc/bump_stat', {
    method: 'POST',
    headers: Object.assign({ 'Content-Type': 'application/json' }, H),
    body: JSON.stringify({ p_kind: kind })
  }).catch(function () {}));
}

// one row per worker request: p_req = 1, p_bytes = bytes pulled from Supabase by this request
function count(ctx, upBytes) {
  ctx.waitUntil(fetch(SB + '/rest/v1/rpc/bump_req', {
    method: 'POST',
    headers: Object.assign({ 'Content-Type': 'application/json' }, H),
    body: JSON.stringify({ p_req: 1, p_bytes: Math.max(0, Math.round(upBytes || 0)) + COUNTER_OVERHEAD })
  }).catch(function () {}));
}

async function catalog(req, ctx, url) {
  const cache = caches.default;
  const key = new Request(url.origin + '/api/catalog', { method: 'GET' });
  const hit = await cache.match(key);
  if (hit) {
    const r = new Response(hit.body, hit);
    r.headers.set('X-Cache', 'HIT');
    return { res: r, up: 0 };
  }
  const [shop, products, bundles] = await Promise.all([
    fetch(SB + '/rest/v1/shop_public?select=*', { headers: H }).then(r => r.ok ? r.json() : null).catch(() => null),
    fetch(SB + PROD, { headers: H }).then(r => r.ok ? r.json() : null).catch(() => null),
    fetch(SB + BUND, { headers: H }).then(r => r.ok ? r.json() : null).catch(() => null)
  ]);
  if (!Array.isArray(products)) {
    return {
      res: new Response(JSON.stringify({ error: 'upstream' }), {
        status: 502,
        headers: Object.assign({ 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }, CORS)
      }),
      up: 0
    };
  }
  products.forEach(p => {
    p.photo = imgUrl(p.photo);
    p.photos = Array.isArray(p.photos) ? p.photos.map(imgUrl).filter(Boolean) : [];
    if (!p.photos.length && p.photo) p.photos = [p.photo];
  });
  (bundles || []).forEach(b => {
    if (Array.isArray(b.items)) b.items.forEach(it => { if (it && it.photo) it.photo = imgUrl(it.photo); });
  });
  const body = JSON.stringify({
    shop: shop && shop[0] ? shop[0] : null,
    products: products,
    bundles: bundles || [],
    at: new Date().toISOString()
  });
  const res = new Response(body, {
    headers: Object.assign({
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=60, s-maxage=300',
      'X-Cache': 'MISS'
    }, CORS)
  });
  ctx.waitUntil(cache.put(key, res.clone()));
  stat(ctx, 'catalog_miss');
  return { res: res, up: body.length };
}

async function img(req, ctx, url) {
  const n = url.searchParams.get('n') || '';
  if (!/^[A-Za-z0-9._-]{1,120}$/.test(n)) return { res: new Response('bad name', { status: 400, headers: CORS }), up: 0 };
  const cache = caches.default;
  const key = new Request(url.origin + '/api/img?n=' + n, { method: 'GET' });
  const hit = await cache.match(key);
  if (hit) {
    const r = new Response(hit.body, hit);
    r.headers.set('X-Cache', 'HIT');
    return { res: r, up: 0 };
  }
  const up = await fetch(SB + '/storage/v1/object/public/photos/' + n, { headers: H });
  if (!up.ok) return { res: new Response('not found', { status: 404, headers: Object.assign({ 'Cache-Control': 'no-store' }, CORS) }), up: 0 };
  const clen = Number(up.headers.get('Content-Length') || up.headers.get('content-length') || 0);
  const res = new Response(up.body, {
    headers: Object.assign({
      'Content-Type': up.headers.get('Content-Type') || 'image/jpeg',
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Cache': 'MISS'
    }, CORS)
  });
  ctx.waitUntil(cache.put(key, res.clone()));
  stat(ctx, 'img_miss');
  return { res: res, up: clen };
}

async function purge(req, url, env) {
  const want = (env && env.PURGE_KEY) || '';
  if (!want || url.searchParams.get('key') !== want) {
    return new Response(JSON.stringify({ ok: false }), { status: 403, headers: Object.assign({ 'Content-Type': 'application/json' }, CORS) });
  }
  await caches.default.delete(new Request(url.origin + '/api/catalog', { method: 'GET' }));
  return new Response(JSON.stringify({ ok: true, at: new Date().toISOString() }), {
    headers: Object.assign({ 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }, CORS)
  });
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
    if (url.pathname === '/api/catalog') {
      const o = await catalog(req, ctx, url);
      count(ctx, o.up);
      return o.res;
    }
    if (url.pathname === '/api/img') {
      const o = await img(req, ctx, url);
      count(ctx, o.up);
      return o.res;
    }
    if (url.pathname === '/api/purge') {
      count(ctx, 0);
      return purge(req, url, env);
    }
    if (/^\/(admin|orders)(\.html)?\/?$/i.test(url.pathname)) {
      count(ctx, 0);
      const nf = await env.ASSETS.fetch(new Request(url.origin + '/404.html'));
      return new Response(nf.body, {
        status: 404,
        headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store, max-age=0', 'X-Robots-Tag': 'noindex, nofollow, noarchive' }
      });
    }
    const assetReq = url.pathname === '/meter.html' ? new Request(url.origin + '/meter', req) : req;
    const ar = await env.ASSETS.fetch(assetReq);
    count(ctx, 0);
    const ar2 = new Response(ar.body, ar);
    ar2.headers.set('X-Worker-Static', '1');
    if (/^\/(a-7k4q9m2xt8|a-7k4q9m2xt8-orders|meter)(\.html)?$/.test(url.pathname)) {
      ar2.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
    }
    return ar2;
  }
};
