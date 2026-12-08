/* =====================================================================
   Variables in the layers list. Every group (and page) with variables below it has a box under its head that
   opens and closes on its own (also when the group is folded): the variables of everything in it, each with
   its value here. A value here overrides the same variable of the groups around it; empty means "from the group
   around it" (shown faint). "Repeat with a table" makes the group repeat: then its values are a table, one row
   per repetition, one column per variable, opened in a window over the editor.

   The table imports CSV files and calendars (iCal: a .ics file, or a link to one where the calendar allows it),
   downloads CSV, adds rows and variables. Cells of colours, icons and images have their picker below them, and
   you can still type into them (a colour name or hex code, an icon name, a link to an image).
   ===================================================================== */

/* ---- a value field: a text field with a small picture before it (colour, icon, image) ---- */
function vLead(kind, val) {
  const s = String(val ?? '').trim();
  if (kind === 'color') {
    const t = colorToken(s);
    return `<span class="vlead vsw" style="background:${t && t !== 'auto' ? PAL[t] : 'transparent'}"></span>`;
  }
  if (kind === 'icon') {
    const k = iconKey(s);
    return `<span class="vlead vic">${k ? iconThumb(k) : ''}</span>`;
  }
  if (kind === 'asset') {
    if (isImgUrl(s) && VIMG[s] === 'loading' && !D.cache?.[s])
      return `<span class="vlead vimg"><i class="vspin"></i></span>`;
    if (isImgUrl(s) && VIMG[s] === 'error' && !D.cache?.[s])
      return `<span class="vlead vimg verr" title="This image could not be downloaded (the server doesn't allow it). Upload it instead.">!</span>`;
    const src = imageSrc(s);
    return `<span class="vlead vimg"${src ? ` style="background-image:url('${src}')"` : ''}></span>`;
  }
  return '';
}
/* where: data attributes that say where the value goes (data-vset="<owner>" or data-vcell="<row>") */
function vInput(kind, name, val, where, ph = '') {
  const shown = /^data:/.test(val || '') ? 'Uploaded image (data URL)' : val;
  return `<span class="vin" data-kind="${kind}">${vLead(kind, val)}<input ${where} data-vname="${escA(name)}" value="${escA(shown ?? '')}"${/^data:/.test(val || '') ? ` data-full="1"` : ''} placeholder="${escA(ph)}" autocomplete="off" spellcheck="false" aria-label="${escA(name)}"></span>`;
}
/* the variables of a group or page, under its head (key: the group's id, or p<k> for page k; below: name →
   kind). A repeating group has only a button that opens its table; the others a list that opens and closes */
function varBox(o, key, below) {
  const v = o.vars,
    names = varCols(o, below, false),
    page = /^p\d+$/.test(key);
  if (!names.length && !v) return '';
  if (isRepeat(o)) return `<button class="vedit" data-vtable="${key}">${VAR_ICON}<span>Edit variables</span></button>`;
  const open = v && v.open != null ? v.open : varKeys(o).length > 0,
    sc = page ? [] : scopesOf(key);
  let body = '';
  if (open)
    body =
      names
        .map((k) => {
          const kind = below.get(k) || 'text',
            inh = varValueFor(page ? '' : key, k, sc),
            used = below.has(k);
          return `<label class="vrow${used ? '' : ' unused'}"><span class="vname" title="${used ? KIND_NAME_V[kind] : 'Not used here'}">${escT(k)}</span>${vInput(kind, k, v?.values?.[k] ?? '', `data-vset="${key}"`, inh ? `${inh.slice(0, 40)} (from around)` : 'Empty')}</label>`;
        })
        .join('') +
      (!names.length ? `<p class="vhint">Type {{name}} in a text to add one.</p>` : '') +
      (page
        ? ''
        : `<button class="vbtn" data-vrepeat="${key}" title="The group repeats, once per row of a table: import a CSV file or a calendar, or type">${ms('add')}Repeat with a table</button>`);
  return `<div class="vbox${open ? ' open' : ''}${page ? ' vpage' : ''}"><button class="vtog" data-vtog="${key}" aria-expanded="${open}">${VAR_ICON}<span class="grow">Variables</span>${ms('expand_more')}</button>${body}</div>`;
}
const varBoxOf = (n) => (n.type === 'section' && !isChart(n) ? varBox(n, n.id, usesOf(n, new Map())) : '');
const pageVarBox = (k) => varBox(D.pages[k], 'p' + k, usesOfAll(blocksOfPage(k)));

