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
    bg: p.bg,
    photo: p.photo,
    photoSrc: p.photoSrc,
    root: pageSec(p, blocks, 'page:' + i),
    page: i,
    _doc: d /* what is behind its blocks was measured for this design (js/colors.js BEHIND) */,
  };
}
const MCTX = document.createElement('canvas').getContext('2d');
/* ================= overflow =================
   A page that is full goes on on automatic pages with the same settings (unless its overflow is off). Only what
   may overflow is cut where the page ends: the page itself, and groups and texts with their own overflow on
   (n.overflow), at any depth: a column between its blocks, a row in every block that is too high (the others
   keep their room on the next page, so a text next to a photo goes on in the same place), a grid between its
   rows, a text between its lines. Everything else moves to the next page as a whole (or, at the top of a page,
   runs over its bottom). Images, icons, bar charts and free groups are never cut.
   A part of a group is a copy of it with the blocks of that page ({...group, children, _part}), a part of a text
   a copy with the lines of that page ({...text, _lines: [from, to]}): the same id, so clicking it in the preview
   finds it. Every block that is not a group is on exactly one page, unless it is a text that overflows */
const splittable = (n) =>
  !!n &&
  n.overflow === true &&
  n.type === 'section' &&
  !isChart(n) &&
  n.dir !== 'free' &&
  !!n.children &&
  n.children.length > 0;
const textSplits = (n) => !!n && n.overflow === true && n.type === 'text';
const partOf = (n, children, extra = {}) => ({ ...n, ...extra, children, _part: true });
const spacer = (w) => ({ id: null, type: 'spacer', width: w });
/* n split so that its first part is at most room high: {head, tail} (head null: nothing of it fits). With forced,
   something always stays (the top of a page): a block too tall for a whole page runs over its bottom */
