/* =====================================================================
   Start page: "Design Inspirations". Examples in a masonry grid (square cells, 3 columns on phones, 6 or 9
   where there is room; tiles of 1×1, 2×2, 3×3, wide, tall and full width, packed densely by CSS grid).
   On the start page the band is three rows high; "Get Inspired" grows it into a page of its own. A click on a
   design opens it large in a lightbox that grows out of the tile: arrow keys or swiping go to the next one,
   Esc closes it, pinching (or Ctrl + wheel) zooms.
   ===================================================================== */
const INSP_TEXT =
  'Some examples to inspire you to create great layouts, fitting use of color and to communicate your information well. You can submit your own crafts to this collection by sending them to <a href="mailto:design@voltdeutschland.org">design@voltdeutschland.org</a>.';
/* the designs, in their own (manual) order (files in assets/inspirations/). a: width / height. A tile shows the
   small picture (<name>.thumb.webp), the lightbox the design itself (f: its file there) */
const INSP_ITEMS = [
  ['post-bottom-center.webp', 1080 / 1440, 'Post: The new Volt Europa board, a group photo'],
  ['alpakai.svg', 500 / 700, 'The Volt alpaca in rainbow colours'],
  ['reel-thumbnail-1.webp', 1080 / 1920, 'Reel cover: Rating posters with Anna'],
  ['love-eu.svg', 1, 'Volt in a circle of stars in rainbow colours'],
  ['success-example.svg', 1080 / 1440, 'Post: 62 seats for Volt, a bar chart against 14 seats in 2021'],
  ['story-bottom-center-1.webp', 1080 / 1920, 'Story: Meet & Greet with Damian and Andrija'],
  ['news.svg', 1, 'Icon: News, with a heart'],
  ['reel-thumbnail.webp', 1080 / 1920, 'Reel cover: How Berlin copes with the summer heat'],
  ['plakat-4.svg', 1, 'Volt Volt Volt under a street lamp'],
  ['love.svg', 1, 'A heart in rainbow colours'],
  ['post-bottom-left.webp', 1080 / 1440, 'Post: Meet & Greet with Damian and Andrija'],
  ['reel-thumbnail-2.webp', 1080 / 1920, 'Reel cover: Education, learning earlier for everyone'],
  ['story-bottom-center.webp', 1080 / 1920, 'Story: The new Volt Europa board, a group photo'],
].map(([f, a, alt]) => ({ f, a, alt }));
/* blocks of 3 × 3 cells, each a set of places [x, y, w, h]. The blocks flow in a simple grid (one block wide on
   phones, two or three where there is room); every block takes the next designs, as many as it has places */
const sq = (x, y) => [x, y, 1, 1];
const INSP_BLOCKS = [
  [sq(0, 0), sq(1, 0), sq(2, 0), [0, 1, 2, 2], sq(2, 1), sq(2, 2)],
  [sq(0, 0), sq(1, 0), sq(2, 0), sq(0, 1), sq(0, 2), [1, 1, 2, 2]],
  [[0, 0, 2, 2], sq(2, 0), sq(2, 1), sq(0, 2), sq(1, 2), sq(2, 2)],
  [sq(0, 0), [1, 0, 2, 2], sq(0, 1), sq(0, 2), sq(1, 2), sq(2, 2)],
  [sq(0, 0), sq(1, 0), sq(2, 0), sq(0, 1), [1, 1, 2, 1], [0, 2, 3, 1]],
  [[0, 0, 3, 1], sq(0, 1), sq(1, 1), sq(2, 1), [0, 2, 2, 1], sq(2, 2)],
  [[0, 0, 1, 2], sq(1, 0), sq(2, 0), sq(1, 1), sq(2, 1), sq(0, 2), sq(1, 2), sq(2, 2)],
  [sq(0, 0), sq(1, 0), [2, 0, 1, 2], sq(0, 1), sq(1, 1), sq(0, 2), sq(1, 2), sq(2, 2)],
  [[0, 0, 1, 2], [1, 0, 2, 2], sq(0, 2), sq(1, 2), sq(2, 2)],
  [
    [0, 0, 2, 2],
    [2, 0, 1, 2],
    [0, 2, 3, 1],
  ],
  [[0, 0, 2, 1], [2, 0, 1, 2], sq(0, 1), sq(1, 1), sq(0, 2), [1, 2, 2, 1]],
  [sq(0, 0), sq(1, 0), sq(2, 0), sq(0, 1), sq(1, 1), sq(2, 1), sq(0, 2), sq(1, 2), sq(2, 2)],
  [
    [0, 0, 1, 3],
    [1, 0, 1, 3],
    [2, 0, 1, 3],
  ],
  [
    [0, 0, 3, 2],
    [0, 2, 3, 1],
  ],
  [
    [0, 0, 3, 1],
    [0, 1, 3, 1],
    [0, 2, 3, 1],
  ],
  [[0, 0, 3, 3]],
];
/* the block that fits the next designs best (their proportions against those of its places); a block used just
   before costs a little more, so the grid stays varied */
