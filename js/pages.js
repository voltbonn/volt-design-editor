/* ================= pages ================= */
/* one format for all pages of the document. Insta posts next to each other join up (a carousel),
   other formats stand apart with a gap; DIN A pages are stacked like a document */
const fmtOf = (d) => (FMT[d.fmt] ? d.fmt : 'post');
function worldLayout(d, n, gap = PAGE_GAP) {
  const f = fmtOf(d),
    h = FMT[f].h,
    w = FMT[f].w,
    vert = f === 'dina' && n > 0,
    g = f === 'post' ? 0 : gap,
    pos = [];
  for (let i = 0; i < n; i++) pos.push(vert ? [0, i * (h + gap), w, h] : [i * (w + g), 0, w, h]);
  return {
    pos,
    W: vert ? w : Math.max(w, n * w + (n - 1) * g),
    H: vert ? Math.max(h, n * h + (n - 1) * gap) : h,
    vertical: vert,
  };
}
/* the size of the PDF page in mm: DIN A in the chosen paper size (upright or landscape), DIN lang
   99 × 210 mm, screen formats 0.75 pt per px */
function paperMm(f = fmtOf(D)) {
  if (f === 'dina') return [DIN_SIZES[UI.din], DIN_HEIGHTS[UI.din]];
  if (f === 'dinah') return [DIN_HEIGHTS[UI.din], DIN_SIZES[UI.din]];
  if (f === 'dinl') return [99, 210];
  if (f === 'dinlh') return [210, 99];
  const k = (0.75 * 25.4) / 72;
  return [FMT[f].w * k, FMT[f].h * k];
}
const hasPaper = (f) => f === 'dina' || f === 'dinah';
const origin = (d, i, gap = PAGE_GAP) => worldLayout(d, i + 1, gap).pos[i].slice(0, 2);
const worldSize = (d, n, gap = PAGE_GAP) => {
  const L = worldLayout(d, n, gap);
  return [L.W, L.H];
};
/* which page's settings a page in the preview uses (automatic pages use the page they continue) */
const SETS = new WeakMap();
const setOf = (d, i) => {
  const s = SETS.get(d);
  return Math.min(s && s[i] != null ? s[i] : i, d.pages.length - 1);
};
/* a page as the renderer sees it: the document's format plus the page's settings and blocks */
function pv(d, i, blocks = []) {
  const p = d.pages[setOf(d, i)];
  return {
    fmt: fmtOf(d),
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
/* the pages as they are shown: every page (from page break to page break), and when a page is full
   and may overflow, automatic pages after it that continue it with the same settings.
   Result: pages [{blocks, set (index in d.pages), auto, start: {kind: first|break|auto, id}}] */
function paginate(d) {
  normalizeDoc(d);
  const F = FMT[fmtOf(d)],
    avail = F.h - 2 * F.pad,
    out = [],
    segs = [[]],
    heads = [null];
  for (const n of d.root.children) {
    if (n.type === 'pagebreak') {
      segs.push([]);
      heads.push(n.id);
    } else segs[segs.length - 1].push(n);
  }
  const sets = [];
  segs.forEach((blocks, k) => {
    const start = k ? { kind: 'break', id: heads[k] } : { kind: 'first' };
    const v = pv(d, 0); /* measuring only needs the format */
    if (d.pages[k].overflow === false) {
      out.push({ blocks, set: k, auto: false, start });
      sets.push(k);
      return;
    }
    let cur = [],
      h = 0,
      st = start;
    for (const n of blocks) {
      /* grid groups and bar charts start on a row line of the page grid */
      const at = (t) => (snapsRow(n) ? snapRow(t, 0) : t);
      let top = at(cur.length ? h + 80 : 0),
        bh = measure(MCTX, n, F.cw, v, 'left', 0, top).h;
      if (cur.length && top + bh > avail + 0.5) {
        out.push({ blocks: cur, set: k, auto: st.kind === 'auto', start: st });
        sets.push(k);
        cur = [];
        top = 0;
        bh = measure(MCTX, n, F.cw, v, 'left').h;
        st = { kind: 'auto', id: n.id };
      }
      h = top + bh;
      cur.push(n);
    }
    out.push({ blocks: cur, set: k, auto: st.kind === 'auto', start: st });
    sets.push(k);
  });
  SETS.set(d, sets);
  const pageOf = {};
  out.forEach((p, i) => p.blocks.forEach((b) => (pageOf[b.id] = i)));
  return { pages: out, pageOf, content: out.length };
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
/* the page as a block sees it (in a bar of a bar chart: the bar's colour is its background) */
const pvOf = (n) => {
  const t = topOf(n.id),
    i = t && LAST ? (LAST.pageOf[t.id] ?? 0) : 0,
    v = pv(D, i, LAST ? LAST.pages[i]?.blocks : []);
  const bars = [];
  let r = find(n.id);
  while (r && r.parent) {
    const up = find(r.parent.id);
    if (up && isBarIn(r.parent, up.parent)) bars.unshift(r.parent);
    r = up;
  }
  return bars.reduce((w, b) => barView(b, w), v);
};
function renderPage(ctx, d, i, blocks) {
  const v = pv(d, i, blocks),
    F = FMT[v.fmt],
    H = F.h,
    avail = H - 2 * F.pad;
  /* the print PDF has a bleed: the background and the photo run into it */
  const b = ctx.bleed || 0;
  if (!SOLO) {
    ctx.fillStyle = PAL[v.bg];
    ctx.fillRect(-b, -b, F.w + 2 * b, H + 2 * b);
  }
  const R = placeRoot(ctx, v);
  if (v.photo && !SOLO) {
    const im = img(v.photoSrc) || img(PATHS.examplePhoto);
    if (im) cover(ctx, im, -b, -b, F.w + 2 * b, H + 2 * b);
    if (blocks.length) {
      const top = R.parts[R.low && R.parts.length > 1 ? 1 : 0][1],
        last = R.parts[R.parts.length - 1],
        bot = last[1] + last[0].h;
      if (R.low) overlay(ctx, top - F.pad, H, true, F.w);
      else overlay(ctx, 0, bot + F.pad, false, F.w);
    }
  }
  for (const [c, y] of R.parts) c.draw(F.m, y);
  if (!SOLO && !ONLY) fromNeighbours(ctx, d, i, F);
  /* guides: treat all layers as one column section with 80px gaps (also between the top and bottom part of the split layout) */
  if (REC && R.parts.length && blocks.length) {
    const t = R.parts[0][1],
      l = R.parts[R.parts.length - 1],
      b = l[1] + l[0].h;
    REC.box(F.m, t, F.cw, b - t, 'group', null);
    for (let k = 1; k < R.parts.length; k++) {
      const p = R.parts[k - 1],
        e = p[1] + p[0].h;
      REC.gap(F.m, e, F.cw, R.parts[k][1] - e, 'flex');
    }
  }
  const lb = SOLO ? null : logoBox(v);
  if (lb) {
    fillPaths(ctx, lb.art.paths, lb.x, lb.y, lb.w / lb.art.w, PAL[pageLogoKey(v)]);
    if (REC) REC.box(lb.x, lb.y, lb.w, lb.h, 'logo', 'page:' + i, 'Volt logo · drag to move');
  }
  return blocks.length ? R.h - avail : 0;
}
/* a carousel (Insta posts side by side): a block of a free group that reaches over the edge of its page goes on
   on the next page, exactly where it would be if the pages were one picture. Page i draws those parts of its
   neighbours too (only the blocks that reach into it, clipped to the page and its bleed), so every export shows it */
const joinsPages = (d) => fmtOf(d) === 'post';
const hasFree = (kids) =>
  kids.some((k) => (k.type === 'section' && k.dir === 'free') || (k.children && hasFree(k.children)));
function fromNeighbours(ctx, d, i, F) {
  if (!joinsPages(d) || !hasFree(d.root.children)) return;
  const P = d === D && LAST ? LAST : paginate(d);
  if (!P.pages[i]) return;
  const b = ctx.bleed || 0;
  for (const j of [i - 1, i + 1]) {
    const pg = P.pages[j];
    if (!pg || !hasFree(pg.blocks)) continue;
    const v = pv(d, j, pg.blocks),
      dx = (j - i) * F.w;
    /* which blocks of free groups reach into page i: lay the page out once, without drawing anywhere that shows */
    const keep = REC,
      probe = newRec();
    let leaf = [];
    try {
      REC = probe;
      for (const [c, y] of placeRoot(MCTX, v).parts) c.draw(F.m, y);
    } finally {
      REC = keep;
    }
    for (const k of probe.fkids) {
      const m = 0.2 * Math.max(k.w, k.h) /* a turned icon reaches a little further than its box */,
        x0 = k.gx + k.x - m + dx,
        x1 = k.gx + k.x + k.w + m + dx;
      if (x1 > -b && x0 < F.w + b) leaf.push(k.id);
    }
    if (!leaf.length) continue;
    /* the groups around them */
    const path = new Set(leaf),
      up = (n, chain) => {
        if (leaf.includes(n.id)) chain.forEach((c) => path.add(c));
        (n.children || []).forEach((c) => up(c, [...chain, n.id]));
      };
    pg.blocks.forEach((n) => up(n, []));
    ctx.save();
    const e = b || 0.75; /* (the preview's pages overlap by a hair: no seam) */
    clipVP(ctx, new VP(rectD(-e, -e, F.w + 2 * e, F.h + 2 * e)));
    ctx.translate(dx, 0);
    REC = null;
    ONLY = { leaf: new Set(leaf), path };
    try {
      for (const [c, y] of placeRoot(ctx, v).parts) c.draw(F.m, y);
    } finally {
      ONLY = null;
      REC = keep;
      ctx.restore();
    }
  }
}
/* how far the content of page i runs past its bottom (pages without overflow cut it off) */
function cutOff(d, P, i) {
  const v = pv(d, i, P.pages[i].blocks),
    F = FMT[v.fmt];
  if (!P.pages[i].blocks.length) return 0;
  return Math.max(0, placeRoot(MCTX, v).h - (F.h - 2 * F.pad));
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
function renderWorld(ctx, d, P, res, gap = PAGE_GAP, rec = null, off = [0, 0]) {
  const L = worldLayout(d, P.pages.length, gap),
    over = [];
  ctx.save();
  ctx.setTransform(res, 0, 0, res, -off[0] * res, -off[1] * res);
  P.pages.forEach((p, i) => {
    const [ox, oy, PW, H] = L.pos[i];
    /* the page's edges on whole pixels of the canvas: pages that touch (a carousel) meet without a seam, also
       where a block goes on from one page to the next */
    const px = (v, o) => Math.round((v - o) * res) / res + o,
      x0 = px(ox, off[0]) - ox,
      y0 = px(oy, off[1]) - oy,
      x1 = px(ox + PW, off[0]) - ox,
      y1 = px(oy + H, off[1]) - oy;
    ctx.save();
    ctx.translate(ox, oy);
    ctx.beginPath();
    ctx.rect(x0, y0, x1 - x0, y1 - y0);
    ctx.clip();
    if (!SOLO) {
      ctx.fillStyle = PAL[pv(d, i).bg];
      ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    }
    if (rec) {
      rec.ox = ox;
      rec.oy = oy;
      REC = rec;
    }
    let o = 0;
    try {
      o = renderPage(ctx, d, i, p.blocks);
      over.push(o);
    } finally {
      REC = null;
    }
    ctx.restore();
    /* in the preview, what a page without overflow cuts off shows faded below it, so you see it is there */
    if (rec && o > 0.5 && !SOLO) {
      ctx.save();
      ctx.translate(ox, oy);
      ctx.beginPath();
      ctx.rect(-0.75, H + 0.75, PW + 1.5, o + FMT[fmtOf(d)].pad);
      ctx.clip();
      ctx.globalAlpha = 0.4;
      ctx.fillStyle = PAL[pv(d, i).bg]; /* the page colour, faded, so white text shows too */
      ctx.fillRect(-0.75, H, PW + 1.5, o + FMT[fmtOf(d)].pad);
      renderPage(ctx, d, i, p.blocks);
      ctx.restore();
    }
  });
  ctx.restore();
  return over;
}
