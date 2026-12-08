/* =====================================================================
   Your designs: kept in this browser (IndexedDB), never on a server.
   Every design is stored exactly like a save file (the same ZIP), next
   to its name, dates, size and a small picture of its pages.
   Every change is saved automatically, a moment after it happens.

   Addresses: #/design/<id> is the editor, no address is the start page.
   ===================================================================== */

/* ---------- IndexedDB: "designs" (name, dates, size, preview) and "files" (the ZIP) ---------- */
let DBP = null;
function openDb() {
  if (!DBP)
    DBP = new Promise((ok, no) => {
      if (!window.indexedDB) return no(new Error('This browser can’t store designs.'));
      const r = indexedDB.open(STORAGE.database, 1);
      r.onupgradeneeded = () => {
        const db = r.result;
        if (!db.objectStoreNames.contains('designs')) db.createObjectStore('designs', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('files')) db.createObjectStore('files', { keyPath: 'id' });
      };
      r.onsuccess = () => ok(r.result);
      r.onerror = () => no(r.error);
      r.onblocked = () => no(new Error('The storage of this browser is busy. Close other tabs of the editor.'));
    }).catch((err) => {
      DBP = null;
      throw err;
    });
  return DBP;
}
function idb(stores, mode, fn) {
  return openDb().then(
    (db) =>
      new Promise((ok, no) => {
        const t = db.transaction(stores, mode);
        let out;
        const r = fn(...[].concat(stores).map((s) => t.objectStore(s)));
        if (r && 'onsuccess' in r) r.onsuccess = () => (out = r.result);
        t.oncomplete = () => ok(out);
        t.onerror = () => no(t.error);
        t.onabort = () => no(t.error || new Error('Saving was cancelled.'));
      }),
  );
}
const listDesigns = () => idb('designs', 'readonly', (s) => s.getAll());
const getDesign = (id) => idb('designs', 'readonly', (s) => s.get(id));
const getDesignFile = (id) => idb('files', 'readonly', (s) => s.get(id));
const putDesign = (info, blob) =>
  idb(['designs', 'files'], 'readwrite', (a, b) => {
    a.put(info);
    b.put({ id: info.id, blob });
  });
const deleteDesign = (id) =>
  idb(['designs', 'files'], 'readwrite', (a, b) => {
    a.delete(id);
    b.delete(id);
  });
const newDesignId = () =>
  crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 10);

/* ---------- the open design and its save state ---------- */
const CUR = {
  id: null,
  sig: '' /* the design as it is now */,
  savedSig: '' /* the design as it was saved */,
  changes: 0,
  saving: null,
  again: false,
  lastSaved: 0,
  error: null,
  loading: false,
  pending: false /* typing, not counted yet */,
  timer: 0,
  sigTimer: 0,
};
let VIEW_NAME = 'boot'; /* boot, home, editor or present (the presentation window) */

/* everything that ends up in the save file */
const docSig = (d = D) =>
  JSON.stringify([
    d.fmt,
    d.pages,
    d.root,
    d.meta?.name,
    FMT[fmtOf(d)]?.print ? UI.din : 0,
    UI.bleed,
    Object.keys(d.cache || {}),
  ]);
const designName = (d = D) => d.meta?.name || SAVE_FILE.untitled;
const isDirty = () => !!CUR.id && (!!CUR.error || docSig() !== CUR.savedSig);

/* called after every change (render() calls it). Typing is counted as one change per pause */
function noteChange(wait = 60) {
  if (!CUR.id || CUR.loading) return;
  clearTimeout(CUR.sigTimer);
  clearTimeout(CUR.timer);
  CUR.sigTimer = setTimeout(checkChange, wait);
  if (wait > 100 && !CUR.pending) {
    CUR.pending = true; /* typing: show "unsaved" right away, count it when the typing pauses */
    updateSaveBtn();
  }
}
function checkChange() {
  clearTimeout(CUR.sigTimer);
  CUR.pending = false;
  if (!CUR.id || CUR.loading) return;
  const s = docSig();
  if (s !== CUR.sig) {
    CUR.sig = s;
    CUR.changes = s === CUR.savedSig ? 0 : CUR.changes + 1;
  }
  updateSaveBtn();
  clearTimeout(CUR.timer);
  if (s !== CUR.savedSig) CUR.timer = setTimeout(saveDesign, STORAGE.autosaveDelay);
}

