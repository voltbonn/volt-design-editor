/* ================= UI helpers ================= */
const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const ms = (n) => `<span class="ms" aria-hidden="true">${n}</span>`;
function find(nid, n = D.root, parent = null) {
  if (n.id === nid) return { node: n, parent };
  if (n.children)
    for (const c of n.children) {
      const r = find(nid, c, n);
      if (r) return r;
    }
  return null;
}
const contains = (a, nid) => a.id === nid || (a.children || []).some((c) => contains(c, nid));
function multiSvg(k, white) {
  const m = MULTI[k],
    col = (r) =>
      r === 'fg'
        ? white
          ? PAL.purple
          : PAL.white
        : r === 'bg'
          ? white
            ? PAL.white
            : PAL.purple
          : r === 'accent'
            ? PAL['purple-light']
            : r;
  return `<svg viewBox="0 0 ${m.w} ${m.h}" aria-hidden="true">${m.clip ? `<clipPath id="mc-${k}"><path d="${m.clip.d}"/></clipPath>` : ''}<g${m.clip ? ` clip-path="url(#mc-${k})"` : ''}>${m.parts.map(([r, p]) => `<path d="${p.d}" fill="${col(r)}"/>`).join('')}</g></svg>`;
}
function iconThumb(k) {
  const ic = iconOf(k);
  if (ic.multiOnly) return multiSvg('news');
  if (ic.paths)
    return `<svg viewBox="0 0 ${ic.w} ${ic.h}" fill="currentColor" aria-hidden="true">${ic.ds.map((p) => `<path d="${p}"/>`).join('')}</svg>`;
  return `<i style="-webkit-mask-image:url('${ic.url}');mask-image:url('${ic.url}')"></i>`;
}
const logoSvg = (script, fill, h = 14) => {
  const a = logoArt(script, 920);
  return `<svg viewBox="0 0 ${a.w} ${a.h}" fill="${fill}" style="height:${h}px;width:auto;flex:none" aria-hidden="true">${a.ds.map((p) => `<path d="${p}"/>`).join('')}</svg>`;
};
const swatchCss = (p) =>
  `background:${p.photo ? `url('${esc(p.photoSrc || PATHS.examplePhoto)}') center/cover` : PAL[p.bg]}`;
const trig = (pop, lead, label, cls = '') =>
  `<button class="dd ${cls}" data-pop="${pop}" aria-haspopup="true" aria-expanded="false">${lead}<span class="lbl">${label}</span>${ms('expand_more')}</button>`;
const colorName = (k, n) => (k === 'multi' ? multiName(n) : cname(k));
const colorLabel = (n) => {
  const v = pvOf(n);
  return n.color === 'auto' || !allowed(n, v).has(n.color)
    ? `Auto <small>(${colorName(autoColor(n, v), n)})</small>`
    : colorName(n.color, n);
};
const colorTrig = (n) =>
  trig(`color:${n.id}`, `<span class="sw0" style="background:${swatchOf(n, pvOf(n))}"></span>`, colorLabel(n));
function fmtThumb(f, c) {
  const r = FMT[f].h / FMT[f].w,
    w = Math.min(40, Math.round(26 / r)),
    h = Math.round(w * r);
  return `<svg class="th" width="${w + 2}" height="28" viewBox="0 0 ${w + 2} 28" aria-hidden="true"><rect x="1" y="${(28 - h) / 2}" width="${w}" height="${h}" rx="2" fill="${c}"/></svg>`;
}
/* small picture of a page's layout: where the content and the logo sit (k: scale) */
function layoutThumb(f, p, c, bg, k = 1) {
  const L = layoutOf(p),
    r = FMT[f].h / FMT[f].w,
    W = r < 1 ? Math.min(44, Math.round(20 / r)) : 24,
    H = r < 1 ? Math.round(W * r) : Math.round(W * r),
    pad = Math.max(3, Math.round((H * FMT[f].pad) / FMT[f].h));
  const bars = [14, 11, 16].map((bw) => [
    L.align === 'center' ? (W - bw) / 2 : L.align === 'right' ? W - 3 - bw : 3,
    bw,
  ]);
  const y0 = L.anchor === 'bottom' ? H - pad - 13 : L.anchor === 'middle' ? (H - 13) / 2 : pad;
  let s = `<svg class="th" width="${(W + 2) * k}" height="${(H + 2) * k}" viewBox="-1 -1 ${W + 2} ${H + 2}" aria-hidden="true"><rect x="0" y="0" width="${W}" height="${H}" rx="2" fill="${bg}"/>`;
  if (L.anchor === 'split') {
    s += `<rect x="3" y="${pad}" width="16" height="3" rx="1" fill="${c}"/><rect x="3" y="${pad + 5}" width="12" height="3" rx="1" fill="${c}"/><rect x="3" y="${H - pad - 4}" width="14" height="3" rx="1" fill="${c}"/>`;
  } else
    bars.forEach(([x, bw], i) => {
      s += `<rect x="${x}" y="${y0 + i * 5}" width="${bw}" height="3" rx="1" fill="${c}"/>`;
    });
  const lg = p.logo || {};
  if (lg.show && +lg.size < 920) {
    const pos = lg.pos || 'tl',
      lw = +lg.size <= 80 ? 4 : 7,
      lx = pos[1] === 'l' ? 3 : pos[1] === 'r' ? W - 3 - lw : (W - lw) / 2,
      ly = pos[0] === 't' ? Math.max(2, pad - 3) : H - Math.max(2, pad - 3) - 2;
    s += `<rect x="${lx}" y="${ly}" width="${lw}" height="2.5" rx="1" fill="${clr('highlight')}"/>`;
  }
  return s + '</svg>';
}