/* ---- clicks in the list: open/close, repeat, edit the table ---- */
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-vtog],[data-vtable],[data-vrepeat]');
  if (!b) return;
  const d = b.dataset;
  if (d.vtog) {
    const o = varOwner(d.vtog);
    if (!o) return;
    const v = varsOf(o, true);
    v.open = !(v.open != null ? v.open : varKeys(o).length > 0);
    refreshTree();
    noteChange();
  } else if (d.vtable) openVarTable(d.vtable);
  else if (d.vrepeat) {
    const o = varOwner(d.vrepeat);
    if (!o) return;
    const v = varsOf(o, true),
      cols = varCols(o, usesOf(o, new Map())),
      first = Object.fromEntries(cols.map((c) => [c, v.values[c] ?? '']));
    /* the values so far are the first row, the second starts as a copy */
    v.rows = [first, { ...first }];
    v.values = {};
    v.open = true;
    render();
    openVarTable(d.vrepeat);
  }
});
/* typing a value: into the design right away (the list stays as it is, so the cursor stays) */
document.addEventListener('input', (e) => {
  const t = e.target;
  if (!t.matches || !t.matches('[data-vset],[data-vcell]')) return;
  const name = t.dataset.vname,
    val = t.value;
  delete t.dataset.full;
  if (t.dataset.vset != null) {
    const o = varOwner(t.dataset.vset);
    if (!o) return;
    const v = varsOf(o, true);
    if (!v.cols.includes(name)) v.cols.push(name);
    if (val === '') delete v.values[name];
    else v.values[name] = val;
  } else {
    const o = VT.owner,
      r = o?.vars?.rows?.[+t.dataset.vcell];
    if (!r) return;
    r[name] = val;
  }
  vLeadUpdate(t);
  draw();
  noteChange(800);
});
document.addEventListener('focusout', (e) => {
  if (e.target.matches?.('[data-vset],[data-vcell]')) setTimeout(txBadges, 0);
});
function vLeadUpdate(input) {
  const box = input.closest('.vin'),
    old = box?.querySelector('.vlead');
  if (!old) return;
  const t = document.createElement('span');
  t.innerHTML = vLead(box.dataset.kind, input.dataset.full ? fullValue(input) : input.value);
  old.replaceWith(t.firstChild);
}
/* the whole value of a field that shows a short note instead (a data: URL) */
function fullValue(input) {
  const name = input.dataset.vname;
  if (input.dataset.vset != null) return varOwner(input.dataset.vset)?.vars?.values?.[name] ?? '';
  return VT.owner?.vars?.rows?.[+input.dataset.vcell]?.[name] ?? '';
}
/* a download finished: its pictures in the list and the table */
VIMG_WAIT.add((url) => {
  document.querySelectorAll('.vin[data-kind="asset"] input').forEach((i) => {
    if ((i.dataset.full ? fullValue(i) : i.value).trim() === url) vLeadUpdate(i);
  });
});

