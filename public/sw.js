/* =====================================================================
   Volt Design: the editor and the Design Academy work offline.

   The build (vite.config.js) writes offline-files.json: every file of the
   site, with a hash of its contents. The first time you open any page (the
   editor, the start page or a chapter of the academy) this service worker
   downloads all of them into the cache "live", and from then on every page
   starts from there, with or without internet. Nothing has to be listed by
   hand: whatever the build puts into dist/ is offline, new files included.

   Updates: every check loads offline-files.json again. Files that are new or
   whose hash changed are downloaded into the cache "next", each one checked
   against its hash. Only when all of them are there, the page asks whether
   to update. When you agree, they replace the live files all at once and the
   page reloads, so there is never a mix of old and new files. The files they
   replace are kept in the cache "prev" until the next update, so a page that
   is still open in another tab can load what it was built with.

   Without offline-files.json (npm run dev, or public/ served as it is) it
   keeps what the pages load, and compares the files without a version
   (?v=…, written by tools/stamp.py) with the server.
   ===================================================================== */
const LIVE = 'volt-offline-live';
const NEXT = 'volt-offline-next';
const PREV = 'volt-offline-prev';
const OLD = ['volt-design-live', 'volt-design-next']; /* the caches of the first sw.js */
const LIST = 'offline-files.json';
const SCOPE = self.registration.scope;
const ROOT = new URL(SCOPE).pathname;
/* where a cache keeps the list it belongs to */
const LIST_KEY = SCOPE + LIST;
/* in "next" while its files replace the live ones: if that is interrupted, the next check finishes it */
const APPLYING = SCOPE + '.applying';

const academy = (p) => p === 'academy' || p.startsWith('academy/');
/* the path of a file inside the site, as in offline-files.json: "index.html", "academy/logo/index.html" */
const pathOf = (url) => new URL(url).pathname.slice(ROOT.length);
const keyOf = (p) => SCOPE + p;
const cacheable = (res) => res && res.ok && res.type === 'basic' && !res.redirected && res.status === 200;

/* the page a navigation shows: a file of the list, a folder's index.html, or the app it belongs to */
function pageOf(p, files) {
  if (p === '' || p === 'index.html') return 'index.html';
  if (files) {
    if (files[p]) return p;
    const d = (p.endsWith('/') ? p : p + '/') + 'index.html';
    if (files[d]) return d;
  }
  return academy(p) ? 'academy/index.html' : 'index.html';
}

async function hashOf(buf) {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', buf));
  let s = '';
  for (let i = 0; i < 8; i++) s += d[i].toString(16).padStart(2, '0');
  return s;
}
/* a response that can be kept under another address than the one it was loaded from */
const plain = (buf, res) => new Response(buf, { status: 200, statusText: res.statusText, headers: res.headers });

/* ---------- the list ---------- */
let current = null; /* the list of the live cache, once read */
async function readList(cache) {
  const res = await cache.match(LIST_KEY);
  return res ? res.json() : null;
}
const liveList = async () => (current ||= readList(await caches.open(LIVE)).catch(() => null));
async function writeList(cache, list) {
  await cache.put(LIST_KEY, new Response(JSON.stringify(list), { headers: { 'content-type': 'application/json' } }));
  current = null;
}
/* the list on the server: a list, 'none' (no list there) or 'offline' */
async function fetchList() {
  let res;
  try {
    res = await fetch(SCOPE + LIST + '?t=' + Date.now(), { cache: 'no-store' });
  } catch (_) {
    return 'offline';
  }
  if (res.status === 404) return 'none';
  if (!cacheable(res)) return 'offline';
  const list = await res.json().catch(() => null);
  return list && list.files && list.version ? list : 'none';
}

/* downloads the files (paths) of the list into the cache, each one checked against its hash. Files
   already there are skipped, so an interrupted download goes on where it stopped (verify: check the
   hash of those too, for files the pages loaded before there was a list). Returns whether all are there */
