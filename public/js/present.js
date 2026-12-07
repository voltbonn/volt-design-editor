/* =====================================================================
   Presentation: the pages one at a time, as big as they fit, on black, in a window of their own
   (#/present/<editor>/<page>). The editor sends the design whenever it changes, so the presentation
   follows live. Pages are known by their id, not their number ('first', the id of the page break that
   starts the page, or 'auto:' and the id of the first block of an automatic page), so adding a page
   before the one you show doesn't move the presentation. The editor sends these ids with the design
   (page breaks get new ids when a file is read). Only one presentation window is open at a time.

   Editor and presentation talk over a BroadcastChannel; every message carries the editor's id, so other
   tabs of the editor leave it alone. The presentation says "here" every second; when that stops, or its
   window is closed, the editor shows the start button again.
   ===================================================================== */

/* Material Symbols Rounded, filled (the icon font doesn't have these): slideshow, cancel_presentation, note_add */
const PRES_PATH = {
  start:
    'M634-463q9-6 9-17t-9-17L411-640q-10-7-20.5-1T380-623v286q0 12 10.5 18t20.5-1l223-143ZM200-120q-33 0-56.5-23.5T120-200v-560q0-33 23.5-56.5T200-840h560q33 0 56.5 23.5T840-760v560q0 33-23.5 56.5T760-120H200Z',
  stop: 'm424-480-76 76q-11 11-11 28t11 28q11 11 28 11t28-11l76-76 76 76q11 11 28 11t28-11q11-11 11-28t-11-28l-76-76 76-76q11-11 11-28t-11-28q-11-11-28-11t-28 11l-76 76-76-76q-11-11-28-11t-28 11q-11 11-11 28t11 28l76 76ZM160-160q-33 0-56.5-23.5T80-240v-480q0-33 23.5-56.5T160-800h640q33 0 56.5 23.5T880-720v480q0 33-23.5 56.5T800-160H160Z',
  newpage:
    'M240-80q-33 0-56.5-23.5T160-160v-640q0-33 23.5-56.5T240-880h287q16 0 30.5 6t25.5 17l194 194q11 11 17 25.5t6 30.5v447q0 33-23.5 56.5T720-80H240Zm280-560q0 17 11.5 28.5T560-600h160L520-800v160Zm-80 280v80q0 17 11.5 28.5T480-240q17 0 28.5-11.5T520-280v-80h80q17 0 28.5-11.5T640-400q0-17-11.5-28.5T600-440h-80v-80q0-17-11.5-28.5T480-560q-17 0-28.5 11.5T440-520v80h-80q-17 0-28.5 11.5T320-400q0 17 11.5 28.5T360-360h80Z',
};
const presIcon = (k, size = 22) =>
  `<svg class="msvg" viewBox="0 -960 960 960" width="${size}" height="${size}" fill="currentColor" aria-hidden="true"><path d="${PRES_PATH[k]}"/></svg>`;

const PRES = {
  ch: 'BroadcastChannel' in window ? new BroadcastChannel('volt-design-present') : null,
  eid: '' /* this editor (kept for the tab, so a reload finds its presentation again) */,
  win: null,
  live: false,
  seen: 0,
  key: null /* the page the presentation shows */,
  sig: '' /* the design as last sent */,
  timer: 0,
};
const presSend = (m) => PRES.ch && PRES.ch.postMessage(m);

/* ---------- page ids ---------- */
function pageKeys(d, P) {
  const breaks = d.root.children.filter((n) => n.type === 'pagebreak').map((n) => n.id);
  return P.pages.map((p) => (p.auto ? 'auto:' + p.start.id : p.set === 0 ? 'first' : breaks[p.set - 1]));
}
/* the id of fixed page k */
const fixedKey = (d, k) => (k === 0 ? 'first' : d.root.children.filter((n) => n.type === 'pagebreak')[k - 1]?.id);

