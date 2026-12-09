/* ================= the canvas on screen: zoom, pan, guides, hover ================= */
const cv = document.getElementById('cv'),
  cx = cv.getContext('2d'),
  ov = document.getElementById('ov'),
  ox = ov.getContext('2d');
const viewEl = document.getElementById('view'),
  stage = document.getElementById('stage'),
  hov = document.getElementById('hov');
const VIEW = { z: 0.5, tx: 0, ty: 0, res: 1, W: 1080, H: 1440, ready: false };
let TREE_SIG = '';
const sigOf = (P) =>
  P.pages.map((p) => p.blocks.map((b) => b.id).join(',')).join('|') + '#' + (P.hints || []).map((h) => h.key).join(',');
/* ---- the selected block (clicked or tapped): its outline stays, so you see what you picked also without a mouse.
   Small handles on its sides show where it can be resized (blocks of grid and free groups) ---- */
let SEL = null;
const selEl = document.createElement('div');
selEl.className = 'sel';
selEl.innerHTML = '<i class="hl"></i><i class="hr"></i><i class="ht"></i><i class="hb"></i>';
hov.after(selEl);
/* the sides a block can be resized by: l, r, t, b */
function edgesOf(id) {
  const rec = VIEW.rec;
  if (!rec) return '';
  const gk = rec.gkids.find((k) => k.id === id);
  if (gk) return gk.b ? '' : gk.head ? 'lr' : 'lrtb';
  const f = (rec.fkids || []).find((k) => k.id === id);
  if (f) return f.type === 'image' || f.type === 'icon' || f.type === 'qr' || f.type === 'chart' ? 'lrtb' : 'lr';
  return chartEdges(id);
}
/* a bar chart in a column, a row or right on a page: on a page and in a column its height changes (in rows of
   the page grid; not when the bars lie below each other, then their blocks make the height), in a row its width
   (in columns). Grid and free groups size their blocks themselves */
function chartEdges(id) {
  const r = find(id);
  if (!r || !isChart(r.node)) return '';
  const p = r.parent;
  if (p && (p.dir === 'grid' || p.dir === 'free' || isChart(p))) return '';
  if (p && p.dir === 'row') return 'r';
  return standing(r.node) ? 'b' : '';
}
function select(id) {
  SEL = id && !String(id).startsWith('page:') ? id : null;
  placeSel();
}
function placeSel() {
  if (typeof placePres === 'function') placePres();
  const b = SEL && VIEW.rec && !(typeof RD !== 'undefined' && RD) && VIEW.rec.boxes.find((q) => q[5] === SEL);
  if (!b) {
    selEl.style.display = 'none';
    return;
  }
  const [x, y, w, h] = b;
  selEl.style.cssText = `display:block;left:${VIEW.tx + x * VIEW.z}px;top:${VIEW.ty + y * VIEW.z}px;width:${w * VIEW.z}px;height:${h * VIEW.z}px`;
  selEl.dataset.edges = edgesOf(SEL);
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && SEL && !POP && !(typeof RD !== 'undefined' && RD)) select(null);
});

function newRec() {
  return {
    boxes: [],
    gaps: [],
    ox: 0,
    oy: 0,
    box(x, y, w, h, k, id, name) {
      this.boxes.push([x + this.ox, y + this.oy, w, h, k, id, name]);
    },
    gap(x, y, w, h, dir) {
      this.gaps.push([x + this.ox, y + this.oy, w, h, dir]);
    },
    /* a block in a grid group: its group's top left (gx, gy), columns, and where it sits */
    gkids: [],
    gkid(id, gid, gx, gy, C, col, cx, cy, g) {
      /* a Volt logo in a special place of the page: its box there (b, from the top left of the grid) */
      if (g.spot)
        return this.gkids.push({
          id,
          gid,
          gx: gx + this.ox,
          gy: gy + this.oy,
          C,
          col,
          spot: g.cell ? null : g.k.g.spot,
          b: g.spot,
          x: g.cell ? g.x : 0,
          y: g.cell ? g.y : 0,
          w: g.cell ? g.w : 1,
          R: g.cell ? g.R : 1,
          logo: g.k.type === 'logo',
          lwide: +g.k.width >= 920 || !+g.k.width,
          need: 1,
          ch: g.it.h,
          lw: g.it.w,
          fill: false,
          top: cy + this.oy,
          page: String(gid).startsWith('page:'),
          cx: !!g.cx,
          cy: !!g.cy,
          gh: g.GH || 0,
        });
      this.gkids.push({
        id,
        gid,
        gx: gx + this.ox,
        gy: gy + this.oy,
        C,
        col,
        x: g.x,
        y: g.y,
        w: g.w,
        R: g.R,
        need: g.need,
        ch: g.it.h,
        fill: fillsGrid(g.k),
        top: cy + this.oy,
        /* right on a page that is a grid: a Volt logo there may also go to the special places */
        page: String(gid).startsWith('page:'),
        logo: g.k.type === 'logo',
        head: !!g.k._head /* the first part of a group that goes on on the next page: width and place only */,
        /* exactly centred across (cx) or down (cy) the group; left: where it really starts; gh: the height it is
           centred in */
        cx: !!g.cx,
        cy: !!g.cy,
        left: g.x * (col + COL_GAP) + (g.hx || 0),
        gh: g.GH || 0,
      });
    },
    /* a block in a free group: its group's top left (gx, gy) and its box there */
    fkids: [],
    fkid(id, gid, gx, gy, g) {
      this.fkids.push({
        id,
        gid,
        free: true,
        gx: gx + this.ox,
        gy: gy + this.oy,
        x: g.x,
        y: g.y,
        w: g.it.w,
        h: g.it.h,
        type: standing(g.k) ? 'chart' : g.k.type,
      });
    },
  };
}
/* the part of the world that is rendered: what the window shows and a quarter of a window around it (all of it
   before the view is set up) */
