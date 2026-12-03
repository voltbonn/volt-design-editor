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
const opt = (v, lead, label, { sub = '', meta = '', on = false } = {}) =>
  `<button class="opt${on ? ' on' : ''}" data-v="${esc(v)}" role="option" aria-selected="${on}">${lead ? `<span class="lead">${lead}</span>` : ''}<span class="grow">${label}${sub ? `<small>${sub}</small>` : ''}</span>${meta ? `<span class="meta">${meta}</span>` : ''}${ms('check').replace('class="ms"', 'class="ms chk"')}</button>`;
function colorGrid(n) {
  const cur = n.color,
    v = pvOf(n),
    ok = allowed(n, v),
    a = autoColor(n, v);
  const sw = (c) => {
    const on = cur === c,
      dis = !ok.has(c);
    return `<button class="sw${on ? ' on' : ''}" data-v="${c}" style="background:${PAL[c]}" title="${cname(c)}${dis ? ' (does not work here)' : ''}" aria-label="${cname(c)}"${dis ? ' disabled' : ''}>${on ? `<span class="ms" style="color:${LIGHTISH.includes(c) ? PAL['purple-dark'] : PAL.white}">check</span>` : ''}</button>`;
  };
  const chip = (c, label, bg) => {
    const dis = c !== 'auto' && !ok.has(c);
    return `<button class="chip${cur === c ? ' on' : ''}${c === 'multi' ? ' wide' : ''}" data-v="${c}"${dis ? ' disabled' : ''}><span class="sw0" style="width:18px;height:18px;border-radius:3px;background:${bg};box-shadow:inset 0 0 0 1.5px ${PAL['purple-light']}"></span>${label}</button>`;
  };
  const am = a === 'multi' ? MULTI_CSS[n.icon === 'love' ? 'rainbow' : 'multi'] : PAL[a];
  return `<div class="cgrid">${chip('auto', 'Auto', am)}${chip('white', 'White', PAL.white)}${hasMulti(n) ? chip('multi', multiName(n), MULTI_CSS[n.icon === 'love' ? 'rainbow' : 'multi']) : ''}
 <span class="lbl">Light</span>${HUES.map((h) => sw(h + '-light')).join('')}<span class="lbl">Normal</span>${HUES.map((h) => sw(h)).join('')}<span class="lbl">Dark</span>${HUES.map((h) => sw(h + '-dark')).join('')}
 <span class="cnote">${n.type === 'logo' ? 'The Volt logo is white or purple only.' : hasMulti(n) ? `${multiName(n)} works on purple and white backgrounds. Faded colours don’t work here.` : `Faded colours don’t work on this background${isBig(n) ? '' : ' at this small size'}.`}</span></div>`;
}
const pIdx = (nid) => +(nid || 'p0').slice(1);
/* the export menu: raster images, vector files and print. Every option is a solid button;
   the size and paper choices are small segmented toggles at the right of a heading */
const seg = (label, items) =>
  `<div class="seg" role="group" aria-label="${label}">${items
    .map(([v, t, on]) => `<button class="sg${on ? ' on' : ''}" data-v="${v}" aria-pressed="${on}">${t}</button>`)
    .join('')}</div>`;
