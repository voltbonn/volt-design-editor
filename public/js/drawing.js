/* ================= images (uploads are downscaled, see IMAGE_MAX) ================= */
/* placeholder person for an empty round photo (Material Symbol "person") */
const PERSON_VP = new VP(
  'M367-527q-47-47-47-113t47-113q47-47 113-47t113 47q47 47 47 113t-47 113q-47 47-113 47t-113-47ZM160-240v-32q0-34 17.5-62.5T224-378q62-31 126-46.5T480-440q66 0 130 15.5T736-378q29 15 46.5 43.5T800-272v32q0 33-23.5 56.5T720-160H240q-33 0-56.5-23.5T160-240Z',
);
const IMG = {};
let redraw = () => {};
/* diagonal stripes in one full colour over a box: marks a place in the preview without see-through colours
   (the editor only, never in an export) */
function hatch(ctx, x, y, w, h, color, lw = 6, step = 24) {
  if (w <= 0 || h <= 0) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.setLineDash([]);
  ctx.beginPath();
  for (let d = -h; d < w; d += step) {
    ctx.moveTo(x + d, y + h);
    ctx.lineTo(x + d + h, y);
  }
  ctx.stroke();
  ctx.restore();
}
function img(src) {
  if (!src) return null;
  let r = IMG[src];
  if (!r) {
    r = IMG[src] = { ok: false, el: new Image() };
    r.el.onload = () => {
      r.ok = true;
      redraw();
    };
    r.el.src = src;
  }
  return r.ok ? r.el : null;
}
img(PATHS.examplePhoto);
function loadScaled(file) {
  return new Promise((ok, no) => {
    const fr = new FileReader();
    fr.onload = () => {
      const im = new Image();
      im.onload = () => {
        const s = Math.min(1, IMAGE_MAX / Math.min(im.naturalWidth, im.naturalHeight));
        const c = document.createElement('canvas');
        c.width = Math.round(im.naturalWidth * s);
        c.height = Math.round(im.naturalHeight * s);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        ok(file.type === 'image/png' ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.9));
      };
      im.onerror = no;
      im.src = fr.result;
    };
    fr.onerror = no;
    fr.readAsDataURL(file);
  });
}
function cover(ctx, im, x, y, w, h) {
  const s = Math.max(w / im.naturalWidth, h / im.naturalHeight),
    iw = im.naturalWidth * s,
    ih = im.naturalHeight * s;
  ctx.drawImage(im, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
}
/* shapes as SVG path data, so the canvas and the PDF draw the same thing */
const f3 = (v) => +(+v).toFixed(3);
const rectD = (x, y, w, h) => `M${f3(x)} ${f3(y)}H${f3(x + w)}V${f3(y + h)}H${f3(x)}Z`;
const circleD = (cx, cy, r) =>
  `M${f3(cx - r)} ${f3(cy)}A${f3(r)} ${f3(r)} 0 1 0 ${f3(cx + r)} ${f3(cy)}A${f3(r)} ${f3(r)} 0 1 0 ${f3(cx - r)} ${f3(cy)}Z`;
const rrectD = (x, y, w, h, r) =>
  `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
/* Figma corner smoothing (squircle) */
function smoothD(x, y, w, h, r, s) {
  const R = Math.min(r, w / 2, h / 2),
    budget = Math.min(w, h) / 2;
  let p = (1 + s) * R;
  s = Math.min(s, budget / R - 1);
  p = Math.min(p, budget);
  const arc = 90 * (1 - s),
    rad = (v) => (v * Math.PI) / 180,
    L = Math.sin(rad(arc / 2)) * R * Math.SQRT2,
    al = (90 - arc) / 2,
    p34 = R * Math.tan(rad(al / 2)),
    be = 45 * s,
    c = p34 * Math.cos(rad(be)),
    d = c * Math.tan(rad(be)),
    b = (p - L - c - d) / 3,
    a = 2 * b;
  const F = (v) => f3(v);
  return `M${F(x + w - p)} ${F(y)}c${F(a)} 0 ${F(a + b)} 0 ${F(a + b + c)} ${F(d)}a${F(R)} ${F(R)} 0 0 1 ${F(L)} ${F(L)}c${F(d)} ${F(c)} ${F(d)} ${F(b + c)} ${F(d)} ${F(a + b + c)}L${F(x + w)} ${F(y + h - p)}c0 ${F(a)} 0 ${F(a + b)} ${F(-d)} ${F(a + b + c)}a${F(R)} ${F(R)} 0 0 1 ${F(-L)} ${F(L)}c${F(-c)} ${F(d)} ${F(-(b + c))} ${F(d)} ${F(-(a + b + c))} ${F(d)}L${F(x + p)} ${F(y + h)}c${F(-a)} 0 ${F(-(a + b))} 0 ${F(-(a + b + c))} ${F(-d)}a${F(R)} ${F(R)} 0 0 1 ${F(-L)} ${F(-L)}c${F(-d)} ${F(-c)} ${F(-d)} ${F(-(b + c))} ${F(-d)} ${F(-(a + b + c))}L${F(x)} ${F(y + p)}c0 ${F(-a)} 0 ${F(-(a + b))} ${F(d)} ${F(-(a + b + c))}a${F(R)} ${F(R)} 0 0 1 ${F(L)} ${F(-L)}c${F(c)} ${F(-d)} ${F(b + c)} ${F(-d)} ${F(a + b + c)} ${F(-d)}Z`;
}
const fillVP = (ctx, vp) => (ctx.isPdf ? ctx.fillD(vp.d) : ctx.fill(vp.p));
const clipVP = (ctx, vp) => (ctx.isPdf ? ctx.clipD(vp.d) : ctx.clip(vp.p));
function drawImage(ctx, n, x, y, w, h) {
  ctx.save();
  clipVP(
    ctx,
    new VP(
      n.style === 'person'
        ? circleD(x + w / 2, y + h / 2, Math.min(w, h) / 2)
        : n.style === 'event'
          ? smoothD(x, y, w, h, 50, 0.6)
          : rectD(x, y, w, h),
    ),
  );
  const im = img(n.src);
  if (im) cover(ctx, im, x, y, w, h);
  else if (n.style === 'person') {
    ctx.fillStyle = PAL['purple-light'];
    ctx.fillRect(x, y, w, h);
    const k = (w * 0.6) / 640;
    ctx.translate(x + w / 2, y + h / 2);
    ctx.scale(k, k);
    ctx.translate(-480, 480);
    ctx.fillStyle = PAL['purple-dark'];
    fillVP(ctx, PERSON_VP);
  } else {
    const ph = img(PATHS.examplePhoto);
    if (ph) cover(ctx, ph, x, y, w, h);
    else {
      ctx.fillStyle = PAL['purple-light'];
      ctx.fillRect(x, y, w, h);
    }
  }
  ctx.restore();
}
function fillPaths(ctx, paths, x, y, k, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  ctx.fillStyle = color;
  paths.forEach((p) => fillVP(ctx, p));
  ctx.restore();
}
const iconOf = (k) => ICONS[k] || CUSTOM[k] || ICONS.love;
/* the drawing an icon uses on this page: its multicolour version, or the one-colour Volt icon */
function iconArt(n, d) {
  const mk = MULTI_OF[n.icon];
  if (mk && colorKey(n, d) === 'multi') return { multi: MULTI[mk], w: MULTI[mk].w, h: MULTI[mk].h };
  if (multiOnly(n)) return { mono: MULTI[MULTI_OF[n.icon]], w: MULTI.news.w, h: MULTI.news.h };
  const ic = iconOf(n.icon);
  return { ic, w: ic.w, h: ic.h };
}
function drawMulti(ctx, m, x, y, w, d, mono) {
  const k = w / m.w,
    white = !d.photo && d.bg === 'white';
  const col = (r) =>
    mono
      ? r === 'bg'
        ? d.fill || (d.photo ? PAL.purple : PAL[d.bg] || PAL.white)
        : mono
      : r === 'fg'
        ? white
          ? PAL.purple
          : PAL.white
        : r === 'bg'
          ? d.fill || (white ? PAL.white : PAL.purple)
          : r === 'accent'
            ? PAL['purple-light']
            : r;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  if (m.clip) clipVP(ctx, m.clip);
  for (const [r, p] of m.parts) {
    ctx.fillStyle = col(r);
    fillVP(ctx, p);
  }
  ctx.restore();
}
function drawIcon(ctx, n, x, y, w, d) {
  const a = iconArt(n, d);
  if (a.multi) return drawMulti(ctx, a.multi, x, y, w, d);
  if (a.mono) return drawMulti(ctx, a.mono, x, y, w, d, colorOf(n, d));
  const ic = a.ic,
    color = colorOf(n, d);
  if (ic.paths) return fillPaths(ctx, ic.paths, x, y, w / ic.w, color);
  const h = (w * ic.h) / ic.w;
  if (ctx.isPdf) return ctx.maskImage(ic, x, y, w, h, color);
  const t = document.createElement('canvas'),
    m = ctx.getTransform?.(),
    r = Math.min(4, (m && Math.hypot(m.a, m.b)) || 1);
  t.width = Math.ceil(w * r);
  t.height = Math.ceil(h * r);
  const tc = t.getContext('2d');
  tc.drawImage(ic.mask, 0, 0, t.width, t.height);
  tc.globalCompositeOperation = 'source-in';
  tc.fillStyle = color;
  tc.fillRect(0, 0, t.width, t.height);
  ctx.drawImage(t, x, y, w, h);
}
