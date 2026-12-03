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
    ctx.save();
    ctx.translate(ox, oy);
    ctx.beginPath();
    ctx.rect(-0.75, -0.75, PW + 1.5, H + 1.5);
    ctx.clip(); /* a hair of overlap: no seam between pages */
    if (!SOLO) {
      ctx.fillStyle = PAL[pv(d, i).bg];
      ctx.fillRect(-0.75, -0.75, PW + 1.5, H + 1.5);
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