function shownPart(W, H) {
  const r = viewEl.getBoundingClientRect(),
    z = VIEW.z;
  if (!VIEW.ready || !z || !r.width) return [0, 0, W, H];
  const sw = r.width / z,
    sh = r.height / z,
    sx = -VIEW.tx / z,
    sy = -VIEW.ty / z,
    x = Math.max(0, Math.floor(sx - sw / 4)),
    y = Math.max(0, Math.floor(sy - sh / 4)),
    x1 = Math.min(W, Math.ceil(sx + sw * 1.25)),
    y1 = Math.min(H, Math.ceil(sy + sh * 1.25));
  return x1 - x < 1 || y1 - y < 1 ? [0, 0, 1, 1] : [x, y, x1 - x, y1 - y];
}
/* pixels per design pixel: the screen's, within a budget of pixels */
const resFor = (w, h) => Math.max(0.1, Math.min(VIEW.z * (devicePixelRatio || 1), Math.sqrt(16e6 / (w * h))));
function draw() {
  const P = (LAST = paginate(D));
  /* the colours follow what is really behind every block (js/colors.js) */
  const behind = measureBehind(D, P);
  const n = P.pages.length,
    [W, H0] = worldSize(D, n),
    /* room below the pages for what a page without overflow cuts off (shown faded) */
    H = H0 + Math.max(0, ...P.pages.map((_, i) => cutOff(D, P, i)).map((o) => (o > 0.5 ? o + FMT[fmtOf(D)].pad : 0)));
  const changed = W !== VIEW.W || H !== VIEW.H;
  VIEW.W = W;
  VIEW.H = H;
  /* only what you see (and a bit around it) is rendered, at the sharpness of the screen: as sharp at 400 % as
     at 100 % */
  const [vx, vy, vw, vh] = (VIEW.part = shownPart(W, H)),
    res = resFor(vw, vh);
  VIEW.res = res;
  const bw = Math.round(vw * res),
    bh = Math.round(vh * res);
  for (const c of [cv, ov]) {
    if (c.width !== bw || c.height !== bh) {
      c.width = bw;
      c.height = bh;
    }
    c.style.cssText = `left:${vx}px;top:${vy}px;width:${vw}px;height:${vh}px`;
  }
  cx.clearRect(0, 0, bw, bh);
  const rec = newRec();
  /* empty texts show their placeholder, hollow, only here */
  PH = true;
  let over;
  try {
    over = renderWorld(cx, D, P, res, PAGE_GAP, rec, [vx, vy]);
  } finally {
    PH = false;
  }
  VIEW.rec = rec;
  /* where turning overflow on would help (shown in the layers list) */
  P.hints = overflowHints(D, P, rec, over);
  placeSel();
  /* a running presentation follows */
  presSync();
  /* a page that may overflow only gets too full with one very tall block; a page that may not
     overflow cuts off what doesn't fit (on purpose, so no warning) */
  const bad = over.map((o, i) => [o, i]).filter(([o, i]) => o > 0.5 && D.pages[P.pages[i].set].overflow !== false);
  /* QR codes whose text is too long (the preview shows the code of what fits) */
  const qrBad = qrTooLong(),
    qrMsg = qrBad
      ? `${qrBad > 1 ? `${qrBad} QR codes have` : 'A QR code has'} too much text: only the part that fits is in the code (marked red in the list). `
      : '';
  document.getElementById('warn').classList.toggle('on', bad.length > 0 || qrBad > 0);
  document.getElementById('warnText').textContent =
    qrMsg +
    bad
      .map(([o, i]) => `${n > 1 ? `Page ${i + 1}: ` : ''}the content is ${Math.round(o)}px taller than the page.`)
      .join(' ') +
    (!bad.length
      ? ''
      : P.hints.length
        ? ' Turn on overflow where the layers list suggests it, or remove a block.'
        : ' Remove a block or use a smaller size.');
  drawGuides(rec, P);
  if (changed && VIEW.ready) (clampView(), applyView());
  /* (a colour that changed with what is behind it shows in the layers list too) */
  const s = sigOf(P) + behind;
  if (s !== TREE_SIG) {
    const first = !TREE_SIG;
    TREE_SIG = s;
    if (!first && !RENDERING) refreshTree();
  }
}
/* a label in a neon colour, with a ring so it stands out on any colour: Purple Neon (distances, gaps) with a white
   ring, Red Neon (the page) with a Purple Dark one; the text in the colour that has contrast to it */