/* ================= in the editor ================= */
function presEid() {
  if (!PRES.eid) {
    try {
      PRES.eid = sessionStorage.getItem('voltPresent') || '';
    } catch (_) {}
    if (!PRES.eid) {
      PRES.eid = Math.random().toString(36).slice(2, 10);
      try {
        sessionStorage.setItem('voltPresent', PRES.eid);
      } catch (_) {}
    }
  }
  return PRES.eid;
}
function presRunning() {
  return PRES.live;
}
function setPresLive(on) {
  if (PRES.live === on) return;
  PRES.live = on;
  if (!on) {
    PRES.sig = '';
    PRES.win = null;
  }
  renderPresBtn();
  presMark();
}
function renderPresBtn() {
  const b = document.getElementById('presentBtn');
  if (!b) return;
  const on = PRES.live;
  b.classList.toggle('live', on);
  b.setAttribute('aria-pressed', on);
  b.setAttribute('aria-label', on ? 'Stop presentation' : 'Start presentation');
  b.title = on
    ? 'Stop the presentation and close its window'
    : 'Start presentation: your pages one at a time in a new window, it follows your changes live';
  b.innerHTML = on ? presIcon('stop') : presIcon('start');
}
/* start (from the page with that id), or show that page when it already runs */
function startPresentation(key = 'first') {
  presEid();
  if (PRES.live) {
    PRES.key = key;
    presSend({ t: 'go', eid: PRES.eid, key });
    presMark();
    try {
      PRES.win && PRES.win.focus();
    } catch (_) {}
    return;
  }
  PRES.sig = '';
  const url = `${location.pathname}${location.search}#/present/${PRES.eid}/${encodeURIComponent(key)}`;
  const win = window.open(url, 'volt-design-present', presPlace());
  if (!win) {
    showModal(
      'The presentation could not open',
      '<p>Your browser blocked the new window. Allow pop-ups for this site and try again.</p>',
      [['OK']],
    );
    return;
  }
  PRES.win = win;
  PRES.key = key;
  PRES.seen = Date.now();
  setPresLive(true);
  presOtherScreen(win);
}
/* the presentation opens in a window of its own, beside the editor so you can keep editing: on the half of
   the screen the editor leaves free, or at least over the part of the editor that is farther away */
function presPlace() {
  const S = screen,
    aw = S.availWidth || 1280,
    ah = S.availHeight || 800,
    al = S.availLeft || 0,
    at = S.availTop || 0,
    w = Math.round(Math.min(1280, aw * 0.6)),
    h = Math.round(Math.min(ah - 40, w * 0.625)),
    mid = window.screenX + window.outerWidth / 2,
    left = mid > al + aw / 2 ? al + 16 : al + aw - w - 16;
  return `popup,width=${w},height=${h},left=${Math.round(left)},top=${at + 40}`;
}
/* with a second screen: the presentation goes there, as big as that screen (the browser asks once whether
   the site may place windows on all screens) */
async function presOtherScreen(win) {
  try {
    if (!screen.isExtended || !window.getScreenDetails) return;
    const sd = await window.getScreenDetails(),
      other = sd.screens.find((x) => x !== sd.currentScreen);
    if (!other || !win || win.closed) return;
    win.moveTo(other.availLeft, other.availTop);
    win.resizeTo(other.availWidth, other.availHeight);
  } catch (_) {
    /* not allowed or not supported: it stays beside the editor */
  }
}
function stopPresentation() {
  presSend({ t: 'stop', eid: presEid() });
  try {
    PRES.win && !PRES.win.closed && PRES.win.close();
  } catch (_) {}
  setPresLive(false);
}
/* after every change of the preview: send the design (a moment later, and only when it changed) */
function presSync(now = false) {
  if (!PRES.live || VIEW_NAME !== 'editor') return;
  clearTimeout(PRES.timer);
  PRES.timer = setTimeout(
    () => {
      if (!PRES.live || VIEW_NAME !== 'editor') return;
      try {
        const data = docToFile(D).data,
          s = JSON.stringify(data);
        if (s === PRES.sig) return;
        PRES.sig = s;
        /* page breaks get new ids when a file is read, so the ids of the pages come along */
        presSend({ t: 'doc', eid: PRES.eid, data, keys: pageKeys(D, LAST || paginate(D)), name: designName() });
      } catch (err) {
        console.error(err);
      }
    },
    now ? 0 : 250,
  );
}
/* the page the presentation shows: a red dot at its head in the list, a slowly glowing red frame around it
   in the preview (nothing at the black end page) */
