/* ================= export: PNG, JPG, ZIP, PDF (vector), project file ================= */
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
function pageCanvas(i) {
  const H = FMT[D.fmt].h,
    c = document.createElement('canvas');
  c.width = 1080;
  c.height = H;
  renderPage(c.getContext('2d'), D, i, LAST.pages[i].blocks);
  return c;
}
async function doExport(kind) {
  const base = 'volt-' + D.fmt,
    [k, pi] = kind.split(':'),
    i = pi == null ? null : +pi,
    P = (LAST = paginate(D)),
    n = P.pages.length;
  const nm = (j) => (n > 1 ? `${base}-page-${j + 1}` : base);
  try {
    if (k === 'png' || k === 'jpg') {
      const j = i ?? 0;
      return save(await toBlob(pageCanvas(j), k === 'png' ? 'image/png' : 'image/jpeg'), `${nm(j)}.${k}`);
    }
    if (k === 'all-png' || k === 'all-jpg') {
      const [W, H] = worldSize(D, n, 0),
        c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      renderWorld(c.getContext('2d'), D, P, 1, 0);
      const t = k.slice(4);
      return save(await toBlob(c, t === 'png' ? 'image/png' : 'image/jpeg'), `${base}-all-pages.${t}`);
    }
    if (k === 'zip-png' || k === 'zip-jpg') {
      const t = k.slice(4),
        files = [];
      for (let j = 0; j < n; j++)
        files.push({
          name: `${nm(j)}.${t}`,
          blob: await toBlob(pageCanvas(j), t === 'png' ? 'image/png' : 'image/jpeg'),
        });
      return save(await zip(files), `${base}-pages.zip`);
    }
    if (k === 'json') return save(exportProject(), `${base}.json`);
    if (k === 'volt') return save(await exportProjectZip(), `${base}.volt`);
    if (k === 'pdf') {
      const b = await buildPdf(D, i == null ? null : [i]);
      return save(b, `${i == null ? base : nm(i)}${D.fmt === 'dina' ? '-' + UI.din : ''}.pdf`);
    }
  } catch (err) {
    console.error(err);
    showModal('Export failed', '<p>' + esc(err.message || err) + '</p>', [['OK']]);
  }
}