function pill(ctx, x, y, t, bg = clr('highlight')) {
  ctx.font = '700 24px Ubuntu';
  const w = ctx.measureText(t).width + 16;
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - 16, w, 32, 16);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = bg === clr('neon-green') ? clr('purple-dark') : clr('white');
  ctx.stroke();
  ctx.fillStyle = bg === clr('neon-blue') ? clr('white') : clr('purple-dark');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(t, x, y + 1);
  ctx.textAlign = 'left';
}
/* a distance: a pink line from (x1, y1) to (x2, y2) with short end ticks (white edged), its length in the middle */
function distLine(ctx, x1, y1, x2, y2, t) {
  const v = x1 === x2,
    tk = 12;
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    for (const [x, y] of [
      [x1, y1],
      [x2, y2],
    ]) {
      ctx.moveTo(v ? x - tk : x, v ? y : y - tk);
      ctx.lineTo(v ? x + tk : x, v ? y : y + tk);
    }
  };
  ctx.setLineDash([]);
  ctx.lineCap = 'round';
  path();
  ctx.lineWidth = 7;
  ctx.strokeStyle = clr('white');
  ctx.stroke();
  path();
  ctx.lineWidth = 3;
  ctx.strokeStyle = clr('highlight');
  ctx.stroke();
  ctx.lineCap = 'butt';
  pill(ctx, (x1 + x2) / 2, (y1 + y2) / 2, t);
}
/* the grid, even: the column gaps run through, the row gaps only between them (no darker crossings) */
function evenGrid(ctx, F, H, color, lw = 2) {
  /* the cells of the grid, outlined in Blue Neon (no see-through fills over the design), on a thin white edge
     inside the cell, so the lines show on dark pages too (Blue Neon is close to Purple in brightness) */
  const S = F.col + COL_GAP;
  ctx.setLineDash([]);
  const lb = lw * 1.5; /* the Blue Neon line, and inside it a white one, half as wide */
  for (const [c, w, o] of [
    [color, lb, 0],
    [clr('white'), lb / 2, lb],
  ]) {
    ctx.strokeStyle = c;
    ctx.lineWidth = w;
    for (let y = 0; y < H; y += ROW_STEP) {
      const h = Math.min(ROW_H, H - y),
        i = o + w / 2; /* from the cell's edge to the middle of this line */
      if (h <= 2 * i + w) break;
      for (let k = 0; k < F.cols; k++) ctx.strokeRect(k * S + i, y + i, F.col - 2 * i, h - 2 * i);
    }
  }
}
/* the 3:4 crop lines of a Reel cover: dashed Red Neon on Purple Dark */
function cropLines(g, w) {
  g.lineWidth = 3;
  for (const [c, dash] of [
    [clr('purple-dark'), []],
    [clr('neon-green'), [14, 10]],
  ]) {
    g.setLineDash(dash);
    g.strokeStyle = c;
    [240, 1680].forEach((y) => {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(w, y);
      g.stroke();
    });
  }
  g.setLineDash([]);
}
function drawGuides(rec, P) {
  const g = ox,
    WL = worldLayout(D, P.pages.length);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, ov.width, ov.height);
  if (!UI.guides && !(gdrag && gdrag.moved)) return; /* while a block in a grid moves, the grid shows */
  g.setTransform(VIEW.res, 0, 0, VIEW.res, -VIEW.part[0] * VIEW.res, -VIEW.part[1] * VIEW.res);
  /* moving something in a grid (Grid & Helplines off): as little as possible. The grid, its cells outlined thinly
     in Blue Neon, the 3:4 crop lines of a Reel cover, and the places it can go */
  if (!UI.guides) {
    const F = FMT[fmtOf(D)];
    P.pages.forEach((p, i) => {
      const [x0, y0] = WL.pos[i];
      g.save();
      g.translate(x0 + F.m, y0 + F.pad);
      evenGrid(g, F, F.h - 2 * F.pad, clr('neon-blue'), 1.5);
      g.restore();
      if (fmtOf(D) === 'reel') {
        g.save();
        g.translate(x0, y0);
        cropLines(g, F.w);
        g.restore();
      }
    });
    if (gdrag.cands) {
      g.fillStyle = clr('highlight');
      for (const [cx0, cy0] of gdrag.cands) {
        g.beginPath();
        g.arc(cx0, cy0, 2.5 / VIEW.z, 0, 7);
        g.fill();
      }
      const [px, py, pw, ph] = gdrag.pick;
      g.lineWidth = 3 / VIEW.z;
      g.strokeStyle = clr('highlight');
      g.strokeRect(px, py, pw, ph);
    }
    return;
  }
  P.pages.forEach((p, i) => {
    const [x0, y0] = WL.pos[i],
      F = FMT[fmtOf(D)],
      H = F.h;
    g.save();
    g.translate(x0, y0);
    const W = F.w,
      m = F.m;
    /* columns (200 or 280px) with 40px gaps, rows of 90px with 20px gaps */
    g.save();
    g.translate(m, F.pad);
    evenGrid(g, F, H - 2 * F.pad, clr('neon-blue'));
    g.restore();
    /* the paddings: a line along each distance */
    distLine(g, W / 2, 0, W / 2, F.pad, String(F.pad));
    distLine(g, W / 2, H - F.pad, W / 2, H, String(F.pad));
    distLine(g, 0, H / 2, m, H / 2, String(Math.round(m)));
    distLine(g, W - m, H / 2, W, H / 2, String(Math.round(m)));
    if (fmtOf(D) === 'reel') {
      cropLines(g, 1080);
      pill(g, 960, 262, '3:4 crop', clr('neon-green'));
      pill(g, 960, 1658, '3:4 crop', clr('neon-green'));
      distLine(g, 40, 1920 - 125, 40, 1920, '125');
    }
    /* a dashed Red Neon line around every page, on a Purple Dark line (Red Neon alone hardly shows on the light
       background of the preview) */
    g.setLineDash([]);
    g.lineWidth = 3;
    g.strokeStyle = clr('purple-dark');
    g.strokeRect(1.5, 1.5, W - 3, H - 3);
    g.setLineDash([18, 12]);
    g.strokeStyle = clr('neon-green');
    g.strokeRect(1.5, 1.5, W - 3, H - 3);
    g.setLineDash([]);
    if (P.pages.length > 1) pill(g, W - 70, F.pad / 2, `Page ${i + 1}`, clr('neon-green'));
    g.restore();
  });
  /* moving an icon or logo: only the grid, and the places it can go (the nearest one outlined) */
  if (gdrag && gdrag.moved && gdrag.cands) {
    g.fillStyle = clr('highlight');
    for (const [cx0, cy0] of gdrag.cands) {
      g.beginPath();
      g.arc(cx0, cy0, 2.5 / VIEW.z, 0, 7);
      g.fill();
    }
    const [px, py, pw, ph] = gdrag.pick;
    g.lineWidth = 3 / VIEW.z;
    g.strokeStyle = clr('highlight');
    g.strokeRect(px, py, pw, ph);
    return;
  }
  if (gdrag && gdrag.moved) return;
  /* blocks and gaps */
  for (const [x, y, w, h, k] of rec.boxes) {
    g.lineWidth = k === 'group' ? 2 : 3;
    g.setLineDash(k === 'group' ? [10, 8] : []);
    g.strokeStyle = k === 'logo' ? clr('logo-guide') : clr('highlight');
    g.strokeRect(x, y, w, h);
  }
  g.setLineDash([]);
  for (const [x, y, w, h, dir] of rec.gaps) {
    hatch(g, x, y, w, h, clr('highlight'), 2, 14);
    pill(
      g,
      x + w / 2,
      y + h / 2,
      dir === 'flex' ? `${Math.round(h)} · flexible, min 80` : String(Math.round(dir === 'h' ? w : h)),
    );
  }
}
redraw = () => {
  if (!VIEW.ready) return;
  if (VIEW_NAME === 'editor') draw();
  else if (VIEW_NAME === 'present') presDraw();
  else drawHomeThumbs();
};

/* zoom and pan, like a map: scroll moves, pinch (or ctrl + scroll) zooms. One page always stays in view. */
function area() {
  return { w: viewEl.clientWidth, h: viewEl.clientHeight };
}
/* the top bar floats over the preview (t: the room it takes), the layers panel over its right side (r),
   on phones over the bottom (b). w, h: what is left in between; cx, cy: its middle. Fitting and
   centring use that part, but the pages can still be moved below the panel */
const PHONE = matchMedia('(max-width: 860px)');
function insets() {
  const bar = document.getElementById('bar'),
    panel = document.getElementById('panel'),
    a = area(),
    t = bar ? bar.offsetHeight : 0,
    b = PHONE.matches && panel ? panel.offsetHeight + 12 : 24,
    r = !PHONE.matches && panel ? panel.parentElement.offsetWidth : 0,
    h = Math.max(80, a.h - t - b),
    w = Math.max(80, a.w - r);
  return { t, b, r, h, w, cy: t + h / 2, cx: w / 2 };
}
function fitZ(kind) {
  const a = area(),
    H = FMT[fmtOf(D)].h,
    PW = FMT[fmtOf(D)].w,
    w = insets().w - 48,
    h = insets().h - 32;
  return kind === 'page' ? Math.min(w / PW, h / H) : Math.min(w / VIEW.W, h / VIEW.H);
}
/* zoom limits: 5% (or half of "fit all pages", if smaller) up to 400% */
const ZOOM_MIN = 0.05,
  ZOOM_MAX = 4,
  ZOOM_STEPS = [0.5, 0.75, 0.9, 1, 1.25, 1.5, 2];
function zRange() {
  return [Math.min(ZOOM_MIN, fitZ('all') * 0.5), ZOOM_MAX];
}
/* the pages can be moved until their edge reaches the middle
   of the window: half a window of room on every side */