const presEl = document.createElement('div');
presEl.className = 'presframe';
presEl.setAttribute('aria-hidden', 'true');
selEl.after(presEl);
function presIndex() {
  if (!PRES.live || !PRES.key || !LAST || PRES.key === 'end') return -1;
  return pageKeys(D, LAST).indexOf(PRES.key);
}
function placePres() {
  const i = VIEW_NAME === 'editor' ? presIndex() : -1;
  if (i < 0) {
    presEl.style.display = 'none';
    return;
  }
  const [x, y, w, h] = worldLayout(D, LAST.pages.length).pos[i],
    g = 10;
  presEl.style.cssText = `display:block;left:${VIEW.tx + x * VIEW.z - g}px;top:${VIEW.ty + y * VIEW.z - g}px;width:${w * VIEW.z + 2 * g}px;height:${h * VIEW.z + 2 * g}px`;
}
function presMark() {
  document.querySelectorAll('#tree .presdot').forEach((e) => e.remove());
  placePres();
  const i = presIndex();
  if (i < 0) return;
  const p = LAST.pages[i],
    at = p.auto
      ? document.querySelector(`#tree [data-auto="${p.start.id}"] button`)
      : document.querySelector(`#tree [data-phead="${p.set}"] .pgbtn`);
  at?.insertAdjacentHTML(
    'afterend',
    '<span class="presdot" title="Shown in the presentation right now" role="img" aria-label="Shown in the presentation"></span>',
  );
}
function presEditorMessage(m) {
  if (!m || m.eid !== presEid()) return;
  if (m.t === 'here') {
    PRES.seen = Date.now();
    const moved = PRES.key !== m.key;
    PRES.key = m.key;
    setPresLive(true);
    if (moved) presMark();
    if (m.need) PRES.sig = '';
    if (!PRES.sig) presSync(true);
  } else if (m.t === 'bye') setPresLive(false);
}
setInterval(() => {
  if (!PRES.live || VIEW_NAME === 'present') return;
  let closed = false;
  try {
    closed = !!PRES.win && PRES.win.closed;
  } catch (_) {}
  /* our own window: open or closed; one we found again after a reload: as long as it says "here" */
  if (closed || (!PRES.win && Date.now() - PRES.seen > 3500)) setPresLive(false);
}, 1000);

