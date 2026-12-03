/* ================= layout ================= */
let REC = null; /* records boxes (with their layer) and gaps, for guides and hover */
const isFlex = (n) => n.type === 'text' || n.type === 'claim' || n.type === 'section';
const KIND_NAME = { text: 'Text', icon: 'Icon', image: 'Image', divider: 'Divider', claim: 'Claim', logo: 'Volt logo' };
function measure(ctx, n, W, d, al, pad = 0) {
  const it = measure0(ctx, n, W, d, al, pad);
  it.id = n.id;
  it.name = n.type === 'section' ? (n.dir === 'row' ? 'Row' : 'Column') : KIND_NAME[n.type];
  return it;
}
function measure0(ctx, n, W, d, al, pad) {
  switch (n.type) {
    case 'text':
      return measureText(ctx, n, W, d, al);
    case 'icon': {
      const a = iconArt(n, d),
        w = +n.size >= 920 ? W : Math.min(+n.size, W),
        h = (w * a.h) / a.w;
      return { w, h, draw: (x, y) => drawIcon(ctx, n, x, y, w, d) };
    }
    case 'image': {
      const w = +n.width >= 920 ? W : Math.min(+n.width, W),
        h = n.style === 'normal' ? (w * 4) / 3 : w;
      return { w, h, stretch: n.style === 'event', draw: (x, y, hh) => drawImage(ctx, n, x, y, w, hh || h) };
    }
    case 'divider': {
      const w = +n.width >= 920 ? W : Math.min(+n.width, W);
      return {
        w,
        h: 20,
        draw: (x, y) => {
          ctx.fillStyle = colorOf(n, d);
          fillVP(ctx, new VP(rrectD(x, y, w, 20, 10)));
        },
      };
    }
    case 'claim': {
      const c = claimArt(n.lang),
        w = W,
        h = (w * c.h) / c.w;
      return { w, h, draw: (x, y) => fillPaths(ctx, c.paths, x, y, w / c.w, colorOf(n, d)) };
    }
    case 'logo': {
      const c = logoArt(n.script, 920),
        w = W,
        h = (w * c.h) / c.w;
      return { w, h, draw: (x, y) => fillPaths(ctx, c.paths, x, y, w / c.w, colorOf(n, d)) };
    }
    case 'section':
      return n.dir === 'row' ? measureRow(ctx, n, W, d, al) : measureCol(ctx, n.children, W, +n.gap || 80, d, al, pad);
  }
  return { w: 0, h: 0, draw() {} };
}
const recKind = (it) => it.kind || (it.col || it.row ? 'group' : 'block');
function measureCol(ctx, kids, W, gap, d, al, pad = 0) {
  const items = kids.map((k) => measure(ctx, k, W, d, al));
  let h = pad;
  items.forEach((it, i) => {
    if (i) h += gap;
    h += it.h;
  });
  h += pad;
  const place = (y) => {
    let cy = y + pad;
    return items.map((it, i) => {
      if (i) cy += gap;
      const r = [it, cy];
      cy += it.h;
      return r;
    });
  };
  return {
    w: W,
    h,
    col: true,
    items,
    place,
    draw(x, y) {
      let prev = null;
      for (const [it, cy] of place(y)) {
        const ix = x + (al === 'center' ? (W - it.w) / 2 : al === 'right' ? W - it.w : 0);
        it.draw(ix, cy);
        if (REC) {
          REC.box(ix, cy, it.w, it.h, recKind(it), it.id, it.name);
          if (prev !== null) REC.gap(x, prev, W, cy - prev, 'v');
        }
        prev = cy + it.h;
      }
    },
  };
}
function measureRow(ctx, n, W, d, al) {
  const gap = 40,
    kids = n.children;
  if (!kids.length) return { w: 0, h: 0, draw() {} };
  const fixed = kids
      .filter((k) => !isFlex(k))
      .reduce((s, k) => s + Math.min(+(k.size || k.width || 920) >= 920 ? W : +(k.size || k.width), W), 0),
    nf = kids.filter(isFlex).length;
  const fw = nf ? Math.max(40, (W - fixed - gap * (kids.length - 1)) / nf) : 0,
    person = kids.some((k) => k.type === 'image' && k.style === 'person');
  /* Figma: the text column next to a round person photo has 14px padding top and bottom */
  /* next to each other, text is never centered: it starts at the left (or the right, for right-to-left text) */
  const items = kids.map((k) =>
    isFlex(k)
      ? measure(ctx, k, fw, d, 'left', person && k.type === 'section' && k.dir !== 'row' ? 14 : 0)
      : measure(ctx, k, W, d, 'left'),
  );
  const rtl = rowRtl(n);
  const solid = items.filter((i) => !i.stretch),
    h = Math.max(0, ...(solid.length ? solid : items).map((i) => i.h));
  const w = nf ? W : items.reduce((s, i) => s + i.w, 0) + gap * (items.length - 1);
  return {
    w,
    h,
    row: true,
    draw(x, y) {
      let cx = x;
      (rtl ? [...items].reverse() : items).forEach((it, i) => {
        it.draw(cx, y, it.stretch ? h : undefined);
        if (REC) {
          REC.box(cx, y, it.w, it.stretch ? h : it.h, recKind(it), it.id, it.name);
          if (i < items.length - 1) REC.gap(cx + it.w, y, gap, h, 'h');
        }
        cx += it.w + gap;
      });
    },
  };
}
/* a row reads right to left when its first text does */
function rowRtl(n) {
  const first = (t) =>
    t.type === 'text' ? t : t.type === 'section' ? (t.children || []).map(first).find(Boolean) : null;
  const f = (n.children || []).map(first).find(Boolean);
  return !!f && isRtlNode(f);
}
/* where the logo of a page sits (pos: tl, tc, tr, bl, bc, br; another pos for the drag preview) */
function logoBox(d, pos = d.logo.pos, force = false) {
  const F = FMT[d.fmt],
    w = +d.logo.size <= 80 ? 80 : F.col;
  if (!force && (!d.logo.show || +d.logo.size >= 920)) return null;
  const art = logoArt(d.logo.script, w),
    h = (w * art.h) / art.w;
  const x = pos[1] === 'l' ? F.m : pos[1] === 'r' ? F.w - F.m - w : (F.w - w) / 2;
  const bottom = d.fmt === 'reel' ? F.h - 125 : F.h - F.pad;
  return { x, y: pos[0] === 't' ? F.pad : bottom - h, w, h, art };
}
/* place the content by the layout's anchor */
function placeRoot(ctx, d) {
  const F = FMT[d.fmt],
    L = layoutOf(d),
    H = F.h,
    kids = d.root.children,
    al = L.align,
    parts = [];
  if (L.anchor === 'split' && kids.length > 1) {
    const a = measureCol(ctx, kids.slice(0, -1), F.cw, 80, d, al),
      b = measureCol(ctx, kids.slice(-1), F.cw, 80, d, al);
    const by = Math.max(F.pad + a.h + 80, H - F.pad - b.h);
    parts.push([a, F.pad], [b, by]);
    return { parts, h: a.h + 80 + b.h, low: true };
  }
  const c = measureCol(ctx, kids, F.cw, 80, d, al);
  const y =
    L.anchor === 'bottom'
      ? Math.max(F.pad, H - F.pad - c.h)
      : L.anchor === 'middle'
        ? Math.max(F.pad, (H - c.h) / 2)
        : F.pad;
  parts.push([c, y]);
  return { parts, h: c.h, low: L.anchor !== 'top' };
}
/* Figma overlay gradient: Purple Dark over the content frame (content + padding to the edge) */
const STOPS = [
  [0, 0],
  [0.1, 0.1],
  [0.5, 0.6],
  [1, 1],
];
function overlay(ctx, y0, y1, low, W = 1080) {
  const H = Math.abs(y1 - y0);
  if (H <= 0) return;
  if (ctx.isPdf) return ctx.bands(y0, y1, low, STOPS, W);
  const g = low ? ctx.createLinearGradient(0, y0, 0, y1) : ctx.createLinearGradient(0, y1, 0, y0);
  STOPS.forEach(([o, a]) => g.addColorStop(o, clrA('purple-dark', a)));
  ctx.fillStyle = g;
  ctx.fillRect(0, y0, W, y1 - y0);
}
