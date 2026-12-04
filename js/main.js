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

(async () => {
  try {
    await Promise.all([
      loadAssets(),
      ...FONTS.map((f) => document.fonts.load(f, ALL_SCRIPTS)),
      document.fonts.load("24px 'Material Symbols Rounded'"),
    ]);
    await loadTemplates();
  } catch (err) {
    console.error(err);
    document.getElementById('bootText').textContent = `The editor could not load its files: ${err.message || err}`;
    return;
  }
  VIEW.ready = true;
  route();
  document.documentElement.dataset.ready = '1';
  /* the presentation window leaves updates to the editor */
  if (VIEW_NAME !== 'present') offlineReady();
})();
