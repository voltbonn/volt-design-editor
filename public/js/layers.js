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
/* a page background as CSS: a transparent page is a checkerboard */
const bgCss = (bg) =>
  bg === 'transparent'
    ? `repeating-conic-gradient(var(--c-checker) 0 25%, var(--c-white) 0 50%) 0 0 / 12px 12px`
    : PAL[bg];
const swatchCss = (p) =>
  `background:${p.photo ? `url('${esc(p.photoSrc || PATHS.examplePhoto)}') center/cover` : bgCss(p.bg)}`;
const trig = (pop, lead, label, cls = '') =>
  `<button class="dd ${cls}" data-pop="${pop}" aria-haspopup="true" aria-expanded="false">${lead}<span class="lbl">${label}</span>${ms('expand_more')}</button>`;
const colorName = (k, n) => (k === 'multi' ? multiName(n) : cname(k));
const colorLabel = (n) => {
  const v = pvOf(n);
  return n.color === 'auto'
    ? `Auto <small>(${colorName(autoColor(n, v), n)})</small>`
    : !allowed(n, v).has(n.color)
      ? `<s>${colorName(n.color, n)}</s> <small>→ Auto (${colorName(autoColor(n, v), n)})</small>`
      : colorName(n.color, n);
};
/* the colour of a block: a field to type in, with the colours and variables below it (js/vartable.js) */
const colorTrig = (n) => colorField(n);
function fmtThumb(f, c) {
  const r = FMT[f].h / FMT[f].w,
    w = Math.min(40, Math.round(26 / r)),
    h = Math.round(w * r);
  return `<svg class="th" width="${w + 2}" height="28" viewBox="0 0 ${w + 2} 28" aria-hidden="true"><rect x="1" y="${(28 - h) / 2}" width="${w}" height="${h}" rx="2" fill="${c}"/></svg>`;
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
/* the rotation of an icon: a dotted circle with an arrow along its edge, from the top (0°) round to the angle
   (clockwise for plus, anticlockwise for minus), and its name */
function rotIcon(deg) {
  const c = 12,
    R = 8,
    rad = (a) => (a * Math.PI) / 180,
    pt = (a, r = R) => [c + r * Math.sin(rad(a)), c - r * Math.cos(rad(a))],
    f = (v) => +v.toFixed(2),
    P = (p) => `${f(p[0])} ${f(p[1])}`;
  let s = `<circle cx="${c}" cy="${c}" r="${R}" fill="none" stroke="currentColor" stroke-width="1.2" stroke-dasharray="0.9 2.24"/><circle cx="${c}" cy="${c - R}" r="1.9" fill="currentColor"/>`;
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
        /* the text field (js/textedit.js): bold and italic as they look, the marks faint */
        `<div class="tx" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Text" data-id="${n.id}" data-k="text" dir="auto" spellcheck="true" data-ph="${esc(phOf(n, inBar(n.id)))}" title="**bold**, _italic_, {{variable}}, an empty line starts a new paragraph. Right click: variables">${txHtml(n.text || '', n.id)}</div>`
      );
    case 'icon':
      return (
        (n.bind?.icon
          ? trig(
              `icon:${n.id}`,
              `<span class="ico">${iconThumb(iconKey(varValueFor(n.id, n.bind.icon)) || n.icon)}</span>`,
              bindLabel(n.bind.icon, varValueFor(n.id, n.bind.icon)),
            )
          : trig(`icon:${n.id}`, `<span class="ico">${iconThumb(n.icon)}</span>`, esc(iconOf(n.icon).label))) +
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
        imagePick(n)
      );
    case 'divider':
      return (
        (inGrid ? '' : trig(`dw:${n.id}`, '', DIV_W.find((s) => s[0] === +n.width)?.[1] || `${n.width}px`)) +
        colorTrig(n)
      );
    case 'claim':
      return trig(`lang:${n.id}`, '', esc(LANG_NAME[n.lang] || n.lang)) + colorTrig(n);
    case 'qr': {
      /* what it says (js/qr.js: what is too much marked red, the count), its quality, the logo in its middle (its
         size and script), colour and width */
      const fmt = fmtOf(D),
        want = qrHasLogo(n) ? qrLogoPx(n, fmt) : 0,
        lw = qrLogoOf(n, QRW[n.id] || +n.width || 920, fmt),
        e = QR_ECC.find(([v]) => v === qrEcc(n));
      return (
        qrField(n) +
        trig(`qecc:${n.id}`, '', `<small class="pre">Quality:</small> ${e[1]}`) +
        trig(
          `qlogo:${n.id}`,
          want ? `<span class="ico">${logoSvg(n.script, 'currentColor', 10)}</span>` : '',
          !want
            ? 'No logo'
            : lw === want
              ? `Logo ${lw}px`
              : `Logo ${lw ? lw + 'px' : 'off'} <small>(${want}px is too big here)</small>`,
        ) +
        '<span class="fbreak"></span>' +
        colorTrig(n) +
        (inGrid ? '' : trig(`qw:${n.id}`, '', `Width ${n.width}px`))
      );
    }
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
/* the photo of an image block: choose one, or take it from a variable (then its value here is shown) */
function imagePick(n) {
  const b = n.bind?.asset,
    val = b ? varValueFor(n.id, b) : '',
    src = (b && imageSrc(val)) || n.src;
  return (
    `<div class="pickrow"><label class="pick"><span class="th ${esc(n.style)}" style="${src ? `background-image:url('${src}')` : ''}">${src ? '' : ms(n.style === 'person' ? 'person' : 'image')}</span>${b ? `<span class="grow">${bindLabel(b, /^data:/.test(val) ? 'uploaded' : val.replace(/^asset:/, ''))}</span>` : n.src ? 'Change photo…' : 'Choose photo…'}<input class="vh" type="file" accept="image/*" data-file="${n.id}"></label>` +
    `<button class="dd vuse" data-pop="vbind:${n.id}" aria-haspopup="true" aria-expanded="false" title="Take the photo from a variable">${b ? ms('expand_more') : VAR_ICON}</button></div>`
  );
}
/* where a block of a grid group sits: column and row (from 1), columns × rows */
function gridPos(n) {
  const g = GINFO[n.id];
  if (!g) return '';
  if (g.spot)
    return `<span class="gpos" title="A special place of the Volt logo on the page. Drag it in the preview to another place or into the grid">${spotName(FMT[fmtOf(D)], g.spot)}</span>`;
  const X = g.cx ? 'centred across' : `column ${g.x + 1}`,
    Y = g.cy ? 'centred down' : `row ${g.y + 1}`;
  return `<span class="gpos" title="${X[0].toUpperCase() + X.slice(1)}, ${Y}, ${g.w} column${g.w > 1 ? 's' : ''} wide, ${g.h} row${g.h > 1 ? 's' : ''} high. Drag it in the preview to move it, drag its edges to resize it">${g.cx ? 'X mid' : `X${g.x + 1}`} · ${g.cy ? 'Y mid' : `Y${g.y + 1}`} · ${g.w}×${g.h}</span>`;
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
/* the badge on the right of a group or page head: its type (Column, Row, Grid, Free) */
const typeBadge = (o) =>
  `<span class="gbadge tbadge" title="${esc(GROUP_TYPES.find((t) => t[0] === o.dir)?.[1] || '')}, change it in the menu">${DIR_NAME[o.dir] || 'Column'}</span>`;
/* a group or text that goes on on the next page when the page is full */
const ovfBadge = `<span class="gbadge obadge" title="Automatic overflow: when the page is full, it goes on on the next page">Overflow</span>`;
/* where turning overflow on would help (see overflowHints): a short note with one button */
const ovfHint = (key) =>
  LAST?.hints?.some((h) => h.key === key)
    ? `<div class="ohint"><span>Some blocks run past the end of the page. This looks like a good place to let them continue on the next page.</span><button class="ohbtn" data-ohint="${key}">Turn on overflow</button></div>`
    : '';
/* kidsHtml: the blocks inside a group, when they are given (the part of a group on one page) */
function layer(n, parent = null, kidsHtml = null) {
  const inFree = parent && parent.dir === 'free',
    inGrid = (parent && parent.dir === 'grid') || inFree,
    hdl = `<button class="handle" data-handle="${n.id}" aria-label="Drag to move" title="Drag to move">${ms('menu')}</button>`,
    menu = (cls, label) =>
      `<button class="${cls}" data-pop="node:${n.id}" aria-haspopup="true" aria-expanded="false" title="Type, duplicate, delete">${label}${ms('expand_more')}</button>`,
    pos = inFree ? freePos(n) : inGrid ? gridPos(n) : '';
  const shut = !!n.collapsed,
    kids = (empty) =>
      `<div class="kids" data-kids="${n.id}">${(kidsHtml ?? n.children.map((c) => layer(c, n)).join('')) || `<div class="empty">${empty}</div>`}</div>`;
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
    const vb = isBarIn(n, parent) ? '' : varBoxOf(n);
    return `<div class="node sec${shut ? ' shut' : ''}${vb ? ' hasv' : ''}" data-node="${n.id}"><div class="shd hd">${hdl}${menu('hmenu', `<span>Group</span>`)}<span class="grow"></span><span class="ginfo">${isRepeat(n) ? `<span class="gbadge" title="Repeats once per row of its table">${n.vars.rows.length}×</span>` : ''}${typeBadge(n)}${gap}${n.overflow ? ovfBadge : ''}${pos}</span>${fold(n.id, shut)}${vb}${ovfHint(n.id)}</div>${kids('Empty. Drag blocks here.')}</div>`;
  }
  return `<div class="node" data-node="${n.id}"><div class="card"><div class="hd">${hdl}${menu('bmenu', `<b>${BLOCKS[n.type][1]}</b>`)}<span class="grow"></span>${n.type === 'text' && n.overflow ? ovfBadge : ''}${pos}</div><div class="fields">${fields(n, inGrid && !(parent && parent.dir === 'grid' && smallGrid(n)) && !(n.type === 'logo' && n.g?.spot))}</div>${ovfHint(n.id)}</div></div>`;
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
/* the rest of a group on a later page (after an automatic page break): only the line on its left, and a link
   to the group's head, where its settings are */
const contNode = (n, items) =>
  `<div class="node sec cont${n.collapsed ? ' shut' : ''}" data-cont="${n.id}"><div class="chd"><button class="clink" data-goto="${n.id}" title="Show the head of the group, with its settings">${n.collapsed ? 'Group collapsed · ' : ''}Settings from the group above</button></div><div class="kids" data-kids="${n.id}">${items}</div></div>`;
/* a block or group in the list, in parts by the pages it is on: [{p (page in the preview), html}]. A group that
   goes on on the next page is cut there: its head and the blocks of the first page, then the rest */
function pieces(n, parent) {
  const P = LAST,
    at = P.pageOf[n.id] ?? 0;
  if (!splittable(n)) return [{ p: at, html: layer(n, parent) }];
  let all = [];
  for (const c of n.children) all.push(...pieces(c, n));
  /* in a grid the blocks of the first page come first */
  if (n.dir === 'grid')
    all = all
      .map((x, i) => [x, i])
      .sort((a, b) => a[0].p - b[0].p || a[1] - b[1])
      .map((x) => x[0]);
  const runs = [];
  for (const x of all) {
    const last = runs[runs.length - 1];
    if (last && last.p === x.p) last.items.push(x.html);
    else runs.push({ p: x.p, items: [x.html] });
  }
  if (runs.length < 2) return [{ p: at, html: layer(n, parent, runs[0] ? runs[0].items.join('') : null) }];
  return runs.map((r, j) => ({ p: r.p, html: j ? contNode(n, r.items.join('')) : layer(n, parent, r.items.join('')) }));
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
  t.innerHTML = segs
    .map((blocks, k) => {
      const pg = D.pages[k],
        head = `<div class="node phead" data-node="${heads[k]}" data-phead="${k}"><button class="pgbtn" data-pop="page:p${k}" aria-haspopup="true" aria-expanded="false" title="Background, how the blocks are arranged (gap, alignment), overflow, download, delete">${ms('settings')}<span>${pageName(k)}</span>${ms('expand_more')}</button><span class="pline"></span>${pg.overflow === false ? `<span class="pflag" title="Automatic overflow is off: what doesn't fit is cut off">No overflow</span>` : ''}${typeBadge(pg)}${fold('p' + k, !!pg.collapsed)}</div>`,
        /* the page and each of its automatic pages fold on their own */
        folds = pg.foldAuto || [],
        S = pageSec(pg, blocks);
      let all = [];
      for (const n of blocks) all.push(...pieces(n, S));
      if (S.dir === 'grid')
        all = all
          .map((x, i) => [x, i])
          .sort((a, b) => a[0].p - b[0].p || a[1] - b[1])
          .map((x) => x[0]);
      let hide = !!pg.collapsed,
        cur = firstOut(k);
      const body = all
          .map((x) => {
            let head = '';
            if (x.p > cur && P.pages[x.p]?.auto) {
              cur = x.p;
              const id = P.pages[x.p].start.id;
              hide = folds.includes(id);
              head = `<div class="pauto" data-auto="${id}"><span class="pline"></span><button data-pop="auto:${id}" aria-haspopup="true" aria-expanded="false" title="Present from here, or convert to a fixed page">Automatic page break <small>Page ${x.p + 1}</small></button><span class="pline"></span>${fold('auto:' + id, hide)}</div>`;
            }
            return head + (hide ? x.html.replace('<div class="node', '<div class="pfold node') : x.html);
          })
          .join(''),
        empty =
          blocks.length || pg.collapsed
            ? ''
            : '<div class="empty pe">Empty page. Add text, icons, images or mini templates.</div>',
        acts = `<div class="pacts"><button class="pact" data-addpage="${k}" title="A new page after this one">${ms('add')}Add page</button><button class="pact" data-pop="add:${heads[k + 1] || ''}" aria-haspopup="true" aria-expanded="false">${ms('add')}Add block${ms('expand_more')}</button></div>`;
      return `<section class="pg${pg.collapsed ? ' shut' : ''}${hide ? ' endshut' : ''}" aria-label="${pageName(k)}">${head}${ovfHint('p' + k)}${pageVarBox(k)}<div class="blist" data-page="${k}">${body}${empty}</div>${acts}</section>`;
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
    tx = a && a.classList && a.classList.contains('tx') ? txSel(a) : null,
    s = a && a.selectionStart,
    e = a && a.selectionEnd,
    sc = document.getElementById('pscroll').scrollTop;
  renderBar();
  renderTree();
  document.querySelectorAll('#tree textarea').forEach(grow);
  document.getElementById('pscroll').scrollTop = sc;
  if (tid && tx) {
    const t = document.querySelector(`#tree .tx[data-id="${tid}"]`);
    if (t) {
      t.focus({ preventScroll: true });
      txSetSel(t, tx[0], tx[1]);
    }
  } else if (tid) {
    const t = document.querySelector(`#tree textarea[data-id="${tid}"]`);
    if (t) {
      t.focus({ preventScroll: true });
      try {
        t.setSelectionRange(s, e);
      } catch (_) {}
    }
  }
}
/* "Turn on overflow" in a hint: the group, text or page may go on on the next page (and so may its page) */
document.addEventListener('click', (e) => {
  const b = e.target.closest?.('[data-ohint]');
  if (!b) return;
  const key = b.dataset.ohint;
  if (/^p\d+$/.test(key)) D.pages[+key.slice(1)].overflow = true;
  else {
    const n = find(key)?.node;
    if (!n) return;
    n.overflow = true;
    D.pages[pageIndexOf(key)].overflow = true;
  }
  render();
});