async function fill(cache, list, paths, verify) {
  let i = 0,
    missing = 0,
    offline = false;
  const one = async (p) => {
    const want = list.files[p],
      key = keyOf(p),
      have = await cache.match(key);
    if (have && (!verify || (await hashOf(await have.arrayBuffer())) === want)) return;
    /* the hash in the address: a new address for every new version, so no cache on the way has an old copy */
    for (const mode of ['default', 'reload']) {
      let res;
      try {
        res = await fetch(keyOf(p) + '?v=' + want, { cache: mode });
      } catch (_) {
        offline = true;
        break;
      }
      if (!cacheable(res)) break;
      const buf = await res.arrayBuffer();
      if ((await hashOf(buf)) === want) return cache.put(key, plain(buf, res));
    }
    missing++;
  };
  const worker = async () => {
    while (i < paths.length && !offline) await one(paths[i++]);
  };
  await Promise.all([1, 2, 3, 4, 5, 6].map(worker));
  return !offline && missing === 0 && i >= paths.length;
}

/* removes everything from the live cache that is not a file of its list (older files, files of the first sw.js) */
async function tidy(live, list) {
  for (const req of await live.keys()) {
    if (req.url === LIST_KEY) continue;
    const u = new URL(req.url);
    if (u.search || !list.files[pathOf(req.url)]) await live.delete(req);
  }
}

/* compares the list on the server with the live one. Returns the number of files that are new, changed
   or gone and already waiting in "next", 0 when there is nothing new, or null without a list on the server */
let syncing = null;
const sync = () => (syncing ||= doSync().finally(() => (syncing = null)));
async function doSync() {
  if (await (await caches.open(NEXT)).match(APPLYING)) await apply();
  const list = await fetchList();
  if (list === 'offline') return 0;
  if (list === 'none') return null;
  const live = await caches.open(LIVE),
    have = await liveList(),
    all = Object.keys(list.files);
  /* the first time: everything straight into the live cache */
  if (!have) {
    await writeList(live, list);
    if (await fill(live, list, all, true)) await tidy(live, list);
    return 0;
  }
  /* the same version: only what is still missing (an interrupted first download) */
  if (have.version === list.version) {
    await caches.delete(NEXT);
    if (await fill(live, list, all)) await tidy(live, list);
    return 0;
  }
  /* a new version: the new, changed and missing files into "next" */
  let next = await caches.open(NEXT);
  const waiting = await readList(next);
  if (waiting && waiting.version === list.version) return changes(list, have);
  if (waiting) {
    await caches.delete(NEXT);
    next = await caches.open(NEXT);
  }
  const need = [];
  for (const p of all) if (have.files[p] !== list.files[p] || !(await live.match(keyOf(p)))) need.push(p);
  if (!(await fill(next, list, need))) return 0;
  await writeList(next, list);
  return changes(list, have);
}
const changes = (list, have) =>
  Object.keys(list.files).filter((p) => have.files[p] !== list.files[p]).length +
    Object.keys(have.files).filter((p) => !(p in list.files)).length || 1;

/* the new files replace the old ones, all at once; the replaced ones go to "prev" */
async function apply() {
  const live = await caches.open(LIVE),
    next = await caches.open(NEXT),
    list = await readList(next);
  if (list && !(await next.match(APPLYING))) {
    await next.put(APPLYING, new Response('1'));
    await caches.delete(PREV);
    const prev = await caches.open(PREV),
      have = await liveList();
    for (const req of await live.keys()) {
      if (req.url === LIST_KEY) continue;
      const p = pathOf(req.url);
      if (!have || have.files[p] !== list.files[p]) await prev.put(req, await live.match(req));
    }
  }
  /* the list last: an update that was interrupted before is finished by the next check */
  for (const req of await next.keys())
    if (req.url !== APPLYING && req.url !== LIST_KEY) await live.put(req, await next.match(req));
  if (list) await live.put(LIST_KEY, await next.match(LIST_KEY));
  current = null;
  if (list) await tidy(live, list);
  await caches.delete(NEXT);
}

/* ---------- answering the pages ---------- */
self.addEventListener('install', (e) => {
  /* the very first install takes over right away; a new sw.js downloads the new files while it waits */
  if (!self.registration.active) self.skipWaiting();
  else e.waitUntil(sync().catch(() => {}));
});
self.addEventListener('activate', (e) =>
  e.waitUntil(Promise.all(OLD.map((c) => caches.delete(c))).then(() => self.clients.claim())),
);