function inspLayout(items) {
  const out = [];
  let i = 0,
    last = [];
  while (i < items.length) {
    const left = items.length - i;
    let best = null,
      bc = 1e9;
    INSP_BLOCKS.forEach((b, bi) => {
      if (b.length > left) return;
      let c = 0;
      b.forEach(([, , w, h], k) => (c += Math.abs(Math.log(items[i + k].a / (w / h)))));
      /* more places are a little better; blocks of very few places only for designs that need them (or the end) */
      c = c / b.length + (last.includes(bi) ? 0.25 : 0) - b.length * 0.004 + (b.length <= 3 && left > 3 ? 0.35 : 0);
      if (c < bc) [bc, best] = [c, bi];
    });
    out.push({ b: best, from: i });
    last = [best, ...last].slice(0, 3);
    i += INSP_BLOCKS[best].length;
  }
  return out;
}
const INSP_DIR = 'assets/inspirations/';
/* full: the design itself (in the lightbox), otherwise its small picture */
const inspArt = (it, full) =>
  `<span class="ins-art"><img src="${INSP_DIR}${full ? it.f : it.f.replace(/\.\w+$/, '.thumb.webp')}" alt="${it.alt}"${full ? '' : ' loading="lazy" decoding="async"'} draggable="false"></span>`;
function inspireHtml() {
  const blocks = inspLayout(INSP_ITEMS)
    .map(
      ({ b, from }) =>
        `<div class="ins-block">${INSP_BLOCKS[b]
          .map(([x, y, w, h], k) => {
            const i = from + k;
            return `<button class="ins-tile" data-insp="${i}" style="grid-area:${y + 1}/${x + 1}/span ${h}/span ${w}" aria-label="${INSP_ITEMS[i].alt}">${inspArt(INSP_ITEMS[i])}</button>`;
          })
          .join('')}</div>`,
    )
    .join('');
  return `<section class="insp" id="insp" aria-labelledby="inspH">
   <div class="inspin">
    <button class="btn soft inspback" id="inspBack">${ms('arrow_back')}All About Design in Volt</button>
    <div class="insphd"><h2 id="inspH">Design Inspirations</h2><button class="btn inspgo" id="inspGo">Get Inspired${unfoldIcon('more')}</button></div>
    <p class="inspdesc">${INSP_TEXT}</p>
    <div class="ins-grid" id="igrid">${blocks}</div>
   </div>
  </section>`;
}
/* one block (3 columns) on phones, two or three where there is room (never more; the grid stays in the middle) */
function inspCols() {
  const g = document.getElementById('igrid');
  if (!g) return;
  const w = g.parentElement.clientWidth;
  g.style.setProperty('--blocks', w < 560 ? 1 : w < 900 ? 2 : 3);
}
addEventListener('resize', inspCols);

const EASE = 'cubic-bezier(.2,.8,.2,1)';
const animOK = () => !matchMedia('(prefers-reduced-motion: reduce)').matches;
/* the band grows into a page of its own (and back), from where it is on the start page */
function inspPage(open) {
  const s = document.getElementById('insp');
  if (!s || s.classList.contains('full') === open) return;
  const r = s.getBoundingClientRect(),
    clip = (b) => `inset(${b.top}px ${innerWidth - b.right}px ${innerHeight - b.bottom}px ${b.left}px)`;
  if (open) {
    s._home = r;
    s.classList.add('full');
    s.scrollTop = 0;
    document.body.classList.add('inspopen');
    inspCols();
    if (animOK())
      s.animate([{ clipPath: clip(r) }, { clipPath: 'inset(0px 0px 0px 0px)' }], { duration: 480, easing: EASE });
    document.getElementById('inspBack').focus({ preventScroll: true });
  } else {
    const done = () => {
      s.classList.remove('full');
      document.body.classList.remove('inspopen');
      inspCols();
      document.getElementById('inspGo')?.focus({ preventScroll: true });
    };
    /* back to where the band is on the start page now */
    s.classList.remove('full');
    const to = s.getBoundingClientRect();
    s.classList.add('full');
    if (!animOK()) return done();
    s.animate([{ clipPath: 'inset(0px 0px 0px 0px)' }, { clipPath: clip(to) }], {
      duration: 380,
      easing: EASE,
    }).onfinish = done;
  }
}

