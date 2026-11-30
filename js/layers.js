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
          ? '#502379'
          : '#fff'
        : r === 'bg'
          ? white
            ? '#fff'
            : '#502379'
          : r === 'accent'
            ? '#9F83B9'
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
  const r = FMT[f].h / 1080;
  return `<svg class="th" width="${Math.round(26 / r) + 2}" height="28" viewBox="0 0 ${Math.round(26 / r) + 2} 28" aria-hidden="true"><rect x="1" y="1" width="${Math.round(26 / r)}" height="26" rx="2" fill="${c}"/></svg>`;
}
/* small picture of a layout: where the content and the logo sit */
function layoutThumb(f, L, c, bg) {
  const r = FMT[f].h / 1080,
    W = 24,
    H = Math.round(W * r),
    p = Math.max(3, Math.round((H * FMT[f].pad) / FMT[f].h)),
    cx = L.align === 'center';
  const bars = [0, 1, 2].map((i) => {
    const bw = i === 0 ? 14 : i === 1 ? 11 : 16,
      x = cx ? (W - bw) / 2 : 3;
    return [x, bw];
  });
  let y0 = L.anchor === 'bottom' ? H - p - 14 : p + (L.logo[0] === 't' && L.logo !== 'tr' ? 6 : 0);
  let s = `<svg class="th" width="${W + 2}" height="${H + 2}" viewBox="-1 -1 ${W + 2} ${H + 2}" aria-hidden="true"><rect x="0" y="0" width="${W}" height="${H}" rx="2" fill="${bg}"/>`;
  if (L.anchor === 'split') {
    s += `<rect x="3" y="${p}" width="16" height="3" rx="1" fill="${c}"/><rect x="3" y="${p + 5}" width="12" height="3" rx="1" fill="${c}"/><rect x="3" y="${H - p - 4}" width="14" height="3" rx="1" fill="${c}"/>`;
  } else
    bars.forEach(([x, bw], i) => {
      s += `<rect x="${x}" y="${y0 + i * 5}" width="${bw}" height="3" rx="1" fill="${c}"/>`;
    });
  const lw = L.logo === 'tc' ? 5 : 7,
    lx = L.logo[1] === 'l' ? 3 : L.logo[1] === 'r' ? W - 3 - lw : (W - lw) / 2,
    ly = L.logo[0] === 't' ? Math.max(2, p - 3) : H - Math.max(2, p - 3) - 3;
  return s + `<rect x="${lx}" y="${ly}" width="${lw}" height="3" rx="1" fill="#FF2BD6"/></svg>`;
}

/* ================= top bar ================= */
function renderBar() {
  const F = FMT[D.fmt],
    tot = LAST.pages.length,
    min = LAST.content;
  document.getElementById('bar').innerHTML =
    trig('fmt', fmtThumb(D.fmt, '#fff'), `${F.name}`) +
    `<div class="steps" role="group" aria-label="Number of pages"><button id="pgMinus" aria-label="One page less" title="${tot <= min ? 'Every page has content. Delete a page break to remove a page.' : 'One page less'}"${tot <= min ? ' disabled' : ''}>${ms('remove')}</button><span>${tot} ${tot === 1 ? 'page' : 'pages'}</span><button id="pgPlus" aria-label="One page more" title="One page more">${ms('add')}</button></div>` +
    `<button class="tog" id="guidesBtn" aria-pressed="${UI.guides}" title="Show grid, paddings, gaps and page edges">${ms('grid_4x4')}Guides</button>` +
    `<span class="grow"></span><label class="btn soft" title="Open a project file (.volt or .json)">${ms('folder_open')}Open<input class="vh" type="file" accept=".volt,.json,application/json,application/zip" id="openFile"></label>` +
    `<button class="btn" data-pop="export" aria-haspopup="true" aria-expanded="false">${ms('download')}Export</button>`;
}