function splitNode(ctx, n, W, d, al, room, oy, forced) {
  const it = measure(ctx, n, W, d, al, 0, oy);
  if (it.h <= room + 0.5) return { head: n, tail: null };
  if (textSplits(n) && it.lines) return splitText(n, it, room, forced);
  if (!splittable(n)) return forced ? { head: n, tail: null } : { head: null, tail: n };
  if (n.dir === 'grid') return splitGrid(ctx, n, W, d, al, room, oy, forced, it);
  if (n.dir === 'row') return splitRow(ctx, n, W, d, al, room, oy, forced, it);
  return splitCol(ctx, n, W, d, al, room, oy, forced);
}
/* a text between its lines: the lines that fit stay, the others go on on the next page */
function splitText(n, it, room, forced) {
  const [a, b] = it.range;
  let j = a;
  while (j < b && it.lines[j].base - it.off <= room + 0.5) j++;
  if (j === a) return forced ? { head: n, tail: null } : { head: null, tail: n };
  if (j >= b) return { head: n, tail: null };
  return { head: { ...n, _lines: [a, j] }, tail: { ...n, _lines: [j, b], _part: true } };
}
function splitCol(ctx, n, W, d, al, room, oy, forced) {
  const a = n.align || al,
    gap = +n.gap || 80,
    kids = n.children,
    head = [];
  let h = 0;
  for (let i = 0; i < kids.length; i++) {
    const k = kids[i];
    let top = head.length ? h + gap : 0;
    if (snapsRow(k)) top = snapRow(top, oy);
    const kh = measure(ctx, k, W, d, a, 0, oy + top).h;
    if (top + kh <= room + 0.5) {
      head.push(k);
      h = top + kh;
      continue;
    }
    const r = splitNode(ctx, k, W, d, a, room - top, oy + top, forced && !head.length);
    if (r.head) head.push(r.head);
    const tail = [r.tail, ...kids.slice(i + 1)].filter(Boolean);
    if (!head.length) return { head: null, tail: n };
    if (!tail.length) return { head: partOf(n, head), tail: null };
    return { head: partOf(n, head), tail: partOf(n, tail) };
  }
  return { head: n, tail: null };
}
function splitRow(ctx, n, W, d, al, room, oy, forced, it) {
  const head = [],
    tail = [];
  let goes = false;
  for (let i = 0; i < n.children.length; i++) {
    const k = n.children[i],
      m = it.items[i];
    if (m.h <= room + 0.5) {
      head.push(k);
      tail.push(spacer(m.w));
      continue;
    }
    const r = splitNode(ctx, k, m.w, d, 'left', room, oy, forced);
    if (!r.head) return forced ? { head: n, tail: null } : { head: null, tail: n };
    head.push(r.head);
    if (r.tail) goes = true;
    tail.push(r.tail || spacer(m.w));
  }
  if (!goes) return { head: n, tail: null };
  return { head: partOf(n, head), tail: partOf(n, tail) };
}
function splitGrid(ctx, n, W, d, al, room, oy, forced, it) {
  const F = FMT[d.fmt],
    R0 = Math.floor((room + ROW_GAP) / ROW_STEP + 1e-6),
    /* the Volt logo of a page (right on its grid, in a special place or a cell that fits) is on its automatic pages
       too, in the same place, as the page logo always was */
    pageLogo = (k, c) => n.page && k.type === 'logo' && (!c || c.y + c.R <= R0),
    head = n.children.filter((k) => onSpot(n, k)),
    tail = head.map((k) => ({ ...k, _part: true }));
  let real = 0; /* blocks on this page (not the logo) */
  if (R0 < 1 && !forced) return { head: null, tail: n };
  for (const c of it.cells) {
    const k = c.k,
      g = k.g || {},
      gh = Math.max(1, Math.round(g.h) || 1);
    if (pageLogo(k, c)) {
      head.push(k);
      tail.push({ ...k, _part: true });
    } else if (c.y + c.R <= R0) {
      head.push(k);
      real++;
    } else if (c.y >= R0) tail.push({ ...k, g: { ...g, y: c.y - R0 }, _part: true });
    else {
      /* it reaches over the end of the page: cut it there, if it is a group */
      const r =
        splittable(k) && !fillsGrid(k)
          ? splitNode(
              ctx,
              k,
              spanW(F, c.w),
              d,
              al,
              spanH(R0 - c.y) + (n.page ? Math.max(0, room - spanH(R0)) : 0),
              0,
              forced && !real,
            )
          : null;
      if (r && r.head && r.tail) {
        real++;
        head.push({ ...r.head, g: { ...g, h: R0 - c.y }, _part: true, _head: !k._part });
        tail.push({ ...r.tail, g: { ...g, y: 0, h: c.y + gh >= R0 ? Math.min(gh, R0) : 1 }, _part: true });
      } else if ((r && r.head) || (forced && !real)) {
        head.push(k);
        real++;
      } else tail.push({ ...k, g: { ...g, y: 0 }, _part: true });
    }
  }
  if (!tail.some((k) => !pageLogo(k))) return { head: n, tail: null };
  if (!real && !forced) return { head: null, tail: n };
  return { head: partOf(n, head), tail: partOf(n, tail) };
}
/* the first block of a part (what an automatic page is known by) */
function firstLeaf(n) {
  if (!splittable(n)) return n.id;
  for (const c of n.children) {
    const f = c.id ? firstLeaf(c) : null;
    if (f) return f;
  }
  return n.id;
}
/* the pages as they are shown: every page (from page break to page break), and when a page is full
   and may overflow, automatic pages after it that continue it with the same settings.
   Result: pages [{blocks, set (index in d.pages), auto, start: {kind: first|break|auto, id}}];
   pageOf: every block and group → the (first) page it is on */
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
  /* the blocks with the values of their variables, repeating groups as their copies (js/variables.js) */
  if (hasAnyVars(d)) segs.forEach((s, k) => (segs[k] = resolveBlocks(s, pageScope(d, k), d)));
  const sets = [];
  const v = { fmt: fmtOf(d), bg: 'purple', root: { children: [] } }; /* measuring only needs the format */
  segs.forEach((blocks, k) => {
    const start = k ? { kind: 'break', id: heads[k] } : { kind: 'first' },
      S = { ...pageSec(d.pages[k], blocks, 'seg:' + k), overflow: true }; /* (the page itself may overflow) */
    if (d.pages[k].overflow === false) {
      out.push({ blocks, set: k, auto: false, start });
      sets.push(k);
      return;
    }
    let rest = S,
      st = start,
      guard = 0;
    while (rest) {
      const r =
        guard++ > 300
          ? { head: rest, tail: null }
          : splitNode(MCTX, rest, F.cw, v, S.dir === 'column' ? S.align : 'left', avail, 0, true);
      out.push({ blocks: (r.head || rest).children, set: k, auto: st.kind === 'auto', start: st });
      sets.push(k);
      rest = r.head ? r.tail : null;
      if (rest) st = { kind: 'auto', id: firstLeaf(rest) };
    }
  });
  SETS.set(d, sets);
  const pageOf = {};
  const mark = (n, i) => {
    if (n.id && pageOf[n.id] == null) pageOf[n.id] = i;
    (n.children || []).forEach((c) => mark(c, i));
  };
  out.forEach((p, i) => p.blocks.forEach((b) => mark(b, i)));
  return { pages: out, pageOf, content: out.length };
}
let LAST = null;
/* the settings of the page a block of the top level is on */
const pageOfBlock = (id) => D.pages[setOf(D, (LAST && LAST.pageOf[id]) ?? 0)];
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
/* the background of a page: its colour. A transparent page has none: PNG, SVG and PDF stay see-through, a JPG
   (ctx.opaque) gets white, and the editor shows a checkerboard (on its own canvases, not in an export: ctx.export) */