/* ---------- the lightbox ---------- */
let LB = null;
function lbBox(it) {
  /* as big as fits, in the design's own proportions */
  const a = it.a,
    bw = Math.min(innerWidth * 0.86, innerHeight * 0.8 * a),
    bh = bw / a;
  return { left: (innerWidth - bw) / 2, top: (innerHeight - bh) / 2, width: bw, height: bh };
}
const tileOf = (i) => document.querySelector(`.ins-tile[data-insp="${i}"]`);
function fromTo(a, b) {
  return `translate(${a.left - b.left}px,${a.top - b.top}px) scale(${a.width / b.width},${a.height / b.height})`;
}
function lbOpen(i) {
  const t = tileOf(i);
  if (!t) return;
  const el = document.createElement('div');
  el.className = 'lb';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Design inspiration');
  el.innerHTML = `<div class="lbbg"></div><div class="lbart"></div><button class="lbx" aria-label="Close">${ms('close')}</button><button class="lbnav prev" aria-label="Previous">${ms('chevron_left')}</button><button class="lbnav next" aria-label="Next"><span class="flip">${ms('chevron_left')}</span></button>`;
  document.body.appendChild(el);
  LB = { el, i, z: 1, x: 0, y: 0, pts: new Map() };
  lbShow(i, t);
  el.querySelector('.lbx').focus({ preventScroll: true });
}
/* show design i; from: the tile it grows out of */
function lbShow(i, from, dir = 0) {
  const it = INSP_ITEMS[i],
    art = LB.el.querySelector('.lbart'),
    b = lbBox(it);
  LB.i = i;
  LB.z = 1;
  LB.x = LB.y = 0;
  art.innerHTML = inspArt(it, true);
  Object.assign(art.style, {
    left: b.left + 'px',
    top: b.top + 'px',
    width: b.width + 'px',
    height: b.height + 'px',
    transform: '',
  });
  if (!animOK()) return;
  if (from) {
    const r = from.getBoundingClientRect();
    from.style.visibility = 'hidden';
    LB.hidden = from;
    art.animate([{ transform: fromTo(r, b) }, { transform: 'none' }], { duration: 420, easing: EASE });
    LB.el.querySelector('.lbbg').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300 });
  } else if (dir)
    art.animate(
      [
        { transform: `translateX(${dir * 60}px)`, opacity: 0 },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 260, easing: EASE },
    );
}
function lbGo(d) {
  if (!LB) return;
  const n = INSP_ITEMS.length,
    i = (LB.i + d + n) % n;
  if (LB.hidden) LB.hidden.style.visibility = '';
  LB.hidden = tileOf(i);
  if (LB.hidden) LB.hidden.style.visibility = 'hidden';
  lbShow(i, null, d);
}
function lbClose() {
  if (!LB) return;
  const { el } = LB,
    art = el.querySelector('.lbart'),
    t = tileOf(LB.i),
    tile = LB.hidden;
  LB = null;
  const end = () => {
    if (tile) tile.style.visibility = '';
    el.remove();
    t?.focus({ preventScroll: true });
  };
  if (!animOK() || !t) return end();
  /* back into its tile (scrolled into view, if it is not) */
  const r = t.getBoundingClientRect(),
    b = art.getBoundingClientRect(),
    vis = r.bottom > 0 && r.top < innerHeight;
  art.style.transform = 'none';
  const bb = art.getBoundingClientRect();
  el.querySelector('.lbbg').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' });
  el.querySelectorAll('button').forEach((x) => (x.style.opacity = 0));
  art
    .animate(
      vis
        ? [{ transform: fromTo(b, bb) }, { transform: fromTo(r, bb) }]
        : [
            { transform: fromTo(b, bb), opacity: 1 },
            { transform: fromTo(b, bb) + ' scale(.9)', opacity: 0 },
          ],
      { duration: 360, easing: EASE, fill: 'forwards' },
    )
    .finished.then(end, end);
}
function lbApply() {
  const art = LB.el.querySelector('.lbart');
  art.style.transform = LB.z === 1 && !LB.x && !LB.y ? '' : `translate(${LB.x}px,${LB.y}px) scale(${LB.z})`;
}
function lbZoom(f, cx, cy) {
  const art = LB.el.querySelector('.lbart'),
    r = art.getBoundingClientRect(),
    z = Math.max(1, Math.min(8, LB.z * f)),
    k = z / LB.z;
  /* zoom around the point under the fingers or the pointer */
  const ox = r.left,
    oy = r.top;
  LB.x += (cx - ox) * (1 - k);
  LB.y += (cy - oy) * (1 - k);
  LB.z = z;
  if (z === 1) LB.x = LB.y = 0;
  lbApply();
}
document.addEventListener('keydown', (e) => {
  if (LB) {
    if (e.key === 'Escape') lbClose();
    else if (e.key === 'ArrowRight') lbGo(1);
    else if (e.key === 'ArrowLeft') lbGo(-1);
    else return;
    e.preventDefault();
  } else if (e.key === 'Escape' && document.getElementById('insp')?.classList.contains('full')) inspPage(false);
});
document.addEventListener('click', (e) => {
  if (LB) {
    if (LB.dragged) return void (LB.dragged = false);
    if (e.target.closest('.lbx') || e.target.classList.contains('lbbg')) lbClose();
    else if (e.target.closest('.lbnav')) lbGo(e.target.closest('.lbnav').classList.contains('next') ? 1 : -1);
    return;
  }
  const t = e.target.closest('.ins-tile');
  if (t) return lbOpen(+t.dataset.insp);
  if (e.target.closest('#inspGo')) inspPage(true);
  else if (e.target.closest('#inspBack')) inspPage(false);
});
/* fingers: one swipes to the next design (or moves a zoomed one), two pinch */
document.addEventListener('pointerdown', (e) => {
  if (!LB || !e.target.closest('.lbart, .lbbg')) return;
  LB.pts.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY });
  LB.d0 = null;
});
document.addEventListener('pointermove', (e) => {
  if (!LB || !LB.pts.has(e.pointerId)) return;
  const p = LB.pts.get(e.pointerId),
    dx = e.clientX - p.x,
    dy = e.clientY - p.y;
  p.x = e.clientX;
  p.y = e.clientY;
  if (LB.pts.size === 2) {
    const [a, b] = [...LB.pts.values()],
      d = Math.hypot(a.x - b.x, a.y - b.y);
    if (LB.d0) lbZoom(d / LB.d0, (a.x + b.x) / 2, (a.y + b.y) / 2);
    LB.d0 = d;
    LB.dragged = true;
  } else if (LB.z > 1) {
    LB.x += dx;
    LB.y += dy;
    lbApply();
    LB.dragged = true;
  } else {
    /* swiping: the design follows the finger sideways */
    const ox = e.clientX - p.x0;
    LB.el.querySelector('.lbart').style.transform = `translateX(${ox}px)`;
    if (Math.abs(ox) > 6) LB.dragged = true;
  }
});
function lbUp(e) {
  if (!LB || !LB.pts.has(e.pointerId)) return;
  const p = LB.pts.get(e.pointerId);
  LB.pts.delete(e.pointerId);
  LB.d0 = null;
  if (LB.z > 1 || LB.pts.size) return;
  const ox = e.clientX - p.x0;
  if (Math.abs(ox) > 60) lbGo(ox < 0 ? 1 : -1);
  else LB.el.querySelector('.lbart').style.transform = '';
}
document.addEventListener('pointerup', lbUp);
document.addEventListener('pointercancel', lbUp);
/* trackpad pinch and Ctrl + wheel zoom; double click resets */
document.addEventListener(
  'wheel',
  (e) => {
    if (!LB) return;
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) lbZoom(Math.exp(-e.deltaY / 100), e.clientX, e.clientY);
    else if (LB.z > 1) {
      LB.x -= e.deltaX;
      LB.y -= e.deltaY;
      lbApply();
    }
  },
  { passive: false },
);
document.addEventListener('dblclick', (e) => {
  if (!LB || !e.target.closest('.lbart')) return;
  if (LB.z > 1) {
    LB.z = 1;
    LB.x = LB.y = 0;
    lbApply();
  } else lbZoom(2.5, e.clientX, e.clientY);
});