function clampView() {
  const a = area(),
    z = VIEW.z,
    { cy, cx } = insets();
  VIEW.tx = Math.min(cx, Math.max(cx - VIEW.W * z, VIEW.tx));
  VIEW.ty = Math.min(cy, Math.max(cy - VIEW.H * z, VIEW.ty));
}
let resTimer = 0;
function applyView() {
  stage.style.transform = `translate(${VIEW.tx}px,${VIEW.ty}px) scale(${VIEW.z})`;
  placeSel();
  if (typeof POP !== 'undefined' && POP) placePop();
  rememberView();
  updateZoomUI();
  hideHover();
  clearTimeout(resTimer);
  resTimer = setTimeout(() => {
    /* sharper or softer, or moved past what is rendered: render again */
    const [x, y, w, h] = VIEW.part || [0, 0, 0, 0],
      [nx, ny, nw, nh] = shownPart(VIEW.W, VIEW.H),
      want = resFor(nw, nh),
      out = nx < x - 0.5 || ny < y - 0.5 || nx + nw > x + w + 0.5 || ny + nh > y + h + 0.5;
    if (out || Math.abs(want - VIEW.res) / VIEW.res > 0.12) draw();
  }, 140);
}
function zoomTo(z, sx, sy) {
  const [lo, hi] = zRange();
  z = Math.max(lo, Math.min(hi, z));
  const a = area();
  if (sx == null) {
    sx = insets().cx;
    sy = insets().cy;
  }
  VIEW.tx = sx - ((sx - VIEW.tx) * z) / VIEW.z;
  VIEW.ty = sy - ((sy - VIEW.ty) * z) / VIEW.z;
  VIEW.z = z;
  clampView();
  applyView();
}
function fitView(kind) {
  const a = area(),
    H = FMT[fmtOf(D)].h,
    vert = worldLayout(D, LAST ? LAST.pages.length : 1).vertical;
  if (!kind) {
    const all = fitZ('all'),
      p = fitZ('page');
    kind = all >= p * 0.55 ? 'all' : 'page';
  }
  const z = fitZ(kind);
  VIEW.z = z;
  const I = insets();
  if (kind === 'all') {
    VIEW.tx = (I.w - VIEW.W * z) / 2;
    VIEW.ty = I.t + (I.h - VIEW.H * z) / 2;
  } else {
    VIEW.tx = vert ? (I.w - FMT[fmtOf(D)].w * z) / 2 : 24;
    VIEW.ty = vert ? I.t + 16 : I.t + (I.h - H * z) / 2;
  }
  clampView();
  applyView();
  draw();
}
/* the zoom and the middle of the window, in the design (saved with it, so you continue where you were) */
function rememberView() {
  if (!VIEW.ready || VIEW_NAME !== 'editor' || CUR.loading) return;
  const a = area(),
    v = {
      zoom: Math.round(VIEW.z * 10000) / 10000,
      x: Math.round((insets().cx - VIEW.tx) / VIEW.z),
      y: Math.round((insets().cy - VIEW.ty) / VIEW.z),
    };
  if (D.view && D.view.zoom === v.zoom && D.view.x === v.x && D.view.y === v.y) return;
  D.view = v;
  noteView();
}
function restoreView(v) {
  draw();
  if (!v || !(v.zoom > 0)) return fitView();
  const a = area(),
    [lo, hi] = zRange();
  VIEW.z = Math.max(lo, Math.min(hi, +v.zoom));
  VIEW.tx = insets().cx - (+v.x || 0) * VIEW.z;
  VIEW.ty = insets().cy - (+v.y || 0) * VIEW.z;
  clampView();
  applyView();
  draw();
}
/* pans so that page i is in view */
function showPage(i) {
  const L = worldLayout(D, LAST.pages.length),
    [x, y, w, h] = L.pos[i] || L.pos[0],
    a = area(),
    z = VIEW.z,
    I = insets();
  if (VIEW.tx + (x + w) * z > I.w) VIEW.tx = I.w - (x + w) * z - 24;
  if (VIEW.tx + x * z < 0) VIEW.tx = -x * z + 24;
  if (VIEW.ty + (y + h) * z > a.h - I.b) VIEW.ty = a.h - I.b - (y + h) * z;
  if (VIEW.ty + y * z < I.t) VIEW.ty = I.t - y * z;
  clampView();
  applyView();
}
/* the zoom field with its menu: "Fit one page", "Fit all pages" and fixed steps */
const zpct = document.getElementById('zpct'),
  zmenu = document.getElementById('zmenu'),
  zmenuBtn = document.getElementById('zmenuBtn');
const pctOf = (z) => Math.round(z * 100) + '%';
function updateZoomUI() {
  if (document.activeElement !== zpct) zpct.value = pctOf(VIEW.z);
  if (!zmenu.hidden) fillZoomMenu();
}
function fillZoomMenu() {
  const cur = Math.round(VIEW.z * 100),
    fit = (k, l) => {
      const on = Math.abs(fitZ(k) - VIEW.z) < 0.002;
      return `<button role="menuitem" data-zfit="${k}" class="${on ? 'on' : ''}">${l}</button>`;
    };
  zmenu.innerHTML =
    fit('page', 'Fit one page') +
    (LAST && LAST.pages.length > 1 ? fit('all', 'Fit all pages') : '') +
    '<hr>' +
    ZOOM_STEPS.map(
      (z) => `<button role="menuitem" data-zset="${z}" class="${cur === z * 100 ? 'on' : ''}">${z * 100}%</button>`,
    ).join('');
}
function zoomMenu(open) {
  zmenu.hidden = !open;
  zmenuBtn.setAttribute('aria-expanded', open);
  if (open) fillZoomMenu();
}
/* the zoom field: type any percentage, Enter or leaving the field applies it */
/* on phones the percent can't be typed (pinch to zoom instead); a tap opens the menu */
const PHONE_ZOOM = matchMedia('(max-width: 860px), (pointer: coarse) and (max-width: 1100px)');
const setPhoneZoom = () => {
  zpct.readOnly = PHONE_ZOOM.matches;
};
setPhoneZoom();
PHONE_ZOOM.addEventListener?.('change', setPhoneZoom);
zpct.addEventListener('focus', () => {
  if (zpct.readOnly) return;
  zpct.select();
  zoomMenu(true);
});
zpct.addEventListener('click', () => {
  if (zpct.readOnly) zoomMenu(zmenu.hidden);
});
zpct.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    applyZoomText();
    zoomMenu(false);
    zpct.blur();
  } else if (e.key === 'Escape') {
    zpct.value = pctOf(VIEW.z);
    zoomMenu(false);
    zpct.blur();
  }
});
zpct.addEventListener('blur', () => {
  applyZoomText();
  setTimeout(() => {
    if (!document.getElementById('zcombo').contains(document.activeElement)) zoomMenu(false);
  }, 150);
});
function applyZoomText() {
  const v = parseFloat(String(zpct.value).replace(',', '.'));
  if (v > 0 && Math.round(v) !== Math.round(VIEW.z * 100)) zoomTo(v / 100);
  zpct.value = pctOf(VIEW.z);
}
document.addEventListener('pointerdown', (e) => {
  if (!zmenu.hidden && !e.target.closest('#zcombo')) zoomMenu(false);
});
document.getElementById('zbar').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.id === 'zmenuBtn') zoomMenu(zmenu.hidden);
  else if (b.dataset.zfit) {
    fitView(b.dataset.zfit);
    zoomMenu(false);
  } else if (b.dataset.zset) {
    zoomTo(+b.dataset.zset);
    zoomMenu(false);
  }
});
viewEl.addEventListener(
  'wheel',
  (e) => {
    if (e.target.closest('.zbar')) return;
    e.preventDefault();
    const r = viewEl.getBoundingClientRect();
    if (e.ctrlKey || e.metaKey) {
      zoomTo(VIEW.z * Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.01)), e.clientX - r.left, e.clientY - r.top);
    } else {
      const k = e.deltaMode ? 40 : 1;
      let dx = e.deltaX * k,
        dy = e.deltaY * k;
      if (e.shiftKey && !dx) {
        dx = dy;
        dy = 0;
      }
      VIEW.tx -= dx;
      VIEW.ty -= dy;
      clampView();
      applyView();
    }
  },
  { passive: false },
);
let gz = null;
viewEl.addEventListener('gesturestart', (e) => {
  e.preventDefault();
  gz = VIEW.z;
});
viewEl.addEventListener('gesturechange', (e) => {
  e.preventDefault();
  const r = viewEl.getBoundingClientRect();
  zoomTo(gz * e.scale, e.clientX - r.left, e.clientY - r.top);
});
/* the editor works like an app: the page itself never zooms (pinch, double tap, Ctrl + wheel or trackpad pinch,
   Ctrl/Cmd + plus or minus). In the preview those zoom the preview instead */