/* ================= in the presentation window ================= */
const PS = { eid: '', key: 'first', i: 0, d: null, P: null, keys: [], keysIn: null, n: 0, name: '' };
function startPresenter(eid, key) {
  PS.eid = eid;
  PS.key = key || 'first';
  setView('present');
  document.title = 'Presentation';
  const el = document.getElementById('present');
  /* a close button at the top left (for touch screens, which have no Esc): it shows for a moment after a
     touch, and with the note on the last page. Never for the mouse or keys: on a desktop Esc ends it */
  const x = document.createElement('button');
  x.className = 'presx';
  x.setAttribute('aria-label', 'End the presentation');
  x.title = 'End the presentation (Esc)';
  x.innerHTML = ms('close');
  x.addEventListener('click', (e) => {
    e.stopPropagation();
    presClose();
  });
  x.addEventListener('pointerdown', (e) => e.stopPropagation());
  x.addEventListener('pointerup', (e) => e.stopPropagation());
  el.appendChild(x);
  addEventListener('pointerdown', (e) => e.pointerType !== 'mouse' && presX(1500), true);
  /* a click goes on; on a touch screen a swipe to the side goes one slide on or back */
  let sw = null,
    swiped = false;
  el.style.touchAction = 'pan-y pinch-zoom';
  el.addEventListener('pointerdown', (e) => (sw = { x: e.clientX, y: e.clientY }));
  el.addEventListener('pointerup', (e) => {
    if (!sw) return;
    const dx = e.clientX - sw.x,
      dy = e.clientY - sw.y;
    sw = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > 1.5 * Math.abs(dy)) {
      swiped = true;
      if (PS.paused) presPause(false);
      else presStep(dx < 0 ? 1 : -1);
    }
  });
  el.addEventListener('pointercancel', () => (sw = null));
  el.addEventListener('click', (e) => {
    if (swiped) return void (swiped = false);
    if (PS.paused) return presPause(false);
    if (e.button === 0) presStep(1);
  });
  addEventListener('resize', presDraw);
  addEventListener('pagehide', () => presSend({ t: 'bye', eid: PS.eid }));
  document.addEventListener('keydown', presKey, true);
  const here = (need) => presSend({ t: 'here', eid: PS.eid, key: PS.key, need });
  here(true);
  setInterval(() => here(!PS.d), 1000);
  presDraw();
}
function presKey(e) {
  if (VIEW_NAME !== 'present' || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key;
  /* paused (black): any key shows the presentation again, and does nothing else */
  if (PS.paused) {
    if (['Shift', 'Control', 'Alt', 'Meta'].includes(k)) return;
    presPause(false);
  } else if (k === 'b' || k === 'B') presPause(true);
  else if (k === ' ' || k === 'ArrowRight' || k === 'PageDown' || k === 'Enter') presStep(1);
  else if (k === 'ArrowLeft' || k === 'PageUp' || k === 'Backspace') presStep(-1);
  else if (k === 'Home') presGo(0);
  else if (k === 'End') presGo(PS.n - 1);
  else if (k === 'Escape') presClose();
  else return;
  e.preventDefault();
  e.stopPropagation();
}
function presClose() {
  presSend({ t: 'bye', eid: PS.eid });
  window.close();
  /* a window the browser doesn't let us close (opened by hand): at least say so */
  setTimeout(() => {
    const w = document.getElementById('presWait');
    w.textContent = 'The presentation has ended. You can close this window.';
    w.hidden = false;
    document.getElementById('presCv').hidden = true;
  }, 300);
}
function presStep(dir) {
  /* on past the last page: it stays, with a short note at the bottom and the close button */
  if (PS.d && dir > 0 && PS.i >= PS.n - 1) {
    presX(3500);
    return presNote(
      TOUCH()
        ? 'This is the last page. Tap × to end the presentation.'
        : 'This is the last page. Press Esc or click × to end the presentation.',
      3500,
    );
  }
  presGo(PS.i + dir);
}
/* the close button for ms milliseconds (0: away at once, without fading) */
let presXT = 0;
function presX(ms) {
  const x = document.querySelector('.presx');
  if (!x) return;
  clearTimeout(presXT);
  if (ms) {
    x.classList.add('on');
    presXT = setTimeout(() => x.classList.remove('on'), ms);
  } else presOff(x);
}
/* hides a message or button at once: no fading out */
function presOff(el) {
  if (!el.classList.contains('on')) return;
  el.style.transition = 'none';
  el.classList.remove('on');
  void el.offsetWidth;
  el.style.transition = '';
}
const TOUCH = () => matchMedia('(hover: none)').matches;
/* a small note at the bottom edge (ms: how long; 0: until it is hidden) */
let presNoteT = 0;
function presNote(text, ms = 0) {
  let el = document.getElementById('presNote');
  if (!el) {
    el = document.createElement('p');
    el.id = 'presNote';
    el.className = 'presnote';
    document.getElementById('present').appendChild(el);
  }
  clearTimeout(presNoteT);
  el.textContent = text || '';
  el.classList.toggle('on', !!text);
  if (text && ms) presNoteT = setTimeout(() => el.classList.remove('on'), ms);
}
/* B: the screen goes black (a pause), any key or a click shows it again */
function presPause(on) {
  PS.paused = on;
  document.getElementById('present').classList.toggle('paused', on);
  presNote(on ? `Presentation paused. ${TOUCH() ? 'Tap' : 'Press any key'} to show it again.` : '');
}
function presGo(i) {
  if (!PS.d) return;
  /* back from the note of the last page: the note and the close button go away at once */
  const n = Math.max(0, Math.min(PS.n - 1, i)),
    note = document.getElementById('presNote');
  if (n !== PS.i && note?.classList.contains('on') && !PS.paused) {
    clearTimeout(presNoteT);
    presOff(note);
    presX(0);
  }
  PS.i = n;
  PS.key = PS.keys[PS.i];
  presSend({ t: 'here', eid: PS.eid, key: PS.key });
  presDraw();
}
/* where the page with the id is now (or, when it is gone, the page that holds its first block, or the
   same number as before) */
function presFind() {
  if (PS.key === 'end') PS.key = PS.keys[PS.n - 1]; /* (the black end page of older versions) */
  let i = PS.keys.indexOf(PS.key);
  if (i < 0 && /^auto:/.test(PS.key)) {
    const id = PS.key.slice(5);
    i = PS.P.pageOf[id] ?? -1;
  }
  if (i < 0) i = Math.min(PS.i, PS.n - 1);
  PS.i = Math.max(0, i);
  PS.key = PS.keys[PS.i];
}
let PS_SEQ = 0;
async function presPresenterMessage(m) {
  if (!m || m.eid !== PS.eid) return;
  if (m.t === 'doc') {
    const seq = ++PS_SEQ;
    const d = await fileToDoc(m.data);
    if (seq !== PS_SEQ) return;
    D = d;
    PS.d = d;
    PS.keysIn = Array.isArray(m.keys) ? m.keys : null;
    PS.name = m.name || '';
    presLayout();
    presFind();
    presDraw();
  } else if (m.t === 'go') {
    PS.key = m.key;
    if (PS.d) presFind();
    presDraw();
    try {
      window.focus();
    } catch (_) {}
  } else if (m.t === 'stop') presClose();
}
function presLayout() {
  PS.P = paginate(PS.d);
  PS.n = PS.P.pages.length;
  PS.keys = PS.keysIn && PS.keysIn.length === PS.n ? PS.keysIn : pageKeys(PS.d, PS.P);
}
function presDraw() {
  if (VIEW_NAME !== 'present') return;
  const cv = document.getElementById('presCv'),
    wait = document.getElementById('presWait');
  wait.hidden = !!PS.d;
  cv.hidden = !PS.d;
  if (!PS.d) return;
  presLayout();
  if (PS.i >= PS.n) presFind();
  const F = FMT[fmtOf(PS.d)],
    s = Math.min(innerWidth / F.w, innerHeight / F.h),
    dpr = devicePixelRatio || 1,
    w = Math.max(1, Math.round(F.w * s * dpr)),
    h = Math.max(1, Math.round(F.h * s * dpr));
  if (cv.width !== w || cv.height !== h) {
    cv.width = w;
    cv.height = h;
  }
  cv.style.width = w / dpr + 'px';
  cv.style.height = h / dpr + 'px';
  const ctx = cv.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, w, h);
  renderPost(ctx, PS.d, w / F.w, PS.i);
  document.title = `${PS.name ? PS.name + ' · ' : ''}${PS.i + 1} / ${PS.n} · Presentation`;
}

if (PRES.ch)
  PRES.ch.onmessage = (e) => {
    if (VIEW_NAME === 'present') presPresenterMessage(e.data);
    else presEditorMessage(e.data);
  };