let CHECKER = null;
function fillBg(ctx, bg, x, y, w, h) {
  if (bg !== 'transparent' || ctx.opaque) {
    ctx.fillStyle = PAL[bg] || PAL.white;
    ctx.fillRect(x, y, w, h);
    return;
  }
  if (ctx.export || ctx.isPdf || typeof ctx.createPattern !== 'function' || !(ctx instanceof CanvasRenderingContext2D))
    return;
  if (!CHECKER) {
    /* squares of 30px of the design */
    CHECKER = document.createElement('canvas');
    CHECKER.width = CHECKER.height = 60;
    const g = CHECKER.getContext('2d');
    g.fillStyle = PAL.white;
    g.fillRect(0, 0, 60, 60);
    g.fillStyle = clr('checker');
    g.fillRect(0, 0, 30, 30);
    g.fillRect(30, 30, 30, 30);
  }
  ctx.fillStyle = ctx.createPattern(CHECKER, 'repeat');
  ctx.fillRect(x, y, w, h);
}
/* ================= what is behind the blocks =================
   Every page drawn small, once, into a canvas of its own: just before a text, icon, divider, claim, logo or QR code
   is drawn (js/layout.js drawItem), the pixels where it goes are read. They show everything behind it (the page,
   a photo, images, bars) and nothing above it. The colours then follow what is really there (js/colors.js) */
let SAMPLE = null;
const MEAS = { c: null, lin: null };
function measureBehind(d, P) {
  const ids = new Set(),
    walk = (n) => {
      if (checksContrast(n)) ids.add(n.id);
      (n.children || []).forEach(walk);
    };
  d.root.children.forEach(walk);
  const map = {};
  if (ids.size) {
    if (!MEAS.c) {
      MEAS.c = document.createElement('canvas');
      MEAS.g = MEAS.c.getContext('2d', { willReadFrequently: true });
      MEAS.lin = Float32Array.from({ length: 256 }, (_, x) =>
        x / 255 <= 0.03928 ? x / 255 / 12.92 : ((x / 255 + 0.055) / 1.055) ** 2.4,
      );
    }
    const g = MEAS.g,
      keep = [HIDE, SOLO, SOLO_PATH, ONLY, REC, PH];
    HIDE = SOLO = SOLO_PATH = ONLY = REC = null;
    PH = false;
    g.export = true;
    SAMPLE = { g, ids, acc: {} };
    try {
      P.pages.forEach((p, i) => {
        const F = FMT[fmtOf(d, i)],
          s = Math.min(0.25, 360 / Math.max(F.w, F.h));
        MEAS.c.width = Math.ceil(F.w * s);
        MEAS.c.height = Math.ceil(F.h * s);
        g.setTransform(s, 0, 0, s, 0, 0);
        renderPage(g, d, i, p.blocks);
      });
    } finally {
      [HIDE, SOLO, SOLO_PATH, ONLY, REC, PH] = keep;
    }
    for (const [id, a] of Object.entries(SAMPLE.acc)) map[id] = behindFrom(a);
    SAMPLE = null;
  }
  const sig = JSON.stringify(
    Object.entries(map).map(([k, b]) => [k, b && [b.lo.toFixed(3), b.hi.toFixed(3), b.near, b.flat, b.light]]),
  );
  BEHIND.set(d, map);
  return sig;
}
/* the pixels where a block goes, before it is drawn (several pieces of the same block, e.g. a text on two pages or
   repeated blocks, add up) */
