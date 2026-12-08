/* ================= popup dropdowns ================= */
let POP = null;
function closePop(focus) {
  if (!POP) return;
  POP.el.remove();
  const a = document.querySelector(POP.sel);
  if (a) {
    a.setAttribute('aria-expanded', 'false');
    if (focus) a.focus();
  }
  POP = null;
}
function selOf(a) {
  return a.id ? '#' + a.id : `[data-pop="${a.dataset.pop}"]`;
}
function openPop(anchor) {
  const key = anchor.dataset.pop;
  if (POP && POP.key === key) {
    closePop();
    return;
  }
  closePop();
  if (!anchor.closest('#view')) anchor.scrollIntoView({ block: 'nearest' });
  const el = document.createElement('div');
  el.className = /^(export|pexp|savefile)/.test(key) ? 'pop xpop' : 'pop';
  if (anchor.closest('#view')) el.classList.add('inview');
  el.setAttribute('role', 'listbox');
  document.body.append(el);
  POP = { key, el, sel: selOf(anchor) };
  anchor.setAttribute('aria-expanded', 'true');
  fillPop();
  const search = el.querySelector('.psearch');
  /* a menu with a search field: type right away (it opens at the top, where your languages are) */
  if (search && !matchMedia('(pointer: coarse)').matches) {
    search.focus({ preventScroll: true });
  } else
    (el.querySelector('.on:not(:disabled)') || el.querySelector('button:not(:disabled),label'))?.focus({
      preventScroll: true,
    });
}
function fillPop() {
  const st = POP.el.scrollTop,
    back =
      POP.back != null && !POP.key.startsWith('page:')
        ? `<button class="opt back" data-v="__back">${ms('chevron_left')}<span class="grow">${pageName(POP.back)}</span></button>`
        : '';
  POP.el.innerHTML = back + buildPop(POP.key);
  POP.el.classList.toggle('xpop', /^(export|pexp|savefile)/.test(POP.key));
  placePop();
  POP.el.scrollTop = st;
}
function placePop() {
  if (!POP) return;
  const a = document.querySelector(POP.sel),
    el = POP.el;
  if (!a) {
    closePop();
    return;
  }
  a.setAttribute('aria-expanded', 'true');
  const r = a.getBoundingClientRect();
  el.style.maxHeight = '';
  el.style.minWidth = el.querySelector('.opt') ? Math.max(240, Math.min(r.width, 420)) + 'px' : '';
  const below = innerHeight - r.bottom - 10,
    above = r.top - 10,
    h = el.scrollHeight;
  let top;
  if (h <= below || below >= above) {
    top = r.bottom + 6;
    el.style.maxHeight = below - 6 + 'px';
  } else {
    const hh = Math.min(h, above - 6);
    top = r.top - 6 - hh;
    el.style.maxHeight = above - 6 + 'px';
  }
  el.style.top = Math.max(8, Math.min(top, innerHeight - Math.min(h, innerHeight - 16) - 8)) + 'px';
  el.style.left = Math.max(8, Math.min(r.left, innerWidth - el.offsetWidth - 8)) + 'px';
}
/* small pictures of the group types: bars side by side, stacked, or a grid of squares */
function groupIcon(t) {
  const r = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.5"/>`;
  const shapes =
    t === 'row'
      ? r(3, 5, 5, 14) + r(9.5, 5, 5, 14) + r(16, 5, 5, 14)
      : t === 'column'
        ? r(4, 3, 16, 5) + r(4, 9.5, 16, 5) + r(4, 16, 16, 5)
        : t === 'free'
          ? r(2.5, 4, 9, 7) + r(12, 2.5, 8, 9.5) + r(6, 14, 13, 7)
          : r(3, 3, 8, 8) + r(13, 3, 8, 8) + r(3, 13, 8, 8) + r(13, 13, 8, 8);
  return `<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true">${shapes}</svg>`;
}
/* ---- the parts every menu is built from, so all menus look and work the same ----
   menuHead: a small heading. opt: one option (an icon or picture, a bold title, a lighter line below,
   a value on the right, a check mark when chosen; danger: red, for deleting). optToggle: an option with
   a switch. All styles are in css/popups.css (.pop h4, .opt, .opt.otog) */
const menuHead = (t) => `<h4>${t}</h4>`;
const opt = (v, lead, label, { sub = '', meta = '', on = false, danger = false, cls = '', disabled = false } = {}) =>
  `<button class="opt${on ? ' on' : ''}${danger ? ' danger' : ''}${cls ? ' ' + cls : ''}" data-v="${esc(v)}" role="option" aria-selected="${on}"${disabled ? ' disabled' : ''}>${lead ? `<span class="lead">${lead}</span>` : ''}<span class="grow">${label}${sub ? `<small>${sub}</small>` : ''}</span>${meta ? `<span class="meta">${meta}</span>` : ''}${ms('check').replace('class="ms"', 'class="ms chk"')}</button>`;
const optToggle = (v, label, sub, on) =>
  `<button class="opt otog" data-v="${esc(v)}" role="switch" aria-checked="${!!on}"><span class="grow">${label}${sub ? `<small>${sub}</small>` : ''}</span><span class="sw-t${on ? ' on' : ''}" aria-hidden="true"><i></i></span></button>`;
/* the colour menu of a block. Under every colour its contrast to what is behind the block; the ones that don't
   work here are crossed out. A chosen colour that doesn't work here stays chosen (ringed, it comes back when it
   works again) and Auto is used meanwhile */
