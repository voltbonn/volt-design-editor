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
  anchor.scrollIntoView({ block: 'nearest' });
  const el = document.createElement('div');
  el.className = 'pop';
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
  const st = POP.el.scrollTop;
  POP.el.innerHTML = buildPop(POP.key);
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
    return `<button class="sw${on ? ' on' : ''}" data-v="${c}" style="background:${PAL[c]}" title="${cname(c)}${dis ? ' (does not work here)' : ''}" aria-label="${cname(c)}"${dis ? ' disabled' : ''}>${on ? `<span class="ms" style="color:${LIGHTISH.includes(c) ? '#29123D' : '#fff'}">check</span>` : ''}</button>`;
  };
  const chip = (c, label, bg) => {
    const dis = c !== 'auto' && !ok.has(c);
    return `<button class="chip${cur === c ? ' on' : ''}${c === 'multi' ? ' wide' : ''}" data-v="${c}"${dis ? ' disabled' : ''}><span class="sw0" style="width:18px;height:18px;border-radius:3px;background:${bg};box-shadow:inset 0 0 0 1.5px #9F83B9"></span>${label}</button>`;
  };
  const am = a === 'multi' ? MULTI_CSS[n.icon === 'love' ? 'rainbow' : 'multi'] : PAL[a];
  return `<div class="cgrid">${chip('auto', 'Auto', am)}${chip('white', 'White', '#fff')}${hasMulti(n) ? chip('multi', multiName(n), MULTI_CSS[n.icon === 'love' ? 'rainbow' : 'multi']) : ''}
 <span class="lbl">Light</span>${HUES.map((h) => sw(h + '-light')).join('')}<span class="lbl">Normal</span>${HUES.map((h) => sw(h)).join('')}<span class="lbl">Dark</span>${HUES.map((h) => sw(h + '-dark')).join('')}
 <span class="cnote">${n.type === 'logo' ? 'The Volt logo is white or purple only.' : hasMulti(n) ? `${multiName(n)} works on purple and white backgrounds. Faded colours don’t work here.` : `Faded colours don’t work on this background${isBig(n) ? '' : ' at this small size'}.`}</span></div>`;
}
const pIdx = (nid) => +(nid || 'p0').slice(1);
function exportPop(i) {
  const F = FMT[D.fmt],
    multi = i == null && LAST.pages.length > 1,
    n = LAST.pages.length,
    [W, H] = worldSize(D, n, 0);
  const din =
    D.fmt === 'dina'
      ? `<div class="chips">${Object.keys(DIN_SIZES)
          .map((k) => `<button class="chip${UI.din === k ? ' on' : ''}" data-v="din:${k}">${k}</button>`)
          .join('')}</div>`
      : '';
  const pdfMeta =
    D.fmt === 'dina'
      ? `${UI.din}, ${DIN_SIZES[UI.din]} mm wide`
      : D.fmt === 'dinl'
        ? '99 × 210 mm'
        : `${1080 * 0.75} × ${F.h * 0.75} pt`;
  if (!multi) {
    const s = i == null ? '' : ':' + i;
    return (
      `<h4>${i == null ? 'Image' : `Page ${i + 1}`}</h4>` +
      opt('png' + s, ms('image'), 'PNG', { meta: `1080 × ${F.h}` }) +
      opt('jpg' + s, ms('image'), 'JPG', { meta: `1080 × ${F.h}` }) +
      `<h4>Vector</h4>` +
      din +
      opt('pdf' + s, ms('download'), 'PDF', { sub: 'Vector shapes and real text', meta: pdfMeta }) +
      (i == null ? projectOpts() : '')
    );
  }
  return (
    `<h4>All ${n} pages in one image</h4>` +
    opt('all-png', ms('image'), 'PNG', { meta: `${W} × ${H}` }) +
    opt('all-jpg', ms('image'), 'JPG', { meta: `${W} × ${H}` }) +
    `<h4>Every page on its own</h4>` +
    opt('zip-png', ms('folder_zip'), 'ZIP with PNGs', { sub: `${n} files, 1080 × ${F.h}` }) +
    opt('zip-jpg', ms('folder_zip'), 'ZIP with JPGs', { sub: `${n} files, 1080 × ${F.h}` }) +
    `<h4>Vector</h4>` +
    din +
    opt('pdf', ms('download'), 'PDF', { sub: `One PDF page per page, ${n} pages`, meta: pdfMeta }) +
    projectOpts()
  );
}
const projectOpts = () =>
  `<h4>Project</h4>` +
  opt('volt', ms('folder_zip'), 'Project file', { sub: '.volt (ZIP with images), open it again with “Open”' }) +
  opt('json', ms('description'), 'Project as JSON', {
    sub: '.json, readable, images inside. Same format as the templates',
  });