for (const t of ['gesturestart', 'gesturechange', 'gestureend'])
  document.addEventListener(t, (e) => e.preventDefault(), { passive: false });
document.addEventListener(
  'touchmove',
  (e) => {
    if (e.touches.length > 1 && !viewEl.contains(e.target)) e.preventDefault();
  },
  { passive: false },
);
document.addEventListener(
  'wheel',
  (e) => {
    if ((e.ctrlKey || e.metaKey) && !viewEl.contains(e.target)) e.preventDefault();
  },
  { passive: false },
);
document.addEventListener('keydown', (e) => {
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
  const k = e.key;
  if (!['+', '=', '-', '_', '0'].includes(k)) return;
  e.preventDefault();
  if (VIEW_NAME !== 'editor') return;
  if (k === '0') return fitView();
  const r = viewEl.getBoundingClientRect();
  zoomTo(VIEW.z * (k === '-' || k === '_' ? 0.8 : 1.25), r.width / 2, r.height / 2);
});
/* scroll (or a trackpad) moves, one finger moves on touch screens, two fingers pinch. Dragging with
   the mouse moves blocks (in their group or on the grid); a click selects the layer */
const PTR = new Map();
let drag0 = null,
  pinch = null,
  gdrag = null,
  rdrag = null;
viewEl.addEventListener('pointerdown', (e) => {
  if (e.target.closest('.zbar')) return;
  PTR.set(e.pointerId, { x: e.clientX, y: e.clientY });
  try {
    viewEl.setPointerCapture(e.pointerId);
  } catch (_) {}
  if (PTR.size === 2) {
    const [a, b] = [...PTR.values()];
    pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: VIEW.z };
    drag0 = null;
    endGridDrag(false);
    if (RD) endReorder(false);
    rdrag = null;
    return;
  }
  const r = viewEl.getBoundingClientRect(),
    h = hitAt(e.clientX - r.left, e.clientY - r.top),
    touch = e.pointerType !== 'mouse',
    /* with a finger, only the selected block moves (tap it first); everything else pans the view */
    may = (id) => !touch || (id && id === SEL);
  const gk = gridKidAt(e.clientX - r.left, e.clientY - r.top, touch),
    hid = h && h.box ? h.id : null,
    canMove = reorderable(hid) && may(hid);
  /* a block in a grid group (or the edge of one): move or resize it on the grid */
  if (gk && may(gk.k.id) && (gk.edge !== 'move' || !canMove || hid === gk.k.id)) {
    gdrag = { ...gk, x0: e.clientX, y0: e.clientY, moved: false, h };
    drag0 = null;
    return;
  }
  /* a block in a column, a row or on a page: move it among the others */
  if (canMove) {
    rdrag = { id: hid, x0: e.clientX, y0: e.clientY, moved: false, h };
    drag0 = null;
    return;
  }
  drag0 = { x: e.clientX, y: e.clientY, tx: VIEW.tx, ty: VIEW.ty, moved: false, pan: e.pointerType !== 'mouse' };
});
/* ---- blocks in a grid group: drag to move them on the grid, drag an edge to change their columns or rows ---- */
const COL_STEP = (k) => k.col + COL_GAP;
function gridBoxOf(k) {
  if (k.b) return [k.gx + k.b.x, k.gy + k.b.y, k.b.w, k.b.h];
  /* exactly centred across or down: where it really is */
  return [
    k.gx + (k.left ?? k.x * COL_STEP(k)),
    k.cy ? k.top : k.gy + k.y * ROW_STEP,
    spanW({ col: k.col }, k.w),
    k.cy ? (k.fill ? spanH(k.R) : k.ch) : spanH(k.R),
  ];
}
/* the block of a grid group under the pointer (the smallest), and which edge it is near */
function gridKidAt(sx, sy, touch = false) {
  if (!VIEW.rec || !VIEW.rec.gkids) return null;
  const x = (sx - VIEW.tx) / VIEW.z,
    y = (sy - VIEW.ty) / VIEW.z,
    t = touch ? Math.min(28 / VIEW.z, 60) : Math.min(14 / VIEW.z, 30);
  let best = null,
    ba = 1e18;
  for (const k of VIEW.rec.gkids) {
    const [bx, by, bw, bh] = gridBoxOf(k);
    if (x < bx - t / 2 || y < by - t / 2 || x > bx + bw + t / 2 || y > by + bh + t / 2) continue;
    if (bw * bh < ba) {
      ba = bw * bh;
      const m = k.b ? 0 : Math.min(t, bw / 4, bh / 4),
        edge =
          Math.abs(x - (bx + bw)) < m
            ? 'r'
            : Math.abs(x - bx) < m
              ? 'l'
              : Math.abs(y - (by + bh)) < m
                ? 'b'
                : Math.abs(y - by) < m
                  ? 't'
                  : 'move';
      best = { k, edge };
    }
  }
  /* blocks of free groups: images change width and height, icons their size, everything else its width */
  for (const k of VIEW.rec.fkids || []) {
    const bx = k.gx + k.x,
      by = k.gy + k.y,
      bw = k.w,
      bh = k.h;
    if (x < bx - t / 2 || y < by - t / 2 || x > bx + bw + t / 2 || y > by + bh + t / 2) continue;
    if (bw * bh >= ba) continue;
    ba = bw * bh;
    const m = Math.min(t, bw / 4, bh / 4),
      tall = k.type === 'image' || k.type === 'icon' || k.type === 'qr' || k.type === 'chart',
      edge =
        Math.abs(x - (bx + bw)) < m
          ? 'r'
          : Math.abs(x - bx) < m
            ? 'l'
            : tall && Math.abs(y - (by + bh)) < m
              ? 'b'
              : tall && Math.abs(y - by) < m
                ? 't'
                : 'move';
    best = { k, edge, free: true };
  }
  /* bar charts in a column, a row or on a page: only at the edge that can be dragged */
  if (!best || best.edge === 'move')
    for (const b of VIEW.rec.boxes) {
      const ed = isChartId(b[5]) && chartEdges(b[5]);
      if (!ed) continue;
      const [bx, by, bw, bh] = b,
        m = Math.min(t, bw / 4, bh / 4);
      if (x < bx - t / 2 || y < by - t / 2 || x > bx + bw + t / 2 || y > by + bh + t / 2) continue;
      if (ed === 'b' && Math.abs(y - (by + bh)) < m) return { k: { id: b[5], box: b }, edge: 'b', chart: true };
      if (ed === 'r' && Math.abs(x - (bx + bw)) < m) return { k: { id: b[5], box: b }, edge: 'r', chart: true };
    }
  return best;
}
const isChartId = (id) => typeof id === 'string' && isChart(find(id)?.node);
/* sizing a bar chart in a column, a row or on a page: whole rows (height) or columns (width) of the page grid */
function moveChartDrag(e) {
  const n = find(gdrag.k.id)?.node;
  if (!n) return;
  const [, , w0, h0] = gdrag.k.box,
    F = FMT[fmtOf(D)];
  if (gdrag.edge === 'b') {
    const rows = Math.max(2, Math.round((h0 + (e.clientY - gdrag.y0) / VIEW.z + ROW_GAP) / ROW_STEP));
    if (rows === (Math.round(+n.rows) || CHART.rowsDefault)) return;
    n.rows = rows;
  } else {
    const cols = Math.max(
        1,
        Math.min(F.cols, Math.round((w0 + (e.clientX - gdrag.x0) / VIEW.z + COL_GAP) / (F.col + COL_GAP))),
      ),
      px = spanW(F, cols);
    if (px === +n.width) return;
    n.width = px;
  }
  gdrag.changed = true;
  draw();
  const b = VIEW.rec.boxes.find((q) => q[5] === n.id);
  if (b) showHover(b, b[6]);
}
/* moving or sizing a block of a free group, to the pixel. It snaps to the edges of the group and to the
   columns of the page grid when it comes near them (hold Alt to place it without snapping) */