/* ---- the picker below a colour, icon or image field ---- */
const VPK = { el: null, input: null };
function vpClose() {
  VPK.el?.remove();
  VPK.el = VPK.input = null;
}
function vpOpen(input) {
  const kind = input.closest('.vin')?.dataset.kind;
  if (!kind || kind === 'text') return vpClose();
  if (VPK.input === input) return;
  vpClose();
  const cur = (input.dataset.full ? fullValue(input) : input.value).trim(),
    el = document.createElement('div');
  el.className = 'pop vpick';
  if (kind === 'color') {
    el.innerHTML = colorChoices(colorToken(cur));
  } else if (kind === 'icon') {
    const k = iconKey(cur);
    el.innerHTML = `<h4>Icon</h4><div class="igrid">${[...ICON_KEYS, ...Object.keys(CUSTOM)]
      .map(
        (x) =>
          `<button class="${x === k ? 'on' : ''}" data-vp="${escA(x)}" title="${escA(iconOf(x).label)}">${iconThumb(x)}</button>`,
      )
      .join('')}</div>`;
  } else {
    const imgs = knownImages();
    el.innerHTML =
      `<h4>Images in this design</h4>` +
      (imgs.length
        ? `<div class="vpimg">${imgs.map(([k, src]) => `<button data-vp="${escA(k)}" style="background-image:url('${src}')" class="${k === cur ? 'on' : ''}" title="${escA(k.startsWith('asset:') ? 'Uploaded image' : k)}"></button>`).join('')}</div>`
        : `<p class="pnote">None yet.</p>`) +
      `<label class="mbtn vpup">${ms('upload')}Upload image<input class="vh" type="file" accept="image/*" data-vpup="1"></label>` +
      `<p class="pnote">Or paste a link to an image (https://…): it is downloaded and kept in the design.</p>`;
  }
  document.body.append(el);
  VPK.el = el;
  VPK.input = input;
  vpPlace();
  el.addEventListener('mousedown', (e) => {
    if (!e.target.closest('label')) e.preventDefault();
  });
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-vp],[data-v]');
    if (!b) return;
    vpSet(b.dataset.vp ?? (b.dataset.v === 'auto' ? '' : b.dataset.v));
  });
  el.addEventListener('change', async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const src = await loadScaled(f),
        k =
          'asset:' +
          cleanVarName(f.name.replace(/\.[a-z0-9]+$/i, ''))
            .toLowerCase()
            .slice(0, 24) +
          '-' +
          Math.random().toString(36).slice(2, 6);
      (D.cache = D.cache || {})[k] = src;
      vpSet(k);
    } catch (err) {
      console.error(err);
    }
  });
}
function vpPlace() {
  if (!VPK.el || !VPK.input) return;
  const r = VPK.input.closest('.vin').getBoundingClientRect(),
    el = VPK.el,
    below = innerHeight - r.bottom - 12,
    above = r.top - 12;
  el.style.minWidth = Math.max(260, Math.min(r.width, 360)) + 'px';
  const h = el.scrollHeight;
  if (h <= below || below >= above) {
    el.style.top = r.bottom + 6 + 'px';
    el.style.maxHeight = below + 'px';
  } else {
    el.style.maxHeight = above + 'px';
    el.style.top = r.top - 6 - Math.min(h, above) + 'px';
  }
  el.style.left = Math.max(8, Math.min(innerWidth - el.offsetWidth - 8, r.left)) + 'px';
}
function vpSet(val) {
  const i = VPK.input;
  if (!i) return;
  i.value = val;
  i.dispatchEvent(new Event('input', { bubbles: true }));
  vpClose();
  i.focus();
}
/* images you can pick: the ones kept for variables, and the photos of image blocks */
function knownImages() {
  const out = new Map();
  for (const [k, src] of Object.entries(D.cache || {})) out.set(k, src);
  const walk = (n) => {
    if (n.type === 'image' && n.src && ![...out.values()].includes(n.src)) {
      const k = 'asset:photo-' + (out.size + 1);
      (D.cache = D.cache || {})[k] = n.src;
      out.set(k, n.src);
    }
    (n.children || []).forEach(walk);
  };
  D.root.children.forEach(walk);
  return [...out];
}
document.addEventListener('focusin', (e) => {
  const t = e.target;
  if (t.matches?.('.vin input')) vpOpen(t);
  else if (VPK.el && !t.closest?.('.vpick')) vpClose();
});
document.addEventListener('pointerdown', (e) => {
  if (VPK.el && !e.target.closest('.vpick') && !e.target.closest('.vin')) vpClose();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && VPK.el) {
    e.stopPropagation();
    vpClose();
  }
});
addEventListener('resize', vpPlace);
document.getElementById('pscroll').addEventListener('scroll', () => VPK.el && !VT.el && vpPlace());

/* ================= colours: a field you can type in =================
   A colour is a field: a colour name (blue, Blue Light, hellblau), a hex code (the nearest colour that works is
   used) or {{variable}}. Clicking into it opens the colours (the same as the colour menu) and the variables. */

/* the colours as in the colour menu (white; light, normal and dark of every hue), for a value with no block */
function colorChoices(cur) {
  const sw = (c) =>
    `<button class="sw${cur === c ? ' on' : ''}" data-v="${c}" style="background:${PAL[c]}" title="${cname(c)}" aria-label="${cname(c)}">${cur === c ? `<span class="ms" style="color:${LIGHTISH.includes(c) ? PAL['purple-dark'] : PAL.white}">check</span>` : ''}</button>`;
  return (
    `<div class="cgrid"><button class="chip${cur === 'white' ? ' on' : ''}" data-v="white"><span class="sw0" style="width:18px;height:18px;border-radius:3px;background:${PAL.white};box-shadow:inset 0 0 0 1.5px ${PAL['purple-light']}"></span>White</button>` +
    `<span class="lbl">Light</span>${HUES.map((h) => sw(h + '-light')).join('')}<span class="lbl">Normal</span>${HUES.map((h) => sw(h)).join('')}<span class="lbl">Dark</span>${HUES.map((h) => sw(h + '-dark')).join('')}` +
    `<span class="cnote">Or type a color name or a hex code: the nearest color that works on the background is used.</span></div>`
  );
}
const VAR_ONLY = /^\s*\{\{\s*([\p{L}\p{N}_.\-]+)\s*\}\}\s*$/u;
/* what the field of a block shows: {{variable}}, the colour's name, or nothing for Auto (then the placeholder
   says which colour Auto is). A chosen colour that doesn't work here: the placeholder says it and what is used */
