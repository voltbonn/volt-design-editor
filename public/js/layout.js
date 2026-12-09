/* ================= layout ================= */
let REC = null; /* records boxes (with their layer) and gaps, for guides and hover */
/* while a block is dragged in the preview: HIDE, blocks not drawn (they float above the canvas); SOLO, the only
   block drawn (for its floating picture), with SOLO_PATH the groups around it */
let HIDE = null,
  SOLO = null,
  SOLO_PATH = null,
  SOLO_IN = 0;
/* ONLY: draw nothing but these blocks (leaf) and the groups around them (path); for what reaches from a
   neighbouring page of a carousel into this one */
let ONLY = null,
  ONLY_IN = 0;
function drawItem(it, ...a) {
  if (HIDE && HIDE.has(it.id)) return;
  if (SOLO && !SOLO_IN && !SOLO_PATH.has(it.id)) return;
  if (ONLY && !ONLY_IN && !ONLY.path.has(it.id)) return;
  const enter = SOLO && it.id === SOLO,
    only = ONLY && !ONLY_IN && ONLY.leaf.has(it.id);
  if (enter) SOLO_IN++;
  if (only) ONLY_IN++;
  /* measuring what is behind the blocks (js/pages.js measureBehind): read it before the block is drawn */
  if (SAMPLE && a.length >= 2 && SAMPLE.ids.has(it.id)) sampleBehind(it.id, a[0], a[1], it.w, a[2] || it.h);
  try {
    it.draw(...a);
  } finally {
    if (enter) SOLO_IN--;
    if (only) ONLY_IN--;
  }
}
/* bar charts: a group with chart 'bar'. Its groups that are rows or columns are its bars */
const isChart = (n) => !!n && n.type === 'section' && n.chart === 'bar';
const isBarIn = (n, parent) => isChart(parent) && n.type === 'section' && (n.dir === 'row' || n.dir === 'column');
/* is the block inside a bar of a bar chart */
function inBar(nid) {
  let r = find(nid);
  while (r && r.parent) {
    const up = find(r.parent.id);
    if (up && isBarIn(r.parent, up.parent)) return true;
    r = up;
  }
  return false;
}
/* blocks that share the room of a row; a bar chart with a width of its own (dragged in the preview) doesn't */
const isFlex = (n) => (n.type === 'text' || n.type === 'claim' || n.type === 'section') && !(isChart(n) && +n.width);
const KIND_NAME = {
  text: 'Text',
  icon: 'Icon',
  image: 'Image',
  divider: 'Divider',
  claim: 'Claim',
  logo: 'Volt logo',
  qr: 'QR code',
};
/* the short names of the group types (badges in the layers list, hover in the preview) */
const DIR_NAME = Object.fromEntries(GROUP_TYPES.map((t) => [t[0], t[3]]));
const QRW = {}; /* id → the width of a QR code, as last laid out (for its menus: which logo fits) */
/* oy: how far below a row line of the page grid the block starts (for grid groups, which snap to the rows) */
function measure(ctx, n, W, d, al, pad = 0, oy = 0) {
  const it = measure0(ctx, n, W, d, al, pad, oy);
  it.id = n.id;
  it.name = isChart(n) ? 'Bar chart' : n.type === 'section' ? DIR_NAME[n.dir] || 'Column' : KIND_NAME[n.type];
  return it;
}
function measure0(ctx, n, W, d, al, pad, oy) {
  switch (n.type) {
    case 'text':
      return measureText(ctx, n, W, d, al);
    case 'icon': {
      const a = iconArt(n, d),
        w = iconW(n, W),
        h = (w * a.h) / a.w;
      return { w, h, draw: (x, y) => turned(ctx, n.rot, x + w / 2, y + h / 2, () => drawIcon(ctx, n, x, y, w, d)) };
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
      /* Tiny (80px), one column of the format, or as wide as there is room */
      const lw = +n.width || 920,
        c = logoArt(n.script, lw),
        w = lw >= 920 ? W : Math.min(lw >= 200 ? FMT[d.fmt]?.col || 200 : lw, W),
        h = (w * c.h) / c.w;
      return { w, h, draw: (x, y) => fillPaths(ctx, c.paths, x, y, w / c.w, colorOf(n, d)) };
    }
    case 'qr': {
      /* square, its width or as wide as there is room */
      const w = +n.width >= 920 ? W : Math.min(+n.width || 920, W);
      if (!n._part) QRW[n.id] = w;
      return { w, h: w, draw: (x, y) => drawQr(ctx, n, x, y, w, d) };
    }
    case 'section':
      if (isChart(n)) return measureChart(ctx, n, W, d, al);
      return n.dir === 'row'
        ? measureRow(ctx, n, W, d, al, oy)
        : n.dir === 'grid'
          ? measureGrid(ctx, n, W, d, al)
          : n.dir === 'free'
            ? measureFree(ctx, n, W, d, al)
            : measureCol(ctx, n.children, W, +n.gap || 80, d, n.align || al, pad, oy);
    case 'spacer':
      /* the room a block keeps in a row whose other blocks go on on the next page */
      return { w: Math.min(+n.width || 0, W), h: 0, draw() {} };
  }
  return { w: 0, h: 0, draw() {} };
}
/* the width of an icon: its size, at most the room there is. In a bar of a bar chart an icon too big for it
   takes the biggest size that fits (120px in a bar one column wide) */