const xhd = (title, right = '') => `<div class="xhd"><h4>${title}</h4>${right}</div>`;
/* the size of the printed page in mm (DIN A in the chosen paper size, DIN lang 99 mm wide, screens 0.75 pt per px) */
function paperMm(f = fmtOf(D)) {
  const w = f === 'dina' ? DIN_SIZES[UI.din] : f === 'dinl' ? 99 : (1080 * 0.75 * 25.4) / 72;
  return [w, f === 'dina' ? DIN_HEIGHTS[UI.din] : (w * FMT[f].h) / 1080];
}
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
    `${fmtOf(D) === 'dina' ? UI.din + ', ' : ''}${mm(w)} × ${mm(h)} mm` +
    (b ? ` plus ${mm(b)} mm bleed on every side, which the background and photo run into.` : ', no bleed.') +
    ` Colours in CMYK for ${esc(PRINT.profileName)} (${esc(PRINT.condition)}). Fonts (Inter Black, Ubuntu) and colour profile embedded.`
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
    hasDin = fmtOf(D) === 'dina',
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
  const x = (v, icon, label, o) => opt(v, ms(icon), label, o).replace('class="opt', 'class="opt xopt');
  const zipSub = `Every page on its own, as ZIP (${n} files)`;
  const raster = multi
    ? x('zip-png', 'folder_zip', 'PNG', { sub: zipSub, meta: px(1080, F.h) }) +
      x('zip-jpg', 'folder_zip', 'JPG', { sub: zipSub, meta: px(1080, F.h) }) +
      x('all-png', 'image', 'PNG', { sub: 'All pages in one image', meta: px(W, H) }) +
      x('all-jpg', 'image', 'JPG', { sub: 'All pages in one image', meta: px(W, H) })
    : x('png' + s, 'image', 'PNG', { sub: 'Sharp, for posting', meta: px(1080, F.h) }) +
      x('jpg' + s, 'image', 'JPG', { sub: 'Smaller file', meta: px(1080, F.h) });
  const pdfMeta = hasDin ? `${UI.din}, ${mm(pw)} × ${mm(ph)} mm` : `${mm(pw)} × ${mm(ph)} mm`;
  const vector =
    x('pdf' + s, 'picture_as_pdf', 'PDF', {
      sub: multi ? `One PDF page per page, ${n} pages` : 'Real text, for sharing',
      meta: pdfMeta,
    }) +
    x('svg' + s, 'shapes', 'SVG', {
      sub: multi ? zipSub : 'For Figma, Illustrator and the web',
      meta: `1080 × ${F.h}`,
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
        `<h4>Save file</h4>` +
        `<p class="xnote sfnote">Your design in one file, with all its images. It stays editable: keep it as a backup, send it to others, and open it again on the start page.</p>` +
        opt('savefile', ms('folder_zip'), 'Download save file', { sub: esc(saveFileName()) }).replace(
          'class="opt',
          'class="opt xopt',
        ) +
        `<p class="xnote">${CUR.lastSaved ? `Last saved in this browser ${esc(ago(CUR.lastSaved))}.` : 'Your designs are also kept in this browser.'}</p>`
      );
    case 'dfmt': {
      const cur = fmtOf(D);
      return (
        `<h4>Format of all pages</h4>` +
        Object.entries(FMT)
          .map(([k, f]) =>
            opt(k, fmtThumb(k, PAL['purple-light']), f.name, { sub: f.sub, meta: f.ratio, on: cur === k }),
          )
          .join('')
      );
    }
    case 'page': {
      const k = pIdx(nid),
        p = D.pages[k],
        f = fmtOf(D),
        L = layoutsOf(f).find((l) => l.id === p.layout) || layoutsOf(f)[0],
        on = p.overflow !== false;
      return (
        `<h4>${pageName(k)}</h4>` +
        opt('go:layout', layoutThumb(f, L, PAL.white, PAL.purple), 'Layout', { meta: L.name }) +
        opt('go:bg', `<span class="sw0" style="${swatchCss(p)}"></span>`, 'Background', {
          meta: p.photo ? 'Photo' : cname(p.bg),
        }) +
        opt('go:pexp', ms('download'), 'Download this page') +
        opt('duplicate', ms('content_copy'), 'Duplicate page', {
          sub: LAST.pages.some((q, j) => j > firstOut(k) && q.auto && setOf(D, j) === k)
            ? 'Only what is on this page, not the automatic pages after it'
            : '',
        }) +
        `<hr><button class="opt otog" data-v="overflow" role="switch" aria-checked="${on}"><span class="grow">Automatic overflow<small>When the page is full, the rest continues on automatic pages with the same settings. Off: what doesn’t fit is cut off.</small></span><span class="sw-t${on ? ' on' : ''}" aria-hidden="true"><i></i></span></button>` +
        (D.pages.length > 1
          ? `<hr>` +
            opt('delete', ms('delete'), 'Delete page', {
              sub: blocksOfPage(k).length ? 'Its blocks are deleted too' : '',
            }).replace('class="opt', 'class="opt danger')
          : '')
      );
    }
    case 'auto':
      return `<h4>Automatic page break</h4><p class="pnote">The page before is full, so the rest continues here with the same settings. Convert to a fixed page?</p><div class="pyn"><button class="mbtn plain" data-v="no">No</button><button class="mbtn" data-v="yes">Yes, convert</button></div>`;
    case 'layout': {
      const f = fmtOf(D),
        p = D.pages[pIdx(nid)],
        L = layoutsOf(f).find((l) => l.id === p.layout) || layoutsOf(f)[0],
        sizes = L.sizes || LOGO_SIZES.map((s) => s[0]),
        lg = p.logo;
      return (
        `<h4>Layout</h4>` +
        layoutsOf(f)
          .map((l) =>
            opt('l:' + l.id, layoutThumb(f, l, PAL.white, PAL.purple), l.name, { sub: l.sub, on: L.id === l.id }),
          )
          .join('') +
        `<h4>Logo size</h4><div class="chips">${LOGO_SIZES.filter((s) => sizes.includes(s[0]))
          .map(
            ([v, l]) =>
              `<button class="chip${+lg.size === v ? ' on' : ''}" data-v="s:${v}">${l}${v ? ` <small>${v}</small>` : ''}</button>`,
          )
          .join('')}</div>` +
        (+lg.size >= 920
          ? `<h4>Show</h4><div class="chips"><button class="chip${lg.kind !== 'claim' ? ' on' : ''}" data-v="k:logo">Volt logo</button><button class="chip${lg.kind === 'claim' ? ' on' : ''}" data-v="k:claim">Claim</button></div>`
          : '') +
        (+lg.size && !(+lg.size >= 920 && lg.kind === 'claim')
          ? `<h4>Script</h4><div class="chips">${SCRIPTS.map((s) => `<button class="chip${lg.script === s ? ' on' : ''}" data-v="c:${s}" title="${SCRIPT_NAME[s]}" aria-label="${SCRIPT_NAME[s]}">${logoSvg(s, 'currentColor')}</button>`).join('')}</div>`
          : '') +
        (+lg.size >= 920
          ? (() => {
              const v = pv(D, pIdx(nid)),
                ok = logoAllowed(v),
                cur = pageLogoKey(v);
              return `<h4>Colour</h4><div class="chips">${['white', 'purple'].map((c) => `<button class="chip${cur === c ? ' on' : ''}" data-v="o:${c}"${ok.has(c) ? '' : ' disabled title="Not enough contrast on this background"'}><i class="sw" style="background:${PAL[c]}"></i>${cname(c)}</button>`).join('')}</div>`;
            })()
          : '') +
        (+lg.size >= 920 && lg.kind === 'claim'
          ? `<h4>Claim language</h4><div class="chips langs">${LANGS.map((l) => `<button class="chip${lg.lang === l ? ' on' : ''}" data-v="g:${esc(l)}">${esc(LANG_NAME[l])}</button>`).join('')}</div>`
          : '')
      );
    }
    case 'bg': {
      const i = pIdx(nid),
        p = D.pages[i];
      return `<h4>Colour</h4><div class="bgrid">${BGS.map((b) => `<button class="bsw${!p.photo && p.bg === b ? ' on' : ''}" data-v="${b}" title="${cname(b)}"><i style="background:${PAL[b]}">${!p.photo && p.bg === b ? `<span class="ms" style="color:${LIGHTISH.includes(b) ? PAL['purple-dark'] : PAL.white}">check</span>` : ''}</i>${cname(b)}</button>`).join('')}</div>
  <h4>Photo</h4><div class="bgrid"><button class="bsw${p.photo ? ' on' : ''}" data-v="photo"><i style="${swatchCss({ photo: true, photoSrc: p.photoSrc })}">${p.photo ? `<span class="ms" style="color:${PAL.white}">check</span>` : ''}</i>${p.photoSrc ? 'Your photo' : 'Example'}</button><label class="bsw up"><i>${ms('add_photo_alternate')}</i>Upload<input class="vh" type="file" accept="image/*" data-bgfile="${i}"></label></div>`;
    }
    case 'export':
      return exportPop(null);
    case 'pexp':
      return exportPop(firstOut(pIdx(nid)));
    case 'size':
      return TS_ORDER.map((k) => {
        const T = TS[k],
          px = Math.round(3.2 * Math.sqrt(T.size));
        return opt(
          k,
          '',
          `<span class="sizeprev" style="font:${T.fam === 'inter' ? 900 : 400} ${px}px ${T.fam === 'inter' ? 'Inter' : 'Ubuntu'}">${T.name}</span>`,
          { meta: `${Math.round(T.size * 10) / 10}px`, on: n.size === k },
        );
      }).join('');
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
    case 'iw':
      return ICON_W.map(([v, l, s]) => opt(v, '', l, { sub: s, on: +n.size === v })).join('');
    case 'style':
      return IMG_STYLE.map(([v, l, s]) =>
        opt(v, ms(v === 'person' ? 'person' : v === 'event' ? 'event' : 'image'), l, { sub: s, on: n.style === v }),
      ).join('');
    case 'imgw':
      return IMG_W.map(([v, l, s]) => opt(v, '', l, { sub: s, on: +n.width === v })).join('');
    case 'dw':
      return DIV_W.map(([v, l, s]) => opt(v, '', l, { meta: s, on: +n.width === v })).join('');
    case 'lang':
      return LANGS.map((l) => opt(l, '', esc(LANG_NAME[l]), { on: n.lang === l })).join('');
    case 'script':
      return SCRIPTS.map((s) => opt(s, logoSvg(s, 'currentColor', 16), SCRIPT_NAME[s], { on: n.script === s })).join(
        '',
      );
    case 'gap':
      return GAPS.map(([v, l, s]) => opt(v, '', l, { sub: s, on: +n.gap === v })).join('');
    case 'add':
      return (
        `<h4>Blocks</h4>` +
        Object.entries(BLOCKS)
          .map(([k, [ic, l, s]]) => opt('b:' + k, ms(ic), l, { sub: s }))
          .join('') +
        (SNIPPETS.length
          ? `<h4>Mini templates</h4>` +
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
      if (v === 'yes') convertAuto(nid);
      return;
    case 'layout': {
      keep = true;
      const p = D.pages[pIdx(nid)],
        [k, ...rest] = v.split(':'),
        val = rest.join(':');
      if (k === 'l') {
        p.layout = val;
        p.logo.size = (layoutsOf(fmtOf(D)).find((l) => l.id === val) || {}).size || 0;
      } else if (k === 's') p.logo.size = +val;
      else if (k === 'c') p.logo.script = val;
      else if (k === 'k') p.logo.kind = val;
      else if (k === 'g') p.logo.lang = val;
      else if (k === 'o') p.logo.color = val;
      if (+p.logo.size < 920) p.logo.kind = 'logo';
      break;
    }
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
      n.size = v;
      break;
    case 'color':
      n.color = v;
      break;
    case 'icon':
      n.icon = v;
      break;
    case 'iw':
      n.size = +v;
      break;
    case 'style':
      n.style = v;
      if (v === 'person' && n.width > 200) n.width = 200;
      break;
    case 'imgw':
      n.width = +v;
      break;
    case 'dw':
      n.width = +v;
      break;
    case 'lang':
      n.lang = v;
      break;
    case 'script':
      n.script = v;
      break;
    case 'gap':
      n.gap = +v;
      break;
    case 'add': {
      const [t, k] = v.split(':');
      closePop();
      const add = (nodes) => {
        /* "Add block" at the end of a page: in front of the page break that ends it */
        const at = nid ? D.root.children.findIndex((c) => c.id === nid) : -1;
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
      add([k === 'section' ? N.section() : N[k]()]);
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
/* the document gets another format: every page keeps its layout if the new format has it */
function setDocFormat(f) {
  D.fmt = f;
  for (const p of D.pages) {
    const old = p.layout,
      L = layoutsOf(f).find((l) => l.id === old) || layoutsOf(f)[0];
    if (L.id !== old || !(L.sizes || [0, 80, 200, 920]).includes(+p.logo.size)) {
      p.layout = L.id;
      p.logo.size = L.size;
    }
  }
}
/* a new, empty page after page k, with the settings of page k */
function addPage(k) {
  const breaks = breaksOf(D),
    next = breaks[k]; /* the page break that starts page k+1 */
  const at = next ? D.root.children.indexOf(next) : D.root.children.length;
  D.root.children.splice(at, 0, N.pagebreak());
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
/* an automatic page break becomes a real one: the page gets its own settings (a copy) */
function convertAuto(bid) {
  const pg = LAST.pages.find((p) => p.auto && p.start.id === bid),
    at = D.root.children.findIndex((c) => c.id === bid);
  if (!pg || at < 0) return;
  D.root.children.splice(at, 0, N.pagebreak());
  D.pages.splice(pg.set + 1, 0, copyPage(D.pages[pg.set]));
  render();
}