const keptColor = (n, v = pvOf(n)) => !!n.color && n.color !== 'auto' && !allowed(n, v).has(n.color);
function colorFieldValue(n) {
  if (n.bind?.color) return `{{${n.bind.color}}}`;
  return n.color === 'auto' || keptColor(n) ? '' : colorName(n.color, n);
}
function colorField(n) {
  const v = pvOf(n),
    a = colorName(autoColor(n, v), n),
    kept = !n.bind?.color && keptColor(n, v),
    ph = kept ? `${colorName(n.color, n)} → ${a}` : `Auto (${a})`,
    tip = kept
      ? ` title="${escA(`${colorName(n.color, n)} doesn’t work on this background, so Auto (${a}) is used. It stays chosen and comes back when it works again.`)}"`
      : '';
  return `<span class="dd cfield${kept ? ' kept' : ''}"${tip}><span class="sw0" style="background:${colorFieldSwatch(n)}"></span><input data-cfield="${n.id}" value="${escA(colorFieldValue(n))}" placeholder="${escA(ph)}" aria-label="Color" autocomplete="off" spellcheck="false" enterkeyhint="done">${ms('expand_more')}</span>`;
}
function colorFieldSwatch(n) {
  if (n.bind?.color) {
    const t = colorToken(varValueFor(n.id, n.bind.color));
    if (t && t !== 'auto' && PAL[t]) return PAL[t];
  }
  return swatchOf(n, pvOf(n));
}
/* typed into the field: use it as soon as it means something */
function colorFieldApply(n, text) {
  const m = VAR_ONLY.exec(text);
  if (m) n.bind = { ...n.bind, color: m[1] };
  else {
    const t = colorToken(text);
    if (text.trim() && !t) return false;
    if (n.bind?.color) {
      delete n.bind.color;
      if (!Object.keys(n.bind).length) delete n.bind;
    }
    /* (a colour that doesn't work here is kept too: Auto is used until it works) */
    n.color = t || 'auto';
  }
  return true;
}
const CF = { input: null, el: null };
function cfOpen(input) {
  const n = find(input.dataset.cfield)?.node;
  if (!n) return;
  cfClose();
  closePop();
  vpClose();
  const el = document.createElement('div');
  el.className = 'pop cfpop';
  document.body.append(el);
  CF.input = input;
  CF.el = el;
  input.closest('.cfield').setAttribute('aria-expanded', 'true');
  cfFill();
  el.addEventListener('mousedown', (e) => e.preventDefault());
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-v]');
    if (!b || b.disabled) return;
    const n = find(CF.input?.dataset.cfield)?.node;
    if (!n) return;
    const val = b.dataset.v;
    if (val.startsWith('var:')) colorFieldApply(n, `{{${val.slice(4)}}}`);
    else colorFieldApply(n, val);
    const i = CF.input;
    cfClose();
    i.blur();
    render();
  });
}
function cfFill() {
  const n = find(CF.input?.dataset.cfield)?.node;
  if (!n) return cfClose();
  const names = txVarLists(n.id),
    cur = n.bind?.color;
  CF.el.innerHTML =
    colorGrid(cur ? { ...n, color: '' } : n) +
    (names.length
      ? '<hr>' +
        menuHead('Variables') +
        names
          .map(
            (k) =>
              `<button class="opt txmv${cur === k ? ' on' : ''}" data-v="var:${escA(k)}"><span class="grow">${escT(k)}</span></button>`,
          )
          .join('')
      : '');
  cfPlace();
}
function cfPlace() {
  if (!CF.el) return;
  const r = CF.input.closest('.cfield').getBoundingClientRect(),
    el = CF.el,
    below = innerHeight - r.bottom - 12,
    above = r.top - 12,
    h = el.scrollHeight;
  if (h <= below || below >= above) {
    el.style.top = r.bottom + 6 + 'px';
    el.style.maxHeight = below + 'px';
  } else {
    el.style.maxHeight = above + 'px';
    el.style.top = r.top - 6 - Math.min(h, above) + 'px';
  }
  el.style.left = Math.max(8, Math.min(innerWidth - el.offsetWidth - 8, r.left)) + 'px';
}
function cfClose() {
  CF.input?.closest('.cfield')?.setAttribute('aria-expanded', 'false');
  CF.el?.remove();
  CF.el = null;
  CF.input = null;
}
document.addEventListener('focusin', (e) => {
  if (e.target.matches?.('input[data-cfield]')) {
    cfOpen(e.target);
    e.target.select();
  } else if (CF.el && !e.target.closest?.('.cfpop')) cfClose();
});
document.addEventListener('input', (e) => {
  const t = e.target;
  if (!t.matches?.('input[data-cfield]')) return;
  const n = find(t.dataset.cfield)?.node;
  if (!n || !colorFieldApply(n, t.value)) return;
  t.parentElement.querySelector('.sw0').style.background = colorFieldSwatch(n);
  draw();
  noteChange(800);
  if (CF.el) cfFill();
});
document.addEventListener('keydown', (e) => {
  const t = e.target;
  if (!t.matches?.('input[data-cfield]')) return;
  if (e.key === 'Enter') {
    e.preventDefault();
    t.blur();
  } else if (e.key === 'Escape') {
    e.preventDefault();
    e.stopPropagation();
    cfClose();
  }
});
/* leaving the field: it shows what it is now (a typed hex code becomes the colour's name) */
document.addEventListener('focusout', (e) => {
  const t = e.target;
  if (!t.matches?.('input[data-cfield]')) return;
  cfClose();
  const n = find(t.dataset.cfield)?.node;
  if (n && t.value !== colorFieldValue(n)) render();
});
document.addEventListener('pointerdown', (e) => {
  if (CF.el && !e.target.closest('.cfpop') && !e.target.closest('.cfield')) cfClose();
  /* (a click on the field or its arrow: into the text) */
  const f = e.target.closest?.('.cfield');
  if (f && e.target.tagName !== 'INPUT') {
    e.preventDefault();
    f.querySelector('input').focus();
  }
});
addEventListener('resize', cfPlace);
document.getElementById('pscroll').addEventListener('scroll', cfPlace);