/* zoom and position changed: saved quietly a moment later (no "unsaved change", no spinner) */
function noteView() {
  if (!CUR.id || CUR.loading) return;
  CUR.viewDirty = true;
  clearTimeout(CUR.viewTimer);
  CUR.viewTimer = setTimeout(() => CUR.viewDirty && !CUR.saving && saveDesign(true), 1500);
}
/* saves the open design in this browser: the save file and a small picture of its pages */
async function saveDesign(quiet = false) {
  quiet = quiet === true;
  clearTimeout(CUR.timer);
  clearTimeout(CUR.viewTimer);
  if (!quiet) {
    clearTimeout(CUR.sigTimer);
    CUR.pending = false;
  }
  if (!CUR.id) return;
  if (CUR.saving) {
    CUR.again = true;
    return CUR.saving;
  }
  const d = D,
    id = CUR.id,
    sig = docSig(d),
    started = Date.now();
  if (quiet && sig !== CUR.savedSig) quiet = false; /* real changes: save them the normal way */
  if (sig === CUR.savedSig && !CUR.error && !CUR.viewDirty) {
    CUR.changes = 0;
    updateSaveBtn();
    return;
  }
  CUR.viewDirty = false;
  CUR.quietSave = quiet;
  CUR.saving = (async () => {
    if (!quiet) updateSaveBtn();
    try {
      const now = new Date().toISOString();
      d.meta = { ...d.meta, name: designName(d), created: d.meta?.created || now };
      const thumbCanvas = document.createElement('canvas');
      const pages = drawPages(thumbCanvas, d, STORAGE.thumbWidth, STORAGE.thumbHeight, 8);
      const blob = await exportProjectZip(d);
      const thumb = await new Promise((ok) => thumbCanvas.toBlob(ok, 'image/png'));
      const info = {
        id,
        name: d.meta.name,
        created: d.meta.created,
        modified: now,
        size: blob.size + (thumb ? thumb.size : 0),
        pages,
        format: fmtOf(d),
        thumb,
      };
      await putDesign(info, blob);
      if (CUR.id === id) {
        CUR.savedSig = sig;
        CUR.lastSaved = Date.now();
        CUR.error = null;
        if (docSig() === sig) CUR.changes = 0;
      }
    } catch (err) {
      console.error(err);
      if (CUR.id === id) CUR.error = err;
    }
    /* the spinner stays a moment, so you can see that it saved */
    if (!quiet) await new Promise((r) => setTimeout(r, Math.max(0, 450 - (Date.now() - started))));
  })();
  try {
    await CUR.saving;
  } finally {
    CUR.saving = null;
    CUR.quietSave = false;
    updateSaveBtn();
  }
  if (CUR.again) {
    CUR.again = false;
    if (CUR.id === id && docSig() !== CUR.savedSig) return saveDesign();
  }
}

/* all pages side by side, as large as fits into maxW × maxH (contain). Returns the number of pages */
function drawPages(c, d, maxW, maxH, gap = 8) {
  const P = paginate(d);
  /* (the colours follow what is behind the blocks, as in the editor) */
  measureBehind(d, P);
  const n = P.pages.length,
    maxPage = Math.max(...P.pages.map((_, i) => FMT[fmtOf(d, i)].h)),
    widths = P.pages.map((_, i) => FMT[fmtOf(d, i)].w),
    sumW = widths.reduce((a, b) => a + b, 0),
    s = Math.min(maxH / maxPage, (maxW - gap * (n - 1)) / sumW);
  c.width = Math.max(1, Math.ceil(sumW * s + gap * (n - 1)));
  c.height = Math.max(1, Math.ceil(maxPage * s));
  const g = c.getContext('2d');
  let x = 0;
  P.pages.forEach((p, i) => {
    const H = FMT[fmtOf(d, i)].h;
    g.save();
    g.setTransform(s, 0, 0, s, x, 0);
    x += widths[i] * s + gap;
    g.beginPath();
    g.rect(0, 0, widths[i], H);
    g.clip();
    renderPage(g, d, i, p.blocks);
    g.restore();
  });
  return n;
}