/* ================= top bar and the top of the panel =================
   Top bar: Home, the name, zoom, Grid & Helplines, Save. Top of the panel: the format of the document, Export */
function renderBar() {
  document.getElementById('guidesBtn').setAttribute('aria-pressed', UI.guides);
  renderPresBtn();
  const f = fmtOf(D),
    b = document.getElementById('fmtBtn');
  if (b) b.innerHTML = `${fmtThumb(f, PAL.white)}<span class="lbl">${esc(FMT[f].name)}</span>${ms('expand_more')}`;
}

/* the picture of a bar chart: bars standing side by side (side) or lying below each other */
function chartIcon(side) {
  const r = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1"/>`;
  return `<svg class="cico" viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true">${side ? r(3, 13, 5, 8) + r(9.5, 8, 5, 13) + r(16, 3, 5, 18) : r(3, 3, 8, 5) + r(3, 9.5, 13, 5) + r(3, 16, 18, 5)}</svg>`;
}
/* small pictures of the corner radius of an image: rounded (event), round (person), sharp corners (3:4) */
function shapeIcon(style) {
  const sh =
    style === 'person'
      ? '<circle cx="12" cy="12" r="9"/>'
      : style === 'event'
        ? '<rect x="3" y="3" width="18" height="18" rx="6"/>'
        : '<rect x="5.25" y="3" width="13.5" height="18"/>';
  return `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true">${sh}</svg>`;
}
/* the rotation of an icon: a circle with an arrow along its edge, from the top (0°) round to the angle
   (clockwise for plus, anticlockwise for minus), and its name */
function rotIcon(deg) {
  const c = 12,
    R = 8,
    rad = (a) => (a * Math.PI) / 180,
    pt = (a, r = R) => [c + r * Math.sin(rad(a)), c - r * Math.cos(rad(a))],
    f = (v) => +v.toFixed(2),
    P = (p) => `${f(p[0])} ${f(p[1])}`;
  let s = `<circle cx="${c}" cy="${c}" r="${R}" fill="none" stroke="currentColor" stroke-width="1.6" opacity=".35"/><circle cx="${c}" cy="${c - R}" r="1.9" fill="currentColor"/>`;
  if (deg) {
    /* the arrowhead sits on the circle: its tip on the angle, its back 30° before it; the arc runs up to it */
    const dir = Math.sign(deg),
      head = Math.min(30, Math.abs(deg) + 18),
      tip = pt(deg),
      bk = pt(deg - dir * head),
      end = deg - dir * head * 0.6,
      large = Math.abs(end) > 180 ? 1 : 0,
      L = Math.hypot(tip[0] - bk[0], tip[1] - bk[1]),
      n = [((tip[1] - bk[1]) / L) * 3.2, (-(tip[0] - bk[0]) / L) * 3.2];
    if (dir * end > 1)
      s += `<path d="M${P(pt(0))}A${R} ${R} 0 ${large} ${dir > 0 ? 1 : 0} ${P(pt(end))}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>`;
    s += `<path d="M${P(tip)}L${P([bk[0] + n[0], bk[1] + n[1]])}L${P([bk[0] - n[0], bk[1] - n[1]])}Z" fill="currentColor" stroke="currentColor" stroke-width=".6" stroke-linejoin="round"/>`;
  }
  return `<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">${s}</svg>`;
}
const rotName = (deg) => (deg ? `Rotation ${deg > 0 ? '+' : '−'}${Math.abs(deg)}°` : 'No rotation');