/* a time as a datetime-local field wants it: 2026-12-06T08:00 */
const localDT = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
/* ================= the table of a repeating group ================= */
const VT = { el: null, owner: null, key: null };
function openVarTable(key) {
  const o = varOwner(key);
  if (!o) return;
  closeVarTable();
  VT.owner = o;
  VT.key = key;
  const el = document.createElement('div');
  el.className = 'vtab';
  el.innerHTML = `<div class="vtbox" role="dialog" aria-modal="true" aria-label="Table of the repetitions"></div>`;
  document.body.append(el);
  VT.el = el;
  el.addEventListener('mousedown', (e) => {
    if (e.target === el) closeVarTable();
  });
  el.addEventListener('click', vtClick);
  el.addEventListener('change', vtChange);
  el.addEventListener('keydown', vtKey);
  fillVarTable();
  requestAnimationFrame(() => el.classList.add('on'));
}
function closeVarTable() {
  if (!VT.el) return;
  vpClose();
  VT.el.remove();
  VT.el = null;
  render();
}
/* the table: one column per variable (used below the group, or added here), one row per repetition */
function fillVarTable(focus) {
  const o = VT.owner,
    v = varsOf(o, true);
  if (!v.rows) v.rows = [];
  const below = usesOf(o, new Map()),
    cols = varCols(o, below),
    src = v.source,
    name = o.type === 'section' ? `Group${o.dir ? ' · ' + (DIR_NAME[o.dir] || '') : ''}` : 'Page';
  const head =
    `<div class="vthd"><div><h3>Repetitions</h3><p>${escT(name)} · repeats once per row. Columns are the variables of the texts, colors, icons and images in it.</p></div><button class="ib vtx" data-vt="close" aria-label="Close" title="Close (Esc)">${ms('close')}</button></div>` +
    `<div class="vtbar">` +
    `<label class="vtb" title="The first row of the file names the variables">${ms('upload')}Import CSV<input class="vh" type="file" accept=".csv,.tsv,text/csv,text/plain" data-vtfile="csv"></label>` +
    `<button class="vtb" data-vt="ical" aria-expanded="false">${ms('calendar_month')}Import calendar</button>` +
    (src && src.kind === 'ical' && src.url
      ? `<button class="vtb" data-vt="reload" title="${escA(src.url)}">${ms('restart_alt')}Reload calendar</button>`
      : '') +
    `<button class="vtb" data-vt="csv">${ms('download')}Download CSV</button>` +
    `<span class="grow"></span><button class="vtb" data-vt="clear" title="Empty every cell, keep the columns">${ms('close')}Clear table</button><button class="vtb danger" data-vt="stop" title="Keep the first row as the values of the group">Stop repeating</button></div>` +
    `<div class="vtical" hidden>` +
    `<label class="vtb">${ms('upload')}Upload .ics file<input class="vh" type="file" accept=".ics,text/calendar" data-vtfile="ics"></label>` +
    `<span class="vtor">or</span><input class="vturl" type="url" placeholder="Link to a calendar (https://… .ics)" value="${escA(src?.url || '')}" autocomplete="off" spellcheck="false"><button class="vtb" data-vt="icsurl">Load</button>` +
    `<span class="vtcnt"><label>From <input type="datetime-local" value="${escA(src?.from || localDT(new Date(new Date().setHours(0, 0, 0, 0))))}" data-vtfrom></label><label>to <input type="datetime-local" value="${escA(src?.to || localDT(new Date(new Date().setHours(0, 0, 0, 0) + 30 * 864e5)))}" data-vtto></label></span>` +
    `<p class="vtmsg" hidden></p></div>`;
  const kindOf = (c) => below.get(c) || 'text';
  const th = cols
    .map(
      (c) =>
        `<th><span class="vthn"><b>${escT(c)}</b><small>${below.has(c) ? KIND_NAME_V[kindOf(c)] : 'not used'}</small><button class="ib vtdel" data-vt="delcol:${escA(c)}" title="Delete this column" aria-label="Delete column ${escA(c)}">${ms('close')}</button></span></th>`,
    )
    .join('');
  const rows = v.rows
    .map(
      (r, i) =>
        `<tr><td class="vtn">${i + 1}</td>${cols.map((c) => `<td>${vInput(kindOf(c), c, r[c] ?? '', `data-vcell="${i}"`)}</td>`).join('')}<td class="vtrdel"><button class="ib" data-vt="delrow:${i}" title="Delete this row" aria-label="Delete row ${i + 1}">${ms('delete')}</button></td></tr>`,
    )
    .join('');
  VT.el.firstElementChild.innerHTML =
    head +
    `<div class="vtscroll"><table><thead><tr><th class="vtn">#</th>${th}<th class="vtadd"><input class="vtnew" placeholder="+ Variable" aria-label="New variable (column)" autocomplete="off" spellcheck="false" maxlength="40" list="vtnames"><datalist id="vtnames">${allVarNames()
      .filter((k) => !cols.includes(k))
      .map((k) => `<option value="${escA(k)}"></option>`)
      .join('')}</datalist></th></tr></thead><tbody>${rows}</tbody></table>` +
    (v.rows.length ? '' : `<p class="vhint">No rows yet. Import a file or add a row.</p>`) +
    `</div><div class="vtfoot"><button class="vtb" data-vt="addrow">${ms('add')}Add repetition</button><span class="vtnote">${src ? escT(srcNote(src)) : ''}</span><span class="grow"></span><button class="mbtn" data-vt="close">Done</button></div>`;
  if (focus) VT.el.querySelector(focus)?.focus();
}
const srcNote = (s) =>
  s.kind === 'ical'
    ? `From ${s.url ? 'the calendar ' + s.url.replace(/^https?:\/\//, '').slice(0, 50) : 'the calendar file ' + (s.name || '')}${s.at ? ', ' + new Date(s.at).toLocaleString() : ''}`
    : `From ${s.name || 'a CSV file'}${s.at ? ', ' + new Date(s.at).toLocaleString() : ''}`;
