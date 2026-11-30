/* ================= pages ================= */
const vertical = (d) => d.fmt === 'dina';
const origin = (d, i, gap = PAGE_GAP) => (vertical(d) ? [0, i * (FMT[d.fmt].h + gap)] : [i * 1080, 0]);
const worldSize = (d, n, gap = PAGE_GAP) => {
  const H = FMT[d.fmt].h;
  return vertical(d) ? [1080, n * H + (n - 1) * gap] : [n * 1080, H];
};
/* a page as the renderer sees it: the document's format plus this page's settings and blocks */
function pv(d, i, blocks = []) {
  const p = d.pages[Math.min(i, d.pages.length - 1)];
  return {
    fmt: d.fmt,
    layout: p.layout,
    bg: p.bg,
    photo: p.photo,
    photoSrc: p.photoSrc,
    logo: p.logo,
    root: { type: 'section', children: blocks },
    page: i,
  };
}
const MCTX = document.createElement('canvas').getContext('2d');
/* split the block list into pages: at every page break, and when a page is full (then the next block moves on) */
function paginate(d) {
  const F = FMT[d.fmt],
    avail = F.h - 2 * F.pad,
    out = [];
  let cur = [],
    h = 0,
    start = { kind: 'first' };
  const push = () => {
    out.push({ blocks: cur, start });
    cur = [];
    h = 0;
  };
  for (const n of d.root.children) {
    if (n.type === 'pagebreak') {
      push();
      start = { kind: 'break', id: n.id };
      continue;
    }
    const bh = measure(MCTX, n, 920, pv(d, out.length), 'left').h;
    if (cur.length && h + 80 + bh > avail + 0.5) {
      push();
      start = { kind: 'auto', id: n.id };
    }
    h += (cur.length ? 80 : 0) + bh;
    cur.push(n);
  }
  push();
  const content = out.length,
    total = Math.max(content, d.pageCount || 1);
  while (d.pages.length < total) d.pages.push(JSON.parse(JSON.stringify(d.pages[d.pages.length - 1])));
  while (out.length < total) out.push({ blocks: [], start: { kind: 'extra' } });
  const pageOf = {};
  out.forEach((p, i) => p.blocks.forEach((b) => (pageOf[b.id] = i)));
  return { pages: out, pageOf, content };
}
let LAST = null;
const topOf = (nid) => {
  const r = find(nid);
  if (!r) return null;
  let n = r.node,
    p = r.parent;
  while (p && p !== D.root) {
    const q = find(p.id);
    n = p;
    p = q.parent;
  }
  return n;
};
const pvOf = (n) => {
  const t = topOf(n.id),
    i = t && LAST ? (LAST.pageOf[t.id] ?? 0) : 0;
  return pv(D, i, LAST ? LAST.pages[i]?.blocks : []);
};
function renderPage(ctx, d, i, blocks) {
  const v = pv(d, i, blocks),
    F = FMT[d.fmt],
    H = F.h,
    avail = H - 2 * F.pad;
  ctx.fillStyle = PAL[v.bg];
  ctx.fillRect(0, 0, 1080, H);
  const R = placeRoot(ctx, v);
  if (v.photo) {
    const im = img(v.photoSrc) || img(PATHS.examplePhoto);
    if (im) cover(ctx, im, 0, 0, 1080, H);
    if (blocks.length) {
      const top = R.parts[R.low && R.parts.length > 1 ? 1 : 0][1],
        last = R.parts[R.parts.length - 1],
        bot = last[1] + last[0].h;
      if (R.low) overlay(ctx, top - F.pad, H, true);
      else overlay(ctx, 0, bot + F.pad, false);
    }
  }
  for (const [c, y] of R.parts) c.draw(80, y);
  /* guides: treat all layers as one column section with 80px gaps (also between the top and bottom part of the split layout) */
  if (REC && R.parts.length && blocks.length) {
    const t = R.parts[0][1],
      l = R.parts[R.parts.length - 1],
      b = l[1] + l[0].h;
    REC.box(80, t, 920, b - t, 'group', null);
    for (let k = 1; k < R.parts.length; k++) {
      const p = R.parts[k - 1],
        e = p[1] + p[0].h;
      REC.gap(80, e, 920, R.parts[k][1] - e, 'flex');
    }
  }
  const lb = logoBox(v);
  if (lb) {
    fillPaths(ctx, lb.art.paths, lb.x, lb.y, lb.w / lb.art.w, PAL[pageLogoKey(v)]);
    if (REC) REC.box(lb.x, lb.y, lb.w, lb.h, 'logo', 'page:' + i, lb.claim ? 'Claim' : 'Volt logo');
  }
  return blocks.length ? R.h - avail : 0;
}
/* one page into a canvas (thumbnails, single page export) */
function renderPost(ctx, d, s = 1, i = 0) {
  const P = paginate(d);
  ctx.save();
  ctx.setTransform(s, 0, 0, s, 0, 0);
  const o = renderPage(ctx, d, i, P.pages[i].blocks);
  ctx.restore();
  return o;
}
/* every page on one canvas */
function renderWorld(ctx, d, P, res, gap = PAGE_GAP, rec = null) {
  const H = FMT[d.fmt].h,
    over = [];
  ctx.save();
  ctx.setTransform(res, 0, 0, res, 0, 0);
  P.pages.forEach((p, i) => {
    const [ox, oy] = origin(d, i, gap);
    ctx.save();
    ctx.translate(ox, oy);
    ctx.beginPath();
    ctx.rect(-0.75, -0.75, 1081.5, H + 1.5);
    ctx.clip(); /* a hair of overlap: no seam between pages */
    ctx.fillStyle = PAL[d.pages[i].bg];
    ctx.fillRect(-0.75, -0.75, 1081.5, H + 1.5);
    if (rec) {
      rec.ox = ox;
      rec.oy = oy;
      REC = rec;
    }
    try {
      over.push(renderPage(ctx, d, i, p.blocks));
    } finally {
      REC = null;
    }
    ctx.restore();
  });
  ctx.restore();
  return over;
}
