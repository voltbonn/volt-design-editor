/* =====================================================================
   SVG export. Draws a page with the same code as the preview and the PDF,
   into a context that writes SVG instead of pixels:
   shapes are paths, text becomes the outlines of the letters (so the SVG
   looks the same without the fonts), photos are embedded.
   Text the embedded fonts can't write (Greek, Cyrillic, Arabic, Hebrew …)
   is placed as a sharp image, like in the PDF.
   ===================================================================== */

/* outline of one glyph of a TrueType font, as contours of points in font units */
function glyphContours(font, g, depth = 0) {
  const v = font.view,
    T = font.tables;
  if (depth > 8) return [];
  const longLoca = v.getInt16(T.head + 50) === 1;
  const off = (i) => (longLoca ? v.getUint32(T.loca + i * 4) : v.getUint16(T.loca + i * 2) * 2);
  const start = T.glyf + off(g),
    end = T.glyf + off(g + 1);
  if (end <= start) return [];
  const nc = v.getInt16(start);
  let p = start + 10;
  if (nc >= 0) {
    const ends = [];
    for (let i = 0; i < nc; i++, p += 2) ends.push(v.getUint16(p));
    const n = nc ? ends[nc - 1] + 1 : 0;
    p += 2 + v.getUint16(p); /* instructions */
    const flags = [];
    while (flags.length < n) {
      const f = v.getUint8(p++);
      flags.push(f);
      if (f & 8) {
        let r = v.getUint8(p++);
        while (r--) flags.push(f);
      }
    }
    const coords = (short, same) => {
      const out = [];
      let c = 0;
      for (const f of flags) {
        if (f & short) {
          const d = v.getUint8(p++);
          c += f & same ? d : -d;
        } else if (!(f & same)) {
          c += v.getInt16(p);
          p += 2;
        }
        out.push(c);
      }
      return out;
    };
    const xs = coords(2, 16),
      ys = coords(4, 32);
    const contours = [];
    let s = 0;
    for (const e of ends) {
      const c = [];
      for (let i = s; i <= e; i++) c.push({ x: xs[i], y: ys[i], on: !!(flags[i] & 1) });
      contours.push(c);
      s = e + 1;
    }
    return contours;
  }
  /* composite glyph (é = e + ´): parts with an offset and maybe a scale */
  const out = [];
  let more = true;
  while (more) {
    const f = v.getUint16(p),
      gi = v.getUint16(p + 2);
    p += 4;
    let dx, dy;
    if (f & 1) {
      dx = v.getInt16(p);
      dy = v.getInt16(p + 2);
      p += 4;
    } else {
      dx = v.getInt8(p);
      dy = v.getInt8(p + 1);
      p += 2;
    }
    let a = 1,
      b = 0,
      c = 0,
      d = 1;
    const f2 = (o) => v.getInt16(o) / 16384;
    if (f & 8) {
      a = d = f2(p);
      p += 2;
    } else if (f & 0x40) {
      a = f2(p);
      d = f2(p + 2);
      p += 4;
    } else if (f & 0x80) {
      a = f2(p);
      b = f2(p + 2);
      c = f2(p + 4);
      d = f2(p + 6);
      p += 8;
    }
    if (!(f & 2)) dx = dy = 0; /* point matching: not used by these fonts */
    for (const ct of glyphContours(font, gi, depth + 1))
      out.push(ct.map((q) => ({ x: a * q.x + c * q.y + dx, y: b * q.x + d * q.y + dy, on: q.on })));
    more = !!(f & 0x20);
  }
  return out;
}
/* contours → SVG path data, placed at (x, y) with the font size; quadratic curves like in the font */
function contoursD(contours, x, y, k) {
  const P = (q) => `${f3(x + q.x * k)} ${f3(y - q.y * k)}`;
  let d = '';
  for (const c of contours) {
    if (!c.length) continue;
    const n = c.length;
    /* start on a point that is on the curve (or between two off-curve points) */
    let s = c.findIndex((q) => q.on),
      first;
    if (s < 0) {
      first = { x: (c[0].x + c[1 % n].x) / 2, y: (c[0].y + c[1 % n].y) / 2, on: true };
      s = 0;
    } else first = c[s];
    d += 'M' + P(first);
    let ctrl = null;
    for (let i = 1; i <= n; i++) {
      const q = c[(s + i) % n];
      if (q.on) {
        d += ctrl ? 'Q' + P(ctrl) + ' ' + P(q) : 'L' + P(q);
        ctrl = null;
      } else if (ctrl) {
        const mid = { x: (ctrl.x + q.x) / 2, y: (ctrl.y + q.y) / 2 };
        d += 'Q' + P(ctrl) + ' ' + P(mid);
        ctrl = q;
      } else ctrl = q;
    }
    if (ctrl) d += 'Q' + P(ctrl) + ' ' + P(first);
    d += 'Z';
  }
  return d;
}
const xmlEsc = (s) =>
  String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const mul = (m, n) => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5],
];