function moveFreeDrag(e) {
  const k = gdrag.k,
    r = find(k.id);
  if (!r) return;
  const n = r.node,
    dx = (e.clientX - gdrag.x0) / VIEW.z,
    dy = (e.clientY - gdrag.y0) / VIEW.z,
    img = k.type === 'image' || k.type === 'chart',
    ic = k.type === 'icon' || k.type === 'qr' /* (keeps its proportions) */,
    ratio = k.h / Math.max(1, k.w),
    E = gdrag.edge,
    F = FMT[fmtOf(D)],
    S = F.col + COL_GAP,
    gb = VIEW.rec.boxes.find((b) => b[5] === k.gid) || [0, 0, F.cw, 0],
    th = e.altKey ? 0 : 8 / VIEW.z;
  /* snap lines: the left and right edge and the top of the group, and the columns of the page grid (from the left
     of the group). Not its bottom: the block itself may be what makes the group that high */
  const xs = [0, gb[2]],
    ys = [0];
  for (let i = 0; i <= F.cols; i++) xs.push(i * S, i * S - COL_GAP);
  /* the nearest snap line for one or two edges (a: start, b: end; the move that brings either onto a line) */
  const snap = (v, lines) => {
    let best = v,
      bd = th;
    for (const l of lines)
      if (Math.abs(l - v) < bd) {
        bd = Math.abs(l - v);
        best = l;
      }
    return best;
  };
  const snapMove = (a, len, lines) => {
    const sa = snap(a, lines) - a,
      sb = snap(a + len, lines) - (a + len);
    const d = sa && (!sb || Math.abs(sa) <= Math.abs(sb)) ? sa : sb;
    return a + d;
  };
  let x = k.x,
    y = k.y,
    w = k.w,
    h = k.h;
  if (E === 'move') {
    x = snapMove(k.x + dx, k.w, xs);
    y = snapMove(k.y + dy, k.h, ys);
    /* or exactly in the middle of the group across */
    const mid = (gb[2] - k.w) / 2;
    if (th && Math.abs(k.x + dx - mid) < th && Math.abs(k.x + dx - mid) <= Math.abs(x - (k.x + dx))) x = mid;
  } else if (E === 'r') {
    w = Math.max(20, snap(k.x + k.w + dx, xs) - k.x);
    if (ic) h = w * ratio;
  } else if (E === 'l') {
    x = Math.min(k.x + k.w - 20, snap(k.x + dx, xs));
    w = k.x + k.w - x;
    if (ic) h = w * ratio;
  } else if (E === 'b') {
    h = Math.max(20, snap(k.y + k.h + dy, ys) - k.y);
    if (ic) w = h / ratio;
  } else if (E === 't') {
    y = Math.min(k.y + k.h - 20, snap(k.y + dy, ys));
    h = k.y + k.h - y;
    if (ic) {
      w = h / ratio;
    }
  }
  const fr = { x: Math.round(x), y: Math.round(y), w: Math.round(w) };
  if (img) fr.h = Math.round(h);
  const o = n.fr || {};
  if (o.x === fr.x && o.y === fr.y && o.w === fr.w && o.h === fr.h) return;
  n.fr = fr;
  gdrag.changed = true;
  draw();
  const b = VIEW.rec.boxes.find((q) => q[5] === k.id);
  if (b) showHover(b, b[6]);
}
const GRID_CURSOR = { l: 'ew-resize', r: 'ew-resize', t: 'ns-resize', b: 'ns-resize', move: 'move' };
function moveGridDrag(e) {
  if (gdrag.free) return moveFreeDrag(e);
  if (gdrag.chart) return moveChartDrag(e);
  const k = gdrag.k,
    r = find(k.id);
  if (!r) return;
  const n = r.node,
    S = COL_STEP(k),
    dx = (e.clientX - gdrag.x0) / VIEW.z,
    dy = (e.clientY - gdrag.y0) / VIEW.z,
    minH = k.fill ? 1 : k.need,
    hs = Math.max(1, Math.round(n.g?.h) || 1);
  let { x, y, w } = k,
    h = hs,
    va = n.g?.va || 'top',
    cx = !!n.g?.cx,
    cy = !!n.g?.cy,
    spot = null;
  if (gdrag.edge === 'move' && k.b) {
    hideHover(); /* only the current place shows, not the old one */
    /* an icon or logo: the nearest of the 3 × 3 places in any cells (or centred on a gap); a Volt logo right on
       the page also the special places. The places show while it moves (gdrag.cands) */
    const F = FMT[fmtOf(D)],
      iw = k.b.w,
      ih = k.b.h,
      x0 = k.b.x + dx,
      y0 = k.b.y + dy,
      sw = spanW(F, w),
      RR = rowsFor(ih),
      rows = k.page ? pageRows(F) : Math.max(k.y + k.R + 2, 4),
      cands = [];
    /* a Volt logo: 80px only in the special places of the page (in a group: the corners and the middle at the
       top and bottom of its cells), 200px in the middle of a cell, 920px at the bottom of its rows or at the top of the grid */
    const lk = k.logo ? (k.lwide ? 'wide' : iw <= 80 ? 'small' : 'col') : null,
      HA = lk === 'wide' ? ['left'] : lk === 'col' ? ['center'] : ['left', 'center', 'right'],
      VA =
        lk === 'wide'
          ? ['bottom']
          : lk === 'col'
            ? ['middle']
            : lk === 'small'
              ? ['top', 'bottom']
              : ['top', 'middle', 'bottom'];
    const add = (c, r, ha, v) => {
      const bx = c * S + smallX(ha, sw, iw),
        by =
          r * ROW_STEP +
          (v === 'middle'
            ? (spanH(RR) - ih) / 2
            : v === 'bottom'
              ? spanH(RR) - ih
              : v === 'gap'
                ? spanH(RR) + ROW_GAP / 2 - ih / 2
                : v === 'edge'
                  ? -F.pad
                  : 0);
      if (!cands.some((q) => Math.abs(q.bx - bx) < 1 && Math.abs(q.by - by) < 1)) cands.push({ c, r, ha, v, bx, by });
    };
    if (!(lk === 'small' && k.page))
      for (let c = 0; c + w <= k.C; c++)
        for (let r = 0; r + RR <= rows; r++)
          for (const ha of [...HA, ...(!lk && c + w < k.C ? ['gap'] : [])])
            for (const v of [...VA, ...(!lk && r + RR < rows ? ['gap'] : [])]) add(c, r, ha, v);
    if (lk === 'wide') for (let c = 0; c + w <= k.C; c++) add(c, 0, 'left', 'top'); /* or at the top of the grid */
    /* or exactly in the middle of the group across, down, or both (off the grid lines) */
    if (!(lk === 'small' && k.page)) {
      const mx = (k.C * S - COL_GAP - iw) / 2,
        my = k.gh ? (k.gh - ih) / 2 : null;
      for (const q of cands.filter((q) => !q.spot)) {
        cands.push({ ...q, cx: true, bx: mx });
        if (my != null) cands.push({ ...q, cy: true, by: my });
      }
      if (my != null) cands.push({ c: 0, r: 0, ha: 'center', v: 'middle', cx: true, cy: true, bx: mx, by: my });
    }
    if (lk === 'small' && k.page)
      for (const sp of spotsOf(F)) {
        const sb = spotBox(F, sp, iw, ih);
        if (!cands.some((q) => Math.abs(q.bx - sb.x) < 1 && Math.abs(q.by - sb.y) < 1))
          cands.push({ spot: sp, bx: sb.x, by: sb.y, w: sb.w, h: sb.h });
      }
    let best = cands[0],
      bd = 1e18;
    for (const q of cands) {
      const dd = Math.hypot(q.bx - x0, q.by - y0);
      if (dd < bd) [bd, best] = [dd, q];
    }
    gdrag.cands = cands.map((q) => [k.gx + q.bx + (q.w || iw) / 2, k.gy + q.by + (q.h || ih) / 2]);
    gdrag.pick = [k.gx + best.bx, k.gy + best.by, best.w || iw, best.h || ih];
    const g0 = n.g || {};
    if (best.spot) {
      if (g0.spot === best.spot) return drawGuides(VIEW.rec, LAST);
      n.g = { ...g0, spot: best.spot };
    } else {
      const ng = { x: best.cx ? 0 : best.c, y: best.cy ? 0 : best.r, w, h: 1, va: best.v, ha: best.ha };
      if (best.cx) ng.cx = true;
      if (best.cy) ng.cy = true;
      if (
        !g0.spot &&
        g0.x === ng.x &&
        g0.y === ng.y &&
        g0.va === ng.va &&
        g0.ha === ng.ha &&
        !!g0.cx === !!ng.cx &&
        !!g0.cy === !!ng.cy
      )
        return drawGuides(VIEW.rec, LAST);
      n.g = ng;
    }
    gdrag.changed = true;
    draw();
    return;
  } else if (gdrag.edge === 'move') {
    /* across: the nearest column, or exactly the middle of the group */
    const wantX = (k.left ?? k.x * S) + dx,
      midX = (k.C * S - COL_GAP - spanW(k, w)) / 2;
    x = Math.max(0, Math.min(k.C - w, Math.round(wantX / S)));
    cx = Math.abs(midX - wantX) < Math.abs(x * S - wantX) - 0.5;
    if (cx) x = 0;
    /* the nearest of: the top, the middle or the bottom of any rows */
    const want = k.top - k.gy + dy,
      room = spanH(k.R) - k.ch,
      offs = k.fill
        ? [['top', 0]]
        : [
            ['top', 0],
            ['middle', room / 2],
            ['bottom', room],
          ];
    let bd = 1e18;
    const r0 = Math.max(0, Math.floor(want / ROW_STEP) - 2);
    for (let row = r0; row <= r0 + 4; row++)
      for (const [v, o] of offs) {
        const dd = Math.abs(row * ROW_STEP + o - want);
        if (dd < bd - 0.01) {
          bd = dd;
          y = row;
          va = v;
        }
      }
    /* down: or exactly the middle of the group (of the page's content right on a page) */
    const midY = k.gh ? (k.gh - (k.fill ? spanH(k.R) : k.ch)) / 2 : null;
    cy = midY != null && Math.abs(midY - want) < bd - 0.5;
    if (cy) {
      y = 0;
      va = 'top';
    }
  } else if (gdrag.edge === 'r') {
    w = Math.max(1, Math.min(k.C - k.x, Math.round((k.x * S + spanW(k, k.w) + dx + COL_GAP) / S) - k.x));
  } else if (gdrag.edge === 'l') {
    const right = k.x + k.w;
    x = Math.max(0, Math.min(right - 1, Math.round((k.x * S + dx) / S)));
    w = right - x;
  } else if (gdrag.edge === 'b') {
    h = Math.max(minH, Math.round((spanH(k.R) + dy + ROW_GAP) / ROW_STEP));
  } else if (gdrag.edge === 't') {
    const bottom = k.y + k.R;
    y = Math.max(0, Math.min(bottom - minH, Math.round((k.y * ROW_STEP + dy) / ROW_STEP)));
    h = bottom - y;
  }
  const g = n.g || {};
  if (spot) {
    if (g.spot === spot) return;
    n.g = { ...g, spot };
  } else {
    if (
      g.x === x &&
      g.y === y &&
      g.w === w &&
      g.h === h &&
      g.va === va &&
      !!g.cx === cx &&
      !!g.cy === cy &&
      !g.spot
    )
      return;
    n.g = { x, y, w, h, va, ...(cx ? { cx: true } : {}), ...(cy ? { cy: true } : {}) };
  }
  /* outside a grid the block keeps the width it had here */
  const px = spanW(k, w);
  if (n.type === 'image') n.width = px;
  if (n.type === 'icon') n.size = px;
  gdrag.changed = true;
  draw();
  const b = VIEW.rec.boxes.find((q) => q[5] === k.id);
  if (b) showHover(b, b[6]);
}
function endGridDrag(drop) {
  if (!gdrag) return;
  const l = gdrag;
  gdrag = null;
  viewEl.classList.remove('dragging-grid');
  if (l.changed) render();
  else if (l.moved) draw();
  else if (drop) jumpTo(l.h || { id: l.k.id });
}
viewEl.addEventListener('pointermove', (e) => {
  const r = viewEl.getBoundingClientRect();
  if (PTR.has(e.pointerId)) PTR.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch && PTR.size === 2) {
    const [a, b] = [...PTR.values()];
    zoomTo((pinch.z * Math.hypot(a.x - b.x, a.y - b.y)) / pinch.d, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top);
    return;
  }
  if (rdrag && PTR.has(e.pointerId)) {
    if (!rdrag.moved && Math.hypot(e.clientX - rdrag.x0, e.clientY - rdrag.y0) > 5) {
      rdrag.moved = true;
      if (!beginReorder(rdrag, e)) rdrag = null;
    }
    if (rdrag && rdrag.moved && RD) moveReorder(e);
    return;
  }
  if (gdrag && PTR.has(e.pointerId)) {
    if (!gdrag.moved && Math.hypot(e.clientX - gdrag.x0, e.clientY - gdrag.y0) > 4) {
      gdrag.moved = true;
      viewEl.classList.add('dragging-grid');
      viewEl.style.cursor = GRID_CURSOR[gdrag.edge];
      draw();
    }
    if (gdrag.moved) moveGridDrag(e);
    return;
  }
  if (drag0 && PTR.has(e.pointerId)) {
    const dx = e.clientX - drag0.x,
      dy = e.clientY - drag0.y;
    if (!drag0.moved && Math.hypot(dx, dy) > 4) {
      drag0.moved = true;
      if (drag0.pan) viewEl.classList.add('panning');
    }
    if (drag0.moved && drag0.pan) {
      VIEW.tx = drag0.tx + dx;
      VIEW.ty = drag0.ty + dy;
      clampView();
      applyView();
    }
    return;
  }
  if (e.pointerType === 'mouse' && !e.target.closest('.zbar')) hoverAt(e.clientX - r.left, e.clientY - r.top);
});
const endPtr = (e) => {
  const r = viewEl.getBoundingClientRect(),
    was = drag0;
  PTR.delete(e.pointerId);
  if (PTR.size < 2) pinch = null;
  if (gdrag) {
    endGridDrag(e.type === 'pointerup');
    return;
  }
  if (rdrag) {
    const rd = rdrag;
    rdrag = null;
    if (RD) endReorder(e.type === 'pointerup');
    else if (!rd.moved && e.type === 'pointerup') jumpTo(rd.h);
    return;
  }
  viewEl.classList.remove('panning');
  if (was && !was.moved && e.type === 'pointerup' && PTR.size === 0) {
    const h = hitAt(e.clientX - r.left, e.clientY - r.top);
    if (h) jumpTo(h);
    else select(null);
  }
  drag0 = null;
};
viewEl.addEventListener('pointerup', endPtr);
viewEl.addEventListener('pointercancel', endPtr);
viewEl.addEventListener('pointerleave', (e) => {
  if (e.pointerType === 'mouse') hideHover();
});
/* hover: outline the block under the mouse; click: show it in the layers list */
/* the free and grid groups over a bar chart lie over all of it: a click there means the chart (their blocks
   are still found) */