function vtMsg(t) {
  const m = VT.el?.querySelector('.vtmsg');
  if (!m) return;
  m.hidden = !t;
  m.textContent = t || '';
}
const hasData = (v) => (v.rows || []).some((r) => Object.values(r).some((x) => String(x ?? '').trim()));
/* new rows replace the old ones (after asking, when there were values): columns that the import fills take its
   values, the others keep theirs (row by row) */
function vtReplace(newRows, fill, source) {
  const v = varsOf(VT.owner, true),
    go = () => {
      const old = v.rows || [];
      for (const c of fill) if (!v.cols.includes(c)) v.cols.push(c);
      v.rows = newRows.map((r, i) => {
        const keep = old.length ? old[i % old.length] : {};
        const o = { ...keep };
        for (const c of fill) o[c] = r[c] ?? '';
        return o;
      });
      v.source = { ...source, at: new Date().toISOString() };
      fillVarTable();
      draw();
      noteChange();
    };
  if (!hasData(v)) return go();
  showModal(
    'Replace the table?',
    `<p>The ${v.rows.length} row${v.rows.length === 1 ? '' : 's'} of the table get the ${newRows.length} imported one${newRows.length === 1 ? '' : 's'}. Values you typed are replaced. Columns the import doesn't have keep their values.</p>`,
    [
      ['Cancel', 'plain'],
      ['Replace', '', go],
    ],
  );
}
function importCsvText(text, name) {
  const rows = parseCsv(text);
  if (!rows.length) return showModal('That didn’t work', '<p>The file has no rows.</p>', [['OK']]);
  const cols = rows[0].map((h) => cleanVarName(h)).map((h, i) => h || 'column_' + (i + 1));
  const data = rows.slice(1).map((r) => Object.fromEntries(cols.map((c, i) => [c, (r[i] ?? '').trim()])));
  vtReplace(data, cols, { kind: 'csv', name });
}
/* a calendar: the next events from today; columns named like date, title, location … take their values */
function importIcsText(text, source) {
  const v = varsOf(VT.owner, true),
    fromS = VT.el.querySelector('[data-vtfrom]')?.value || '',
    toS = VT.el.querySelector('[data-vtto]')?.value || '',
    from = fromS ? new Date(fromS) : new Date(new Date().setHours(0, 0, 0, 0)),
    to = toS ? new Date(toS) : new Date(+from + 30 * 864e5);
  if (!(to > from)) return vtMsg('The end of the time span has to be after its start.');
  const rows = icsRows(text, from, to);
  if (!/BEGIN:VCALENDAR/i.test(text)) return vtMsg('This is not a calendar (iCal) file.');
  if (!rows.length) return vtMsg('The calendar has no events in this time span.');
  const cols = varCols(VT.owner, usesOf(VT.owner, new Map()));
  let fill = cols.filter((c) => icsField(c));
  /* no column fits: date, title and details */
  if (!fill.length) fill = ['date', 'title', 'details'];
  const mapped = rows.map((r) => Object.fromEntries(fill.map((c) => [c, r[icsField(c) || c] ?? ''])));
  vtMsg('');
  vtReplace(mapped, fill, { ...source, kind: 'ical', from: fromS, to: toS });
}
async function loadIcsUrl(url) {
  url = url.trim().replace(/^webcal:\/\//i, 'https://');
  if (!/^https?:\/\//i.test(url)) return vtMsg('Please enter a link that starts with https://');
  vtMsg('Loading …');
  let text;
  try {
    const r = await fetch(url, { cache: 'no-store' });
    if (!r.ok) throw new Error(r.status + ' ' + r.statusText);
    text = await r.text();
  } catch (err) {
    console.warn('Could not load the calendar', url, err);
    return vtMsg(
      'This calendar can’t be loaded from here: its server doesn’t allow other websites to read it (Google, Outlook, Meetup and most others block this). Download its .ics file and upload it instead.',
    );
  }
  importIcsText(text, { url });
}
function vtClick(e) {
  const b = e.target.closest('[data-vt]');
  if (!b) return;
  const a = b.dataset.vt,
    v = varsOf(VT.owner, true);
  if (a === 'close') return closeVarTable();
  if (a === 'ical') {
    const p = VT.el.querySelector('.vtical');
    p.hidden = !p.hidden;
    b.setAttribute('aria-expanded', !p.hidden);
    if (!p.hidden) p.querySelector('.vturl').focus();
    return;
  }
  if (a === 'icsurl') return loadIcsUrl(VT.el.querySelector('.vturl').value);
  if (a === 'reload') {
    VT.el.querySelector('.vtical').hidden = false;
    return loadIcsUrl(v.source.url);
  }
  if (a === 'csv') {
    const cols = varCols(VT.owner, usesOf(VT.owner, new Map())),
      blob = new Blob([toCsv(cols, v.rows)], { type: 'text/csv' }),
      l = document.createElement('a');
    l.href = URL.createObjectURL(blob);
    l.download = safeName(designName()) + '-table.csv';
    l.click();
    setTimeout(() => URL.revokeObjectURL(l.href), 2000);
    return;
  }
  if (a === 'clear') {
    const go = () => {
      v.rows = [{}];
      delete v.source;
      fillVarTable();
      draw();
      noteChange();
    };
    if (!hasData(v)) return go();
    return showModal(
      'Clear the table?',
      `<p>All ${v.rows.length} row${v.rows.length === 1 ? '' : 's'} and their values are removed. The columns stay, with one empty row.</p>`,
      [
        ['Cancel', 'plain'],
        ['Clear', 'danger', go],
      ],
    );
  }
  if (a === 'addrow') {
    const last = v.rows[v.rows.length - 1];
    v.rows.push(last ? { ...last } : {});
    fillVarTable(`tbody tr:last-child input`);
    draw();
    noteChange();
    return;
  }
  if (a.startsWith('delrow:')) {
    v.rows.splice(+a.slice(7), 1);
    fillVarTable();
    draw();
    noteChange();
    return;
  }
  if (a.startsWith('delcol:')) {
    const c = a.slice(7),
      used = usesOf(VT.owner, new Map()).has(c),
      go = () => {
        v.cols = v.cols.filter((x) => x !== c);
        v.rows.forEach((r) => delete r[c]);
        delete v.values[c];
        fillVarTable();
        draw();
        noteChange();
      };
    if (!used) return go();
    return showModal(
      `Delete the values of “${c}”?`,
      `<p>Texts in the group still use this variable, so its column comes back, empty.</p>`,
      [
        ['Cancel', 'plain'],
        ['Delete values', 'danger', go],
      ],
    );
  }
  if (a === 'stop') {
    const first = v.rows[0] || {};
    v.values = Object.fromEntries(Object.entries(first).filter(([, x]) => x !== ''));
    delete v.rows;
    delete v.source;
    closeVarTable();
  }
}
function vtChange(e) {
  const t = e.target,
    f = t.files?.[0];
  if (!f || !t.dataset.vtfile) return;
  t.value = '';
  f.text().then((text) =>
    t.dataset.vtfile === 'csv' ? importCsvText(text, f.name) : importIcsText(text, { name: f.name }),
  );
}
function vtKey(e) {
  const t = e.target;
  if (e.key === 'Escape' && !modal.classList.contains('on') && !VPK.el) {
    e.preventDefault();
    closeVarTable();
  } else if (e.key === 'Enter' && t.matches('.vtnew')) {
    e.preventDefault();
    const c = cleanVarName(t.value),
      v = varsOf(VT.owner, true);
    if (!c) return;
    if (!v.cols.includes(c)) v.cols.push(c);
    fillVarTable('.vtnew');
    noteChange();
  } else if (e.key === 'Enter' && t.matches('.vturl')) {
    e.preventDefault();
    loadIcsUrl(t.value);
  } else if (e.key === 'Enter' && t.matches('[data-vcell]')) {
    /* Enter: the same column one row down */
    e.preventDefault();
    const td = t.closest('td'),
      col = [...td.parentElement.children].indexOf(td),
      next = td.parentElement.nextElementSibling?.children[col]?.querySelector('input');
    (next || t).focus();
  }
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && VT.el && !VT.el.contains(e.target) && !modal.classList.contains('on')) closeVarTable();
});

