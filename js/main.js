/* =====================================================================
   Start: load the fonts, the Volt drawings and the templates,
   then show the start page or the design in the address (#/design/<id>).
   ===================================================================== */

/* for tests and for the browser console */
window.__volt = {
  get D() {
    return D;
  },
  set D(v) {
    D = v;
  },
  get LAST() {
    return LAST;
  },
  get TEMPLATES() {
    return TEMPLATES;
  },
  render,
  find,
  GINFO,
  N,
  templateDoc,
  createDesign,
  openDesign,
  saveDesign,
  listDesigns,
  deleteDesign,
  CUR,
  buildSvg,
  readProject,
  saveFileName,
  measureCol,
  renderPost,
  renderPage,
  placeRoot,
  paginate,
  addSvg,
  buildPdf,
  exportProject,
  exportProjectZip,
  importProject,
  docToFile,
  fileToDoc,
  widthToFile,
  widthFromFile,
  UI,
  allowed,
  autoColor,
  draw,
  loadScaled,
  VIEW,
  fitView,
  zoomTo,
  clampView,
  applyView,
  zip,
  unzip,
  doExport,
  hitAt,
  jumpTo,
  PRES,
  PS,
  startPresentation,
  stopPresentation,
  pageKeys,
};

/* a few letters of every script the editor supports, so all font files load before the first measurement */
const ALL_SCRIPTS = 'Aaß łşőčΩωЖжابגש';
const FONTS = ['900 40px Inter', '400 40px Ubuntu', '700 40px Ubuntu', 'italic 400 40px Ubuntu'];

/* the loading screen: what is loading right now, whether a new version starts, and a word when it takes long */
const bootText = document.getElementById('bootText'),
  bootNote = document.getElementById('bootNote');
let BOOT_UPDATE = false;
try {
  BOOT_UPDATE = sessionStorage.getItem('voltUpdating') === '1';
  sessionStorage.removeItem('voltUpdating');
} catch (_) {}
const bootSay = (t) => {
  bootText.textContent = (BOOT_UPDATE ? 'Starting the new version. ' : '') + t;
};
bootNote.textContent = BOOT_UPDATE
  ? 'The update was downloaded before, so this only takes a moment.'
  : navigator.serviceWorker?.controller
    ? 'Loaded from this device, so it works offline too.'
    : '';
const bootSlow = setTimeout(() => {
  bootNote.textContent =
    'This takes longer than usual, probably a slow connection. The editor keeps everything it loads, so next time it starts right away.';
}, 6000);
(async () => {
  try {
    const steps = [
      ['fonts', Promise.all(FONTS.map((f) => document.fonts.load(f, ALL_SCRIPTS)))],
      ['icons', document.fonts.load("24px 'Material Symbols Rounded'")],
      ['Volt drawings', loadAssets()],
    ];
    const left = new Set(steps.map((s) => s[0])),
      say = () => left.size && bootSay(`Loading ${[...left].join(', ').replace(/, ([^,]*)$/, ' and $1')} …`);
    say();
    await Promise.all(
      steps.map(([name, p]) =>
        p.then((v) => {
          left.delete(name);
          say();
          return v;
        }),
      ),
    );
    bootSay('Loading the templates …');
    await loadTemplates();
    bootSay('Opening …');
    clearTimeout(bootSlow);
  } catch (err) {
    console.error(err);
    clearTimeout(bootSlow);
    document.querySelector('.bspin')?.remove();
    bootNote.textContent = 'Check your connection and reload the page.';
    bootText.textContent = `The editor could not load its files: ${err.message || err}`;
    return;
  }
  VIEW.ready = true;
  route();
  document.documentElement.dataset.ready = '1';
  /* the presentation window leaves updates to the editor */
  if (VIEW_NAME !== 'present') offlineReady();
})();

/* turning a phone: which side the notch is on when it lies on its side (css/safe-area.css keeps only that side
   free), and the page back at the top: after turning, iOS can leave the page shifted up, under the notch */
function safeAreas() {
  const r = document.documentElement,
    /* window.orientation (iOS): 90 turned to the left, the notch on the left; -90 the other way. The screen's
       angle counts the other way round (270 for 90) */
    wo = window.orientation,
    a = wo != null ? +wo : screen.orientation ? (360 - screen.orientation.angle) % 360 : 0,
    side = innerWidth > innerHeight ? (a === 90 ? 'left' : a === 270 || a === -90 ? 'right' : '') : '';
  if (side) r.dataset.notch = side;
  else delete r.dataset.notch;
  if (VIEW_NAME === 'editor' || VIEW_NAME === 'present') window.scrollTo(0, 0);
  /* (Safari reads the safe areas again when the viewport is set anew) */
  const m = document.querySelector('meta[name="viewport"]');
  if (m) m.setAttribute('content', m.getAttribute('content'));
}
safeAreas();
addEventListener('resize', safeAreas);
addEventListener('orientationchange', () => setTimeout(safeAreas, 250));
screen.orientation?.addEventListener?.('change', () => setTimeout(safeAreas, 250));
