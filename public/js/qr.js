/* ================= QR codes =================
   A QR code block says what you type (usually a link). Its quality is the error correction of the QR standard: how
   much of the code may be covered or damaged and phones still read it. The Volt logo can sit in its middle, in a
   round cutout without modules; that needs the quality High or Highest, which make up for the missing modules.
   The modules are one path of squares (in modules, scaled when drawn), so the canvas, the PDF and the SVG draw the
   same thing. The code itself comes from js/vendor/qrcodegen.js */
const QR_LEVEL = { L: 'LOW', M: 'MEDIUM', Q: 'QUARTILE', H: 'HIGH' };
const qrHasLogo = (n) => n.logo !== false;
/* the quality used: with the logo at least High */
const qrEcc = (n) => {
  const e = QR_LEVEL[n.ecc] ? n.ecc : 'H';
  return qrHasLogo(n) && (e === 'L' || e === 'M') ? 'H' : e;
};
const QR_CACHE = new Map();
/* the modules of a QR code: {size (modules per side), vp (the dark modules, 1 unit = 1 module), cut (radius of the
   logo's cutout in modules, 0 without logo)}, or {error} when the text is too long for a QR code */
function qrCode(n) {
  const text = String(n.text ?? ''),
    logo = qrHasLogo(n),
    ecc = qrEcc(n),
    key = ecc + (logo ? '+' : '-') + text;
  let r = QR_CACHE.get(key);
  if (r) return r;
  try {
    const segs = qrcodegen.QrSegment.makeSegments(text);
    const q = qrcodegen.QrCode.encodeSegments(
      segs,
      qrcodegen.QrCode.Ecc[QR_LEVEL[ecc]],
      logo ? QR.minVersionLogo : 1,
      40,
      -1,
      /* a better quality for free when it still fits into the same size */
      true,
    );
    const N = q.size,
      c = N / 2,
      cut = logo ? (N * (QR.cut[ecc] || QR.cut.H)) / 2 : 0;
    /* a module goes when any part of it is inside the cutout: the circle stays free */
    const gone = (x, y) => {
      if (!cut) return false;
      const dx = Math.max(x - c, 0, c - x - 1),
        dy = Math.max(y - c, 0, c - y - 1);
      return dx * dx + dy * dy < cut * cut;
    };
    let d = '';
    for (let y = 0; y < N; y++) {
      let x = 0;
      while (x < N) {
        if (!q.getModule(x, y) || gone(x, y)) {
          x++;
          continue;
        }
        const s = x;
        while (x < N && q.getModule(x, y) && !gone(x, y)) x++;
        d += `M${s} ${y}H${x}V${y + 1}H${s}Z`;
      }
    }
    r = { size: N, vp: new VP(d), cut, version: q.version };
  } catch (e) {
    r = { error: true };
  }
  if (QR_CACHE.size > 200) QR_CACHE.clear();
  QR_CACHE.set(key, r);
  return r;
}
/* the Volt logo in the middle is white or purple, like every Volt logo: the colour of the code when that is one of
   them, else the one that goes with the background */
const qrLogoColor = (n, d) => {
  const k = colorKey(n, d);
  return k === 'white' || k === 'purple' ? PAL[k] : PAL[logoKey(d)];
};
function drawQr(ctx, n, x, y, w, d) {
  const q = qrCode(n),
    color = colorOf(n, d);
  ctx.save();
  if (q.error) {
    /* too long for a QR code: a faint square, the layers list says why */
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = color;
    fillVP(ctx, new VP(rectD(x, y, w, w)));
    ctx.restore();
    return;
  }
  const k = w / q.size;
  ctx.translate(x, y);
  ctx.scale(k, k);
  ctx.fillStyle = color;
  fillVP(ctx, q.vp);
  ctx.restore();
  if (q.cut) {
    const lw = 2 * q.cut * k * QR.logoWidth,
      a = logoArt(n.script || 'Latn', lw),
      lh = (lw * a.h) / a.w;
    fillPaths(ctx, a.paths, x + (w - lw) / 2, y + (w - lh) / 2, lw / a.w, qrLogoColor(n, d));
  }
}
/* a small picture of a QR code (the Add block menu, the head of the block) */
function qrIcon() {
  const r = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}"/>`,
    eye = (x, y) =>
      `<path d="M${x} ${y}h7v7h-7zM${x + 1.5} ${y + 1.5}v4h4v-4z" fill-rule="evenodd"/>` + r(x + 2.5, y + 2.5, 2, 2);
  return `<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true">${eye(3, 3) + eye(14, 3) + eye(3, 14) + r(14, 14, 3, 3) + r(18, 14, 3, 3) + r(14, 18, 3, 3) + r(18, 18, 3, 3) + r(11, 3, 2, 4) + r(11, 9, 2, 4) + r(3, 11, 4, 2) + r(9, 11, 4, 2)}</svg>`;
}
