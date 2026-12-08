/* ---------- PDF: a tiny writer. Shapes are vector paths, text uses the embedded TrueType fonts ---------- */
const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
function parseTTF(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength),
    T = {},
    n = v.getUint16(4);
  for (let i = 0; i < n; i++) {
    const o = 12 + i * 16;
    T[String.fromCharCode(...bytes.subarray(o, o + 4))] = v.getUint32(o + 8);
  }
  const hd = T.head,
    upm = v.getUint16(hd + 18),
    bbox = [36, 38, 40, 42].map((o) => v.getInt16(hd + o)),
    hh = T.hhea,
    asc = v.getInt16(hh + 4),
    desc = v.getInt16(hh + 6),
    nHM = v.getUint16(hh + 34);
  const os = T['OS/2'],
    cap = v.getUint16(os) >= 2 ? v.getInt16(os + 88) : asc * 0.7,
    ital = v.getInt32(T.post + 4) / 65536;
  let st = 0;
  const cm = T.cmap,
    nt = v.getUint16(cm + 2);
  for (let i = 0; i < nt; i++) {
    const pid = v.getUint16(cm + 4 + i * 8),
      eid = v.getUint16(cm + 6 + i * 8),
      off = v.getUint32(cm + 8 + i * 8);
    if (pid === 3 && eid === 1 && v.getUint16(cm + off) === 4) st = cm + off;
  }
  const seg = v.getUint16(st + 6) / 2,
    ends = st + 14,
    starts = ends + seg * 2 + 2,
    deltas = starts + seg * 2,
    ros = deltas + seg * 2;
  const gid = (c) => {
    for (let i = 0; i < seg; i++) {
      const e = v.getUint16(ends + i * 2);
      if (c > e) continue;
      const s = v.getUint16(starts + i * 2);
      if (c < s) return 0;
      const dl = v.getInt16(deltas + i * 2),
        ro = v.getUint16(ros + i * 2);
      if (!ro) return (c + dl) & 65535;
      const g = v.getUint16(ros + i * 2 + ro + 2 * (c - s));
      return g ? (g + dl) & 65535 : 0;
    }
    return 0;
  };
  const adv = (g) => v.getUint16(T.hmtx + 4 * Math.min(g, nHM - 1));
  const k = 1000 / upm;
  return {
    upm,
    bbox: bbox.map((x) => Math.round(x * k)),
    asc: Math.round(asc * k),
    desc: Math.round(desc * k),
    cap: Math.round(cap * k),
    ital,
    width: (u) => Math.round(adv(gid(u)) * k),
    gid /* for the SVG export, which draws the glyph outlines */,
    view: v,
    tables: T,
  };
}
const WIN = {
  0x20ac: 128,
  0x201a: 130,
  0x0192: 131,
  0x201e: 132,
  0x2026: 133,
  0x2020: 134,
  0x2021: 135,
  0x02c6: 136,
  0x2030: 137,
  0x0160: 138,
  0x2039: 139,
  0x0152: 140,
  0x017d: 142,
  0x2018: 145,
  0x2019: 146,
  0x201c: 147,
  0x201d: 148,
  0x2022: 149,
  0x2013: 150,
  0x2014: 151,
  0x02dc: 152,
  0x2122: 153,
  0x0161: 154,
  0x203a: 155,
  0x0153: 156,
  0x017e: 158,
  0x0178: 159,
};
const WIN_U = {};
for (const [u, c] of Object.entries(WIN)) WIN_U[c] = +u;
const winCode = (u) => (u < 128 || (u >= 160 && u < 256) ? u : WIN[u] || 63);
const PDF_FONTS = {
  inter: ['Inter-Black', 'inter'],
  u400: ['Ubuntu-Regular', 'u400'],
  u700: ['Ubuntu-Bold', 'u700'],
  u400i: ['Ubuntu-Italic', 'u400i'],
};
/* SVG path data to PDF path operators (absolute, curves only) */
function arcToC(x1, y1, rx, ry, phi, fa, fs, x2, y2) {
  const r = (phi * Math.PI) / 180,
    cs = Math.cos(r),
    sn = Math.sin(r);
  rx = Math.abs(rx);
  ry = Math.abs(ry);
  if (!rx || !ry) return [[x1, y1, x2, y2, x2, y2]];
  const dx = (x1 - x2) / 2,
    dy = (y1 - y2) / 2,
    xp = cs * dx + sn * dy,
    yp = -sn * dx + cs * dy;
  let lam = (xp * xp) / (rx * rx) + (yp * yp) / (ry * ry);
  if (lam > 1) {
    rx *= Math.sqrt(lam);
    ry *= Math.sqrt(lam);
  }
  let num = rx * rx * ry * ry - rx * rx * yp * yp - ry * ry * xp * xp;
  num = Math.max(0, num);
  let co = Math.sqrt(num / (rx * rx * yp * yp + ry * ry * xp * xp));
  if (fa === fs) co = -co;
  const cxp = (co * rx * yp) / ry,
    cyp = (-co * ry * xp) / rx,
    cxx = cs * cxp - sn * cyp + (x1 + x2) / 2,
    cyy = sn * cxp + cs * cyp + (y1 + y2) / 2;
  const ang = (ux, uy, vx, vy) => {
    const a = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
    return a;
  };
  let t1 = ang(1, 0, (xp - cxp) / rx, (yp - cyp) / ry),
    dt = ang((xp - cxp) / rx, (yp - cyp) / ry, (-xp - cxp) / rx, (-yp - cyp) / ry);
  if (!fs && dt > 0) dt -= 2 * Math.PI;
  if (fs && dt < 0) dt += 2 * Math.PI;
  const segs = Math.ceil(Math.abs(dt) / (Math.PI / 2)),
    out = [],
    d = dt / segs,
    k = (4 / 3) * Math.tan(d / 4);
  for (let i = 0; i < segs; i++) {
    const a1 = t1 + i * d,
      a2 = a1 + d,
      c1 = Math.cos(a1),
      s1 = Math.sin(a1),
      c2 = Math.cos(a2),
      s2 = Math.sin(a2);
    const P = (x, y) => [cxx + rx * x * cs - ry * y * sn, cyy + rx * x * sn + ry * y * cs];
    const p1 = P(c1 - k * s1, s1 + k * c1),
      p2 = P(c2 + k * s2, s2 - k * c2),
      p3 = P(c2, s2);
    out.push([...p1, ...p2, ...p3]);
  }
  return out;
}
function pathOps(d) {
  const t = d.match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+\.?\d*)(?:[eE][-+]?\d+)?/g) || [];
  let i = 0,
    cmd = '',
    x = 0,
    y = 0,
    sx = 0,
    sy = 0,
    cx = 0,
    cy = 0,
    qx = 0,
    qy = 0,
    prev = '';
  const o = [],
    F = f3;
  const n = () => parseFloat(t[i++]);
  const C = (a, b, c, d2, e, f) => o.push(`${F(a)} ${F(b)} ${F(c)} ${F(d2)} ${F(e)} ${F(f)} c`);
  while (i < t.length) {
    if (/[a-zA-Z]/.test(t[i])) cmd = t[i++];
    else if (!cmd) {
      i++;
      continue;
    }
    const U = cmd.toUpperCase(),
      rel = cmd !== U;
    switch (U) {
      case 'M': {
        let a = n(),
          b = n();
        if (rel) {
          a += x;
          b += y;
        }
        x = sx = a;
        y = sy = b;
        o.push(`${F(x)} ${F(y)} m`);
        cmd = rel ? 'l' : 'L';
        prev = 'M';
        continue;
      }
      case 'L': {
        let a = n(),
          b = n();
        if (rel) {
          a += x;
          b += y;
        }
        x = a;
        y = b;
        o.push(`${F(x)} ${F(y)} l`);
        break;
      }
      case 'H': {
        let a = n();
        if (rel) a += x;
        x = a;
        o.push(`${F(x)} ${F(y)} l`);
        break;
      }
      case 'V': {
        let b = n();
        if (rel) b += y;
        y = b;
        o.push(`${F(x)} ${F(y)} l`);
        break;
      }
      case 'C': {
        let a = [n(), n(), n(), n(), n(), n()];
        if (rel) a = a.map((v, k) => v + (k % 2 ? y : x));
        C(...a);
        cx = a[2];
        cy = a[3];
        x = a[4];
        y = a[5];
        break;
      }
      case 'S': {
        let a = [n(), n(), n(), n()];
        if (rel) a = a.map((v, k) => v + (k % 2 ? y : x));
        const x1 = /[CS]/.test(prev) ? 2 * x - cx : x,
          y1 = /[CS]/.test(prev) ? 2 * y - cy : y;
        C(x1, y1, ...a);
        cx = a[0];
        cy = a[1];
        x = a[2];
        y = a[3];
        break;
      }
      case 'Q': {
        let a = [n(), n(), n(), n()];
        if (rel) a = a.map((v, k) => v + (k % 2 ? y : x));
        qx = a[0];
        qy = a[1];
        C(
          x + (2 / 3) * (qx - x),
          y + (2 / 3) * (qy - y),
          a[2] + (2 / 3) * (qx - a[2]),
          a[3] + (2 / 3) * (qy - a[3]),
          a[2],
          a[3],
        );
        x = a[2];
        y = a[3];
        break;
      }
      case 'T': {
        let a = [n(), n()];
        if (rel) {
          a[0] += x;
          a[1] += y;
        }
        if (/[QT]/.test(prev)) {
          qx = 2 * x - qx;
          qy = 2 * y - qy;
        } else {
          qx = x;
          qy = y;
        }
        C(
          x + (2 / 3) * (qx - x),
          y + (2 / 3) * (qy - y),
          a[0] + (2 / 3) * (qx - a[0]),
          a[1] + (2 / 3) * (qy - a[1]),
          a[0],
          a[1],
        );
        x = a[0];
        y = a[1];
        break;
      }
      case 'A': {
        const rx = n(),
          ry = n(),
          ph = n(),
          fa = n(),
          fs = n();
        let ex = n(),
          ey = n();
        if (rel) {
          ex += x;
          ey += y;
        }
        arcToC(x, y, rx, ry, ph, fa, fs, ex, ey).forEach((c) => C(...c));
        x = ex;
        y = ey;
        break;
      }
      case 'Z':
        o.push('h');
        x = sx;
        y = sy;
        if (i < t.length && !/[a-zA-Z]/.test(t[i])) i++;
        break;
      default:
        i++;
    }
    prev = U;
  }
  return o.join('\n');
}
const hexRgb = (h) => {
  const v = parseInt(String(h).slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
};
const rgb = (h) => {
  const v = parseInt(h.slice(1), 16);
  return `${f3(((v >> 16) & 255) / 255)} ${f3(((v >> 8) & 255) / 255)} ${f3((v & 255) / 255)}`;
};
/* print: the CMYK value of a colour (js/palette.js), 0 to 1. A colour that isn't there
   (there should be none) gets a simple conversion */
const CMYK_OF = Object.fromEntries(
  Object.values(COLORS)
    .filter((c) => c.cmyk)
    .map((c) => [c.rgb.toUpperCase(), c.cmyk.map((v) => v / 100)]),
);
function cmykOf(h) {
  let x = String(h).toUpperCase();
  if (/^#[0-9A-F]{3}$/.test(x)) x = '#' + [...x.slice(1)].map((c) => c + c).join('');
  if (CMYK_OF[x]) return CMYK_OF[x];
  const [r, g, b] = hexRgb(x).map((v) => v / 255),
    k = 1 - Math.max(r, g, b);
  return k >= 1 ? [0, 0, 0, 1] : [(1 - r - k) / (1 - k), (1 - g - k) / (1 - k), (1 - b - k) / (1 - k), k];
}
class PdfCtx {
  constructor() {
    this.isPdf = true;
    this.ops = [];
    this.fillStyle = '#000';
    this.fonts = new Set();
    this.images = [];
    this.imgKey = new Map();
    this.alphas = new Set();
    this._m = document.createElement('canvas').getContext('2d');
    this.fontStr = '10px Ubuntu';
    this.textBaseline = 'alphabetic';
    this.direction = 'ltr';
    this.textAlign = 'start';
    this.cmyk = false; /* print: every colour in CMYK */
    this.bleed = 0; /* print: px around the page that the background and photo run into */
    this.pageH = 0;
  }
  /* the operator that sets the fill colour */
  fill(h) {
    return this.cmyk ? `${cmykOf(h).map(f3).join(' ')} k` : `${rgb(h)} rg`;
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
  save() {
    this.ops.push('q');
  }
  restore() {
    this.ops.push('Q');
  }
  translate(x, y) {
    this.ops.push(`1 0 0 1 ${f3(x)} ${f3(y)} cm`);
  }
  scale(a, b) {
    this.ops.push(`${f3(a)} 0 0 ${f3(b)} 0 0 cm`);
  }
  rotate(r) {
    const c = +Math.cos(r).toFixed(6),
      s = +Math.sin(r).toFixed(6);
    this.ops.push(`${c} ${s} ${-s} ${c} 0 0 cm`);
  }
  setTransform() {}
  fillRect(x, y, w, h) {
    this.ops.push(`${this.fill(this.fillStyle)} ${f3(x)} ${f3(y)} ${f3(w)} ${f3(h)} re f`);
  }
  fillD(d) {
    this.ops.push(this.fill(this.fillStyle), pathOps(d), 'f');
  }
  clipD(d) {
    this.ops.push(pathOps(d), 'W n');
  }
  /* the photo overlay: a purple image one pixel wide whose soft mask holds the gradient, stretched over the page.
     Image soft masks show the same in every PDF viewer (a shading soft mask was misplaced in Apple's viewer) */
  bands(y0, y1, low, stops, W = 1080) {
    /* in print, the overlay runs into the bleed at the page edges (the gradient stays where it is) */
    const b = this.bleed,
      x0 = -b,
      w = W + 2 * b,
      t = b && y0 <= 0 ? -b : y0,
      e = b && y1 >= this.pageH ? this.pageH + b : y1,
      n = Math.max(2, Math.min(2048, Math.ceil(e - t))),
      ramp = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      const y = t + ((i + 0.5) * (e - t)) / n,
        u = Math.max(0, Math.min(1, low ? (y - y0) / (y1 - y0) : (y1 - y) / (y1 - y0)));
      let a = stops[stops.length - 1][1];
      for (let j = 1; j < stops.length; j++)
        if (u <= stops[j][0]) {
          const [o0, a0] = stops[j - 1],
            [o1, a1] = stops[j];
          a = a0 + ((a1 - a0) * (u - o0)) / (o1 - o0 || 1);
          break;
        }
      ramp[i] = Math.round(a * 255);
    }
    const k = 'Im' + (this.images.length + 1);
    this.images.push({ k, ramp, color: PAL['purple-dark'] });
    this.ops.push(`q ${f3(w)} 0 0 ${f3(-(e - t))} ${f3(x0)} ${f3(e)} cm /${k} Do Q`);
  }
  drawImage(im, x, y, w, h) {
    let k = this.imgKey.get(im);
    if (!k) {
      k = 'Im' + (this.images.length + 1);
      this.imgKey.set(im, k);
      this.images.push({ k, im });
    }
    this.ops.push(`q ${f3(w)} 0 0 ${f3(-h)} ${f3(x)} ${f3(y + h)} cm /${k} Do Q`);
  }
  maskImage(ic, x, y, w, h, color) {
    const k = 'Ms' + (this.images.length + 1);
    this.images.push({ k, mask: ic.mask });
    this.ops.push(`q ${this.fill(color)} ${f3(w)} 0 0 ${f3(-h)} ${f3(x)} ${f3(y + h)} cm /${k} Do Q`);
  }
  /* text the embedded Latin fonts can't write (Greek, Cyrillic, Polish, Turkish, Arabic, Hebrew …): drawn by the browser at high resolution and placed as a smooth image */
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
    g.fillStyle = '#000';
    g.fillText(t, l, a);
    g0.direction = 'ltr';
    g0.textAlign = 'start';
    const k = 'Tx' + (this.images.length + 1);
    this.images.push({ k, alpha: c, color: this.fillStyle });
    this.ops.push(`q ${f3(l + r)} 0 0 ${f3(-(a + dd))} ${f3(x - l)} ${f3(y + dd)} cm /${k} Do Q`);
  }
  fillText(t, x, y) {
    const m = /^(italic )?(\d+) ([\d.]+)px (\w+)/.exec(this.fontStr);
    if (!m) return;
    const it = !!m[1],
      w = +m[2],
      size = +m[3],
      fam = m[4];
    if ([...t].some((ch) => winCode(ch.codePointAt(0)) === 63 && ch !== '?')) return this.rasterText(t, x, y);
    const fk = fam === 'Inter' ? 'inter' : it ? 'u400i' : w >= 700 ? 'u700' : 'u400';
    this.fonts.add(fk);
    const met = TTF[fk];
    /* place every glyph where the canvas puts it (keeps kerning) */
    let hex = '',
      arr = [],
      prevPos = 0;
    const chars = [...t];
    chars.forEach((ch, i) => {
      const code = winCode(ch.codePointAt(0)),
        u = code >= 128 && code < 160 ? WIN_U[code] : code,
        pdfAdv = met.width(u);
      const pos = this._m.measureText(chars.slice(0, i + 1).join('')).width,
        cAdv = pos - prevPos;
      prevPos = pos;
      arr.push(`<${code.toString(16).padStart(2, '0')}>`);
      const adj = Math.round((pdfAdv - (cAdv * 1000) / size) * 10) / 10;
      if (Math.abs(adj) > 0.05 && i < chars.length - 1) arr.push(adj);
    });
    this.ops.push(
      `BT /${fk} ${f3(size)} Tf ${this.fill(this.fillStyle)} 1 0 0 -1 ${f3(x)} ${f3(y)} Tm [${arr.join(' ')}] TJ ET`,
    );
  }
}
let TTF = null;
async function deflate(bytes) {
  if (typeof CompressionStream === 'undefined') return null;
  const cs = new CompressionStream('deflate');
  const w = cs.writable.getWriter();
  w.write(bytes);
  w.close();
  return new Uint8Array(await new Response(cs.readable).arrayBuffer());
}
async function loadTTF() {
  if (TTF) return TTF;
  const t = {};
  for (const k in PDF_FONTS) {
    const by = new Uint8Array(await (await fetch(withV(PATHS.pdfFonts[k]))).arrayBuffer());
    t[k] = { ...parseTTF(by), bytes: by };
  }
  return (TTF = t);
}
let ICC = null;
async function loadICC() {
  if (ICC) return ICC;
  const get = async (u) => {
    const r = await fetch(withV(u));
    if (!r.ok)
      throw new Error('The color profile for print could not be loaded. Please try again when you are online.');
    return new Uint8Array(await r.arrayBuffer());
  };
  return (ICC = { cmyk: await get(PRINT.profile), rgb: await get(PRINT.rgbProfile) });
}
/* PDF strings: (text) for ASCII, <FEFF…> (UTF-16) for everything else */
const pdfStr = (t) =>
  /^[\x20-\x7e]*$/.test(t)
    ? `(${t.replace(/[\\()]/g, (c) => '\\' + c)})`
    : `<FEFF${[...t]
        .map((ch) => {
          const c = ch.codePointAt(0);
          const u = c > 0xffff ? [0xd800 + ((c - 0x10000) >> 10), 0xdc00 + ((c - 0x10000) & 1023)] : [c];
          return u.map((x) => x.toString(16).padStart(4, '0')).join('');
        })
        .join('')}>`;
/* (xmlEsc is in js/svg.js) */
const hexId = () =>
  [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
const uuidOf = (h) => `uuid:${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
/* the PDF: one page per page of the design, real text with embedded fonts.
   print: PDF/X-4 for a print shop. Every colour in CMYK (js/palette.js), the colour profile
   (PRINT.profile) as output intent, photos in RGB with their sRGB profile, bleed around every
   page (TrimBox and BleedBox), title, dates and the PDF/X version in the metadata */
async function buildPdf(d, idxs = null, { print = false, bleed = 0 } = {}) {
  await loadTTF();
  const icc = print ? await loadICC() : null;
  const P = paginate(d),
    list = idxs || P.pages.map((_, i) => i),
    ctx = new PdfCtx(),
    contents = [];
  measureBehind(d, P);
  ctx.cmyk = print;
  /* every page in its own size: DIN A in the chosen paper size, DIN lang 99 mm wide, screens 0.75 pt per px */
  for (const i of list) {
    const f = fmtOf(d, i),
      mmPt = 72 / 25.4,
      [wMm, hMm] = paperMm(f),
      wPt = wMm * mmPt,
      s = wPt / FMT[f].w,
      /* the exact paper height (the DIN A canvas is a hair taller than √2); the design stays centred */
      hPt = hMm * mmPt,
      dy = (hPt - FMT[f].h * s) / 2,
      bPt = print ? bleed * mmPt : 0;
    ctx.bleed = bPt / s;
    ctx.pageH = FMT[f].h;
    ctx.ops = [`${f3(s)} 0 0 ${f3(-s)} ${f3(bPt)} ${f3(hPt - dy + bPt)} cm`];
    renderPage(ctx, d, i, P.pages[i].blocks);
    contents.push({ ops: ctx.ops.join('\n'), wPt, hPt, bPt });
  }
  const enc = new TextEncoder(),
    chunks = [],
    offs = [];
  let len = 0;
  const put = (x) => {
    const b = typeof x === 'string' ? enc.encode(x) : x;
    chunks.push(b);
    len += b.length;
  };
  const objs = [];
  const obj = () => objs.push(null);
  const set = (n, dict, stream) => {
    objs[n - 1] = { dict, stream };
  };
  const stream = async (n, dict, bytes, compress = true) => {
    let data = bytes,
      extra = '';
    if (compress) {
      const z = await deflate(bytes);
      if (z) {
        data = z;
        extra = ' /Filter /FlateDecode';
      }
    }
    set(n, `<< ${dict} /Length ${data.length}${extra} >>`, data);
  };
  const cat = obj(),
    pages = obj(),
    res = obj(),
    kids = [];
  for (const c of contents) {
    const pg = obj(),
      content = obj();
    kids.push(pg);
    /* print: the paper with the bleed (MediaBox = BleedBox), the finished page inside (TrimBox) */
    const media = [0, 0, c.wPt + 2 * c.bPt, c.hPt + 2 * c.bPt].map(f3).join(' '),
      boxes = print
        ? ` /BleedBox [${media}] /TrimBox [${[c.bPt, c.bPt, c.bPt + c.wPt, c.bPt + c.hPt].map(f3).join(' ')}] /Group << /Type /Group /S /Transparency /CS /DeviceCMYK >>`
        : '';
    set(
      pg,
      `<< /Type /Page /Parent ${pages} 0 R /MediaBox [${media}]${boxes} /Resources ${res} 0 R /Contents ${content} 0 R >>`,
    );
    await stream(content, '', enc.encode(c.ops));
  }
  /* print: metadata (XMP and Info), the output intent with the colour profile, a file ID */
  let info = 0,
    fileId = '',
    catExtra = '',
    srgb = 0;
  if (print) {
    const now = new Date(),
      iso = now.toISOString().replace(/\.\d+Z$/, 'Z'),
      pd = `D:${iso.replace(/[-:T]/g, '').slice(0, 14)}Z`,
      title = (d.meta?.name || '').trim() || SAVE_FILE.untitled,
      tool = `${APP.name} (${APP.url})`;
    fileId = hexId();
    const meta = obj(),
      oi = obj(),
      prof = obj();
    srgb = obj();
    info = obj();
    const xmp = `<?xpacket begin="\ufeff" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/">
<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
<rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:xmp="http://ns.adobe.com/xap/1.0/" xmlns:pdf="http://ns.adobe.com/pdf/1.3/" xmlns:xmpMM="http://ns.adobe.com/xap/1.0/mm/" xmlns:pdfxid="http://www.npes.org/pdfx/ns/id/">
<dc:format>application/pdf</dc:format>
<dc:title><rdf:Alt><rdf:li xml:lang="x-default">${xmlEsc(title)}</rdf:li></rdf:Alt></dc:title>
<xmp:CreateDate>${iso}</xmp:CreateDate>
<xmp:ModifyDate>${iso}</xmp:ModifyDate>
<xmp:MetadataDate>${iso}</xmp:MetadataDate>
<xmp:CreatorTool>${xmlEsc(tool)}</xmp:CreatorTool>
<pdf:Producer>${xmlEsc(tool)}</pdf:Producer>
<pdf:Trapped>False</pdf:Trapped>
<xmpMM:DocumentID>${uuidOf(fileId)}</xmpMM:DocumentID>
<xmpMM:InstanceID>${uuidOf(fileId)}</xmpMM:InstanceID>
<xmpMM:VersionID>1</xmpMM:VersionID>
<xmpMM:RenditionClass>default</xmpMM:RenditionClass>
<pdfxid:GTS_PDFXVersion>PDF/X-4</pdfxid:GTS_PDFXVersion>
</rdf:Description>
</rdf:RDF>
</x:xmpmeta>
${' '.repeat(100)}
<?xpacket end="w"?>`;
    const xb = enc.encode(xmp);
    set(meta, `<< /Type /Metadata /Subtype /XML /Length ${xb.length} >>`, xb);
    await stream(prof, '/N 4', icc.cmyk);
    await stream(srgb, '/N 3 /Alternate /DeviceRGB', icc.rgb);
    set(
      oi,
      `<< /Type /OutputIntent /S /GTS_PDFX /OutputConditionIdentifier ${pdfStr(PRINT.condition)} /OutputCondition ${pdfStr(PRINT.conditionInfo)} /RegistryName (http://www.color.org) /Info ${pdfStr(PRINT.profileName)} /DestOutputProfile ${prof} 0 R >>`,
    );
    set(
      info,
      `<< /Title ${pdfStr(title)} /Creator ${pdfStr(tool)} /Producer ${pdfStr(tool)} /CreationDate (${pd}) /ModDate (${pd}) /Trapped /False /GTS_PDFXVersion (PDF/X-4) >>`,
    );
    catExtra = ` /Metadata ${meta} 0 R /OutputIntents [${oi} 0 R]`;
  }
  set(cat, `<< /Type /Catalog /Pages ${pages} 0 R${catExtra} >>`);
  set(pages, `<< /Type /Pages /Kids [${kids.map((k) => k + ' 0 R').join(' ')}] /Count ${kids.length} >>`);
  const fontRefs = [];
  for (const fk of ctx.fonts) {
    const t = TTF[fk],
      [name] = PDF_FONTS[fk],
      fo = obj(),
      fd = obj(),
      ff = obj();
    const widths = [];
    for (let c = 32; c < 256; c++) widths.push(t.width(c >= 128 && c < 160 ? WIN_U[c] || 63 : c));
    set(
      fo,
      `<< /Type /Font /Subtype /TrueType /BaseFont /${name} /FirstChar 32 /LastChar 255 /Widths [${widths.join(' ')}] /Encoding /WinAnsiEncoding /FontDescriptor ${fd} 0 R >>`,
    );
    set(
      fd,
      `<< /Type /FontDescriptor /FontName /${name} /Flags ${32 + (t.ital ? 64 : 0)} /FontBBox [${t.bbox.join(' ')}] /ItalicAngle ${t.ital} /Ascent ${t.asc} /Descent ${t.desc} /CapHeight ${t.cap} /StemV 80 /FontFile2 ${ff} 0 R >>`,
    );
    await stream(ff, `/Length1 ${t.bytes.length}`, t.bytes);
    fontRefs.push(`/${fk} ${fo} 0 R`);
  }
  const imgRefs = [];
  for (const im of ctx.images) {
    const n = obj();
    if (im.ramp) {
      const N = im.ramp.length,
        cc = print ? cmykOf(im.color).map((v) => Math.round(v * 255)) : hexRgb(im.color),
        col = new Uint8Array(N * cc.length).map((_, i) => cc[i % cc.length]),
        sm = obj();
      await stream(
        sm,
        `/Type /XObject /Subtype /Image /Width 1 /Height ${N} /ColorSpace /DeviceGray /BitsPerComponent 8`,
        im.ramp,
      );
      await stream(
        n,
        `/Type /XObject /Subtype /Image /Width 1 /Height ${N} /ColorSpace /${print ? 'DeviceCMYK' : 'DeviceRGB'} /BitsPerComponent 8 /SMask ${sm} 0 R`,
        col,
      );
    } else if (im.alpha) {
      const c = im.alpha,
        px = c.getContext('2d').getImageData(0, 0, c.width, c.height).data,
        N = c.width * c.height,
        al = new Uint8Array(N),
        /* the colour of the text, in every pixel (CMYK in print); the shape is the soft mask */
        cc = print ? cmykOf(im.color).map((v) => Math.round(v * 255)) : hexRgb(im.color),
        nc = cc.length,
        col = new Uint8Array(N * nc);
      for (let i = 0; i < N; i++) {
        al[i] = px[i * 4 + 3];
        for (let j = 0; j < nc; j++) col[i * nc + j] = cc[j];
      }
      const sm = obj();
      await stream(
        sm,
        `/Type /XObject /Subtype /Image /Width ${c.width} /Height ${c.height} /ColorSpace /DeviceGray /BitsPerComponent 8`,
        al,
      );
      await stream(
        n,
        `/Type /XObject /Subtype /Image /Width ${c.width} /Height ${c.height} /ColorSpace /${print ? 'DeviceCMYK' : 'DeviceRGB'} /BitsPerComponent 8 /SMask ${sm} 0 R`,
        col,
      );
    } else if (im.mask) {
      const m = im.mask,
        g = m.getContext('2d').getImageData(0, 0, m.width, m.height).data,
        rb = Math.ceil(m.width / 8),
        bits = new Uint8Array(rb * m.height);
      for (let y = 0; y < m.height; y++)
        for (let x = 0; x < m.width; x++)
          if (g[(y * m.width + x) * 4 + 3] > 127) bits[y * rb + (x >> 3)] |= 128 >> (x & 7);
      await stream(
        n,
        `/Type /XObject /Subtype /Image /Width ${m.width} /Height ${m.height} /ImageMask true /BitsPerComponent 1 /Decode [1 0]`,
        bits,
      );
    } else {
      const el = im.im,
        c = document.createElement('canvas');
      c.width = el.naturalWidth;
      c.height = el.naturalHeight;
      const g = c.getContext('2d');
      g.fillStyle = PAL.white;
      g.fillRect(0, 0, c.width, c.height);
      g.drawImage(el, 0, 0);
      const jpg = b64(c.toDataURL('image/jpeg', 0.9).split(',')[1]);
      await stream(
        n,
        `/Type /XObject /Subtype /Image /Width ${c.width} /Height ${c.height} /ColorSpace ${print ? `[/ICCBased ${srgb} 0 R]` : '/DeviceRGB'} /BitsPerComponent 8 /Filter /DCTDecode`,
        jpg,
        false,
      );
    }
    imgRefs.push(`/${im.k} ${n} 0 R`);
  }
  const gsRefs = [];
  for (const a of ctx.alphas) {
    const n = obj();
    set(n, `<< /Type /ExtGState /ca ${a / 100} >>`);
    gsRefs.push(`/A${a} ${n} 0 R`);
  }
  set(
    res,
    `<< /Font << ${fontRefs.join(' ')} >> /XObject << ${imgRefs.join(' ')} >> /ExtGState << ${gsRefs.join(' ')} >> >>`,
  );
  put(print ? '%PDF-1.6\n' : '%PDF-1.4\n');
  put(new Uint8Array([37, 226, 227, 207, 211, 10]));
  objs.forEach((o, i) => {
    offs[i] = len;
    put(`${i + 1} 0 obj\n${o.dict}\n`);
    if (o.stream) {
      put('stream\n');
      put(o.stream);
      put('\nendstream\n');
    }
    put('endobj\n');
  });
  const xref = len;
  put(
    `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` +
      offs.map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join(''),
  );
  put(
    `trailer\n<< /Size ${objs.length + 1} /Root ${cat} 0 R${info ? ` /Info ${info} 0 R /ID [<${fileId}> <${fileId}>]` : ''} >>\nstartxref\n${xref}\n%%EOF\n`,
  );
  return new Blob(chunks, { type: 'application/pdf' });
}
