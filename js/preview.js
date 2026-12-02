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
const sigOf = (P) => P.pages.map((p) => p.blocks.map((b) => b.id).join(',')).join('|');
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
  };
}
function draw() {
  const P = (LAST = paginate(D)),
    n = P.pages.length,
    [W, H] = worldSize(D, n);
  const changed = W !== VIEW.W || H !== VIEW.H;
  VIEW.W = W;
  VIEW.H = H;
  const dpr = devicePixelRatio || 1,
    res = Math.max(0.25, Math.min(VIEW.z * dpr, Math.sqrt(14e6 / (W * H)), 3));
  VIEW.res = res;
  const bw = Math.round(W * res),
    bh = Math.round(H * res);
  for (const c of [cv, ov]) {
    if (c.width !== bw || c.height !== bh) {
      c.width = bw;
      c.height = bh;
    }
    c.style.width = W + 'px';
    c.style.height = H + 'px';
  }
  cx.clearRect(0, 0, bw, bh);
  const rec = newRec();
  const over = renderWorld(cx, D, P, res, PAGE_GAP, rec);
  VIEW.rec = rec;
  const bad = over.map((o, i) => [o, i]).filter(([o]) => o > 0.5);
  document.getElementById('warn').classList.toggle('on', bad.length > 0);
  document.getElementById('warnText').textContent =
    bad
      .map(([o, i]) => `${n > 1 ? `Page ${i + 1}: ` : ''}the content is ${Math.round(o)}px taller than the page.`)
      .join(' ') + (bad.length ? ' Remove a block or use a smaller size.' : '');
  drawGuides(rec, P);
  placePageUI();
  if (changed && VIEW.ready) (clampView(), applyView());
  const s = sigOf(P);
  if (s !== TREE_SIG) {
    const first = !TREE_SIG;
    TREE_SIG = s;
    if (!first && !RENDERING) refreshTree();
  }
}
function pill(ctx, x, y, t, bg = '#FF2BD6') {
  ctx.font = '700 24px Ubuntu';
  const w = ctx.measureText(t).width + 16;
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - 16, w, 32, 16);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(t, x, y + 1);
  ctx.textAlign = 'left';
}
function drawGuides(rec, P) {
  const g = ox,
    WL = worldLayout(D, P.pages.length);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, ov.width, ov.height);
  if (!UI.guides) return;
  g.setTransform(VIEW.res, 0, 0, VIEW.res, 0, 0);
  P.pages.forEach((p, i) => {
    const [x0, y0] = WL.pos[i],
      F = FMT[fmtOf(D, i)],
      H = F.h;
    g.save();
    g.translate(x0, y0);
    /* padding (red like the Figma grid) */
    g.fillStyle = 'rgba(230,62,18,.22)';
    g.fillRect(0, 0, 1080, F.pad);
    g.fillRect(0, H - F.pad, 1080, F.pad);
    g.fillRect(0, F.pad, 80, H - 2 * F.pad);
    g.fillRect(1000, F.pad, 80, H - 2 * F.pad);
    /* 4 columns of 200px with 40px gaps, rows of 90px with 20px gaps */
    g.fillStyle = 'rgba(130,208,244,.22)';
    for (let x = 280; x < 1000; x += 240) g.fillRect(x, F.pad, 40, H - 2 * F.pad);
    for (let y = F.pad + 90; y < H - F.pad; y += 110) g.fillRect(80, y, 920, 20);
    pill(g, 540, F.pad / 2, String(F.pad), '#E63E12');
    pill(g, 540, H - F.pad / 2, String(F.pad), '#E63E12');
    pill(g, 40, H / 2, '80', '#E63E12');
    pill(g, 1040, H / 2, '80', '#E63E12');
    if (fmtOf(D, i) === 'reel') {
      g.setLineDash([14, 10]);
      g.strokeStyle = '#fff';
      g.lineWidth = 3;
      [240, 1680].forEach((y) => {
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(1080, y);
        g.stroke();
      });
      g.setLineDash([]);
      pill(g, 960, 262, '3:4 crop', '#29123D');
      pill(g, 960, 1658, '3:4 crop', '#29123D');
      pill(g, 40, 1920 - 62, '125', '#E63E12');
    }
    /* a light dashed line around every page */
    g.setLineDash([18, 12]);
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(41,18,61,.45)';
    g.strokeRect(1.5, 1.5, 1077, H - 3);
    g.setLineDash([]);
    if (P.pages.length > 1) pill(g, 1080 - 70, F.pad / 2, `Page ${i + 1}`, '#29123D');
    g.restore();
  });
  /* blocks and gaps */
  for (const [x, y, w, h, k] of rec.boxes) {
    g.lineWidth = k === 'group' ? 2 : 3;
    g.setLineDash(k === 'group' ? [10, 8] : []);
    g.strokeStyle = k === 'logo' ? '#00B8FF' : '#FF2BD6';
    g.strokeRect(x, y, w, h);
  }
  g.setLineDash([]);
  for (const [x, y, w, h, dir] of rec.gaps) {
    g.fillStyle = 'rgba(255,43,214,.18)';
    g.fillRect(x, y, w, h);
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
  else drawHomeThumbs();
};