function colorGrid(n) {
  const cur = n.color,
    v = pvOf(n),
    ok = allowed(n, v),
    a = autoColor(n, v),
    B = checksContrast(n) ? behindOf(n, v) : null,
    need = needOf(n),
    kept = cur && cur !== 'auto' && !ok.has(cur);
  const why = (c) => colorWhy(n, c, v);
  const ratio = (c) => (B && c !== 'multi' ? fmtRatio(ratioTo(c, B)) : '');
  const sw = (c) => {
    const on = cur === c,
      dis = !ok.has(c),
      r = ratio(c);
    return `<span class="swc${dis ? ' no' : ''}"><button class="sw${on ? ' on' : ''}${on && dis ? ' kept' : ''}" data-v="${c}" style="background:${PAL[c]}" title="${cname(c)}${r ? ` · contrast ${r}` : ''}${dis ? ` · doesn’t work here (${why(c)})` : ''}" aria-label="${cname(c)}${dis ? ', doesn’t work here' : ''}"${dis ? ' disabled' : ''}>${on ? `<span class="ms" style="color:${LIGHTISH.includes(c) ? PAL['purple-dark'] : PAL.white}">check</span>` : ''}</button>${r ? `<small>${r}</small>` : ''}</span>`;
  };
  const chip = (c, label, bg) => {
    const dis = c !== 'auto' && !ok.has(c),
      r = c === 'white' ? ratio(c) : '',
      on = cur === c || (c === 'auto' && kept);
    return `<button class="chip${on ? ' on' : ''}${c === 'white' && kept && cur === 'white' ? ' kept' : ''}${c === 'multi' ? ' wide' : ''}" data-v="${c}"${dis ? ` disabled title="Doesn’t work here (${why(c)})"` : ''}><span class="sw0" style="width:18px;height:18px;border-radius:3px;background:${bg};box-shadow:inset 0 0 0 1.5px ${PAL['purple-light']}"></span>${label}${r ? `<small>${r}</small>` : ''}</button>`;
  };
  const am = a === 'multi' ? MULTI_CSS[n.icon === 'love' ? 'rainbow' : 'multi'] : PAL[a];
  return `<div class="cgrid">${chip('auto', `Auto <small>(${colorName(a, n)})</small>`, am)}${chip('white', 'White', PAL.white)}${hasMulti(n) ? chip('multi', multiName(n), MULTI_CSS[n.icon === 'love' ? 'rainbow' : 'multi']) : ''}
 <span class="lbl">Light</span>${HUES.map((h) => sw(h + '-light')).join('')}<span class="lbl">Normal</span>${HUES.map((h) => sw(h)).join('')}<span class="lbl">Dark</span>${HUES.map((h) => sw(h + '-dark')).join('')}
 ${colorNote(n, v, { ok, a, B, need, kept })}</div>`;
}
/* the note below the colours: the minimum contrast and what is behind the block, why colours don't work, and
   what is used instead of a chosen colour that doesn't work here */
function colorNote(n, v, { ok, a, B, need, kept }) {
  const what =
    n.type === 'qr'
      ? 'a QR code (as for text, so phones can read it)'
      : n.type === 'text'
        ? isBig(n)
          ? 'a headline'
          : 'text'
        : n.type === 'icon'
          ? isBig(n)
            ? 'a big icon'
            : 'an icon up to 120px'
          : 'this block';
  const lines = [];
  if (kept) {
    lines.push(
      `<b>${esc(colorName(n.color, n))} doesn’t work here (${esc(colorWhy(n, n.color, v))}).</b> It stays chosen and comes back when it works again; meanwhile Auto (${esc(colorName(a, n))}) is used.`,
    );
  }
  if (checksContrast(n) && B !== undefined) {
    lines.push(
      B
        ? `Minimum contrast for ${what}: <b>${fmtRatio(need)}</b> to what is behind it (${B.flat ? esc(cname(B.near)) : B.light ? 'a light image' : 'an image'}). The numbers are the contrast of each color.`
        : `Minimum contrast for ${what}: <b>${fmtRatio(need)}</b>. Nothing is behind it on this transparent page, so every color works.`,
    );
    if (B && ![...ok].some((c) => c === 'multi' || ratioTo(c, B) >= need))
      lines.push(
        `No color reaches ${fmtRatio(need)} here, so the ones that come closest are allowed. Try another background or a bigger size.`,
      );
  }
  if (n.type === 'logo') lines.push('The Volt logo is white or purple only.');
  else if (checksContrast(n)) {
    const k = behindKind(n, v);
    lines.push(
      k === 'any'
        ? 'On white, purple and photos every color with enough contrast works.'
        : `On ${esc(cname(B.near))} only ${esc(cname(k).toLowerCase())} tones, white, purple and purple dark.`,
    );
    if (n.type !== 'logo') lines.push('Auto is white or purple, purple dark when both have too little contrast.');
    if (hasMulti(n)) lines.push(`${multiName(n)} works on white and purple.`);
  }
  return lines.map((l) => `<span class="cnote">${l}</span>`).join('');
}
const pIdx = (nid) => +(nid || 'p0').slice(1);
/* ---- the settings of a group, the same for a page (a page is a group): its type, and for a column flow the gap
   and where its blocks sit, for a row flow where they sit in its height. Options are "g.<key>:<value>" ---- */
function groupMenu(o, bar = false) {
  const head = (t) => menuHead(t);
  let h =
    head('Type') +
    GROUP_TYPES.map(([v, l, s]) => opt('g.dir:' + v, groupIcon(v), l, { sub: s, on: o.dir === v })).join('');
  if (o.dir === 'column' && !bar) {
    h += head('Gap') + GAPS.map(([v, l, s]) => opt('g.gap:' + v, '', l, { sub: s, on: +o.gap === v })).join('');
    h +=
      head('Blocks sit') +
      COL_ALIGNS.map(([v, l]) => opt('g.align:' + v, alignIcon(v), l, { on: (o.align || 'left') === v })).join('');
  }
  if (o.dir === 'row')
    h +=
      head('Blocks sit') +
      ROW_ALIGNS.map(([v, l]) => opt('g.va:' + v, alignIcon(v), l, { on: (o.va || 'top') === v })).join('');
  return h;
}
/* small pictures of where the blocks sit: three bars on the left, centred or on the right; three columns at the
   top, in the middle or at the bottom */
function alignIcon(a) {
  const r = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.5"/>`;
  const col = (x0) => r(x0(14), 4, 14, 4) + r(x0(10), 10, 10, 4) + r(x0(16), 16, 16, 4);
  const shapes =
    a === 'left'
      ? col(() => 4)
      : a === 'center'
        ? col((w) => 12 - w / 2)
        : a === 'right'
          ? col((w) => 20 - w)
          : [
              [4, 12],
              [10, 8],
              [16, 14],
            ]
              .map(([x, h]) => r(x, a === 'top' ? 4 : a === 'middle' ? 12 - h / 2 : 20 - h, 4, h))
              .join('');
  return `<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true">${shapes}</svg>`;
}
/* a choice in groupMenu: changes o (a group, or a page with its blocks kids) */
function setGroup(o, v, kids = o.children, box = null) {
  const [k, val] = v.slice(2).split(':');
  if (k === 'dir') {
    const n = { id: o.id, dir: o.dir, children: kids };
    if (val === 'grid' && o.dir === 'row') gridFromRow(n);
    if (val === 'free' && o.dir !== 'free') freeFromLayout(n, box);
    o.dir = val;
  } else if (k === 'gap') o.gap = +val;
  else o[k] = val;
}
/* the export menu: raster images, vector files and print. Every option is a solid button;
   the size and paper choices are small segmented toggles at the right of a heading */
