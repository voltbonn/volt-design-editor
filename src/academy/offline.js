/* The academy works offline: it registers the same service worker as the editor (public/sw.js),
   which downloads every file of the site, the editor and all chapters, on the first visit.
   When a new version is online, the toast asks whether to update (like the editor, public/js/offline.js).
   On localhost it only runs with ?sw in the address, so you always see your latest files. */
const CHECK_EVERY = 15 * 60 * 1000;
let reg = null,
  lastCheck = 0,
  asked = false,
  applying = false,
  show = () => {};

/* say: called with null (no message) or { text, action, label } */
export function startOffline(say) {
  show = say;
  if (!('serviceWorker' in navigator)) return;
  const sw = navigator.serviceWorker;
  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  const wanted = local ? /[?&]sw\b/.test(location.search) || sw.controller : location.protocol === 'https:';
  if (!wanted) return;
  sw.register('/sw.js', { updateViaCache: 'none' })
    .then((r) => {
      reg = r;
      const waiting = () => r.waiting && sw.controller && ask();
      r.addEventListener('updatefound', () =>
        r.installing?.addEventListener('statechange', (e) => e.target.state === 'installed' && waiting()),
      );
      waiting();
      return sw.ready;
    })
    .then(() => check())
    .catch((err) => console.warn('Offline mode is not available:', err));
  sw.addEventListener('message', (e) => {
    if (e.data?.type === 'checked' && e.data.changed > 0) ask();
    if (e.data?.type === 'applied' && !applying) {
      asked = true;
      show({ text: 'A new version was installed in another tab.', label: 'Reload', action: () => location.reload() });
    }
  });
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && check());
  addEventListener('online', () => {
    lastCheck = 0;
    check();
  });
  setInterval(check, CHECK_EVERY);
}

function check() {
  if (!reg || !navigator.onLine || asked || Date.now() - lastCheck < CHECK_EVERY / 2) return;
  lastCheck = Date.now();
  reg.update().catch(() => {});
  (navigator.serviceWorker.controller || reg.active)?.postMessage({ type: 'check' });
}

function ask() {
  if (asked) return;
  asked = true;
  show({ text: 'A new version is ready.', label: 'Update', action: update });
}

/* the new files replace the old ones (in "next" already, so this works offline too), then the page reloads */
async function update() {
  applying = true;
  const sw = navigator.serviceWorker;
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
  if (reg?.waiting)
    await new Promise((ok) => {
      sw.addEventListener('controllerchange', ok, { once: true });
      reg.waiting.postMessage({ type: 'skip-waiting' });
      setTimeout(ok, 8000);
    });
  location.reload();
}