let IN_BAR = 0;
function iconW(n, W) {
  const s = +n.size;
  if (s >= 920) return W;
  if (IN_BAR && s > W) {
    const fit = ICON_W.map(([v]) => v).filter((v) => v < 920 && v <= W);
    if (fit.length) return Math.max(...fit);
  }
  return Math.min(s, W);
}
/* draws something turned around its middle (an icon's rotation: only the drawing turns, not its room) */
function turned(ctx, deg, cx, cy, fn) {
  if (!+deg) return fn();
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((+deg * Math.PI) / 180);
  ctx.translate(-cx, -cy);
  try {
    fn();
  } finally {
    ctx.restore();
  }
}
const recKind = (it) => it.kind || (it.col || it.row ? 'group' : 'block');
/* a grid group starts on the next row line of the page grid */
const snapRow = (rel, oy) =>
  (oy + rel) % ROW_STEP < 0.5 ? rel : Math.ceil((oy + rel) / ROW_STEP - 1e-6) * ROW_STEP - oy;
const isGrid = (n) => n.type === 'section' && n.dir === 'grid';
/* grid groups and bar charts sit on the rows of the page grid */
const snapsRow = (n) => isGrid(n) || isChart(n);
const hasGrid = (kids) => kids.some((k) => snapsRow(k) || (k.children && hasGrid(k.children)));
function measureCol(ctx, kids, W, gap, d, al, pad = 0, oy = 0) {
  const tops = [],
    items = [];
  let h = pad;
  kids.forEach((k, i) => {
    if (i) h += gap;
    if (snapsRow(k)) h = snapRow(h, oy);
    const it = measure(ctx, k, W, d, al, 0, oy + h);
    tops.push(h);
    items.push(it);
    h += it.h;
  });
  h += pad;
  const place = (y) => items.map((it, i) => [it, y + tops[i]]);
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
        drawItem(it, ix, cy);
        if (REC) {
          REC.box(ix, cy, it.w, it.h, recKind(it), it.id, it.name);
          if (prev !== null) REC.gap(x, prev, W, cy - prev, 'v');
        }
        prev = cy + it.h;
      }
    },
  };
}
function measureRow(ctx, n, W, d, al, oy = 0) {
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
      ? measure(ctx, k, fw, d, 'left', person && k.type === 'section' && k.dir === 'column' ? 14 : 0, oy)
      : measure(ctx, k, isChart(k) ? Math.min(+k.width, W) : W, d, 'left', 0, oy),
  );
  const rtl = rowRtl(n);
  const solid = items.filter((i) => !i.stretch),
    h = Math.max(0, ...(solid.length ? solid : items).map((i) => i.h));
  const w = nf ? W : items.reduce((s, i) => s + i.w, 0) + gap * (items.length - 1);
  /* where the blocks sit in the row's height: top, middle or bottom */
  const va = n.va === 'middle' ? 0.5 : n.va === 'bottom' ? 1 : 0;
  return {
    w,
    h,
    row: true,
    items,
    draw(x, y) {
      let cx = x;
      (rtl ? [...items].reverse() : items).forEach((it, i) => {
        drawItem(it, cx, y + (it.stretch ? 0 : (h - it.h) * va), it.stretch ? h : undefined);
        if (REC) {
          REC.box(cx, y + (it.stretch ? 0 : (h - it.h) * va), it.w, it.stretch ? h : it.h, recKind(it), it.id, it.name);
          if (i < items.length - 1) REC.gap(cx + it.w, y, gap, h, 'h');
        }
        cx += it.w + gap;
      });
    },
  };
}
/* ================= grid groups =================
   The blocks of a grid group sit freely on the page grid: x and y in columns and rows from the top left of
   the group, w columns wide and h rows high (n.g = {x, y, w, h, va}). Images fill their columns and rows,
   everything else is as wide as its columns and as high as it needs (at least h rows) and sits at the top,
   in the middle or at the bottom of its rows (va). The group is as high as its blocks */