/* ---------- the Save button: saving (spinner), saved (check, greyed out), unsaved (attention) ---------- */
const SPINNER =
  '<svg class="spin" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke-width="3"/></svg>';
const RTF =
  typeof Intl !== 'undefined' && Intl.RelativeTimeFormat
    ? new Intl.RelativeTimeFormat('en', { numeric: 'auto' })
    : null;
function ago(t) {
  const s = (Date.now() - t) / 1000;
  if (!t || s < 45) return 'just now';
  if (!RTF) return new Date(t).toLocaleString();
  if (s < 3600) return RTF.format(-Math.round(s / 60), 'minute');
  if (s < 86400) return RTF.format(-Math.round(s / 3600), 'hour');
  return RTF.format(-Math.round(s / 86400), 'day');
}
function updateSaveBtn() {
  const b = document.getElementById('saveBtn');
  if (!b || !CUR.id) return;
  if (CUR.saving && CUR.quietSave) return;
  let state, html, title;
  const n = Math.max(1, CUR.changes);
  if (CUR.saving) {
    state = 'saving';
    html = SPINNER + '<span>Saving …</span>';
    title = 'Saving in this browser';
  } else if (CUR.error) {
    state = 'error';
    html = ms('error') + '<span>Not saved</span>';
    title = `This browser could not save the design (${CUR.error.message || CUR.error}). Click to try again, or export a save file.`;
  } else if (CUR.pending || CUR.changes > 0 || docSig() !== CUR.savedSig) {
    state = 'dirty';
    html = ms('error') + `<span>${n} unsaved change${n === 1 ? '' : 's'}</span>`;
    title = 'Save in this browser now';
  } else {
    state = 'saved';
    html = ms('check') + '<span>Saved</span>';
    title = `Everything is saved in this browser (${ago(CUR.lastSaved)})`;
  }
  b.dataset.state = state;
  b.disabled = state !== 'dirty' && state !== 'error';
  b.title = title;
  if (b.innerHTML !== html) b.innerHTML = html;
}
setInterval(updateSaveBtn, 20000);

/* ---------- the design's name in the top bar ---------- */
function showTitle() {
  const t = document.getElementById('titleIn');
  if (!t) return;
  t.value = designName();
  sizeTitle(t);
  document.title = `${designName()} · ${APP.name}`;
}
/* the name field is as wide as its text (an invisible copy of the text in the wrapper sets the width) */
function sizeTitle(t) {
  t.size = 1;
  if (t.parentNode) t.parentNode.dataset.v = t.value;
}
function commitTitle(t) {
  const v = t.value.replace(/\s+/g, ' ').trim() || SAVE_FILE.untitled;
  t.value = v;
  sizeTitle(t);
  if (v !== designName()) {
    D.meta = { ...D.meta, name: v };
    document.title = `${v} · ${APP.name}`;
    noteChange(0);
  }
}