function sampleBehind(id, x, y, w, h) {
  const g = SAMPLE.g,
    m = g.getTransform(),
    xs = [m.a * x + m.c * y + m.e, m.a * (x + w) + m.c * (y + h) + m.e],
    ys = [m.b * x + m.d * y + m.f, m.b * (x + w) + m.d * (y + h) + m.f],
    x0 = Math.max(0, Math.floor(Math.min(...xs))),
    y0 = Math.max(0, Math.floor(Math.min(...ys))),
    x1 = Math.min(g.canvas.width, Math.ceil(Math.max(...xs))),
    y1 = Math.min(g.canvas.height, Math.ceil(Math.max(...ys)));
  if (x1 <= x0 || y1 <= y0) return;
  const px = g.getImageData(x0, y0, x1 - x0, y1 - y0).data,
    L = MEAS.lin,
    a = (SAMPLE.acc[id] ||= { lums: [], r: 0, g: 0, b: 0, n: 0, all: 0 });
  for (let k = 0; k < px.length; k += 4) {
    a.all++;
    if (px[k + 3] < 128) continue;
    a.lums.push(0.2126 * L[px[k]] + 0.7152 * L[px[k + 1]] + 0.0722 * L[px[k + 2]]);
    a.r += px[k];
    a.g += px[k + 1];
    a.b += px[k + 2];
    a.n++;
  }
}
/* lo and hi: the 10th and 90th percentile (a few pixels of a photo don't decide); null: (almost) nothing behind */
function behindFrom(a) {
  if (a.n < Math.max(1, a.all * 0.1)) return null;
  const l = Float32Array.from(a.lums).sort(),
    lo = l[Math.floor((l.length - 1) * 0.1)],
    hi = l[Math.ceil((l.length - 1) * 0.9)],
    mid = l[Math.floor((l.length - 1) / 2)],
    near = nearestColor([a.r / a.n, a.g / a.n, a.b / a.n]);
  return {
    lo,
    hi,
    mid,
    near,
    /* one colour: the light and the dark part hardly differ */
    flat: lumRatio(lo, hi) < 1.15,
    light: isLight(mid),
  };
}
function renderPage(ctx, d, i, blocks) {
  const v = pv(d, i, blocks),
    F = FMT[v.fmt],
    H = F.h,
    avail = H - 2 * F.pad;
  /* the print PDF has a bleed: the background and the photo run into it */
  const b = ctx.bleed || 0;
  if (!SOLO) fillBg(ctx, v.bg, -b, -b, F.w + 2 * b, H + 2 * b);
  const R = placeRoot(ctx, v);
  if (v.photo && !SOLO) {
    const im = img(v.photoSrc) || img(PATHS.examplePhoto);
    if (im) cover(ctx, im, -b, -b, F.w + 2 * b, H + 2 * b);
    /* the overlay is darkest behind the content: below it when the content is low on the page, else above it */
    const ext = R.it.grid ? R.it.ext : blocks.length ? [0, R.h] : null;
    if (ext) {
      if (R.it.grid && R.it.lowTop != null) overlay(ctx, R.it.lowTop, H, true, F.w);
      else overlay(ctx, 0, F.pad + ext[1] + F.pad, false, F.w);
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
  return blocks.length ? R.h - avail : 0;
}
/* a carousel (Insta posts side by side): a block of a free group that reaches over the edge of its page goes on
   on the next page, exactly where it would be if the pages were one picture. Page i draws those parts of its
   neighbours too (only the blocks that reach into it, clipped to the page and its bleed), so every export shows it */
const joinsPages = (d) => fmtOf(d) === 'post';
const P_anyFree = (d) => d.pages.some((p) => p.dir === 'free') || hasFree(d.root.children);
const hasFree = (kids) =>
  kids.some((k) => (k.type === 'section' && k.dir === 'free') || (k.children && hasFree(k.children)));
/* (a page whose own layout is free counts too: a page is a group) */
const freePage = (d, j, kids) => d.pages[setOf(d, j)]?.dir === 'free' || hasFree(kids);
function fromNeighbours(ctx, d, i, F) {
  if (!joinsPages(d) || !P_anyFree(d)) return;
  const P = d === D && LAST ? LAST : paginate(d);
  if (!P.pages[i]) return;
  const b = ctx.bleed || 0;
  for (const j of [i - 1, i + 1]) {
    const pg = P.pages[j];
    if (!pg || !freePage(d, j, pg.blocks)) continue;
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
    const path = new Set([...leaf, v.root.id]),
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
/* ---- where overflow would help: a page whose content runs past its bottom gets a hint at the best place to turn
   overflow on (the page itself when it is a column and may not overflow, else the outermost column group that the
   blocks running past the bottom are in, else such a text). Result: [{page: set index, key: 'p<k>' or a block id}] */
function overflowHints(d, P, rec, over) {
  const out = [],
    F = FMT[fmtOf(d)],
    L = worldLayout(d, P.pages.length, PAGE_GAP),
    seen = new Set();
  const chain = (id) => {
    const c = [];
    let r = find(id);
    while (r && r.node && r.node !== d.root) {
      c.unshift(r.node);
      r = r.parent && r.parent !== d.root ? find(r.parent.id) : null;
    }
    return c;
  };
  P.pages.forEach((p, i) => {
    const k = p.set,
      pg = d.pages[k];
    if (!(over[i] > 0.5) || seen.has(k)) return;
    let key = null;
    if (pg.overflow === false && pg.dir === 'column') key = 'p' + k;
    else if (rec) {
      const [ox, oy, PW, H] = L.pos[i],
        bottom = oy + H - F.pad,
        ids = [
          ...new Set(
            rec.boxes
              .filter(
                (b) =>
                  b[5] &&
                  b[0] >= ox - 1 &&
                  b[0] < ox + PW &&
                  b[1] >= oy - 1 &&
                  b[1] < bottom &&
                  b[1] + b[3] > bottom + 0.5,
              )
              .map((b) => b[5]),
          ),
        ],
        chains = ids
          .map(chain)
          .filter((c) => c.length)
          .sort((a, b) => a.length - b.length);
      for (const c of chains) {
        const g = c.find(
          (n) => n.type === 'section' && (n.dir === 'column' || isRepeat(n)) && !isChart(n) && n.overflow !== true,
        );
        const t = c[c.length - 1];
        key = g ? g.id : t.type === 'text' && t.overflow !== true ? t.id : null;
        if (key) break;
      }
      if (!key && pg.overflow === false) key = 'p' + k;
    }
    if (key) {
      seen.add(k);
      out.push({ page: k, key });
    }
  });
  return out;
}
/* one page into a canvas (thumbnails, single page export) */
function renderPost(ctx, d, s = 1, i = 0) {
  const P = paginate(d);
  measureBehind(d, P);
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
    if (!SOLO) fillBg(ctx, pv(d, i).bg, x0, y0, x1 - x0, y1 - y0);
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
    /* in the preview, what a page without overflow cuts off shows below it, striped in Red Neon (the colour of
       the page's guides), so you see it is there and not on the page (no see-through colours) */
    if (rec && o > 0.5 && !SOLO) {
      ctx.save();
      ctx.translate(ox, oy);
      ctx.beginPath();
      ctx.rect(-0.75, H + 0.75, PW + 1.5, o + FMT[fmtOf(d)].pad);
      ctx.clip();
      /* the page colour, so white text shows too */
      fillBg(ctx, pv(d, i).bg, -0.75, H, PW + 1.5, o + FMT[fmtOf(d)].pad);
      renderPage(ctx, d, i, p.blocks);
      hatch(ctx, -0.75, H + 0.75, PW + 1.5, o + FMT[fmtOf(d)].pad, clr('neon-green'), 10, 30);
      ctx.restore();
    }
  });
  ctx.restore();
  return over;
}