const ROW_H = 90,
  ROW_GAP = 20,
  ROW_STEP = ROW_H + ROW_GAP,
  COL_GAP = 40;
const GINFO = {}; /* id → the place of a block in its grid group, as last laid out (for the layers list) */
const spanW = (F, w) => w * F.col + (w - 1) * COL_GAP;
const spanH = (h) => h * ROW_STEP - ROW_GAP;
const rowsFor = (px) => Math.max(1, Math.ceil((px + ROW_GAP) / ROW_STEP - 1e-6));
const colsOf = (F, W) => Math.max(1, Math.floor((W + COL_GAP + 0.5) / (F.col + COL_GAP)));
const standing = (k) =>
  isChart(k) && k.dir !== 'column'; /* a bar chart with bars side by side: as high as you make it */
const fillsGrid = (k) => k.type === 'image' || standing(k);
/* a block in a grid: icons, images, dividers and QR codes are as wide as their columns */
const gridNode = (k) =>
  k.type === 'icon' ? { ...k, size: 920 } : k.type === 'divider' || k.type === 'qr' ? { ...k, width: 920 } : k;
/* the columns a block takes when it comes into a grid group: from its width (images, icons), else all */
function gridCols(F, k, C) {
  const px =
    k.type === 'icon' ? +k.size : k.type === 'image' || k.type === 'logo' || k.type === 'qr' ? +k.width || 920 : 920;
  if (px >= 920) return C;
  return Math.max(1, Math.min(C, Math.round((px + COL_GAP) / (F.col + COL_GAP))));
}
function gridRowsOfImage(F, k, w) {
  if (standing(k)) return Math.max(1, Math.round(+k.rows) || CHART.rowsDefault);
  const sw = spanW(F, w);
  return rowsFor(k.style === 'normal' ? (sw * 4) / 3 : sw);
}
/* a Volt logo right on a page that is a grid may also sit in one of the special places (spotBox) */
const smallGrid = (k) => k.type === 'icon' || k.type === 'logo';
/* where an icon or logo sits across its cells: left, center, right, or centred on the gap after them */
const smallX = (ha, sw, w) =>
  ha === 'center' ? (sw - w) / 2 : ha === 'right' ? sw - w : ha === 'gap' ? sw + COL_GAP / 2 - w / 2 : 0;