/* ---------- switching between the start page and the editor ---------- */
function setView(v) {
  VIEW_NAME = v;
  document.body.dataset.view = document.documentElement.dataset.view = v;
  document.getElementById('boot').hidden = v !== 'boot';
  document.getElementById('home').hidden = v !== 'home';
  document.getElementById('editor').hidden = v !== 'editor';
  document.getElementById('present').hidden = v !== 'present';
  if (v === 'home') document.title = APP.name;
  /* the browser bar (phones) and the title bar (installed app) take the colour behind them */
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', v === 'present' ? '#000000' : v === 'editor' ? clr('viewport') : clr('white'));
}
function route() {
  const pr = /^#\/present\/(\w+)(?:\/([^/]*))?/.exec(location.hash);
  if (pr) return startPresenter(pr[1], decodeURIComponent(pr[2] || 'first'));
  if (VIEW_NAME === 'present') return;
  const m = /^#\/design\/([\w-]+)/.exec(location.hash);
  if (m) openDesign(m[1]);
  else showHome();
}
addEventListener('popstate', async () => {
  if (isDirty()) await saveDesign();
  route();
});
function showHome() {
  closePop();
  modal.classList.remove('on');
  clearTimeout(CUR.timer);
  clearTimeout(CUR.sigTimer);
  if (CUR.id && CUR.viewDirty && !isDirty()) saveDesign(true);
  CUR.id = null;
  setView('home');
  renderHome();
}
function goHome() {
  history.pushState(null, '', location.pathname + location.search);
  showHome();
}
/* opens a design kept in this browser */
async function openDesign(id) {
  if (CUR.id === id && VIEW_NAME === 'editor') return;
  let rec, info;
  try {
    [rec, info] = await Promise.all([getDesignFile(id), getDesign(id)]);
    if (!rec) throw new Error('This design is not in this browser (any more).');
    const d = await readProject(rec.blob);
    d.meta = { ...d.meta, name: d.meta?.name || info?.name || SAVE_FILE.untitled };
    startEditing(d, id, Date.parse(info?.modified) || Date.now(), true);
  } catch (err) {
    console.error(err);
    history.replaceState(null, '', location.pathname + location.search);
    showHome();
    showModal('The design could not be opened', `<p>${esc(err.message || err)}</p>`, [['OK']]);
  }
}
function startEditing(d, id, lastSaved, saved) {
  closePop();
  CUR.loading = true;
  const view = d.view;
  D = d;
  Object.assign(CUR, { id, changes: 0, error: null, again: false, pending: false, lastSaved });
  setView('editor');
  showTitle();
  render();
  restoreView(view);
  CUR.sig = docSig();
  CUR.savedSig = saved ? CUR.sig : '';
  CUR.loading = false;
  updateSaveBtn();
}
/* a new design (blank, from a template or from a save file): kept in this browser right away */
async function createDesign(d) {
  const id = newDesignId();
  d.meta = { ...d.meta, name: d.meta?.name || SAVE_FILE.untitled, created: new Date().toISOString() };
  delete d.meta.modified;
  delete d.meta.description;
  delete d.meta.icon;
  history.pushState(null, '', '#/design/' + id);
  startEditing(d, id, 0, false);
  CUR.changes = 1;
  saveDesign();
  /* ask the browser to keep the designs even when space gets low */
  try {
    navigator.storage?.persist?.();
  } catch (_) {}
}
/* the Home button: asks first when there are unsaved changes */
async function homeClicked(btn) {
  if (CUR.saving) await CUR.saving;
  checkChange();
  if (!isDirty()) return goHome();
  /* no autosave while the question is open, so "Don't save" really doesn't save */
  clearTimeout(CUR.timer);
  clearTimeout(CUR.sigTimer);
  const n = Math.max(1, CUR.changes);
  showModal(
    'Save your changes?',
    `<p>“${esc(designName())}” has ${CUR.error ? 'changes that could not be saved' : `${n} unsaved change${n === 1 ? '' : 's'}`}.</p>`,
    [
      ['Don’t save', 'plain', () => goHome()],
      [
        'Save',
        '',
        async () => {
          await saveDesign();
          if (!CUR.error) goHome();
        },
      ],
    ],
    btn,
    () => (CUR.timer = setTimeout(saveDesign, STORAGE.autosaveDelay)),
  );
}
/* closing the tab or reloading with unsaved changes: the browser asks */
addEventListener('beforeunload', (e) => {
  if (!isDirty()) return;
  saveDesign();
  e.preventDefault();
  e.returnValue = '';
});
/* leaving the tab (switching apps on a phone): save right away */
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'hidden') return;
  if (isDirty()) saveDesign();
  else if (CUR.viewDirty) saveDesign(true);
});
