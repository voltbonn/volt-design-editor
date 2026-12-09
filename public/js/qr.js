/* ================= QR codes =================
   A QR code block says what you type (usually a link). Its quality is the error correction of the QR standard: how
   much of the code may be covered or damaged and phones still read it. The Volt logo can sit in its middle, Tiny
   (80px) or One column wide like every Volt logo, in a round cutout without modules as big as the logo needs. The
   cutout needs the quality High or Highest, and it may only be so big (QR.cut): a logo too big for the code takes
   the smaller size, or goes. The text is written as bytes (UTF-8), so it holds up to qrMax(ecc) of them; what is too
   much is left out (the preview shows the code of what fits, with a warning, the layers list marks the rest red).
   The modules are one path of squares (in modules, scaled when drawn), so the canvas, the PDF and the SVG draw the
   same thing. The code itself comes from js/vendor/qrcodegen.js */
const QR_LEVEL = { L: 'LOW', M: 'MEDIUM', Q: 'QUARTILE', H: 'HIGH' };
const qrHasLogo = (n) => n.logo !== false;
/* the quality used: with the logo at least High */
const qrEcc = (n) => {
  const e = QR_LEVEL[n.ecc] ? n.ecc : 'H';
  return qrHasLogo(n) && (e === 'L' || e === 'M') ? 'H' : e;
};
const UTF8 = new TextEncoder();
const utf8Len = (s) => UTF8.encode(s).length;
/* the most bytes a QR code holds at a quality (version 40, one byte segment: 4 bits mode, 16 bits length) */
const qrMax = (ecc) =>
  Math.floor((qrcodegen.QrCode.getNumDataCodewords(40, qrcodegen.QrCode.Ecc[QR_LEVEL[ecc]]) * 8 - 20) / 8);
/* the text of a QR code: what fits (fit), what is too much (rest), bytes used and the most there may be */
function qrText(n) {
  const text = String(n.text ?? ''),
    max = qrMax(qrEcc(n)),
    used = utf8Len(text);
  if (used <= max) return { fit: text, rest: '', used, max };
  let b = 0,
    i = 0;
  for (const ch of text) {
    const l = utf8Len(ch);
    if (b + l > max) break;
    b += l;
    i += ch.length;
  }
  return { fit: text.slice(0, i), rest: text.slice(i), used, max };
}
const qrOver = (n) => !!qrText(n).rest;
/* the width of the logo of a QR code: 80, or one column of the format (200px, 280px on DIN A) */
const qrLogoPx = (n, fmt) => (+n.logoW === 80 ? 80 : (FMT[fmt] || FMT.post).col);
/* does a logo of lw px fit into a QR code w px wide at a quality */
const qrFits = (lw, w, ecc) => lw / QR.logoFill <= (QR.cut[ecc] || 0) * w + 1e-6;
/* the logo a QR code w px wide shows: the chosen size when it fits, else Tiny, else none (0) */
function qrLogoOf(n, w, fmt) {
  if (!qrHasLogo(n)) return 0;
  const e = qrEcc(n);
  for (const lw of [qrLogoPx(n, fmt), 80]) if (qrFits(lw, w, e)) return lw;
  return 0;
}
const QR_CACHE = new Map();
/* the modules of a QR code: {size (modules per side), vp (the dark modules, 1 unit = 1 module)}. cut: the diameter
   of the logo's cutout in parts of the code's width (0 without logo) */
