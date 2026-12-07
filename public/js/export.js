/* ================= export: PNG, JPG (1x, 2x, 3x), ZIP, PDF and SVG (vector), print PDF (PDF/X-4), save file ================= */
let dl = null;
try {
  window.claude
    ?.use?.('downloads')
    .then((x) => (dl = x))
    .catch(() => {});
} catch (_) {}
async function save(blob, name) {
  if (dl) {
    try {
      await dl.save({ filename: name, data: blob });
      return;
    } catch (err) {
      if (err && err.code === 'declined') return;
    }
  }
  const url = URL.createObjectURL(blob);
  /* on a normal website (no Claude runtime): download right away */
  if (!window.claude) {
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    return;
  }
  showModal(
    'Your file is ready',
    blob.type.startsWith('image/')
      ? `<img src="${url}" alt="Exported post"><p>Right-click or long-press the image to save it.</p>`
      : `<p>${esc(name)} (${Math.round(blob.size / 1024)} KB)</p>`,
    [
      ['Close', 'plain'],
      ['Download', '', { href: url, download: name }],
    ],
  );
}
const toBlob = (c, type) =>
  new Promise((ok, no) =>
    c.toBlob((b) => (b ? ok(b) : no(new Error('The image is too big for this browser.'))), type, EXPORT.jpgQuality),
  );
/* one page at 1x, 2x or 3x */
/* (a JPG has no see-through: a transparent page gets white there) */
function pageCanvas(i, scale = 1, opaque = false) {
  const H = FMT[fmtOf(D, i)].h,
    c = document.createElement('canvas');
  c.width = FMT[fmtOf(D, i)].w * scale;
  c.height = H * scale;
  const g = c.getContext('2d');
  g.export = true;
  g.opaque = opaque;
  g.setTransform(scale, 0, 0, scale, 0, 0);
  renderPage(g, D, i, LAST.pages[i].blocks);
  return c;
}
async function doExport(kind) {
  const base = safeName(D.meta?.name),
    [k, pi] = kind.split(':'),
    i = pi == null ? null : +pi,
    P = (LAST = paginate(D)),
    n = P.pages.length,
    sc = UI.scale || 1,
    at = sc > 1 ? `@${sc}x` : '';
  const nm = (j) => (n > 1 ? `${base}-page-${j + 1}` : base);
  const mime = (t) => (t === 'png' ? 'image/png' : 'image/jpeg');
  try {
    if (k === 'png' || k === 'jpg') {
      const j = i ?? 0;
      return save(await toBlob(pageCanvas(j, sc, k === 'jpg'), mime(k)), `${nm(j)}${at}.${k}`);
    }
    if (k === 'all-png' || k === 'all-jpg') {
      const [W, H] = worldSize(D, n, 0),
        c = document.createElement('canvas');
      c.width = W * sc;
      c.height = H * sc;
      const t = k.slice(4),
        g = c.getContext('2d');
      g.export = true;
      g.opaque = t === 'jpg';
      renderWorld(g, D, P, sc, 0);
      return save(await toBlob(c, mime(t)), `${base}-all-pages${at}.${t}`);
    }
    if (k === 'zip-png' || k === 'zip-jpg') {
      const t = k.slice(4),
        files = [];
      for (let j = 0; j < n; j++)
        files.push({ name: `${nm(j)}${at}.${t}`, blob: await toBlob(pageCanvas(j, sc, t === 'jpg'), mime(t)) });
      return save(await zip(files), `${base}-pages${at}.zip`);
    }
    if (k === 'svg') {
      if (i != null || n === 1) {
        const j = i ?? 0;
        return save(await buildSvg(D, j), `${nm(j)}.svg`);
      }
      const files = [];
      for (let j = 0; j < n; j++) files.push({ name: `${nm(j)}.svg`, blob: await buildSvg(D, j) });
      return save(await zip(files), `${base}-pages-svg.zip`);
    }
    if (k === 'savefile') return save(await exportProjectZip(), saveFileName());
    if (k === 'print') {
      const b = await buildPdf(D, i == null ? null : [i], { print: true, bleed: UI.bleed ?? PRINT.bleed });
      const din = hasPaper(fmtOf(D));
      return save(b, `${i == null ? base : nm(i)}-print${din ? '-' + UI.din : ''}.pdf`);
    }
    if (k === 'pdf') {
      const b = await buildPdf(D, i == null ? null : [i]);
      const din = hasPaper(fmtOf(D));
      return save(b, `${i == null ? base : nm(i)}${din ? '-' + UI.din : ''}.pdf`);
    }
  } catch (err) {
    console.error(err);
    showModal('Export failed', '<p>' + esc(err.message || err) + '</p>', [['OK']]);
  }
}