/* ================= layers ================= */
function fields(n) {
  switch (n.type) {
    case 'text':
      return (
        trig(`size:${n.id}`, '', TS[n.size].name) +
        colorTrig(n) +
        `<textarea data-id="${n.id}" data-k="text" aria-label="Text" rows="1" dir="auto">${esc(n.text)}</textarea><span class="tip"><code>**bold**</code> <code>_italic_</code> · empty line = new paragraph</span>`
      );
    case 'icon':
      return (
        trig(`icon:${n.id}`, `<span class="ico">${iconThumb(n.icon)}</span>`, esc(iconOf(n.icon).label)) +
        trig(`iw:${n.id}`, '', `Width ${n.size}px`) +
        colorTrig(n)
      );
    case 'image':
      return (
        trig(`style:${n.id}`, '', IMG_STYLE.find((s) => s[0] === n.style)[1]) +
        trig(`imgw:${n.id}`, '', `Width ${n.width}px`) +
        `<label class="pick"><span class="th" style="${n.src ? `background-image:url('${n.src}')` : ''}">${n.src ? '' : ms(n.style === 'person' ? 'person' : 'image')}</span>${n.src ? 'Change photo…' : 'Choose photo…'}<input class="vh" type="file" accept="image/*" data-file="${n.id}"></label>`
      );
    case 'divider':
      return trig(`dw:${n.id}`, '', DIV_W.find((s) => s[0] === +n.width)[1]) + colorTrig(n);
    case 'claim':
      return trig(`lang:${n.id}`, '', esc(LANG_NAME[n.lang] || n.lang)) + colorTrig(n);
    case 'logo':
      return (
        trig(
          `script:${n.id}`,
          `<span class="ico">${logoSvg(n.script, 'currentColor', 12)}</span>`,
          SCRIPT_NAME[n.script] || n.script,
        ) + colorTrig(n)
      );
  }
  return '';
}
function layer(n) {
  const hdl = `<button class="handle" data-handle="${n.id}" aria-label="Drag to move" title="Drag to move">${ms('menu')}</button>`,
    del = (l) => `<button class="ib" data-del="${n.id}" aria-label="${l}" title="${l}">${ms('delete')}</button>`;
  if (n.type === 'pagebreak')
    return `<div class="node pbreak" data-node="${n.id}"><div class="pbl">${hdl}<span>Page break</span>${del('Delete page break')}</div></div>`;
  if (n.type === 'section')
    return `<div class="node sec" data-node="${n.id}"><div class="shd hd">${hdl}<div class="dirs" role="group" aria-label="Direction"><button data-dir="${n.id}:row" class="${n.dir === 'row' ? 'on' : ''}" aria-pressed="${n.dir === 'row'}">Row</button><button data-dir="${n.id}:column" class="${n.dir === 'column' ? 'on' : ''}" aria-pressed="${n.dir === 'column'}">Column</button></div><span class="grow"></span>${n.dir === 'row' ? '<span class="fixgap">Gap 40</span>' : trig(`gap:${n.id}`, '', `Gap ${n.gap}`)}${del('Delete row or column')}</div><div class="kids">${n.children.map(layer).join('') || '<div class="empty">Empty. Drag blocks here.</div>'}</div></div>`;
  return `<div class="node" data-node="${n.id}"><div class="card"><div class="hd">${hdl}<b>${BLOCKS[n.type][1]}</b>${del('Delete')}</div><div class="fields">${fields(n)}</div></div></div>`;
}
/* settings above every page: layout (with logo or claim), background, download */
function pageHead(i) {
  const p = D.pages[i],
    L = layoutsOf(D.fmt).find((l) => l.id === p.layout) || layoutsOf(D.fmt)[0],
    multi = LAST.pages.length > 1,
    st = LAST.pages[i].start;
  return `<div class="phead" data-page="${i}"><div class="pt"><b>${multi ? `Page ${i + 1}` : 'Page'}</b>${st.kind === 'auto' ? '<small>continues automatically</small>' : ''}<span class="grow"></span><button class="ib" data-pop="pexp:p${i}" aria-haspopup="true" aria-expanded="false" aria-label="Download page ${i + 1}" title="Download this page">${ms('download')}</button></div>
 <div class="pf">${trig('layout:p' + i, layoutThumb(D.fmt, L, '#fff', '#ffffff40'), L.name)}${trig('bg:p' + i, `<span class="sw0" style="${swatchCss(p)}"></span>`, p.photo ? 'Photo' : cname(p.bg))}</div></div>`;
}
function renderTree() {
  const t = document.getElementById('tree'),
    kids = D.root.children,
    P = LAST;
  document.getElementById('resetBtn').style.display = kids.length ? '' : 'none';
  if (!kids.length && P.pages.length === 1) {
    t.innerHTML =
      pageHead(0) +
      `<div class="start"><b>Start with an example</b><div class="tgrid">${TEMPLATES.map((t, i) => `<button class="tcard" data-tpl="${i}"><canvas data-th="${i}" aria-hidden="true"></canvas><span>${esc(t.name)}<br><small>${esc(t.description)}</small></span></button>`).join('')}</div><p>Or add blocks one by one below.</p></div>`;
    drawThumbs();
    return;
  }
  const at = {};
  P.pages.forEach((p, i) => {
    if (p.start.id) at[p.start.id] = i;
  });
  const empty = (i) => (P.pages[i].blocks.length ? '' : '<div class="empty pe">Empty page</div>');
  let h = pageHead(0) + empty(0);
  for (const n of kids) {
    if (n.type === 'pagebreak') {
      h += layer(n);
      if (at[n.id] != null) h += pageHead(at[n.id]) + empty(at[n.id]);
      continue;
    }
    if (at[n.id] != null) h += pageHead(at[n.id]);
    h += layer(n);
  }
  P.pages.forEach((p, i) => {
    if (p.start.kind === 'extra') h += pageHead(i) + empty(i);
  });
  t.innerHTML = h;
}
function drawThumbs() {
  document.querySelectorAll('canvas[data-th]').forEach((c) => {
    const k = c.dataset.th,
      d = TEMPLATES[k]?.doc;
    if (!d) return;
    const H = FMT[d.fmt].h,
      s = 0.2;
    c.width = 216;
    c.height = Math.round(H * s);
    renderPost(c.getContext('2d'), d, s);
  });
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
    renderBar();
    renderTree();
    document.querySelectorAll('#tree textarea').forEach(grow);
    TREE_SIG = sigOf(LAST);
    draw();
  } finally {
    RENDERING = false;
  }
}
/* the page split changed while typing: redraw the list, keep the cursor where it was */
function refreshTree() {
  const a = document.activeElement,
    tid = a && a.dataset && a.dataset.id,
    s = a && a.selectionStart,
    e = a && a.selectionEnd,
    sc = document.getElementById('panel').scrollTop;
  renderBar();
  renderTree();
  document.querySelectorAll('#tree textarea').forEach(grow);
  document.getElementById('panel').scrollTop = sc;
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
