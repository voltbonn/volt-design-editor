/* =====================================================================
   Offline and installable (PWA): sw.js keeps every file of the site (the
   editor, the templates and the Design Academy) in this browser, so it
   starts without internet. When a new version is online, a message asks
   whether to update now. (The academy has the same in src/academy/offline.js.)
   While developing on localhost, the service worker only runs with ?sw
   in the address, so you always see your latest files.
   ===================================================================== */
const OFFLINE = { reg: null, lastCheck: 0, asked: false, applying: false, checkEvery: 15 * 60 * 1000 };

function offlineReady() {
  if (!('serviceWorker' in navigator)) return;
  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  if (local ? !/[?&]sw\b/.test(location.search) : location.protocol !== 'https:') return;
  navigator.serviceWorker
    .register(PATHS.serviceWorker, { updateViaCache: 'none' })
    .then((reg) => {
      OFFLINE.reg = reg;
      /* a new sw.js is waiting: that is a new version too */
      const waiting = () => reg.waiting && navigator.serviceWorker.controller && askToUpdate();
      reg.addEventListener('updatefound', () =>
        reg.installing?.addEventListener('statechange', (e) => e.target.state === 'installed' && waiting()),
      );
      waiting();
      return navigator.serviceWorker.ready;
    })
    .then((reg) => {
      /* sw.js downloads every file of offline-files.json. Where the server has none (npm run dev, public/
         served as it is), it keeps what this page loaded, plus what it loads later (PDF fonts, colour profiles) */
      const urls = [
        location.href.split('#')[0],
        ...performance.getEntriesByType('resource').map((r) => r.name),
        ...Object.values(PATHS.pdfFonts).map(withV),
        withV(PRINT.profile),
        withV(PRINT.rgbProfile),
        'manifest.webmanifest',
        'assets/app/icon-192.png',
        'assets/app/icon-512.png',
        'assets/app/icon-maskable-512.png',
        'assets/app/apple-touch-icon.png',
      ].filter((u) => !u.startsWith('blob:') && !u.startsWith('data:'));
      OFFLINE.urls = urls;
      checkForUpdate();
    })
    .catch((err) => console.warn('Offline mode is not available:', err));
  navigator.serviceWorker.addEventListener('message', (e) => {
    if (e.data?.type === 'checked' && e.data.changed > 0) askToUpdate();
    /* updated in another tab (the academy, or the editor): this page still runs the old files */
    if (e.data?.type === 'applied' && !OFFLINE.applying) {
      OFFLINE.asked = true;
      toast('A new version was installed in another tab.', [
        ['Later', ''],
        ['Reload', 'go', reloadNow],
      ]);
    }
  });
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && checkForUpdate());
  addEventListener('online', () => {
    OFFLINE.lastCheck = 0;
    checkForUpdate();
  });
  setInterval(checkForUpdate, OFFLINE.checkEvery);
}
function checkForUpdate() {
  const reg = OFFLINE.reg;
  if (!reg || !navigator.onLine || OFFLINE.asked || Date.now() - OFFLINE.lastCheck < OFFLINE.checkEvery / 2) return;
  OFFLINE.lastCheck = Date.now();
  reg.update().catch(() => {});
  (navigator.serviceWorker.controller || reg.active)?.postMessage({ type: 'check', urls: OFFLINE.urls, build: BUILD });
}
function toast(html, buttons = []) {
  const t = document.getElementById('toast');
  t.innerHTML = `<span>${html}</span>`;
  for (const [label, cls, fn] of buttons) {
    const b = document.createElement('button');
    b.textContent = label;
    b.className = cls || '';
    b.onclick = () => {
      t.hidden = true;
      fn && fn();
    };
    t.append(b);
  }
  t.hidden = false;
}
function askToUpdate() {
  if (OFFLINE.asked) return;
  OFFLINE.asked = true;
  toast('A new version is ready.', [
    ['Later', ''],
    ['Update', 'go', applyUpdate],
  ]);
}
async function applyUpdate() {
  OFFLINE.applying = true;
  if (isDirty()) await saveDesign();
  const sw = navigator.serviceWorker,
    reg = OFFLINE.reg;
  if (sw.controller)
    await new Promise((ok) => {
      const on = (e) => {
        if (e.data?.type === 'applied') {
          sw.removeEventListener('message', on);
          ok();
        }
      };
      sw.addEventListener('message', on);
      sw.controller.postMessage({ type: 'apply' });
      setTimeout(ok, 8000);
    });
  if (reg?.waiting) {
    await new Promise((ok) => {
      sw.addEventListener('controllerchange', ok, { once: true });
      reg.waiting.postMessage({ type: 'skip-waiting' });
      setTimeout(ok, 8000);
    });
  }
  reloadNow();
}
async function reloadNow() {
  if (isDirty()) await saveDesign();
  /* the loading screen says that the new version is starting */
  try {
    sessionStorage.setItem('voltUpdating', '1');
  } catch (_) {}
  location.reload();
}