/* Shrink to fit / Grow to fit of a text, shown next to its size */
const fitTag = (n) =>
  n.shrink || n.grow
    ? ` <small class="pre">· ${n.shrink && n.grow ? 'Fit width' : n.shrink ? 'Shrink to fit' : 'Grow to fit'}</small>`
    : '';

/* ================= layers ================= */
function fields(n, inGrid = false) {
  switch (n.type) {
    case 'text':
      return (
        trig(`size:${n.id}`, '', TS[n.size].name + fitTag(n)) +
        colorTrig(n) +
        `<textarea data-id="${n.id}" data-k="text" aria-label="Text" rows="1" dir="auto" placeholder="${esc(phOf(n, inBar(n.id)))}" title="**bold**, _italic_, an empty line starts a new paragraph">${esc(n.text)}</textarea>`
      );
    case 'icon':
      return (
        trig(`icon:${n.id}`, `<span class="ico">${iconThumb(n.icon)}</span>`, esc(iconOf(n.icon).label)) +
        colorTrig(n) +
        '<span class="fbreak"></span>' +
        trig(`rot:${n.id}`, `<span class="ico">${rotIcon(+n.rot || 0)}</span>`, rotName(+n.rot || 0)) +
        (inGrid ? '' : trig(`iw:${n.id}`, '', `Width ${n.size}px`))
      );
    case 'image':
      return (
        trig(
          `style:${n.id}`,
          `<span class="ico">${shapeIcon(n.style)}</span>`,
          `<small class="pre">Corner radius:</small> ${IMG_STYLE.find((s) => s[0] === n.style)[1]}`,
          'wide',
        ) +
        (inGrid ? '' : trig(`imgw:${n.id}`, '', `Width ${n.width}px`)) +
        `<label class="pick"><span class="th ${esc(n.style)}" style="${n.src ? `background-image:url('${n.src}')` : ''}">${n.src ? '' : ms(n.style === 'person' ? 'person' : 'image')}</span>${n.src ? 'Change photo…' : 'Choose photo…'}<input class="vh" type="file" accept="image/*" data-file="${n.id}"></label>`
      );
    case 'divider':
      return (
        (inGrid ? '' : trig(`dw:${n.id}`, '', DIV_W.find((s) => s[0] === +n.width)?.[1] || `${n.width}px`)) +
        colorTrig(n)
      );
    case 'claim':
      return trig(`lang:${n.id}`, '', esc(LANG_NAME[n.lang] || n.lang)) + colorTrig(n);
    case 'logo':
      return (
        trig(
          `script:${n.id}`,
          `<span class="ico">${logoSvg(n.script, 'currentColor', 12)}</span>`,
          SCRIPT_NAME[n.script] || n.script,
        ) +
        colorTrig(n) +
        (inGrid
          ? ''
          : '<span class="fbreak"></span>' +
            trig(
              `lw:${n.id}`,
              '',
              `<small class="pre">Width:</small> ${LOGO_W.find(([v]) => v === (+n.width || 920))?.[1] || `${n.width}px`}`,
            ))
      );
  }
  return '';
}
/* where a block of a grid group sits: column and row (from 1), columns × rows */
function gridPos(n) {
  const g = GINFO[n.id];
  if (!g) return '';
  return `<span class="gpos" title="Column ${g.x + 1}, row ${g.y + 1}, ${g.w} column${g.w > 1 ? 's' : ''} wide, ${g.h} row${g.h > 1 ? 's' : ''} high. Drag it in the preview to move it, drag its edges to resize it">X${g.x + 1} · Y${g.y + 1} · ${g.w}×${g.h}</span>`;
}
/* the head of a group or block: its name opens a menu (type and gap of a group, duplicate, delete);
   on the right, the place in a grid group */
/* where a block of a free group sits: px from the top left of the group, width × height */
function freePos(n) {
  const f = FINFO[n.id];
  if (!f) return '';
  return `<span class="gpos" title="${f.x}px from the left and ${f.y}px from the top of the group, ${f.w} × ${f.h}px. Drag it in the preview to move it, drag its edges to resize it">X ${f.x} · Y ${f.y} · ${f.w}×${f.h}</span>`;
}
/* the button at the right of a group or page head that hides its content (kept in the file).
   Material Symbols Rounded unfold_more / unfold_less (not in the icon font) */