self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET' || r.headers.has('range')) return;
  const u = new URL(r.url);
  if (u.origin !== location.origin || !r.url.startsWith(SCOPE)) return;
  const p = pathOf(r.url);
  if (p === 'sw.js' || p === LIST) return;
  e.respondWith(answer(r, p));
});
async function answer(r, p) {
  const list = await liveList();
  if (!list) return keptOrFetched(r);
  /* the address without ?v=…: every file once, in the version of the list */
  const f = r.mode === 'navigate' ? pageOf(p, list.files) : p,
    key = keyOf(f),
    live = await caches.open(LIVE);
  if (list.files[f]) {
    const hit = await live.match(key);
    if (hit) return hit;
    const res = await fetch(r);
    if (cacheable(res)) {
      const buf = await res.clone().arrayBuffer();
      if ((await hashOf(buf)) === list.files[f]) await live.put(key, plain(buf, res));
    }
    return res;
  }
  /* a file of the version before (a page still open from then) */
  const old = await (await caches.open(PREV)).match(key);
  return old || fetch(r);
}

/* without a list: keeps every file the pages load, under its address with ?v=… */
function legacyKey(url, navigate) {
  const p = pathOf(url);
  if (navigate || p === '' || p === 'index.html') return keyOf(navigate ? pageOf(p, null) : 'index.html');
  const u = new URL(url);
  u.hash = '';
  return u.href;
}
async function keptOrFetched(r) {
  const key = legacyKey(r.url, r.mode === 'navigate'),
    live = await caches.open(LIVE),
    hit = await live.match(key);
  if (hit) return hit;
  const res = await fetch(r);
  if (cacheable(res)) await live.put(key, res.clone());
  return res;
}
async function keep(urls) {
  const live = await caches.open(LIVE);
  for (const url of urls || []) {
    try {
      const u = new URL(url, SCOPE);
      if (u.origin !== location.origin || !u.href.startsWith(SCOPE) || pathOf(u.href) === 'sw.js') continue;
      const key = legacyKey(u.href, false);
      if (await live.match(key)) continue;
      const res = await fetch(u.href);
      if (cacheable(res)) await live.put(key, res);
    } catch (_) {
      /* offline: next time */
    }
  }
}
/* removes files of older versions of the editor's own folders */
async function tidyVersions(build) {
  if (!build) return;
  const live = await caches.open(LIVE);
  for (const req of await live.keys()) {
    const u = new URL(req.url),
      own = /\/(js|css|templates|assets)\//.test(u.pathname) && !u.pathname.includes('/assets/app/');
    if (own && u.searchParams.has('v') && u.searchParams.get('v') !== build) await live.delete(req);
  }
}
/* compares the kept files without a version in their address with the server */
async function compare() {
  await caches.delete(NEXT);
  const live = await caches.open(LIVE),
    next = await caches.open(NEXT),
    reqs = (await live.keys()).filter((r) => !new URL(r.url).searchParams.has('v'));
  let changed = 0,
    offline = false,
    i = 0;
  const one = async (req) => {
    const old = await live.match(req);
    if (!old) return;
    let res;
    try {
      res = await fetch(req.url, { cache: 'no-store' });
    } catch (_) {
      offline = true;
      return;
    }
    if (!cacheable(res)) return;
    const a = await hashOf(await res.clone().arrayBuffer()),
      b = await hashOf(await old.arrayBuffer());
    if (a !== b) {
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

/* a check from a page: the list if the server has one, otherwise as before */
async function check(m) {
  const n = await sync();
  if (n !== null) return n;
  if (await liveList()) return 0;
  await tidyVersions(m.build);
  await keep(m.urls);
  return compare();
}

async function tellAll(msg) {
  for (const c of await self.clients.matchAll({ type: 'window' })) c.postMessage(msg);
}

self.addEventListener('message', (e) => {
  const m = e.data || {},
    reply = (msg) => e.source && e.source.postMessage(msg);
  if (m.type === 'check' || m.type === 'keep')
    e.waitUntil(
      check(m)
        .catch(() => 0)
        .then((n) => reply({ type: 'checked', changed: n })),
    );
  else if (m.type === 'apply') e.waitUntil(apply().then(() => tellAll({ type: 'applied' })));
  else if (m.type === 'skip-waiting') self.skipWaiting();
});