class SvgCtx {
  constructor() {
    this.isPdf = true; /* a vector context: the drawing code uses fillD, clipD, bands and maskImage */
    this.out = [];
    this.defs = [];
    this.n = 0;
    this.m = [1, 0, 0, 1, 0, 0];
    this.stack = [];
    this.groups = 0;
    this.fillStyle = '#000';
    this._m = document.createElement('canvas').getContext('2d');
    this.fontStr = '10px Ubuntu';
    this.textBaseline = 'alphabetic';
    this.direction = 'ltr';
    this.textAlign = 'start';
    this.imageUrls = new Map();
  }
  set font(f) {
    this.fontStr = f;
    this._m.font = f;
  }
  get font() {
    return this.fontStr;
  }
  measureText(t) {
    return this._m.measureText(t);
  }
  get tf() {
    const m = this.m;
    return m[0] === 1 && m[1] === 0 && m[2] === 0 && m[3] === 1 && m[4] === 0 && m[5] === 0
      ? ''
      : ` transform="matrix(${m.map(f3).join(' ')})"`;
  }
  save() {
    this.stack.push({ m: this.m, groups: this.groups });
    this.groups = 0;
  }
  restore() {
    while (this.groups-- > 0) this.out.push('</g>');
    const s = this.stack.pop() || { m: [1, 0, 0, 1, 0, 0], groups: 0 };
    this.m = s.m;
    this.groups = s.groups;
  }
  translate(x, y) {
    this.m = mul(this.m, [1, 0, 0, 1, x, y]);
  }
  scale(a, b) {
    this.m = mul(this.m, [a, 0, 0, b, 0, 0]);
  }
  rotate(r) {
    const c = Math.cos(r),
      s = Math.sin(r);
    this.m = mul(this.m, [c, s, -s, c, 0, 0]);
  }
  setTransform(a = 1, b = 0, c = 0, d = 1, e = 0, f = 0) {
    this.m = [a, b, c, d, e, f];
  }
  fillRect(x, y, w, h) {
    this.out.push(`<path d="${rectD(x, y, w, h)}" fill="${this.fillStyle}"${this.tf}/>`);
  }
  fillD(d) {
    this.out.push(`<path d="${d}" fill="${this.fillStyle}"${this.tf}/>`);
  }
  clipD(d) {
    const id = 'c' + ++this.n;
    this.defs.push(`<clipPath id="${id}"><path d="${d}"${this.tf}/></clipPath>`);
    this.out.push(`<g clip-path="url(#${id})">`);
    this.groups++;
  }
  /* the photo overlay: Purple Dark, fading out */
  bands(y0, y1, low, stops, W = 1080) {
    const id = 'g' + ++this.n;
    this.defs.push(
      `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="${f3(low ? y0 : y1)}" x2="0" y2="${f3(low ? y1 : y0)}">${stops.map(([o, a]) => `<stop offset="${o}" stop-color="${PAL['purple-dark']}" stop-opacity="${a}"/>`).join('')}</linearGradient>`,
    );
    this.out.push(`<path d="${rectD(0, y0, W, y1 - y0)}" fill="url(#${id})"${this.tf}/>`);
  }
  imageUrl(im) {
    if (this.imageUrls.has(im)) return this.imageUrls.get(im);
    let url = im.src;
    if (!url.startsWith('data:')) {
      const c = document.createElement('canvas');
      c.width = im.naturalWidth || 1080;
      c.height = im.naturalHeight || 1080;
      const g = c.getContext('2d');
      g.drawImage(im, 0, 0, c.width, c.height);
      url = c.toDataURL('image/jpeg', 0.9);
    }
    this.imageUrls.set(im, url);
    return url;
  }
  image(url, x, y, w, h) {
    this.out.push(
      `<image href="${url}" x="${f3(x)}" y="${f3(y)}" width="${f3(w)}" height="${f3(h)}" preserveAspectRatio="none"${this.tf}/>`,
    );
  }
  drawImage(im, x, y, w, h) {
    this.image(this.imageUrl(im), x, y, w, h);
  }
  /* uploaded icons: their shape is a pixel mask, coloured */
  maskImage(ic, x, y, w, h, color) {
    const c = document.createElement('canvas');
    c.width = ic.mask.width;
    c.height = ic.mask.height;
    const g = c.getContext('2d');
    g.drawImage(ic.mask, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = color;
    g.fillRect(0, 0, c.width, c.height);
    this.image(c.toDataURL('image/png'), x, y, w, h);
  }
  rasterText(t, x, y) {
    const R = EXPORT.pdfTextResolution,
      g0 = this._m;
    g0.direction = this.direction;
    g0.textAlign = 'left';
    const mt = g0.measureText(t),
      pad = 4;
    const l = Math.ceil(mt.actualBoundingBoxLeft) + pad,
      r = Math.ceil(mt.actualBoundingBoxRight) + pad,
      a = Math.ceil(mt.actualBoundingBoxAscent) + pad,
      dd = Math.ceil(mt.actualBoundingBoxDescent) + pad;
    const c = document.createElement('canvas');
    c.width = Math.max(1, (l + r) * R);
    c.height = Math.max(1, (a + dd) * R);
    const g = c.getContext('2d');
    g.scale(R, R);
    g.font = this.fontStr;
    g.direction = this.direction;
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
    g.fillStyle = this.fillStyle;
    g.fillText(t, l, a);
    g0.direction = 'ltr';
    g0.textAlign = 'start';
    this.image(c.toDataURL('image/png'), x - l, y - a, l + r, a + dd);
  }
  fillText(t, x, y) {
    const m = /^(italic )?(\d+) ([\d.]+)px (\w+)/.exec(this.fontStr);
    if (!m) return;
    const size = +m[3],
      fk = m[4] === 'Inter' ? 'inter' : m[1] ? 'u400i' : +m[2] >= 700 ? 'u700' : 'u400',
      font = TTF[fk],
      chars = [...t];
    if (chars.some((ch) => !/\s/.test(ch) && !font.gid(ch.codePointAt(0)))) return this.rasterText(t, x, y);
    /* every letter where the canvas puts it (keeps the kerning) */
    const k = size / font.upm;
    let d = '';
    chars.forEach((ch, i) => {
      if (/\s/.test(ch)) return;
      const px = i ? this._m.measureText(chars.slice(0, i).join('')).width : 0;
      d += contoursD(glyphContours(font, font.gid(ch.codePointAt(0))), x + px, y, k);
    });
    if (d) this.out.push(`<path d="${d}" fill="${this.fillStyle}"${this.tf}/>`);
  }
}

/* one page as an SVG file, in px of the format */
async function buildSvg(d, i) {
  await loadTTF();
  const P = paginate(d);
  measureBehind(d, P);
  const H = FMT[fmtOf(d, i)].h,
    W = FMT[fmtOf(d, i)].w,
    ctx = new SvgCtx();
  renderPage(ctx, d, i, P.pages[i].blocks);
  while (ctx.stack.length) ctx.restore();
  const title = xmlEsc(d.meta?.name || SAVE_FILE.untitled);
  const svg =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">` +
    `<title>${title}</title><desc>Made with ${xmlEsc(APP.name)}, ${xmlEsc(APP.url)}</desc>` +
    `<defs><clipPath id="page"><rect width="${W}" height="${H}"/></clipPath>${ctx.defs.join('')}</defs>` +
    `<g clip-path="url(#page)">${ctx.out.join('')}</g></svg>\n`;
  return new Blob([svg], { type: 'image/svg+xml' });
}