/* zoom and pan, like a map: scroll moves, pinch (or ctrl + scroll) zooms. One page always stays in view. */
function area() {
  return { w: viewEl.clientWidth, h: viewEl.clientHeight };
}
/* the top bar and the zoom bar float over the preview: t and b are the room they take,
   cy the middle of what is left in between */
function insets() {
  const bar = document.getElementById('bar'),
    zb = document.getElementById('zbar'),
    a = area(),
    t = bar ? bar.offsetHeight : 0,
    b = zb && zb.offsetHeight ? zb.offsetHeight + 24 : ZOOM_BAR_SPACE;
  return { t, b, h: Math.max(80, a.h - t - b), cy: t + Math.max(80, a.h - t - b) / 2 };
}
/* room for the page labels above the pages and the "Add page" control after the last page */
const LABEL_H = 34,
  ADD_W = 190,
  ADD_H = 90;
const addRoom = () => (worldLayout(D, LAST ? LAST.pages.length : 1).vertical ? [0, ADD_H] : [ADD_W, 0]);
function fitZ(kind) {
  const a = area(),
    H = FMT[fmtOf(D, 0)].h,
    [rw, rh] = addRoom(),
    w = a.w - 48,
    h = insets().h - 32 - LABEL_H;
  return kind === 'page' ? Math.min(w / 1080, h / H) : Math.min((w - rw) / VIEW.W, (h - rh) / VIEW.H);
}
/* zoom limits: 5% (or half of "fit all pages", if smaller) up to 400% */
const ZOOM_MIN = 0.05,
  ZOOM_MAX = 4,
  ZOOM_STEPS = [0.5, 0.75, 0.9, 1, 1.25, 1.5, 2];
function zRange() {
  return [Math.min(ZOOM_MIN, fitZ('all') * 0.5), ZOOM_MAX];
}
/* the pages (with their labels and "Add page") can be moved until their edge reaches the middle
   of the window: half a window of room on every side */
