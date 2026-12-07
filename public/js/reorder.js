/* ================= moving blocks in the preview =================
   Drag a block (or a group) in the preview: the other blocks of its column or row make room, animated.
   It stays in its group until you are clearly inside another group or on another page, then it moves
   there. The preview scrolls at the edges of the window. Escape puts everything back.

   While dragging, the blocks of the group float above the canvas as pictures (drawn alone, with SOLO)
   and the canvas draws everything else (the floating ones are in HIDE). Every change of place is made in
   the design right away and laid out again; the pictures then glide to their new places. */
let RD = null; /* the drag: {id, cont, sibs, items: Map id → element, grab, start, ...} */
const rlayer = document.createElement('div');
rlayer.className = 'rlayer';
stage.append(rlayer);

/* a block that can be moved this way: in a column, a row or directly on a page (not in a grid, free group or chart) */
function reorderable(id) {
  if (!id || id.startsWith('page:')) return false;
  const r = find(id);
  if (r && r.parent === D.root) return flowPage(pageOfBlock(id));
  return !!(r && r.parent && !placesKids(r.parent));
}
/* a page whose blocks flow (a column or a row; a grid or free page places them itself) */
const flowPage = (p) => !!p && (p.dir === 'column' || p.dir === 'row');
const boxOf = (id) => VIEW.rec.boxes.find((b) => b[5] === id);
function worldAt(e) {
  const r = viewEl.getBoundingClientRect();
  return [(e.clientX - r.left - VIEW.tx) / VIEW.z, (e.clientY - r.top - VIEW.ty) / VIEW.z];
}
/* where a block sits: a group (column or row) or a page (the pages' own blocks) */
function containerOf(id) {
  const r = find(id);
  if (r.parent === D.root) return { kind: 'page', i: LAST.pageOf[id] ?? 0, dir: pageOfBlock(id)?.dir || 'column' };
  return { kind: 'sec', id: r.parent.id, dir: r.parent.dir };
}
const sameCont = (a, b) => a.kind === b.kind && (a.kind === 'page' ? a.i === b.i : a.id === b.id);
function siblingsOf(c) {
  return c.kind === 'page' ? LAST.pages[c.i].blocks.map((b) => b.id) : find(c.id).node.children.map((k) => k.id);
}
/* the floating picture of a block: it alone, drawn at the resolution of the preview */
function pictureOf(id) {
  const b = boxOf(id);
  if (!b) return null;
  /* a margin around the box, for letters that reach beyond it */
  const P = 40,
    [x, y, w, h] = b,
    res = VIEW.res,
    c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil((w + 2 * P) * res));
  c.height = Math.max(1, Math.ceil((h + 2 * P) * res));
  c.style.cssText = `left:${-P}px;top:${-P}px;width:${w + 2 * P}px;height:${h + 2 * P}px`;
  const path = new Set();
  for (let r = find(id); r && r.parent; r = find(r.parent.id)) path.add(r.node.id);
  SOLO = id;
  SOLO_PATH = path;
  try {
    renderWorld(c.getContext('2d'), D, LAST, res, PAGE_GAP, null, [x - P, y - P]);
  } finally {
    SOLO = null;
    SOLO_PATH = null;
  }
  const el = document.createElement('div');
  el.className = 'ritem';
  el.append(c);
  place(el, b);
  rlayer.append(el);
  return el;
}
/* the picture sits where it was first drawn; every later place is a transform (no new layout, cheap in Safari) */
function place(el, b) {
  if (el._b == null) {
    el._b = [b[0], b[1]];
    el.style.left = b[0] + 'px';
    el.style.top = b[1] + 'px';
    el.style.width = b[2] + 'px';
    el.style.height = b[3] + 'px';
  }
  moveTo(el, b[0], b[1]);
}
const moveTo = (el, x, y) => (el.style.transform = `translate3d(${x - el._b[0]}px,${y - el._b[1]}px,0)`);
/* while dragging, the outlines of the groups: the one the block is in (neon green), the one it would go
   into (dashed neon green), the others (neon blue). Widths stay the same on screen at every zoom */