function chartLayer(id) {
  const r = find(id);
  return !!r && r.node.type === 'section' && isChart(r.parent) && !isBarIn(r.node, r.parent);
}
function hitAt(sx, sy) {
  if (!VIEW.rec) return null;
  const x = (sx - VIEW.tx) / VIEW.z,
    y = (sy - VIEW.ty) / VIEW.z;
  let best = null,
    ba = 1e18;
  for (const b of VIEW.rec.boxes) {
    const [bx, by, bw, bh, , id] = b;
    if (!id || x < bx || y < by || x > bx + bw || y > by + bh || chartLayer(id)) continue;
    const a = bw * bh;
    if (a < ba) {
      ba = a;
      best = b;
    }
  }
  if (best) return { box: best, id: best[5], name: best[6] };
  const WL = worldLayout(D, LAST ? LAST.pages.length : 0);
  for (let i = 0; i < WL.pos.length; i++) {
    const [ox0, oy0, , H] = WL.pos[i];
    if (x >= ox0 && x <= ox0 + FMT[fmtOf(D)].w && y >= oy0 && y <= oy0 + H) return { id: 'page:' + i, page: i };
  }
  return null;
}
function hoverAt(sx, sy) {
  const h = hitAt(sx, sy);
  if (!h || !h.box) {
    hideHover();
    viewEl.style.cursor = h ? 'pointer' : '';
    return;
  }
  showHover(h.box, h.name);
  const gk = gridKidAt(sx, sy);
  viewEl.style.cursor = gk ? GRID_CURSOR[gk.edge] : reorderable(h.id) ? 'grab' : 'pointer';
}
function showHover(box, name) {
  const [x, y, w, hh] = box;
  hov.style.cssText = `display:block;left:${VIEW.tx + x * VIEW.z}px;top:${VIEW.ty + y * VIEW.z}px;width:${w * VIEW.z}px;height:${hh * VIEW.z}px`;
  hov.firstElementChild.textContent = name || '';
}
function hideHover() {
  hov.style.display = 'none';
}
function foldedHead(el) {
  let n = el.closest('.node');
  while (n && !n.getClientRects().length) {
    const up = n.parentElement && n.parentElement.closest('.node');
    if (!up) break;
    n = up;
  }
  if (n && n.getClientRects().length) return n.querySelector(':scope>.card,:scope>.shd') || n;
  /* a block of a folded page or automatic page: its automatic page break, or the page's head */
  const top = el.closest('.blist > .node');
  for (let s = top && top.previousElementSibling; s; s = s.previousElementSibling)
    if (s.classList.contains('pauto')) return s.getClientRects().length ? s : null;
  return top ? top.closest('.pg')?.querySelector('.phead') : null;
}
function jumpTo(h) {
  select(h.id);
  let el;
  if (h.id.startsWith('page:')) {
    /* the head of the page in the layers panel (or its automatic page break) */
    const pg = LAST.pages[+h.id.slice(5)];
    el = pg && document.querySelector(pg.auto ? `[data-auto="${pg.start.id}"]` : `[data-phead="${pg.set}"]`);
  } else {
    const n = document.querySelector(`[data-node="${h.id}"]`);
    el = n && (n.querySelector(':scope>.card,:scope>.shd') || n);
  }
  /* hidden in a folded group or page: go to the head of what is folded */
  if (el && !el.getClientRects().length) el = foldedHead(el);
  if (!el) return;
  el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  el.classList.remove('flash');
  void el.offsetWidth;
  el.classList.add('flash');
}
let lastSize = '';
/* the window, the top bar (one or two rows) or the panel (phones) changed size */
const sizeObserver = new ResizeObserver(() => {
  const k = [
    viewEl.clientWidth,
    viewEl.clientHeight,
    document.getElementById('bar').offsetHeight,
    insets().b,
    insets().r,
  ].join('x');
  if (k === lastSize) return;
  lastSize = k;
  if (VIEW.ready) {
    clampView();
    applyView();
  }
});
sizeObserver.observe(viewEl);
sizeObserver.observe(document.getElementById('bar'));
sizeObserver.observe(document.getElementById('panel'));