const UNFOLD = {
  more: 'm480-236 93-93q12-12 29-12t29 12q12 12 12 29t-12 29L508-148q-6 6-13 8.5t-15 2.5q-8 0-15-2.5t-13-8.5L329-271q-12-12-12-29t12-29q12-12 29-12t29 12l93 93Zm0-484-93 93q-12 12-29 12t-29-12q-12-12-12-29t12-29l123-123q6-6 13-8.5t15-2.5q8 0 15 2.5t13 8.5l123 123q12 12 12 29t-12 29q-12 12-29 12t-29-12l-93-93Z',
  less: 'm480-284-96 96q-11 11-28 11t-28-11q-11-11-11-28t11-28l124-124q6-6 13-8.5t15-2.5q8 0 15 2.5t13 8.5l124 124q11 11 11 28t-11 28q-11 11-28 11t-28-11l-96-96Zm0-392 96-96q11-11 28-11t28 11q11 11 11 28t-11 28L508-592q-6 6-13 8.5t-15 2.5q-8 0-15-2.5t-13-8.5L328-716q-11-11-11-28t11-28q11-11 28-11t28 11l96 96Z',
};
const unfoldIcon = (k, size = 22) =>
  `<svg class="unf" viewBox="0 -960 960 960" width="${size}" height="${size}" fill="currentColor" aria-hidden="true"><path d="${UNFOLD[k]}"/></svg>`;
const fold = (id, shut) =>
  `<button class="ib fold" data-fold="${id}" aria-expanded="${!shut}" aria-label="${shut ? 'Expand' : 'Collapse'}" title="${shut ? 'Show the content' : 'Hide the content'}">${unfoldIcon(shut ? 'more' : 'less')}</button>`;
function layer(n, parent = null) {
  const inFree = parent && parent.dir === 'free',
    inGrid = (parent && parent.dir === 'grid') || inFree,
    hdl = `<button class="handle" data-handle="${n.id}" aria-label="Drag to move" title="Drag to move">${ms('menu')}</button>`,
    menu = (cls, label) =>
      `<button class="${cls}" data-pop="node:${n.id}" aria-haspopup="true" aria-expanded="false" title="Type, duplicate, delete">${label}${ms('expand_more')}</button>`,
    pos = inFree ? freePos(n) : inGrid ? gridPos(n) : '';
  const shut = !!n.collapsed,
    kids = (empty) =>
      `<div class="kids" data-kids="${n.id}">${n.children.map((c) => layer(c, n)).join('') || `<div class="empty">${empty}</div>`}</div>`;
  if (isChart(n)) {
    const side = n.dir !== 'column',
      acts = `<div class="cacts"><button class="pact" data-addbar="${n.id}">${ms('add')}Add bar</button><button class="pact" data-addlayer="${n.id}:free" title="Icons and more anywhere over the chart, e.g. an arrow">${groupIcon('free')}Add free layer</button><button class="pact" data-addlayer="${n.id}:grid" title="Blocks on the page grid, over the chart">${groupIcon('grid')}Add grid layer</button></div>`;
    return `<div class="node sec bchart${shut ? ' shut' : ''}" data-node="${n.id}"><div class="shd hd">${hdl}${menu('bmenu', `${chartIcon(side)}<b>Bar chart</b>`)}<span class="grow"></span>${pos}${fold(n.id, shut)}</div>${kids('No bars yet.')}${acts}</div>`;
  }
  if (isBarIn(n, parent)) {
    const set = `<div class="bset"><label class="bval" title="How high the bar is (how wide, when the bars lie below each other): 100 % is the whole chart">Height in percent:<span class="pin"><input type="number" inputmode="decimal" min="0" max="100" step="any" value="${esc(barPct(n))}" data-value="${n.id}" aria-label="Height in percent"><span aria-hidden="true">%</span></span></label>${trig(`color:${n.id}`, `<span class="sw0" style="background:${swatchOf(n, pvOf(n))}"></span>`, colorLabel(n), 'bcol')}</div>`;
    return `<div class="node sec cbar${shut ? ' shut' : ''}" data-node="${n.id}"><div class="shd hd">${hdl}${menu('hmenu', `<span>Bar</span>`)}<span class="grow"></span>${pos}${fold(n.id, shut)}${set}</div>${kids('Empty. Drag blocks here.')}</div>`;
  }
  if (n.type === 'section') {
    const gap =
      n.dir === 'column'
        ? `<span class="gbadge" title="Gap between the blocks, change it in the menu">Gap ${n.gap}</span>`
        : '';
    return `<div class="node sec${shut ? ' shut' : ''}" data-node="${n.id}"><div class="shd hd">${hdl}${menu('hmenu', `<span>${DIR_NAME[n.dir] || 'Column'}</span>`)}<span class="grow"></span>${gap}${pos}${fold(n.id, shut)}</div>${kids('Empty. Drag blocks here.')}</div>`;
  }
  return `<div class="node" data-node="${n.id}"><div class="card"><div class="hd">${hdl}${menu('bmenu', `<b>${BLOCKS[n.type][1]}</b>`)}<span class="grow"></span>${pos}</div><div class="fields">${fields(n, inGrid)}</div></div></div>`;
}
/* the number of page k in the preview (automatic pages count too) */
const firstOut = (k) =>
  Math.max(
    0,
    LAST.pages.findIndex((p) => p.set === k),
  );