const keyOf = (c) => (c.kind === 'page' ? 'page:' + c.i : c.id);
function showGroups() {
  let g = rlayer.querySelector('.rgrps');
  if (!g) {
    g = document.createElement('div');
    g.className = 'rgrps';
    rlayer.prepend(g);
  }
  rlayer.style.setProperty('--u', 1 / VIEW.z + 'px');
  const dn = find(RD.id).node,
    WL = worldLayout(D, LAST.pages.length),
    boxes = WL.pos.map((b, i) => ['page:' + i, b, true]);
  for (const b of VIEW.rec.boxes) {
    const id = b[5];
    if (b[4] !== 'group' || !id || contains(dn, id)) continue;
    const n = find(id)?.node;
    if (n && n.type === 'section' && !placesKids(n)) boxes.push([id, b, false]);
  }
  const cur = keyOf(RD.cont);
  g.innerHTML = boxes
    .map(
      ([k, b, pg]) =>
        `<div class="rgrp${pg ? ' pg' : ''}${k === cur ? ' on' : ''}" data-k="${k}" style="left:${b[0]}px;top:${b[1]}px;width:${b[2]}px;height:${b[3]}px"></div>`,
    )
    .join('');
  markNear();
}
function markNear() {
  const g = rlayer.querySelector('.rgrps');
  if (!g || !RD.last) return;
  const [wx, wy] = worldAt(RD.last),
    tc = containerAt(wx, wy),
    k = tc && !sameCont(tc, RD.cont) ? keyOf(tc) : null;
  if (k === RD.near) return;
  RD.near = k;
  g.querySelectorAll('.near').forEach((el) => el.classList.remove('near'));
  if (k) g.querySelector(`[data-k="${CSS.escape(k)}"]`)?.classList.add('near');
}
/* the shadow where the dragged block lands if you let go: its picture, faded, with a dashed outline */
function showSlot() {
  const b = boxOf(RD.id);
  if (!b) return;
  if (!RD.slot) {
    const me = RD.items.get(RD.id),
      src = me.querySelector('canvas'),
      c = src.cloneNode();
    c.getContext('2d').drawImage(src, 0, 0);
    RD.slot = document.createElement('div');
    RD.slot.className = 'ritem rslot';
    RD.slot.append(c);
    rlayer.prepend(RD.slot);
  }
  if (RD.slot._b && (b[2] !== RD.slotW || b[3] !== RD.slotH)) {
    RD.slot._b = null; /* a new size (e.g. in a row): placed anew */
  }
  RD.slotW = b[2];
  RD.slotH = b[3];
  place(RD.slot, b);
}
/* floats the blocks of the current group (all but the dragged one, which floats already) */
function liftGroup() {
  for (const id of RD.sibs) if (!RD.items.has(id)) RD.items.set(id, pictureOf(id));
  HIDE = new Set(RD.sibs);
  draw();
}
function dropGroup() {
  for (const [id, el] of RD.items)
    if (id !== RD.id) {
      el?.remove();
      RD.items.delete(id);
    }
  HIDE = new Set([RD.id]);
}
function beginReorder(r, e) {
  const b = boxOf(r.id);
  if (!b) return false;
  closePop?.();
  hideHover();
  const cont = containerOf(r.id);
  RD = {
    id: r.id,
    cont,
    sibs: siblingsOf(cont),
    items: new Map(),
    start: JSON.stringify(D.root),
    last: e,
    scroll: null,
  };
  const [wx, wy] = worldAt(e);
  RD.grab = [wx - b[0], wy - b[1]];
  RD.items.set(r.id, pictureOf(r.id));
  RD.items.get(r.id).classList.add('lifted');
  liftGroup();
  showSlot();
  showGroups();
  viewEl.classList.add('reordering');
  return true;
}
/* the order of the blocks of the group, with the dragged one where the pointer is */
function orderAt(cx, cy) {
  const others = RD.sibs.filter((id) => id !== RD.id),
    row = RD.cont.dir === 'row';
  let i = 0;
  for (const id of others) {
    const b = boxOf(id);
    if (!b) continue;
    if (row ? b[0] + b[2] / 2 < cx : b[1] + b[3] / 2 < cy) i++;
  }
  others.splice(i, 0, RD.id);
  return others;
}
function applyOrder(order) {
  if (RD.cont.kind === 'sec') {
    const n = find(RD.cont.id).node,
      byId = new Map(n.children.map((k) => [k.id, k]));
    n.children = order.map((id) => byId.get(id));
  } else {
    const ch = D.root.children,
      idx = order.map((id) => ch.findIndex((c) => c.id === id)),
      start = Math.min(...idx),
      nodes = order.map((id) => ch.find((c) => c.id === id));
    ch.splice(start, nodes.length, ...nodes);
  }
  RD.sibs = order;
}
/* the deepest column or row (not the dragged block or inside it), else the page, under the pointer */
function containerAt(wx, wy) {
  const dn = find(RD.id).node;
  let best = null,
    ba = 1e18;
  for (const b of VIEW.rec.boxes) {
    const [x, y, w, h, k, id] = b;
    if (k !== 'group' || !id || contains(dn, id)) continue;
    const n = find(id)?.node;
    if (!n || n.type !== 'section' || placesKids(n)) continue;
    if (wx < x || wy < y || wx > x + w || wy > y + h) continue;
    if (w * h < ba) {
      ba = w * h;
      best = { kind: 'sec', id, dir: n.dir, box: b };
    }
  }
  if (best) return best;
  const WL = worldLayout(D, LAST.pages.length);
  for (let i = 0; i < WL.pos.length; i++) {
    const [x, y, w, h] = WL.pos[i];
    const p = D.pages[setOf(D, i)];
    if (wx >= x && wy >= y && wx <= x + w && wy <= y + h)
      return flowPage(p) ? { kind: 'page', i, dir: p.dir, box: WL.pos[i] } : null;
  }
  return null;
}
const inside = (wx, wy, b, m) => wx >= b[0] + m && wy >= b[1] + m && wx <= b[0] + b[2] - m && wy <= b[1] + b[3] - m;
function contBox(c) {
  return c.kind === 'page' ? worldLayout(D, LAST.pages.length).pos[c.i] : boxOf(c.id);
}
/* moves the dragged block into another group or page, where the pointer is */
function switchTo(tc, wx, wy) {
  dropGroup();
  const node = detach(RD.id);
  if (tc.kind === 'sec') {
    const n = find(tc.id).node,
      row = tc.dir === 'row';
    let i = 0;
    for (const k of n.children) {
      const b = boxOf(k.id);
      if (b && (row ? b[0] + b[2] / 2 < wx : b[1] + b[3] / 2 < wy)) i++;
    }
    n.children.splice(i, 0, node);
  } else {
    const blocks = LAST.pages[tc.i].blocks.filter((b) => b.id !== RD.id),
      after = blocks.filter((b) => {
        const bx = boxOf(b.id);
        return bx && bx[1] + bx[3] / 2 < wy;
      }),
      ch = D.root.children;
    let at;
    /* (the blocks of a page may be parts of groups that go on on the next page: found by their ids) */
    const idx = (b) => ch.findIndex((c) => c.id === b.id);
    if (after.length < blocks.length) at = idx(blocks[after.length]);
    else if (blocks.length) at = idx(blocks[blocks.length - 1]) + 1;
    else {
      const br = breaksOf(D)[LAST.pages[tc.i].set];
      at = br ? ch.indexOf(br) : ch.length;
    }
    ch.splice(at, 0, node);
  }
  draw();
  RD.cont = containerOf(RD.id);
  RD.sibs = siblingsOf(RD.cont);
  liftGroup();
  showSlot();
  showGroups();
}
/* the dragged picture follows the pointer at once; the others only change places once the pointer has
   rested for 100ms (or every 200ms while it keeps moving), so the layout doesn't jump around */