const logoW = (F, k) => (+k.width <= 80 ? 80 : F.col);
const onSpot = (n, k) => !!n.page && k.type === 'logo' && LOGO_SPOTS.includes(k.g?.spot);
function measureGrid(ctx, n, W, d, al) {
  const F = FMT[d.fmt],
    C = colsOf(F, W),
    kids = n.children,
    /* right on a page: the last row of the page grid reaches down to the bottom padding (where the page
       is not a whole number of rows high), so blocks at the bottom sit exactly there */
    PR = n.page ? pageRows(F) : 0,
    extra = n.page ? Math.max(0, F.h - 2 * F.pad - spanH(PR)) : 0;
  let rows = 0;
  const spots = [];
  const items = [];
  kids.forEach((k) => {
    if (onSpot(n, k)) {
      const w = logoW(F, k),
        it = measure(ctx, { ...k, width: w }, w, d, al),
        b = spotBox(F, k.g.spot, w, it.h);
      if (!k._part) GINFO[k.id] = { spot: k.g.spot, C };
      spots.push({ k, it, b });
      return;
    }
    let g = k.g;
    if (!g || !(g.w >= 1)) {
      /* a new block: below the others (on a full page: on the next page), as wide as its width (or the group) */
      const w = gridCols(F, k, C);
      g = k.g = { x: 0, y: rows, w, h: fillsGrid(k) ? gridRowsOfImage(F, k, w) : 1, va: 'top' };
    }
    /* cx / cy: exactly in the middle of the group across / down, off the grid lines (it may reach past them) */
    const cx = !!g.cx,
      cy = !!g.cy,
      w = Math.min(C, Math.max(1, Math.round(g.w))),
      x = cx ? 0 : Math.max(0, Math.min(C - w, Math.round(g.x) || 0)),
      y = cy ? 0 : Math.max(0, Math.round(g.y) || 0),
      sw = spanW(F, w);
    let it, R;
    if (fillsGrid(k)) {
      R = Math.max(1, Math.round(g.h) || 1);
      const sh = spanH(R);
      it = standing(k)
        ? measureChart(ctx, k, sw, d, al, sh)
        : { w: sw, h: sh, draw: (px, py) => drawImage(ctx, k, px, py, sw, sh) };
      it.id = k.id;
      it.name = standing(k) ? 'Bar chart' : KIND_NAME.image;
    } else if (smallGrid(k)) {
      /* icons and Volt logos keep their own size and sit in one of 3 × 3 places of their cells (or centred on
         the gap after them) */
      const nw = k.type === 'icon' ? iconW(k, sw) : Math.min(+k.width >= 920 || !+k.width ? sw : logoW(F, k), sw);
      it = measure(ctx, k.type === 'icon' ? { ...k, size: nw } : { ...k, width: nw }, nw, d, al);
      it.small = true;
      R = Math.max(Math.round(g.h) || 1, rowsFor(it.h));
    } else {
      it = measure(ctx, gridNode(k), sw, d, al);
      R = Math.max(Math.round(g.h) || 1, rowsFor(it.h));
      if (extra && y < PR && y + R > PR && it.h <= spanH(PR - y) + extra + 0.5) R = PR - y;
    }
    /* centred down a page: it never makes the page longer, it may reach into the padding instead */
    if (cy && PR) R = Math.min(R, PR);
    const ex = !cy && extra && y + R === PR ? extra : 0,
      room = spanH(R) + ex - it.h,
      va = ['middle', 'bottom', 'gap'].includes(g.va) || (g.va === 'edge' && n.page && !y) ? g.va : 'top';
    let dy = fillsGrid(k)
      ? 0
      : va === 'middle'
        ? room / 2
        : va === 'bottom'
          ? room
          : va === 'gap'
            ? spanH(R) + ROW_GAP / 2 - it.h / 2
            : va === 'edge'
              ? -F.pad /* a wide Volt logo right at the top edge of the page */
              : 0;
    const hx = cx ? (W - (it.small ? it.w : sw)) / 2 : !it.small ? 0 : smallX(g.ha, sw, it.w);
    /* a group with a grid group in it stays on the row lines */
    if (!cy && dy && k.children && hasGrid(k.children))
      dy = (va === 'middle' ? Math.round : Math.floor)(dy / ROW_STEP + 1e-6) * ROW_STEP;
    rows = Math.max(rows, y + R);
    if (!k._part || k._head) GINFO[k.id] = { x, y, w, h: R, va, C, cx, cy };
    items.push({ k, it, x, y, w, R, ex, dy, hx, va, cx, cy, need: fillsGrid(k) ? 1 : rowsFor(it.h) });
  });
  const h = rows ? spanH(rows) : 0;
  /* the blocks centred down the group: in the middle of the page's content (right on a page) or of the group */
  const GH = PR ? F.h - 2 * F.pad : h;
  for (const g of items) {
    g.GH = GH;
    if (g.cy) g.dy = (GH - (fillsGrid(g.k) ? spanH(g.R) : g.it.h)) / 2;
  }
  /* where the content is (not the logo): for the overlay of a photo */
  const body = items.filter((g) => g.k.type !== 'logo');
  const ext = body.length
    ? [
        Math.min(...body.map((g) => g.y * ROW_STEP + g.dy)),
        Math.max(...body.map((g) => g.y * ROW_STEP + g.dy + (fillsGrid(g.k) ? spanH(g.R) : g.it.h))),
      ]
    : null;
  /* the top of the content that sits low (in the middle or at the bottom of its rows), if there is some */
  const lows = body.filter((g) => !fillsGrid(g.k) && (g.va !== 'top' || g.cy));
  const lowTop = lows.length ? Math.min(...lows.map((g) => g.y * ROW_STEP + g.dy)) : null;
  return {
    w: W,
    h,
    col: true,
    grid: true,
    cells: items,
    ext,
    lowTop,
    draw(x, y) {
      for (const g of items) {
        const px = x + g.x * (F.col + COL_GAP),
          py = y + g.y * ROW_STEP;
        drawItem(g.it, px + g.hx, py + (fillsGrid(g.k) && !g.cy ? 0 : g.dy));
        if (REC && g.it.small) {
          /* an icon or logo: its outline as big as it really is */
          REC.box(px + g.hx, py + g.dy, g.it.w, g.it.h, recKind(g.it), g.k.id, g.it.name);
          if (!g.k._part)
            REC.gkid(g.k.id, n.id, x, y, C, F.col, px, py + g.dy, {
              ...g,
              spot: { x: px + g.hx - x, y: py + g.dy - y, w: g.it.w, h: g.it.h },
              cell: true,
            });
        } else if (REC) {
          REC.box(
            px + g.hx,
            py + (g.cy ? g.dy : 0),
            spanW(F, g.w),
            g.cy ? (fillsGrid(g.k) ? spanH(g.R) : g.it.h) : spanH(g.R) + g.ex,
            recKind(g.it),
            g.k.id,
            g.it.name,
          );
          /* (a group that goes on on another page is moved and sized by its first part) */
          if (!g.k._part || g.k._head) REC.gkid(g.k.id, n.id, x, y, C, F.col, px, py + g.dy, g);
        }
      }
      for (const s of spots) {
        drawItem(s.it, x + s.b.x, y + s.b.y);
        if (REC) {
          REC.box(x + s.b.x, y + s.b.y, s.b.w, s.b.h, 'block', s.k.id, s.it.name);
          if (!s.k._part) REC.gkid(s.k.id, n.id, x, y, C, F.col, x + s.b.x, y + s.b.y, { spot: s.b, k: s.k, it: s.it });
        }
      }
    },
  };
}
/* ================= free groups =================
   The blocks of a free group sit anywhere, to the pixel: n.fr = {x, y, w, h} in px from the top left of the
   group (they move with it). Images fill w × h, icons are w wide (their height follows), everything else is
   w wide and as high as it needs. Blocks may reach above or beside the group (to lie over other blocks).
   The group is as high as its blocks reach below its top */