function buildPop(key) {
  const [kind, nid] = key.split(':'),
    n = nid && find(nid)?.node;
  switch (kind) {
    case 'fmt':
      return Object.entries(FMT)
        .map(([k, f]) =>
          opt(k, fmtThumb(k, PAL['purple-light']), f.name, { sub: f.sub, meta: f.ratio, on: D.fmt === k }),
        )
        .join('');
    case 'layout': {
      const p = D.pages[pIdx(nid)],
        L = layoutsOf(D.fmt).find((l) => l.id === p.layout) || layoutsOf(D.fmt)[0],
        sizes = L.sizes || LOGO_SIZES.map((s) => s[0]),
        lg = p.logo;
      return (
        `<h4>Layout</h4>` +
        layoutsOf(D.fmt)
          .map((l) =>
            opt('l:' + l.id, layoutThumb(D.fmt, l, '#fff', PAL.purple), l.name, { sub: l.sub, on: L.id === l.id }),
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
      return `<h4>Colour</h4><div class="bgrid">${BGS.map((b) => `<button class="bsw${!p.photo && p.bg === b ? ' on' : ''}" data-v="${b}" title="${cname(b)}"><i style="background:${PAL[b]}">${!p.photo && p.bg === b ? `<span class="ms" style="color:${LIGHTISH.includes(b) ? '#29123D' : '#fff'}">check</span>` : ''}</i>${cname(b)}</button>`).join('')}</div>
  <h4>Photo</h4><div class="bgrid"><button class="bsw${p.photo ? ' on' : ''}" data-v="photo"><i style="${swatchCss({ photo: true, photoSrc: p.photoSrc })}">${p.photo ? '<span class="ms" style="color:#fff">check</span>' : ''}</i>${p.photoSrc ? 'Your photo' : 'Example'}</button><label class="bsw up"><i>${ms('add_photo_alternate')}</i>Upload<input class="vh" type="file" accept="image/*" data-bgfile="${i}"></label></div>`;
    }
    case 'export':
      return exportPop(null);
    case 'pexp':
      return exportPop(pIdx(nid));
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
          : '') +
        `<h4>Pages</h4>` +
        opt('b:pagebreak', ms('insert_page_break'), 'Page break', { sub: 'Everything below goes onto the next page' })
      );
  }
  return '';
}
function pick(v) {
  const [kind, nid] = POP.key.split(':'),
    n = nid && find(nid)?.node;
  let keep = false;
  switch (kind) {
    case 'fmt':
      setFormat(v);
      closePop(true);
      render();
      fitView();
      return;
    case 'layout': {
      keep = true;
      const p = D.pages[pIdx(nid)],
        [k, ...rest] = v.split(':'),
        val = rest.join(':');
      if (k === 'l') {
        p.layout = val;
        p.logo.size = (layoutsOf(D.fmt).find((l) => l.id === val) || {}).size || 0;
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
    case 'export':
    case 'pexp':
      if (v.startsWith('din:')) {
        UI.din = v.slice(4);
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
        D.root.children.push(...nodes);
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
function setFormat(f) {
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