const pageName = (k) => `Page ${firstOut(k) + 1}`;
/* the list: per page its head (settings), its blocks with the automatic page breaks between them,
   and "Add page" and "Add block" at its end */
function renderTree() {
  renderTree0();
  if (typeof initSort === 'function') initSort();
  if (typeof presMark === 'function') presMark();
}
function renderTree0() {
  const t = document.getElementById('tree'),
    P = LAST,
    segs = [[]],
    heads = ['__p0'];
  for (const n of D.root.children) {
    if (n.type === 'pagebreak') {
      segs.push([]);
      heads.push(n.id);
    } else segs[segs.length - 1].push(n);
  }
  const autoAt = {};
  P.pages.forEach((p, i) => {
    if (p.auto) autoAt[p.start.id] = i;
  });
  t.innerHTML = segs
    .map((blocks, k) => {
      const pg = D.pages[k],
        head = `<div class="node phead" data-node="${heads[k]}" data-phead="${k}"><button class="pgbtn" data-pop="page:p${k}" aria-haspopup="true" aria-expanded="false" title="Layout, background, overflow, download, delete">${ms('settings')}<span>${pageName(k)}</span>${ms('expand_more')}</button><span class="pline"></span>${pg.overflow === false ? `<span class="pflag" title="Automatic overflow is off: what doesn't fit is cut off">No overflow</span>` : ''}${fold('p' + k, !!pg.collapsed)}</div>`,
        /* the page and each of its automatic pages fold on their own */
        folds = pg.foldAuto || [];
      let hide = !!pg.collapsed;
      const body = blocks
          .map((n) => {
            let head = '';
            if (autoAt[n.id] != null) {
              hide = folds.includes(n.id);
              head = `<div class="pauto" data-auto="${n.id}"><span class="pline"></span><button data-pop="auto:${n.id}" aria-haspopup="true" aria-expanded="false" title="Present from here, or convert to a fixed page">Automatic page break <small>Page ${autoAt[n.id] + 1}</small></button><span class="pline"></span>${fold('auto:' + n.id, hide)}</div>`;
            }
            const l = layer(n);
            return head + (hide ? l.replace('<div class="node', '<div class="pfold node') : l);
          })
          .join(''),
        empty =
          blocks.length || pg.collapsed
            ? ''
            : '<div class="empty pe">Empty page. Add text, icons, images or mini templates.</div>',
        acts = `<div class="pacts"><button class="pact" data-addpage="${k}" title="A new page after this one">${ms('add')}Add page</button><button class="pact" data-pop="add:${heads[k + 1] || ''}" aria-haspopup="true" aria-expanded="false">${ms('add')}Add block${ms('expand_more')}</button></div>`;
      return `<section class="pg${pg.collapsed ? ' shut' : ''}${hide ? ' endshut' : ''}" aria-label="${pageName(k)}">${head}<div class="blist" data-page="${k}">${body}${empty}</div>${acts}</section>`;
    })
    .join('');
}
function grow(t) {
  t.style.height = 'auto';
  t.style.height = t.scrollHeight + 4 + 'px';
}
let RENDERING = false;
function render() {
  RENDERING = true;
  try {
    LAST = paginate(D);
    fixColors();
    /* drawn first: the layers list shows where the blocks of grid groups ended up */
    TREE_SIG = sigOf(LAST);
    draw();
    renderBar();
    renderTree();
    document.querySelectorAll('#tree textarea').forEach(grow);
  } finally {
    RENDERING = false;
  }
  noteChange();
}
/* the page split changed while typing: redraw the list, keep the cursor where it was */
function refreshTree() {
  const a = document.activeElement,
    tid = a && a.dataset && a.dataset.id,
    s = a && a.selectionStart,
    e = a && a.selectionEnd,
    sc = document.getElementById('pscroll').scrollTop;
  renderBar();
  renderTree();
  document.querySelectorAll('#tree textarea').forEach(grow);
  document.getElementById('pscroll').scrollTop = sc;
  if (tid) {
    const t = document.querySelector(`#tree textarea[data-id="${tid}"]`);
    if (t) {
      t.focus({ preventScroll: true });
      try {
        t.setSelectionRange(s, e);
      } catch (_) {}
    }
  }
}