function clampView() {
  const a = area(),
    z = VIEW.z,
    { cy } = insets(),
    [rw, rh] = addRoom(),
    cx = a.w / 2;
  VIEW.tx = Math.min(cx, Math.max(cx - VIEW.W * z - rw, VIEW.tx));
  VIEW.ty = Math.min(cy + LABEL_H, Math.max(cy - VIEW.H * z - rh, VIEW.ty));
}
let resTimer = 0;
function applyView() {
  stage.style.transform = `translate(${VIEW.tx}px,${VIEW.ty}px) scale(${VIEW.z})`;
  movePageUI();
  if (typeof POP !== 'undefined' && POP) placePop();
  rememberView();
  updateZoomUI();
  hideHover();
  clearTimeout(resTimer);
  resTimer = setTimeout(() => {
    const dpr = devicePixelRatio || 1,
      want = Math.max(0.25, Math.min(VIEW.z * dpr, Math.sqrt(14e6 / (VIEW.W * VIEW.H)), 3));
    if (Math.abs(want - VIEW.res) / VIEW.res > 0.12) draw();
  }, 140);
}
function zoomTo(z, sx, sy) {
  const [lo, hi] = zRange();
  z = Math.max(lo, Math.min(hi, z));
  const a = area();
  if (sx == null) {
    sx = a.w / 2;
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
    H = FMT[fmtOf(D, 0)].h,
    vert = worldLayout(D, LAST ? LAST.pages.length : 1).vertical;
  if (!kind) {
    const all = fitZ('all'),
      p = fitZ('page');
    kind = all >= p * 0.55 ? 'all' : 'page';
  }
  const z = fitZ(kind);
  VIEW.z = z;
  const [rw, rh] = addRoom(),
    I = insets();
  if (kind === 'all') {
    VIEW.tx = (a.w - rw - VIEW.W * z) / 2;
    VIEW.ty = I.t + (I.h - rh - VIEW.H * z + LABEL_H) / 2;
  } else {
    VIEW.tx = vert ? (a.w - 1080 * z) / 2 : 24;
    VIEW.ty = vert ? I.t + 16 + LABEL_H : I.t + (I.h - H * z + LABEL_H) / 2;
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
      x: Math.round((a.w / 2 - VIEW.tx) / VIEW.z),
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
  VIEW.tx = a.w / 2 - (+v.x || 0) * VIEW.z;
  VIEW.ty = insets().cy - (+v.y || 0) * VIEW.z;
  clampView();
  applyView();
  draw();
}
/* ---------- above every page: its format and a menu with its settings; after the last page: "Add page" ---------- */
const pageUI = document.getElementById('pageui');
function placePageUI() {
  if (!LAST || VIEW_NAME !== 'editor') return;
  const n = LAST.pages.length,
    f = newPageFmt();
  pageUI.innerHTML =
    LAST.pages
      .map((p, i) => {
        const pf = fmtOf(D, i);
        return `<button class="pui plabel" data-pop="page:p${i}" data-i="${i}" aria-haspopup="true" aria-expanded="false" title="Format, layout, background, download, delete">${ms('settings')}<span>${n > 1 ? `${i + 1} · ` : ''}${esc(FMT[pf].name)}</span>${ms('expand_more')}</button>`;
      })
      .join('') +
    `<div class="pui addpage" id="addPage"><button class="addpg" id="addPageBtn" title="Add a page at the end">${ms('add')}Add page</button><button class="newfmt" data-pop="newfmt" aria-haspopup="true" aria-expanded="false" title="Format of the new page">${esc(FMT[f].name)}${ms('expand_more')}</button></div>`;
  movePageUI();
  if (POP && pageUI.contains(document.querySelector(POP.sel)))
    document.querySelector(POP.sel).setAttribute('aria-expanded', 'true');
}
function movePageUI() {
  if (!LAST || !pageUI.firstChild) return;
  const L = worldLayout(D, LAST.pages.length),
    z = VIEW.z;
  /* stacked pages: when the gap between pages is too small for a label, labels sit left of the pages */
  const side = L.vertical && L.pos.length > 1 && PAGE_GAP * z < 30;
  pageUI.querySelectorAll('.plabel').forEach((b) => {
    const [x, y, w] = L.pos[+b.dataset.i] || [0, 0, 1080];
    b.classList.toggle('side', side);
    b.style.maxWidth = side ? '' : Math.max(40, w * z) + 'px';
    let lx = side ? VIEW.tx + x * z - b.offsetWidth - 6 : VIEW.tx + x * z,
      ly = side ? VIEW.ty + y * z : VIEW.ty + y * z - 30;
    /* no room left of the page either (narrow window): on the page, in its top left corner */
    const inside = side && lx < 4;
    b.classList.toggle('inside', inside);
    if (inside) {
      lx = VIEW.tx + x * z + 6;
      ly = VIEW.ty + y * z + 6;
    }
    b.style.transform = `translate(${Math.round(lx)}px,${Math.round(ly)}px)`;
  });
  const add = document.getElementById('addPage'),
    last = L.pos[L.pos.length - 1];
  if (!add || !last) return;
  const [x, y, w, h] = last,
    ax = L.vertical ? VIEW.tx + (x + w / 2) * z - add.offsetWidth / 2 : VIEW.tx + (x + w) * z + 24,
    ay = L.vertical ? VIEW.ty + (y + h) * z + 24 : VIEW.ty + (y + h / 2) * z - add.offsetHeight / 2;
  add.style.transform = `translate(${Math.round(ax)}px,${Math.round(ay)}px)`;
}
/* pans so that page i is in view (after adding a page) */
function showPage(i) {
  const L = worldLayout(D, LAST.pages.length),
    [x, y, w, h] = L.pos[i],
    a = area(),
    z = VIEW.z,
    [rw, rh] = addRoom();
  if (VIEW.tx + (x + w) * z + rw > a.w) VIEW.tx = a.w - rw - (x + w) * z;
  if (VIEW.tx + x * z < 0) VIEW.tx = -x * z + 24;
  const I = insets();
  if (VIEW.ty + (y + h) * z + rh > a.h - I.b) VIEW.ty = a.h - I.b - rh - (y + h) * z;
  if (VIEW.ty + y * z < I.t + LABEL_H) VIEW.ty = I.t + LABEL_H - y * z;
  clampView();
  applyView();
}
/* zoom slider (snaps to "fit one page" and "fit all pages") and the zoom field with its menu */
const zoomIn = document.getElementById('zoom'),
  zpct = document.getElementById('zpct'),
  zmenu = document.getElementById('zmenu'),
  zmenuBtn = document.getElementById('zmenuBtn');
const z2v = (z) => {
    const [lo, hi] = zRange();
    return (1000 * Math.log(z / lo)) / Math.log(hi / lo);
  },
  v2z = (v) => {
    const [lo, hi] = zRange();
    return lo * Math.pow(hi / lo, v / 1000);
  };
function marks() {
  const p = fitZ('page'),
    all = fitZ('all'),
    m = [['page', p]];
  if (Math.abs(all - p) / p > 0.04) m.push(['all', all]);
  return m;
}
const pctOf = (z) => Math.round(z * 100) + '%';
function updateZoomUI() {
  if (!zoomIn) return;
  zoomIn.value = Math.round(z2v(VIEW.z));
  if (document.activeElement !== zpct) zpct.value = pctOf(VIEW.z);
  document.getElementById('zmarks').innerHTML = marks()
    .map(([k, z]) => `<i title="${k === 'page' ? 'Fit one page' : 'Fit all pages'}" style="left:${z2v(z) / 10}%"></i>`)
    .join('');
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
zoomIn.addEventListener('input', () => {
  let v = +zoomIn.value;
  for (const [, z] of marks()) {
    const mv = z2v(z);
    if (Math.abs(mv - v) < 24) {
      v = mv;
      break;
    }
  }
  zoomTo(v2z(v));
});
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
  if (b.id === 'zin') zoomTo(VIEW.z * 1.25);
  else if (b.id === 'zout') zoomTo(VIEW.z / 1.25);
  else if (b.id === 'zmenuBtn') zoomMenu(zmenu.hidden);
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
/* drag to pan (mouse or one finger), two fingers to pinch, a click selects the layer */
const PTR = new Map();
let drag0 = null,
  pinch = null;
viewEl.addEventListener('pointerdown', (e) => {
  if (e.target.closest('.zbar,.pui')) return;
  PTR.set(e.pointerId, { x: e.clientX, y: e.clientY });
  try {
    viewEl.setPointerCapture(e.pointerId);
  } catch (_) {}
  if (PTR.size === 2) {
    const [a, b] = [...PTR.values()];
    pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: VIEW.z };
    drag0 = null;
  } else drag0 = { x: e.clientX, y: e.clientY, tx: VIEW.tx, ty: VIEW.ty, moved: false };
});
viewEl.addEventListener('pointermove', (e) => {
  const r = viewEl.getBoundingClientRect();
  if (PTR.has(e.pointerId)) PTR.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch && PTR.size === 2) {
    const [a, b] = [...PTR.values()];
    zoomTo((pinch.z * Math.hypot(a.x - b.x, a.y - b.y)) / pinch.d, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top);
    return;
  }
  if (drag0 && PTR.has(e.pointerId)) {
    const dx = e.clientX - drag0.x,
      dy = e.clientY - drag0.y;
    if (!drag0.moved && Math.hypot(dx, dy) > 4) {
      drag0.moved = true;
      viewEl.classList.add('panning');
    }
    if (drag0.moved) {
      VIEW.tx = drag0.tx + dx;
      VIEW.ty = drag0.ty + dy;
      clampView();
      applyView();
    }
    return;
  }
  if (e.pointerType === 'mouse' && !e.target.closest('.zbar,.pui')) hoverAt(e.clientX - r.left, e.clientY - r.top);
  else if (e.target.closest('.pui')) hideHover();
});
const endPtr = (e) => {
  const r = viewEl.getBoundingClientRect(),
    was = drag0;
  PTR.delete(e.pointerId);
  if (PTR.size < 2) pinch = null;
  viewEl.classList.remove('panning');
  if (was && !was.moved && e.type === 'pointerup' && PTR.size === 0) {
    const h = hitAt(e.clientX - r.left, e.clientY - r.top);
    if (h) jumpTo(h);
  }
  drag0 = null;
};
viewEl.addEventListener('pointerup', endPtr);
viewEl.addEventListener('pointercancel', endPtr);
viewEl.addEventListener('pointerleave', (e) => {
  if (e.pointerType === 'mouse') hideHover();
});
/* hover: outline the block under the mouse; click: show it in the layers list */
function hitAt(sx, sy) {
  if (!VIEW.rec) return null;
  const x = (sx - VIEW.tx) / VIEW.z,
    y = (sy - VIEW.ty) / VIEW.z;
  let best = null,
    ba = 1e18;
  for (const b of VIEW.rec.boxes) {
    const [bx, by, bw, bh, , id] = b;
    if (!id || x < bx || y < by || x > bx + bw || y > by + bh) continue;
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
    if (x >= ox0 && x <= ox0 + 1080 && y >= oy0 && y <= oy0 + H) return { id: 'page:' + i, page: i };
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
  const [x, y, w, hh] = h.box;
  hov.style.cssText = `display:block;left:${VIEW.tx + x * VIEW.z}px;top:${VIEW.ty + y * VIEW.z}px;width:${w * VIEW.z}px;height:${hh * VIEW.z}px`;
  hov.firstElementChild.textContent = h.name || '';
  viewEl.style.cursor = 'pointer';
}
function hideHover() {
  hov.style.display = 'none';
}
function jumpTo(h) {
  let el;
  if (h.id.startsWith('page:')) el = document.querySelector(`#pageui [data-pop="page:p${h.id.slice(5)}"]`);
  else {
    const n = document.querySelector(`[data-node="${h.id}"]`);
    el = n && (n.querySelector(':scope>.card,:scope>.shd') || n);
  }
  if (!el) return;
  el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  el.classList.remove('flash');
  void el.offsetWidth;
  el.classList.add('flash');
}
let lastSize = '';
/* the window, or the top bar (one or two rows), changed size */
const sizeObserver = new ResizeObserver(() => {
  const k = viewEl.clientWidth + 'x' + viewEl.clientHeight + 'x' + document.getElementById('bar').offsetHeight;
  if (k === lastSize) return;
  lastSize = k;
  if (VIEW.ready) {
    clampView();
    applyView();
  }
});
sizeObserver.observe(viewEl);
sizeObserver.observe(document.getElementById('bar'));