/* ================= colours, icons and images from a variable =================
   The colour and icon menus of a block, and its photo, can take their value from a variable: n.bind */
function bindSection(n, kind) {
  const cur = n.bind?.[kind],
    names = txVarLists(n.id);
  return (
    menuHead('From a variable') +
    names.map((k) => opt('var:' + k, '', escT(k), { on: cur === k, cls: 'txmv' })).join('') +
    opt('var:+', ms('add'), 'New variable…') +
    `<div class="vnew" hidden><input placeholder="Name, e.g. ${kind === 'icon' ? 'icon' : 'image'}" aria-label="Name of the new variable" maxlength="40" autocomplete="off" spellcheck="false"><button class="mbtn" data-v="var:ok">Add</button></div>` +
    (cur ? opt('var:-', ms('close'), 'Not from a variable') : '') +
    '<hr>'
  );
}
/* the value a new variable starts with: what the block has now */
const bindStart = (n, kind) => (kind === 'color' ? (n.color === 'auto' ? '' : n.color) : kind === 'icon' ? n.icon : '');
function bindPick(n, kind, v) {
  const name = v.slice(4);
  if (name === '+') {
    const box = POP.el.querySelector('.vnew');
    box.hidden = false;
    const i = box.querySelector('input');
    i.value = kind === 'asset' ? 'image' : kind;
    i.focus();
    i.select();
    i.onkeydown = (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') {
        e.preventDefault();
        pick('var:ok');
      } else if (e.key === 'Escape') closePop(true);
    };
    return;
  }
  let k = name;
  if (name === 'ok') k = cleanVarName(POP.el.querySelector('.vnew input')?.value);
  if (!k) return;
  if (name === '-') {
    delete n.bind[kind];
    if (!Object.keys(n.bind).length) delete n.bind;
  } else {
    n.bind = { ...n.bind, [kind]: k };
    ensureDefined(n.id, k, bindStart(n, kind));
  }
  closePop(true);
  render();
}
/* the menus: a "From a variable" part in the colour and icon menus, and the variable menu of a photo */
{
  const build0 = buildPop,
    pick0 = pick;
  buildPop = function (key) {
    const [kind, nid] = key.split(':'),
      n = nid && find(nid)?.node;
    if (kind === 'vbind' && n) return bindSection(n, 'asset').replace(/<hr>$/, '');
    if (kind === 'icon' && n && n.type !== 'section') return bindSection(n, kind) + build0(key);
    if (kind === 'node' && n && n.type === 'section' && !isChart(n))
      return build0(key).replace(
        '<hr>',
        `<hr>${opt('vars', VAR_ICON, 'Variables and repetitions', { sub: 'Values for the texts in it, or repeat it with a table' })}<hr>`,
      );
    return build0(key);
  };
  pick = function (v) {
    if (POP && typeof v === 'string') {
      const [kind, nid] = POP.key.split(':'),
        n = nid && find(nid)?.node;
      if (n && v.startsWith('var:') && (kind === 'icon' || kind === 'vbind'))
        return bindPick(n, kind === 'vbind' ? 'asset' : kind, v);
      if (n && kind === 'icon' && n.bind?.[kind]) {
        /* a colour or icon picked by hand: no longer from the variable */
        delete n.bind[kind];
        if (!Object.keys(n.bind).length) delete n.bind;
      }
      if (n && kind === 'node' && v === 'vars') {
        closePop(true);
        varsOf(n, true).open = true;
        render();
        return;
      }
    }
    return pick0(v);
  };
}
/* the label of a trigger that takes its value from a variable */
const bindLabel = (name, val) =>
  `{{${escT(name)}}}${val ? `<small class="pre"> ${escT(String(val).slice(0, 24))}</small>` : ''}`;
