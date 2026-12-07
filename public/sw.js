/* =====================================================================
   Volt Design Editor: works offline.

   Every file the editor loads is kept in the cache "live", and the editor
   always starts from there, with or without internet.

   Every file of the editor has its version in its address (?v=…, written
   by tools/stamp.py), so only the page itself (and the few files without a
   version) has to be checked: with ETag / Last-Modified where the server
   answers them, otherwise by comparing the contents. Changed files are put into the cache "next", and the
   editor asks you whether to update. Only when you agree, they replace the
   live files, all at once, and the editor reloads. So there is never a mix
   of old and new files, and no version number has to be kept by hand.
   ===================================================================== */
const LIVE = 'volt-design-live';
const NEXT = 'volt-design-next';
const SCOPE = self.registration.scope;

/* the very first install takes over right away; later versions wait until you agree */
self.addEventListener('install', () => {
  if (!self.registration.active) self.skipWaiting();
});
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

/* the page itself is kept once, under the address of the editor */
const ROOT = new URL(SCOPE).pathname;
/* the Design Academy (academy/) has its own pages: always from the internet, never kept here */
const academy = (u) => u.pathname === ROOT + 'academy' || u.pathname.startsWith(ROOT + 'academy/');
function keyOf(url, navigate) {
  const u = new URL(url);
  if (navigate || u.pathname === ROOT || u.pathname === ROOT + 'index.html') return SCOPE;
  u.hash = '';
  return u.href;
}
const cacheable = (res) => res && res.ok && res.type === 'basic' && !res.redirected && res.status === 200;

self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET' || r.headers.has('range')) return;
  const u = new URL(r.url);
  if (u.origin !== location.origin || !r.url.startsWith(SCOPE) || u.pathname.endsWith('/sw.js') || academy(u)) return;
  e.respondWith(fromCache(r));
});
async function fromCache(r) {
  const navigate = r.mode === 'navigate',
    key = keyOf(r.url, navigate),
    live = await caches.open(LIVE),
    hit = await live.match(key);
  if (hit) return hit;
  const res = await fetch(r);
  if (cacheable(res)) await live.put(key, res.clone());
  return res;
}

/* keep files the page already loaded (and the ones it will need later, like the PDF fonts) */
async function keep(urls) {
  const live = await caches.open(LIVE);
  for (const url of urls || []) {
    try {
      const u = new URL(url, SCOPE);
      if (u.origin !== location.origin || !u.href.startsWith(SCOPE) || u.pathname.endsWith('/sw.js') || academy(u)) continue;
      const key = keyOf(u.href, false);
      if (await live.match(key)) continue;
      const res = await fetch(u.href);
      if (cacheable(res)) await live.put(key, res);
    } catch (_) {
      /* offline: next time */
    }
  }
}

/* compares the kept files without a version in their address with the server. Returns the number of changed files */
const versioned = (url) => new URL(url).searchParams.has('v');
async function check() {
  await caches.delete(NEXT);
  const live = await caches.open(LIVE),
    next = await caches.open(NEXT),
    reqs = (await live.keys()).filter((r) => !versioned(r.url));
  let changed = 0,
    offline = false,
    i = 0;
  const same = (a, b) => {
    if (a.length !== b.length) return false;
    for (let k = 0; k < a.length; k++) if (a[k] !== b[k]) return false;
    return true;
  };
  const one = async (req) => {
    const old = await live.match(req);
    if (!old) return;
    const h = new Headers();
    if (old.headers.get('etag')) h.set('If-None-Match', old.headers.get('etag'));
    if (old.headers.get('last-modified')) h.set('If-Modified-Since', old.headers.get('last-modified'));
    let res;
    try {
      res = await fetch(req.url, { headers: h, cache: 'no-store' });
    } catch (_) {
      offline = true;
      return;
    }
    if (res.status === 304 || !cacheable(res)) return;
    const a = new Uint8Array(await res.clone().arrayBuffer()),
      b = new Uint8Array(await old.arrayBuffer());
    if (same(a, b)) await live.put(req, res); /* same file, newer headers */
    else {
      await next.put(req, res);
      changed++;
    }
  };
  const worker = async () => {
    while (i < reqs.length && !offline) await one(reqs[i++]);
  };
  await Promise.all([1, 2, 3, 4, 5, 6].map(worker));
  return offline ? 0 : changed;
}

/* removes files of older versions (and old files without a version) of the editor's own folders */
async function tidy(build) {
  if (!build) return;
  const live = await caches.open(LIVE);
  for (const req of await live.keys()) {
    const u = new URL(req.url),
      own = /\/(js|css|templates|assets)\//.test(u.pathname) && !u.pathname.includes('/assets/app/');
    if (own && u.searchParams.get('v') !== build) await live.delete(req);
  }
}

/* the new files replace the old ones, all at once */
async function apply() {
  const live = await caches.open(LIVE),
    next = await caches.open(NEXT);
  for (const req of await next.keys()) await live.put(req, await next.match(req));
  await caches.delete(NEXT);
}

self.addEventListener('message', (e) => {
  const m = e.data || {},
    reply = (msg) => e.source && e.source.postMessage(msg);
  if (m.type === 'keep') e.waitUntil(tidy(m.build).then(() => keep(m.urls)));
  else if (m.type === 'check') e.waitUntil(check().then((n) => reply({ type: 'checked', changed: n })));
  else if (m.type === 'apply') e.waitUntil(apply().then(() => reply({ type: 'applied' })));
  else if (m.type === 'skip-waiting') self.skipWaiting();
});