function moveReorder(e) {
  RD.last = e;
  const [wx, wy] = worldAt(e);
  moveTo(RD.items.get(RD.id), wx - RD.grab[0], wy - RD.grab[1]);
  autoScroll(e);
  markNear();
  clearTimeout(RD.timer);
  RD.timer = setTimeout(settle, 100);
  if (!RD.since) RD.since = performance.now();
  else if (performance.now() - RD.since > 200) settle();
}
function settle() {
  if (!RD) return;
  clearTimeout(RD.timer);
  RD.since = 0;
  const [wx, wy] = worldAt(RD.last),
    x = wx - RD.grab[0],
    y = wy - RD.grab[1];
  /* another group or page, clearly: leave the current one by 80px, or be 50px inside a group within it */
  const tc = containerAt(wx, wy);
  if (tc && !sameCont(tc, RD.cont)) {
    const cb = contBox(RD.cont),
      within =
        RD.cont.kind === 'page'
          ? tc.kind === 'sec' && LAST.pageOf[topOf(tc.id)?.id] === RD.cont.i
          : contains(find(RD.cont.id).node, tc.id);
    if ((within && inside(wx, wy, tc.box, 50)) || (!within && cb && !inside(wx, wy, cb, -80))) {
      switchTo(tc, wx, wy);
      return;
    }
  }
  const b = boxOf(RD.id),
    cx = x + (b ? b[2] / 2 : 0),
    cy = y + (b ? b[3] / 2 : 0),
    order = orderAt(cx, cy);
  if (order.join() === RD.sibs.join()) return;
  applyOrder(order);
  draw();
  for (const id of RD.sibs) {
    if (id === RD.id) continue;
    const el = RD.items.get(id),
      nb = boxOf(id);
    if (el && nb) place(el, nb);
  }
  showSlot();
  showGroups();
}
/* near the edges of the window the preview moves, so you reach the rest of the pages */
function autoScroll(e) {
  const r = viewEl.getBoundingClientRect(),
    I = insets(),
    m = 60,
    sp = (d) => Math.max(-18, Math.min(18, d / 3));
  let dx = 0,
    dy = 0;
  if (e.clientX < r.left + m) dx = sp(r.left + m - e.clientX);
  else if (e.clientX > r.left + I.w - m) dx = -sp(e.clientX - (r.left + I.w - m));
  if (e.clientY < r.top + I.t + m) dy = sp(r.top + I.t + m - e.clientY);
  else if (e.clientY > r.bottom - I.b - m) dy = -sp(e.clientY - (r.bottom - I.b - m));
  RD.scroll = dx || dy ? [dx, dy] : null;
  if (RD.scroll && !RD.raf) RD.raf = requestAnimationFrame(scrollStep);
}
function scrollStep() {
  if (!RD) return;
  RD.raf = 0;
  if (!RD.scroll) return;
  VIEW.tx += RD.scroll[0];
  VIEW.ty += RD.scroll[1];
  clampView();
  applyView();
  moveReorder(RD.last);
}
function endReorder(drop) {
  if (!RD) return;
  const r = RD;
  RD = null;
  clearTimeout(r.timer);
  if (r.raf) cancelAnimationFrame(r.raf);
  viewEl.classList.remove('reordering');
  const changed = JSON.stringify(D.root) !== r.start;
  if (!drop && changed) {
    D.root = JSON.parse(r.start);
    draw();
  }
  for (const [id, el] of r.items) {
    const b = id !== r.id && boxOf(id);
    if (el && b) place(el, b);
  }
  /* the dragged block glides into its place, then the real drawing takes over */
  const me = r.items.get(r.id),
    slot = boxOf(r.id);
  r.slot?.remove();
  if (me && slot) {
    me.classList.remove('lifted');
    me.classList.add('landing');
    place(me, slot);
  }
  setTimeout(
    () => {
      HIDE = null;
      rlayer.innerHTML = '';
      if (drop && changed) render();
      else draw();
    },
    me && slot ? 180 : 0,
  );
}
document.addEventListener(
  'keydown',
  (e) => {
    if (e.key !== 'Escape' || !RD) return;
    e.preventDefault();
    e.stopPropagation();
    endReorder(false);
  },
  true,
);