const FINFO = {}; /* id → the box of a block in its free group, as last laid out (for the layers list) */
const placesKids = (n) => !!n && n.type === 'section' && (n.dir === 'grid' || n.dir === 'free' || isChart(n));
function freeStart(k, W, y) {
  const w =
      k.type === 'icon'
        ? iconW(k, W)
        : k.type === 'image' || k.type === 'qr'
          ? Math.min(+k.width >= 920 ? W : +k.width, W)
          : W,
    fr = { x: 0, y: Math.round(y), w: Math.round(w) };
  if (k.type === 'image') fr.h = Math.round(k.style === 'normal' ? (w * 4) / 3 : w);
  if (standing(k)) fr.h = spanH(+k.rows || CHART.rowsDefault);
  return fr;
}
function measureFree(ctx, n, W, d, al) {
  let bottom = 0;
  const items = n.children.map((k) => {
    if (!k.fr || !(k.fr.w > 0)) k.fr = freeStart(k, W, bottom);
    const f = k.fr,
      w = Math.max(10, +f.w),
      x = Math.round(+f.x || 0),
      y = Math.round(+f.y || 0);
    let it;
    if (k.type === 'image') {
      const h = Math.max(10, +f.h || w);
      it = { w, h, draw: (px, py) => drawImage(ctx, k, px, py, w, h) };
      it.id = k.id;
      it.name = KIND_NAME.image;
    } else if (standing(k)) {
      it = measureChart(ctx, k, w, d, al, Math.max(20, +f.h || spanH(+k.rows || CHART.rowsDefault)));
      it.id = k.id;
      it.name = 'Bar chart';
    } else it = measure(ctx, gridNode(k), w, d, al);
    bottom = Math.max(bottom, y + it.h);
    FINFO[k.id] = { x, y, w: Math.round(it.w), h: Math.round(it.h) };
    return { k, it, x, y };
  });
  return {
    w: W,
    h: Math.max(0, bottom),
    col: true,
    free: true,
    draw(x, y) {
      for (const g of items) {
        drawItem(g.it, x + g.x, y + g.y);
        if (REC) {
          REC.box(x + g.x, y + g.y, g.it.w, g.it.h, recKind(g.it), g.k.id, g.it.name);
          REC.fkid(g.k.id, n.id, x, y, g);
        }
      }
    },
  };
}
/* ================= bar charts =================
   Bars side by side (dir 'row'): all as wide as each other with the 40px gap of the columns between them, the
   chart rows rows of the page grid high (or H0 px in a grid or free group), every bar as high as its value in
   percent of it, all standing on the bottom. Bars below each other (dir 'column'): 20px apart like the rows of the
   grid, each as many rows high as its blocks need and as wide as its value in percent of the chart. In a bar its blocks
   have 40px padding and 20px between them. Other groups (free, grid) lie over the whole chart */