function qrCode(text, ecc, cut) {
  const key = ecc + cut.toFixed(4) + '|' + text;
  let r = QR_CACHE.get(key);
  if (r) return r;
  const q = qrcodegen.QrCode.encodeSegments(
    [qrcodegen.QrSegment.makeBytes([...UTF8.encode(text)])],
    qrcodegen.QrCode.Ecc[QR_LEVEL[ecc]],
    cut ? QR.minVersionLogo : 1,
    40,
    -1,
    /* a better quality for free when it still fits into the same size */
    true,
  );
  const N = q.size,
    c = N / 2,
    rad = (N * cut) / 2;
  /* a module goes when any part of it is inside the cutout: the circle stays free */
  const gone = (x, y) => {
    if (!rad) return false;
    const dx = Math.max(x - c, 0, c - x - 1),
      dy = Math.max(y - c, 0, c - y - 1);
    return dx * dx + dy * dy < rad * rad;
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
  r = { size: N, vp: new VP(d) };
  if (QR_CACHE.size > 200) QR_CACHE.clear();
  QR_CACHE.set(key, r);
  return r;
}
/* the Volt logo in the middle is white or purple, like every Volt logo: the colour of the code when that is one of
   them, else the one of them with more contrast to what is behind the code */
const qrLogoColor = (n, d) => {
  const k = colorKey(n, d);
  return PAL[k === 'white' || k === 'purple' ? k : autoColor({ type: 'logo', id: n.id }, d)];
};
function drawQr(ctx, n, x, y, w, d) {
  const t = qrText(n);
  /* a QR code without text: in the editor the code of nothing as its placeholder, not in downloads (like an empty
     text) */
  if (!t.fit && !PH) return;
  const lw = qrLogoOf(n, w, d.fmt),
    q = qrCode(t.fit, qrEcc(n), lw ? lw / QR.logoFill / w : 0),
    k = w / q.size;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  ctx.fillStyle = colorOf(n, d);
  fillVP(ctx, q.vp);
  ctx.restore();
  if (lw) {
    const a = logoArt(n.script || 'Latn', lw),
      lh = (lw * a.h) / a.w;
    fillPaths(ctx, a.paths, x + (w - lw) / 2, y + (w - lh) / 2, lw / a.w, qrLogoColor(n, d));
  }
  /* the text is too long: in the editor a big red exclamation mark on the code (never in an export) */
  if (t.rest && PH) qrWarnMark(ctx, x + w / 2, y + w / 2, Math.min(w * 0.3, 240));
}
function qrWarnMark(ctx, cx, cy, s) {
  const r = s / 2,
    bw = s * 0.12;
  ctx.save();
  ctx.fillStyle = PAL.red;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PAL.white;
  ctx.beginPath();
  ctx.roundRect(cx - bw / 2, cy - r * 0.6, bw, r * 0.78, bw / 2);
  ctx.arc(cx, cy + r * 0.45, bw * 0.62, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
/* the QR codes of the design whose text is too long (for the warning below the preview) */
const qrTooLong = (n = D.root) =>
  n.type === 'qr' ? (qrOver(n) ? 1 : 0) : (n.children || []).reduce((s, c) => s + qrTooLong(c), 0);
/* the text field of a QR code: the text, and behind it the same text with what is too much marked red; below it
   the warning and how many characters are used of how many there may be */
function qrField(n) {
  const t = qrText(n);
  return (
    `<div class="qrin"><div class="qrhl" aria-hidden="true">${qrMarked(t)}</div><textarea rows="1" data-k="text" data-id="${n.id}" aria-label="What the QR code says" placeholder="Link or text" spellcheck="false" autocomplete="off">${esc(n.text || '')}</textarea></div>` +
    `<p class="qrinfo"><span class="qrerr"${t.rest ? '' : ' hidden'}>Too long for a QR code. The red part doesn’t fit.</span><span class="qrcount${t.rest ? ' over' : ''}" title="Characters used of the most a QR code holds at this quality (ä, € and emoji count as 2 to 4)">${t.used} / ${t.max}</span></p>`
  );
}
const qrMarked = (t) => esc(t.fit) + (t.rest ? `<mark>${esc(t.rest)}</mark>` : '') + '​';
/* while you type: the red part, the warning and the count follow */
function qrFieldUpdate(ta, n) {
  const t = qrText(n),
    box = ta.closest('.fields');
  const hl = box && box.querySelector('.qrhl'),
    err = box && box.querySelector('.qrerr'),
    cnt = box && box.querySelector('.qrcount');
  if (hl) hl.innerHTML = qrMarked(t);
  if (err) err.hidden = !t.rest;
  if (cnt) {
    cnt.textContent = `${t.used} / ${t.max}`;
    cnt.classList.toggle('over', !!t.rest);
  }
}
/* a small picture of a QR code (the Add block menu) */
function qrIcon() {
  const r = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}"/>`,
    eye = (x, y) =>
      `<path d="M${x} ${y}h7v7h-7zM${x + 1.5} ${y + 1.5}v4h4v-4z" fill-rule="evenodd"/>` + r(x + 2.5, y + 2.5, 2, 2);
  return `<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true">${eye(3, 3) + eye(14, 3) + eye(3, 14) + r(14, 14, 3, 3) + r(18, 14, 3, 3) + r(14, 18, 3, 3) + r(18, 18, 3, 3) + r(11, 3, 2, 4) + r(11, 9, 2, 4) + r(3, 11, 4, 2) + r(9, 11, 4, 2)}</svg>`;
}