const seg = (label, items) =>
  `<div class="seg" role="group" aria-label="${label}">${items
    .map(([v, t, on]) => `<button class="sg${on ? ' on' : ''}" data-v="${v}" aria-pressed="${on}">${t}</button>`)
    .join('')}</div>`;
const xhd = (title, right = '') => `<div class="xhd"><h4>${title}</h4>${right}</div>`;
const mm = (v) => String(Math.round(v * 10) / 10);
const bleedMm = () => UI.bleed ?? PRINT.bleed;
function printSize() {
  const [w, h] = paperMm(),
    b = bleedMm();
  return `${mm(w + 2 * b)} × ${mm(h + 2 * b)} mm`;
}
function printNote() {
  const [w, h] = paperMm(),
    b = bleedMm();
  return (
    `${hasPaper(fmtOf(D)) ? UI.din + ', ' : ''}${mm(w)} × ${mm(h)} mm` +
    (b ? ` plus ${mm(b)} mm bleed on every side, which the background and photo run into.` : ', no bleed.') +
    ` Colors in CMYK for ${esc(PRINT.profileName)} (${esc(PRINT.condition)}). Fonts (Inter Black, Ubuntu) and color profile embedded.`
  );
}
/* typing a bleed: update the size and the note, keep the menu open */
function setBleed(el) {
  const v = parseFloat(String(el.value).replace(',', '.'));
  if (!isFinite(v)) return;
  UI.bleed = Math.max(0, Math.min(PRINT.maxBleed, v));
  const m = POP?.el.querySelector('.opt[data-v^="print"] .meta'),
    t = POP?.el.querySelector('#bleedTip');
  if (m) m.textContent = printSize();
  if (t) t.innerHTML = printNote();
  noteChange();
}
function exportPop(i) {
  const n = LAST.pages.length,
    F = FMT[fmtOf(D)],
    multi = i == null && n > 1,
    hasDin = hasPaper(fmtOf(D)),
    sc = UI.scale || 1,
    bl = bleedMm(),
    [W, H] = worldSize(D, n, 0),
    [pw, ph] = paperMm(),
    s = i == null ? '' : ':' + i,
    px = (w, h) => `${w * sc} × ${h * sc}`;
  const scales = seg(
    'Size',
    EXPORT.scales.map((v) => [`scale:${v}`, `${v}x`, sc === v]),
  );
  const paper = hasDin
    ? seg(
        'Paper',
        Object.keys(DIN_SIZES).map((k) => [`din:${k}`, k, UI.din === k]),
      )
    : '';
  const x = (v, icon, label, o) => opt(v, ms(icon), label, { ...o, cls: 'xopt' });
  const zipSub = `Every page on its own, as ZIP (${n} files)`;
  const raster = multi
    ? x('zip-png', 'folder_zip', 'PNG', { sub: zipSub, meta: px(F.w, F.h) }) +
      x('zip-jpg', 'folder_zip', 'JPG', { sub: zipSub, meta: px(F.w, F.h) }) +
      x('all-png', 'image', 'PNG', { sub: 'All pages in one image', meta: px(W, H) }) +
      x('all-jpg', 'image', 'JPG', { sub: 'All pages in one image', meta: px(W, H) })
    : x('png' + s, 'image', 'PNG', { sub: 'Sharp, for posting', meta: px(F.w, F.h) }) +
      x('jpg' + s, 'image', 'JPG', { sub: 'Smaller file', meta: px(F.w, F.h) });
  const pdfMeta = hasDin ? `${UI.din}, ${mm(pw)} × ${mm(ph)} mm` : `${mm(pw)} × ${mm(ph)} mm`;
  const vector =
    x('pdf' + s, 'picture_as_pdf', 'PDF', {
      sub: multi ? `One PDF page per page, ${n} pages` : 'Real text, for sharing',
      meta: pdfMeta,
    }) +
    x('svg' + s, 'shapes', 'SVG', {
      sub: multi ? zipSub : 'For Figma, Illustrator and the web',
      meta: `${F.w} × ${F.h}`,
    });
  const print =
    `<div class="xrow"><label class="xlbl" for="bleedIn">Bleed</label><span class="xin"><input id="bleedIn" type="number" inputmode="decimal" min="0" max="${PRINT.maxBleed}" step="0.5" value="${bl}" data-bleed aria-describedby="bleedTip"><span>mm</span></span></div>` +
    x('print' + s, 'picture_as_pdf', 'PDF/X-4 in CMYK', {
      sub: multi ? `Ready for print, ${n} pages` : 'Ready for print',
      meta: printSize(),
    }) +
    `<p class="xnote" id="bleedTip">${printNote()}</p>`;
  return (
    `<div class="xsec">${xhd('Raster image', scales)}${raster}</div>` +
    `<div class="xsec">${xhd('Vector', paper)}${vector}</div>` +
    `<div class="xsec">${xhd('Print', paper)}${print}</div>`
  );
}
function buildPop(key) {
  const [kind, nid] = key.split(':'),
    n = nid && find(nid)?.node;
  switch (kind) {
    case 'savefile':
      return (
        menuHead(`Save file`) +
        `<p class="xnote sfnote">Your design in one file, with all its images. It stays editable: keep it as a backup, send it to others, and open it again on the start page.</p>` +
        opt('savefile', ms('folder_zip'), 'Download save file', { sub: esc(saveFileName()), cls: 'xopt' }) +
        `<p class="xnote">${CUR.lastSaved ? `Last saved in this browser ${esc(ago(CUR.lastSaved))}.` : 'Your designs are also kept in this browser.'}</p>`
      );
    case 'dfmt': {
      const cur = fmtOf(D);
      return FMT_CATS.map(
        ([c, name]) =>
          menuHead(name) +
          Object.entries(FMT)
            .filter(([, f]) => f.cat === c)
            .map(([k, f]) => opt(k, fmtThumb(k, PAL.purple), f.name, { sub: f.sub, meta: f.ratio, on: cur === k }))
            .join(''),
      ).join('');
    }
    case 'page': {
      const k = pIdx(nid),
        p = D.pages[k],
        f = fmtOf(D),
        on = p.overflow !== false;
      return (
        menuHead(`${pageName(k)}`) +
        opt('go:bg', `<span class="sw0" style="${swatchCss(p)}"></span>`, 'Background', {
          meta: p.photo ? 'Photo' : cname(p.bg),
        }) +
        opt('go:pexp', ms('download'), 'Download this page') +
        (presRunning()
          ? opt('present', presIcon('start'), 'Show this page in the presentation')
          : opt('present', presIcon('start'), 'Start presentation from here', { sub: 'In a new window' })) +
        opt('duplicate', ms('content_copy'), 'Duplicate page', {
          sub: LAST.pages.some((q, j) => j > firstOut(k) && q.auto && setOf(D, j) === k)
            ? 'Only what is on this page, not the automatic pages after it'
            : '',
        }) +
        /* the page is a group: the same settings as every group */
        `<div class="gset"><h4 class="gshd">Group settings of the page</h4><p class="gsnote">A page is a group: the same settings as every group.</p>${groupMenu(p)}</div>` +
        `<hr>` +
        optToggle(
          'overflow',
          'Automatic overflow',
          'When the page is full, the rest continues on automatic pages with the same settings. Off: what doesn’t fit is cut off.',
          on,
        ) +
        (D.pages.length > 1
          ? `<hr>` +
            opt('delete', ms('delete'), 'Delete page', {
              sub: blocksOfPage(k).length ? 'Its blocks are deleted too' : '',
              danger: true,
            })
          : '')
      );
    }
    case 'auto':
      return (
        `<h4>Automatic page break</h4><p class="pnote">The page before is full, so the rest continues here with the same settings.</p>` +
        opt('yes', presIcon('newpage'), 'Convert to a fixed page', {
          sub: 'Its own settings, the blocks stay where they are',
        }) +
        (presRunning()
          ? opt('present', presIcon('start'), 'Show this page in the presentation')
          : opt('present', presIcon('start'), 'Start presentation from here', { sub: 'In a new window' }))
      );
    case 'bg': {
      const i = pIdx(nid),
        p = D.pages[i];
      return `<h4>Color</h4><div class="bgrid">${BGS.map((b) => `<button class="bsw${!p.photo && p.bg === b ? ' on' : ''}" data-v="${b}" title="${b === 'transparent' ? 'No background: PNG, SVG and PDF are see-through (JPG gets white)' : cname(b)}"><i style="background:${bgCss(b)}">${!p.photo && p.bg === b ? `<span class="ms" style="color:${LIGHTISH.includes(b) ? PAL['purple-dark'] : PAL.white}">check</span>` : ''}</i>${cname(b)}</button>`).join('')}</div>
  <h4>Photo</h4><div class="bgrid"><button class="bsw${p.photo ? ' on' : ''}" data-v="photo"><i style="${swatchCss({ photo: true, photoSrc: p.photoSrc })}">${p.photo ? `<span class="ms" style="color:${PAL.white}">check</span>` : ''}</i>${p.photoSrc ? 'Your photo' : 'Example'}</button><label class="bsw up"><i>${ms('add_photo_alternate')}</i>Upload<input class="vh" type="file" accept="image/*" data-bgfile="${i}"></label></div>`;
    }
    case 'export':
      return exportPop(null);
    case 'pexp':
      return exportPop(firstOut(pIdx(nid)));
    case 'size':
      return (
        TS_ORDER.map((k) => {
          const T = TS[k],
            px = Math.round(3.2 * Math.sqrt(T.size));
          return opt(
            k,
            '',
            `<span class="sizeprev" style="font:${T.fam === 'inter' ? 900 : 400} ${px}px ${T.fam === 'inter' ? 'Inter' : 'Ubuntu'}">${T.name}</span>`,
            { meta: `${Math.round(T.size * 10) / 10}px`, on: n.size === k },
          );
        }).join('') +
        `<hr>` +
        menuHead('Fit every line to the width') +
        optToggle('fit:shrink', 'Shrink to fit', 'Lines too long for the box get smaller', n.shrink) +
        optToggle('fit:grow', 'Grow to fit', 'Shorter lines get bigger, e.g. for a big number', n.grow)
      );
    case 'color':
      return colorGrid(n);
    case 'icon': {
      const v = pvOf(n),
        mk = v.photo ? false : v.bg === 'purple' || v.bg === 'white';
      return `<div class="igrid">${[...ICON_KEYS, ...Object.keys(CUSTOM)]
        .map((k) => {
          const ic = iconOf(k),
            dis = ic.multiOnly && !mk;
          return `<button class="${n.icon === k ? 'on' : ''}" data-v="${esc(k)}" title="${esc(ic.label)}${dis ? ' (purple or white background only)' : ''}" aria-label="${esc(ic.label)}"${dis ? ' disabled' : ''}>${iconThumb(k)}</button>`;
        })
        .join(
          '',
        )}<label title="Upload SVG">${ms('upload')}<input class="vh" type="file" accept=".svg,image/svg+xml" data-svg="${n.id}" aria-label="Upload SVG icon"></label></div>`;
    }
    case 'iw': {
      /* 120px only inside a bar chart (and for icons that already have it) */
      const bar = inBar(n.id);
      return ICON_W.filter(([v, , , only]) => !only || bar || +n.size === v)
        .map(([v, l, s]) => opt(v, '', l, { sub: s, on: +n.size === v }))
        .join('');
    }
    case 'rot':
      return (
        menuHead('Rotation') +
        ICON_ROT.map((v) =>
          opt(v, rotIcon(v), rotName(v), {
            sub: v === 7 || v === -7 ? 'A little tilt' : '',
            on: (+n.rot || 0) === v,
          }),
        ).join('')
      );
    case 'style':
      return (
        menuHead('Corner radius') +
        IMG_STYLE.map(([v, l, s]) => opt(v, shapeIcon(v), l, { sub: s, on: n.style === v })).join('')
      );
    case 'qw':
      return QR_W.map(([v, l, s]) => opt(v, '', l, { sub: s, on: +n.width === v })).join('');
    case 'qecc': {
      /* with the logo in the middle only High and Highest: the cutout covers part of the code. High only when the
         logo fits with it (a bigger logo needs Highest) */
      const logo = qrHasLogo(n),
        cur = qrEcc(n),
        fmt = fmtOf(D),
        w = QRW[n.id] || +n.width || 920,
        lw = qrLogoPx(n, fmt);
      return (
        menuHead('Quality') +
        QR_ECC.map(([v, l, s]) => {
          const low = logo && (v === 'L' || v === 'M'),
            small = logo && v === 'Q' && !qrFits(lw, w, 'Q') && qrFits(lw, w, 'H');
          return opt(v, '', l, {
            sub: low ? 'Not with the logo in the middle' : small ? `Not with the ${lw}px logo at this size` : s,
            on: cur === v,
            disabled: low || small,
          });
        }).join('') +
        `<p class="pnote">The higher the quality, the more of the code may be covered or damaged and it still works. A lower quality makes the code simpler, with fewer and bigger squares, and it holds more characters.</p>`
      );
    }
    case 'qlogo': {
      /* the logo in the middle: Tiny or One column, like every Volt logo, when it fits into the code */
      const fmt = fmtOf(D),
        w = QRW[n.id] || +n.width || 920,
        on = qrHasLogo(n),
        cur = qrLogoPx(n, fmt);
      return (
        menuHead('Volt logo in the middle') +
        opt('none', '', 'No logo', { on: !on }) +
        QR_LOGO_W.map(([v, l]) => {
          const px = v === 80 ? 80 : FMT[fmt].col,
            fits = qrFits(px, w, 'H'),
            up = fits && !qrFits(px, w, qrEcc(n));
          return opt('w:' + v, logoSvg(n.script, 'currentColor', v === 80 ? 8 : 12), l, {
            meta: `${px}px`,
            sub: !fits ? 'Too big for a QR code this wide' : up ? 'Switches to quality Highest' : 'In a round cutout',
            on: on && cur === px,
            disabled: !fits,
          });
        }).join('') +
        (on
          ? menuHead('Script') +
            SCRIPTS.map((sc) =>
              opt('s:' + sc, logoSvg(sc, 'currentColor', 14), SCRIPT_NAME[sc], { on: n.script === sc }),
            ).join('')
          : '')
      );
    }
    case 'imgw':
      return IMG_W.map(([v, l, s]) => opt(v, '', l, { sub: s, on: +n.width === v })).join('');
    case 'dw':
      return DIV_W.map(([v, l, s]) => opt(v, '', l, { meta: s, on: +n.width === v })).join('');
    case 'lang': {
      /* a search field; the languages of the browser first, and again in the whole list */
      const mine = browserLangs(),
        o = (l) => opt(l, '', esc(LANG_NAME[l] || l), { on: n.lang === l, cls: 'lopt' });
      return (
        `<input class="psearch" type="search" placeholder="Search languages" aria-label="Search languages" autocomplete="off" spellcheck="false">` +
        (mine.length ? `<div class="pgrp">${menuHead('Your languages') + mine.map(o).join('')}</div>` : '') +
        `<div class="pgrp">${menuHead(mine.length ? 'All languages' : 'Languages') + LANGS.map(o).join('')}</div>` +
        `<p class="pnote pnone" hidden>No language found.</p>`
      );
    }
    case 'lw':
      return LOGO_W.map(([v, l]) =>
        opt(v, logoSvg(n.script, 'currentColor', v === 80 ? 8 : v === 200 ? 12 : 16), l, {
          meta: v === 200 ? `${FMT[fmtOf(D)].col}px` : v === 920 ? 'All columns' : `${v}px`,
          on: (+n.width || 920) === v,
        }),
      ).join('');
    case 'script':
      return SCRIPTS.map((s) => opt(s, logoSvg(s, 'currentColor', 16), SCRIPT_NAME[s], { on: n.script === s })).join(
        '',
      );
    case 'gap':
      return GAPS.map(([v, l, s]) => opt(v, '', l, { sub: s, on: +n.gap === v })).join('');
    case 'node': {
      if (isChart(n)) {
        const side = n.dir !== 'column';
        return (
          menuHead('Bars') +
          opt('cdir:row', chartIcon(true), 'Columns', { sub: 'Side by side, as high as their value', on: side }) +
          opt('cdir:column', chartIcon(false), 'Rows', { sub: 'Below each other, as wide as their value', on: !side }) +
          '<hr>' +
          opt('dup', ms('content_copy'), 'Duplicate bar chart') +
          opt('del', ms('delete'), 'Delete bar chart', { danger: true })
        );
      }
      const bar = isBarIn(n, find(nid)?.parent),
        isSec = n.type === 'section',
        what = bar ? 'bar' : isSec ? 'group' : 'block';
      /* groups (not free ones, not bars) and texts can go on on the next page */
      const flows = (isSec && !bar && n.dir !== 'free') || n.type === 'text';
      return (
        (isSec ? groupMenu(n, bar) + '<hr>' : '') +
        (flows
          ? optToggle(
              'ovf',
              'Automatic overflow',
              isSec
                ? 'When the page is full, its blocks continue on the next page. Off: it moves on as a whole.'
                : 'When the page is full, its lines continue on the next page. Off: it moves on as a whole.',
              n.overflow === true,
            ) + '<hr>'
          : '') +
        opt('dup', ms('content_copy'), `Duplicate ${what}`, { sub: isSec ? 'With everything in it' : '' }) +
        opt('del', ms('delete'), `Delete ${what}`, {
          sub: isSec && n.children.length ? 'Its blocks are deleted too' : '',
          danger: true,
        })
      );
    }
    case 'add':
      return (
        menuHead(`Blocks`) +
        Object.entries(BLOCKS)
          /* the icon font holds only the symbols the editor uses: the bar chart draws its own picture */
          .map(([k, [ic, l, s]]) =>
            opt('b:' + k, k === 'chart' ? chartIcon(true) : k === 'qr' ? qrIcon() : ms(ic), l, { sub: s }),
          )
          .join('') +
        (SNIPPETS.length
          ? menuHead(`Mini templates`) +
            SNIPPETS.map((t, i) =>
              opt('m:' + i, ms(t.icon || 'widgets'), esc(t.name), { sub: esc(t.description) }),
            ).join('')
          : '')
      );
  }
  return '';
}
function pick(v) {
  if (v === '__back') {
    POP.key = 'page:p' + POP.back;
    POP.back = null;
    fillPop();
    return;
  }
  const [kind, nid] = POP.key.split(':'),
    n = nid && find(nid)?.node;
  let keep = false;
  switch (kind) {
    case 'page': {
      const i = pIdx(nid);
      if (v.startsWith('go:')) {
        POP.key = `${v.slice(3)}:p${i}`;
        POP.back = i;
        fillPop();
        POP.el.querySelector('.opt:not(.back),button:not(.back)')?.focus({ preventScroll: true });
        return;
      }
      if (v.startsWith('g.')) {
        const F = FMT[fmtOf(D)],
          [ox, oy] = worldLayout(D, LAST.pages.length).pos[firstOut(i)];
        setGroup(D.pages[i], v, blocksOfPage(i), [ox + F.m, oy + F.pad, F.cw, F.h - 2 * F.pad]);
        render();
        fillPop();
        return;
      }
      if (v === 'overflow') {
        D.pages[i].overflow = D.pages[i].overflow === false;
        render();
        fillPop();
        return;
      }
      if (v === 'duplicate') {
        closePop(true);
        duplicatePage(i);
        return;
      }
      if (v === 'present') {
        closePop(true);
        startPresentation(fixedKey(D, i));
        return;
      }
      if (v === 'delete') {
        const anchor = document.querySelector(POP.sel),
          nb = blocksOfPage(i).length;
        closePop();
        if (!nb) return deletePage(i);
        showModal(
          `Delete ${pageName(i).toLowerCase()}?`,
          `<p>The page and its ${nb} block${nb === 1 ? '' : 's'} are deleted.</p>`,
          [
            ['Cancel', 'plain'],
            ['Delete page', 'danger', () => deletePage(i)],
          ],
          anchor,
        );
      }
      return;
    }
    case 'dfmt':
      setDocFormat(v);
      closePop(true);
      render();
      fitView();
      return;
    case 'auto':
      closePop();
      if (v === 'present') startPresentation('auto:' + nid);
      if (v === 'yes') convertAuto(nid);
      return;
    case 'bg': {
      const p = D.pages[pIdx(nid)];
      if (v === 'photo') p.photo = true;
      else {
        p.bg = v;
        p.photo = false;
      }
      break;
    }
    case 'savefile':
      closePop(true);
      doExport('savefile');
      return;
    case 'export':
    case 'pexp':
      if (v.startsWith('din:')) {
        UI.din = v.slice(4);
        fillPop();
        noteChange();
        return;
      }
      if (v.startsWith('scale:')) {
        UI.scale = +v.slice(6);
        fillPop();
        return;
      }
      closePop(true);
      doExport(v);
      return;
    case 'size':
      if (v.startsWith('fit:')) {
        const k = v.slice(4);
        if (n[k]) delete n[k];
        else n[k] = true;
        keep = true;
      } else n.size = v;
      break;
    case 'color':
      n.color = v;
      break;
    case 'icon':
      n.icon = v;
      break;
    case 'iw':
      n.size = +v;
      if (n.g) n.g.w = gridCols(FMT[fmtOf(D)], n, FMT[fmtOf(D)].cols);
      break;
    case 'rot':
      if (+v) n.rot = +v;
      else delete n.rot;
      break;
    case 'style':
      n.style = v;
      if (v === 'person' && n.width > 200) n.width = 200;
      break;
    case 'imgw':
      n.width = +v;
      break;
    case 'qw':
      n.width = +v;
      if (n.g) n.g.w = gridCols(FMT[fmtOf(D)], n, FMT[fmtOf(D)].cols);
      break;
    case 'qecc':
      n.ecc = v;
      break;
    case 'qlogo':
      if (v === 'none') n.logo = false;
      else if (v.startsWith('s:')) n.script = v.slice(2);
      else {
        const fmt = fmtOf(D),
          w = QRW[n.id] || +n.width || 920;
        n.logo = true;
        n.logoW = +v.slice(2) === 80 ? 80 : 200;
        /* the logo needs High or Highest, a bigger one Highest */
        if (n.ecc === 'L' || n.ecc === 'M') n.ecc = 'H';
        const px = qrLogoPx(n, fmt);
        if (!qrFits(px, w, qrEcc(n)) && qrFits(px, w, 'H')) n.ecc = 'H';
      }
      break;
    case 'dw':
      n.width = +v;
      break;
    case 'lang':
      n.lang = v;
      break;
    case 'lw':
      n.width = +v;
      if (n.g) n.g.w = gridCols(FMT[fmtOf(D)], n, FMT[fmtOf(D)].cols);
      break;
    case 'script':
      n.script = v;
      break;
    case 'gap':
      n.gap = +v;
      break;
    case 'node':
      if (v === 'ovf') {
        if (n.overflow) delete n.overflow;
        else {
          n.overflow = true;
          /* (nothing goes on on the next page while the page itself may not overflow) */
          D.pages[pageIndexOf(nid)].overflow = true;
        }
        render();
        fillPop();
        return;
      }
      closePop(true);
      if (v === 'dup') return duplicateNode(nid);
      if (v === 'del') {
        detach(nid);
        render();
        return;
      }
      if (v.startsWith('cdir:')) n.dir = v.slice(5);
      else if (v.startsWith('g.')) setGroup(n, v);
      render();
      return;
    case 'add': {
      const [t, k] = v.split(':');
      closePop();
      const add = (nodes, first = false) => {
        /* "Add block" at the end of a page: in front of the page break that ends it */
        let at = nid ? D.root.children.findIndex((c) => c.id === nid) : -1;
        /* a Volt logo on a page that is a grid comes first (and can then go anywhere on the page) */
        if (first) {
          const br = breaksOf(D),
            k = at >= 0 ? br.findIndex((b) => b.id === nid) : br.length;
          at = k > 0 ? D.root.children.indexOf(br[k - 1]) + 1 : 0;
        }
        if (at >= 0) D.root.children.splice(at, 0, ...nodes);
        else D.root.children.push(...nodes);
        render();
        document
          .querySelector(`[data-node="${nodes[0]?.id}"]`)
          ?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      };
      if (t === 'm') {
        snippetBlocks(+k).then(add);
        return;
      }
      const pk = nid ? breaksOf(D).findIndex((b) => b.id === nid) : D.pages.length - 1;
      add([k === 'section' ? N.section() : N[k]()], k === 'logo' && D.pages[pk]?.dir === 'grid');
      return;
    }
  }
  if (keep) {
    render();
    fillPop();
  } else {
    closePop(true);
    render();
  }
}
/* a new bar at the end of the bars of a chart (as big as the last one) */
function addBar(cid) {
  const c = find(cid)?.node;
  if (!c) return;
  const bars = c.children.filter((k) => isBarIn(k, c)),
    last = bars[bars.length - 1],
    b = N.bar(last ? +last.value || 50 : 50);
  if (last && last.color && last.color !== 'auto') b.color = last.color;
  c.children.splice(last ? c.children.indexOf(last) + 1 : 0, 0, b);
  c.collapsed = false;
  render();
  document.querySelector(`[data-node="${b.id}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
/* the claim languages the browser says you speak, in its order */
function browserLangs() {
  const out = [];
  for (const b of navigator.languages || [navigator.language || '']) {
    const c = String(b).toLowerCase(),
      hit =
        LANGS.find((l) => l.toLowerCase() === c) ||
        LANGS.find((l) => l.toLowerCase().split('-')[0] === c.split('-')[0]);
    if (hit && !out.includes(hit)) out.push(hit);
  }
  return out;
}
/* typing in the search field of a menu: only the options that match */
function filterPop(q) {
  q = q.trim().toLowerCase();
  let any = false;
  POP.el.querySelectorAll('.pgrp').forEach((g) => {
    let n = 0;
    g.querySelectorAll('.opt').forEach((o) => {
      const ok = !q || o.textContent.toLowerCase().includes(q) || o.dataset.v.toLowerCase().startsWith(q);
      o.hidden = !ok;
      if (ok) n++;
    });
    g.hidden = !n;
    if (n) any = true;
  });
  /* while searching, each language once */
  if (q) {
    const seen = new Set();
    POP.el.querySelectorAll('.pgrp .opt:not([hidden])').forEach((o) => {
      if (seen.has(o.dataset.v)) o.hidden = true;
      seen.add(o.dataset.v);
    });
    POP.el.querySelectorAll('.pgrp').forEach((g) => (g.hidden = !g.querySelector('.opt:not([hidden])')));
  }
  const none = POP.el.querySelector('.pnone');
  if (none) none.hidden = any;
}
/* a free or grid group over the whole bar chart */
function addLayer(cid, dir) {
  const c = find(cid)?.node;
  if (!c) return;
  const g = N.section([], { dir, gap: 40 });
  c.children.push(g);
  c.collapsed = false;
  render();
  document.querySelector(`[data-node="${g.id}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
/* show or hide the content of a group (its id), a page (p and its number) or an automatic page (auto: and the id
   of its first block); kept in the file. The content springs open and closed */
function setFoldBtn(btn, shut) {
  if (!btn) return;
  btn.setAttribute('aria-expanded', !shut);
  btn.setAttribute('aria-label', shut ? 'Expand' : 'Collapse');
  btn.title = shut ? 'Show the content' : 'Hide the content';
  btn.innerHTML = unfoldIcon(shut ? 'more' : 'less');
}
/* the blocks in the list that belong to a page (up to its first automatic page) or an automatic page */
function foldEls(id) {
  let start;
  if (id.startsWith('auto:')) start = document.querySelector(`#tree [data-auto="${id.slice(5)}"]`);
  else {
    const list = document.querySelector(`#tree [data-page="${id.slice(1)}"]`);
    start = list && list.firstElementChild;
    if (start && !start.classList.contains('pauto')) {
      const out = [];
      for (let e = start; e && !e.classList.contains('pauto'); e = e.nextElementSibling) out.push(e);
      return out;
    }
    return [];
  }
  const out = [];
  for (let e = start && start.nextElementSibling; e && !e.classList.contains('pauto'); e = e.nextElementSibling)
    out.push(e);
  return out;
}
function toggleFold(id) {
  const btn = document.querySelector(`#tree [data-fold="${CSS.escape(id)}"]`);
  let shut;
  if (id.startsWith('auto:')) {
    const b = id.slice(5),
      at = LAST.pages.find((p) => p.auto && p.start.id === b);
    if (!at) return;
    const pg = D.pages[at.set],
      f = new Set(pg.foldAuto || []);
    shut = !f.has(b);
    if (shut) f.add(b);
    else f.delete(b);
    pg.foldAuto = [...f];
    if (!pg.foldAuto.length) delete pg.foldAuto;
  } else if (/^p\d+$/.test(id)) {
    const pg = D.pages[+id.slice(1)];
    if (!pg) return;
    shut = pg.collapsed = !pg.collapsed;
  } else {
    /* a group: only its classes change, no new list */
    const o = find(id)?.node,
      node = document.querySelector(`#tree [data-node="${id}"]`);
    if (!o || !node) return;
    shut = o.collapsed = !o.collapsed;
    setFoldBtn(btn, shut);
    /* (with its rest on later pages) */
    const conts = [...document.querySelectorAll(`#tree [data-cont="${id}"]`)],
      all = [node, ...conts],
      parts = all.flatMap((x) => [...x.querySelectorAll(':scope>.kids,:scope>.cacts')]);
    conts.forEach((c) => {
      const l = c.querySelector('.clink');
      if (l) l.textContent = (shut ? 'Group collapsed · ' : '') + 'Settings from the group above';
    });
    if (!shut) {
      all.forEach((x) => x.classList.remove('shut'));
      all.forEach((x) => x.querySelectorAll(':scope>.kids textarea').forEach(grow));
      parts.forEach((el) => heightSpring(el, true));
    } else
      parts.forEach((el, i) =>
        heightSpring(el, false, i ? null : () => o.collapsed && all.forEach((x) => x.classList.add('shut'))),
      );
    noteChange();
    return;
  }
  noteChange();
  const redo = () => {
    renderTree();
    document.querySelectorAll('#tree textarea').forEach(grow);
  };
  if (!shut) {
    /* still closing: turn round from where the blocks are, without a new list */
    const mid = foldEls(id).filter((e) => e._folding);
    if (mid.length) {
      setFoldBtn(btn, false);
      mid.forEach((el) => heightSpring(el, true));
      return;
    }
    redo();
    foldEls(id).forEach((el) => heightSpring(el, true));
    return;
  }
  /* closing: the blocks spring shut, then the list is made again with them folded */
  setFoldBtn(btn, true);
  const els = foldEls(id).filter((e) => e.getClientRects().length);
  if (!els.length) return redo();
  let left = els.length;
  const still = () =>
    id.startsWith('auto:')
      ? (D.pages.find((p) => (p.foldAuto || []).includes(id.slice(5))) || null) !== null
      : !!D.pages[+id.slice(1)]?.collapsed;
  els.forEach((el) =>
    heightSpring(el, false, () => {
      if (--left === 0 && still()) redo();
    }),
  );
}
/* the blocks of page k (everything between its page breaks) */
function blocksOfPage(k) {
  let i = 0;
  const out = [];
  for (const n of D.root.children) {
    if (n.type === 'pagebreak') i++;
    else if (i === k) out.push(n);
  }
  return out;
}
/* the document gets another format: every page keeps its layout and logo */
function setDocFormat(f) {
  const F0 = FMT[D.fmt],
    F1 = FMT[f];
  /* a block in a grid that is as wide as its grid stays as wide (also when the new format has more or fewer
     columns); one right on a page that reaches down to the bottom of the page grid stays reaching there */
  const full = [];
  if (F0 && F1 && F0 !== F1) {
    const R0 = pageRows(F0),
      R1 = pageRows(F1),
      walk = (kids, onPage) =>
        kids.forEach((k) => {
          const gi = GINFO[k.id];
          if (k.g && gi && !k.g.spot) {
            if (gi.x === 0 && gi.w >= gi.C) full.push(k);
            if (onPage && gi.y + gi.h >= R0 && R1 - gi.y >= 1) k.g.h = R1 - gi.y;
          }
          if (k.children) walk(k.children, false);
        });
    walk(D.root.children, true);
  }
  D.fmt = f;
  if (!full.length) return;
  full.forEach((k) => (k.g.w = 999)); /* (clamped to the grid when laid out) */
  paginate(D);
  full.forEach((k) => (k.g.w = GINFO[k.id]?.C || k.g.w));
}
/* a new, empty page after page k, with the settings of page k */
function addPage(k) {
  const breaks = breaksOf(D),
    next = breaks[k]; /* the page break that starts page k+1 */
  const at = next ? D.root.children.indexOf(next) : D.root.children.length;
  /* the Volt logo of the page (on its grid) comes along */
  const logo = blocksOfPage(k).find((b) => b.type === 'logo' && b.g);
  D.root.children.splice(at, 0, N.pagebreak(), ...(logo ? [cloneNode(logo)] : []));
  D.pages.splice(k + 1, 0, copyPage(D.pages[k]));
  render();
  const i = firstOut(k + 1);
  showPage(i);
  document.querySelector(`[data-phead="${k + 1}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
/* duplicates page k as you see it: its settings and the blocks on it (not what flowed on to automatic pages) */
function duplicatePage(k) {
  const breaks = breaksOf(D),
    next = breaks[k],
    shown = LAST.pages[firstOut(k)]?.blocks || [];
  const at = next ? D.root.children.indexOf(next) : D.root.children.length;
  D.root.children.splice(at, 0, N.pagebreak(), ...shown.map(cloneNode));
  D.pages.splice(k + 1, 0, copyPage(D.pages[k]));
  render();
  showPage(firstOut(k + 1));
  document.querySelector(`[data-phead="${k + 1}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
/* duplicates a block or a row/column (with everything in it), right below it */
function duplicateNode(nid) {
  const r = find(nid);
  if (!r || !r.parent) return;
  const c = cloneNode(r.node);
  /* in a grid group the copy goes below the other blocks, in a free group a little to the right and down */
  const top = r.parent === D.root,
    dir = top ? pageOfBlock(nid)?.dir : r.parent.dir,
    sibs = top ? blocksOfPage(D.pages.indexOf(pageOfBlock(nid))) : r.parent.children;
  if (dir === 'grid' && c.g) {
    delete c.g.spot;
    c.g.y = Math.max(0, ...sibs.map((k) => (GINFO[k.id] && !GINFO[k.id].spot ? GINFO[k.id].y + GINFO[k.id].h : 0)));
  }
  if (r.parent.dir === 'free' && c.fr) c.fr = { ...c.fr, x: c.fr.x + 40, y: c.fr.y + 40 };
  r.parent.children.splice(r.parent.children.indexOf(r.node) + 1, 0, c);
  render();
  const el = document.querySelector(`[data-node="${c.id}"]`);
  const box = el && (el.querySelector(':scope>.card,:scope>.shd') || el);
  if (box) {
    box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    box.classList.add('flash');
  }
}
/* deletes page k: its settings, its blocks and its page break */
function deletePage(k) {
  if (D.pages.length < 2) return;
  const breaks = breaksOf(D),
    gone = new Set(blocksOfPage(k).map((b) => b.id));
  gone.add((k ? breaks[k - 1] : breaks[0]).id);
  D.root.children = D.root.children.filter((c) => !gone.has(c.id));
  D.pages.splice(k, 1);
  render();
  clampView();
  applyView();
}
/* an automatic page break becomes a real one: the page gets its own settings (a copy). What is on the automatic
   page (and after it) moves to the new page; a group cut there is cut for real: its rest is a copy of it there */
function convertAuto(bid) {
  const i = LAST.pages.findIndex((p) => p.auto && p.start.id === bid);
  if (i < 0) return;
  const k = LAST.pages[i].set,
    later = (id) => {
      const j = LAST.pageOf[id];
      return j >= i && LAST.pages[j]?.set === k;
    };
  /* where the blocks of a grid sit on the automatic page */
  const gOf = {};
  const walk = (n) => {
    if (n.id && n.g) gOf[n.id] = n.g;
    (n.children || []).forEach(walk);
  };
  LAST.pages[i].blocks.forEach(walk);
  const take = (n) => {
    if (!splittable(n)) return later(n.id) ? n : null;
    const kids = n.children.map(take).filter(Boolean);
    if (!kids.length) return null;
    const whole = kids.length === n.children.length && kids.every((c, j) => c === n.children[j]);
    const out = whole ? n : { ...n, id: id(), children: kids };
    if (gOf[n.id]) out.g = { ...gOf[n.id] };
    delete out.collapsed;
    return out;
  };
  const leave = (n) => {
    if (!splittable(n)) return later(n.id) ? null : n;
    const kids = n.children.map(leave).filter(Boolean);
    if (!kids.length) return null;
    n.children = kids;
    return n;
  };
  const blocks = blocksOfPage(k),
    moved = blocks.map(take).filter(Boolean),
    stay = blocks.map(leave).filter(Boolean),
    br = breaksOf(D),
    s = k ? D.root.children.indexOf(br[k - 1]) + 1 : 0;
  for (const n of moved) if (n.g && !gOf[n.id]) n.g = { ...n.g, y: 0 };
  D.root.children.splice(s, blocks.length, ...stay, N.pagebreak(), ...moved);
  D.pages.splice(k + 1, 0, copyPage(D.pages[k]));
  delete D.pages[k + 1].foldAuto;
  render();
}