/* the value of a bar: percent, 0 to 100. The highest bar fills the chart, the others are as big as their value
   is next to it (so 31 next to 62 is half as high) */
const barPct = (b) => Math.max(0, Math.min(100, +b.value || 0));
function measureChart(ctx, n, W, d, al, H0) {
  const bars = n.children.filter((k) => isBarIn(k, n)),
    layers = n.children.filter((k) => !isBarIn(k, n)),
    vmax = Math.max(0, ...bars.map(barPct)) || 1,
    vals = bars.map((b) => barPct(b) / vmax),
    P = CHART.pad,
    side = n.dir !== 'column';
  const inner = (bar, w) => {
    IN_BAR++;
    try {
      const v = barView(bar, d);
      return bar.dir === 'row'
        ? measureRow(ctx, bar, w, v, 'left')
        : measureCol(ctx, bar.children, w, CHART.gap, v, 'left');
    } finally {
      IN_BAR--;
    }
  };
  const place = [];
  let H = 0;
  if (side) {
    H = H0 != null ? H0 : spanH(Math.max(1, Math.round(+n.rows) || CHART.rowsDefault));
    const bw = bars.length ? (W - COL_GAP * (bars.length - 1)) / bars.length : W;
    bars.forEach((bar, i) => {
      const bh = H * vals[i];
      place.push({ bar, c: inner(bar, Math.max(20, bw - 2 * P)), x: i * (bw + COL_GAP), y: H - bh, w: bw, h: bh });
    });
  } else {
    bars.forEach((bar, i) => {
      const bw = W * vals[i],
        c = inner(bar, Math.max(120, bw - 2 * P)),
        h = spanH(rowsFor(c.h + 2 * P));
      if (i) H += ROW_GAP;
      place.push({ bar, c, x: 0, y: H, w: bw, h });
      H += h;
    });
  }
  const lay = layers.map((k) => measure(ctx, k, W, d, al));
  return {
    w: W,
    h: H,
    col: true,
    chart: true,
    draw(x, y) {
      for (const b of place) {
        const bx = x + b.x,
          by = y + b.y,
          it = {
            id: b.bar.id,
            draw: () => {
              if (b.w > 0 && b.h > 0) {
                ctx.fillStyle = barView(b.bar, d).fill;
                ctx.fillRect(bx, by, b.w, b.h);
              }
              b.c.draw(bx + P, by + P);
            },
          };
        drawItem(it);
        if (REC) REC.box(bx, by, b.w, b.h, 'group', b.bar.id, 'Bar');
      }
      for (const it of lay) {
        drawItem(it, x, y);
        if (REC) REC.box(x, y, it.w, it.h, recKind(it), it.id, it.name);
      }
    },
  };
}
/* a group becomes free: its blocks keep the places they had */
function freeFromLayout(n, gb0 = null) {
  const box = (id) => VIEW.rec && VIEW.rec.boxes.find((b) => b[5] === id),
    gb = gb0 || box(n.id);
  if (!gb) return;
  for (const c of n.children) {
    const cb = box(c.id);
    if (!cb) continue;
    c.fr = { x: Math.round(cb[0] - gb[0]), y: Math.round(cb[1] - gb[1]), w: Math.round(cb[2]) };
    if (c.type === 'image' || standing(c)) c.fr.h = Math.round(cb[3]);
  }
}
/* a row becomes a grid: its blocks side by side in the first rows (texts share the columns that are left) */
function gridFromRow(n) {
  const F = FMT[D.fmt],
    C = F.cols,
    kids = n.children.filter((k) => !k.g),
    fixed = kids.filter((k) => !isFlex(k)).reduce((s, k) => s + gridCols(F, k, C), 0),
    nf = kids.filter(isFlex).length,
    fw = Math.max(1, Math.floor((C - fixed) / (nf || 1)));
  let x = 0,
    y = 0,
    lh = 1;
  for (const k of kids) {
    const w = Math.min(C, isFlex(k) ? fw : gridCols(F, k, C)),
      h = fillsGrid(k) ? gridRowsOfImage(F, k, w) : 1;
    if (x + w > C) {
      x = 0;
      y += lh;
      lh = 1;
    }
    k.g = { x, y, w, h, va: 'top' };
    lh = Math.max(lh, h);
    x += w;
  }
}
/* a row reads right to left when its first text does */
function rowRtl(n) {
  const first = (t) =>
    t.type === 'text' ? t : t.type === 'section' ? (t.children || []).map(first).find(Boolean) : null;
  const f = (n.children || []).map(first).find(Boolean);
  return !!f && isRtlNode(f);
}
/* a page is a group (its settings: GROUP): the page grid, a column or row flow, or free. It sits in the content
   area of the page (inside the margins and the top and bottom padding) */
function pageSec(p, blocks, id = null) {
  return { id, type: 'section', page: true, ...groupOf(p, GROUP.page), children: blocks };
}
function placeRoot(ctx, v) {
  const F = FMT[v.fmt],
    S = v.root,
    /* (only a column flow passes on where its blocks sit) */
    it = measure(ctx, S, F.cw, v, S.dir === 'column' ? S.align || 'left' : 'left', 0, 0);
  return { parts: [[it, F.pad]], h: it.h, it };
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
