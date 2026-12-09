/* =====================================================================
   Save files ("volt-design" format). Templates use exactly the same format.

   A save file is a ZIP (name.voltdesign.zip) with
     document.json   the design: documents, each with a format and pages, each page with its blocks
     assets/…        the images
   A template is the same thing: either such a ZIP, or the same files
   unzipped in a folder of templates/ (templates/index.json lists them).
   Older .volt (ZIP) and .json files still open.
   The format is described in docs/file-format.md.
   ===================================================================== */

const FILE_FORMAT = 'volt-design';
const FILE_VERSION = 2; /* raise when the format changes in a way older editors can't read.
   2: documents → pages → blocks (1: one list of blocks with page breaks) */

/* names in the file ↔ names inside the editor */
const FILE_NAMES = {
  canvas: {
    post: 'instagram-post',
    story: 'instagram-story',
    reel: 'reel-cover',
    dina: 'din-a',
    dinl: 'din-long',
    square: 'square',
    linkedin: 'linkedin-post',
    facebook: 'facebook-post',
    slide43: 'slide-4-3',
    slide169: 'slide-16-9',
    dinah: 'din-a-landscape',
    dinlh: 'din-long-landscape',
  },
  layout: {
    tl: 'top-left',
    tc: 'top-center',
    tr: 'top-right',
    ml: 'middle-left',
    mc: 'middle-center',
    mr: 'middle-right',
    bl: 'bottom-left',
    bc: 'bottom-center',
    br: 'bottom-right',
    split: 'top-and-bottom',
    pt: 'text-top' /* before December 2026: text from the top, logo top right (read only) */,
  },
  logoPos: {
    tl: 'top-left',
    tc: 'top-center',
    tr: 'top-right',
    bl: 'bottom-left',
    bc: 'bottom-center',
    br: 'bottom-right',
    ul: 'above-fold-left',
    uc: 'above-fold-center',
    ur: 'above-fold-right',
    dl: 'below-fold-left',
    dc: 'below-fold-center',
    dr: 'below-fold-right',
  },
  textStyle: {
    title: 'title',
    h1: 'headline-1',
    sub: 'subtitle',
    h2: 'headline-2',
    h3: 'headline-3',
    text: 'text',
    small: 'text-small',
  },
  imageStyle: { event: 'event', person: 'person', normal: 'photo' },
};
const fromFile = (table, v, fallback) =>
  Object.keys(FILE_NAMES[table]).find((k) => FILE_NAMES[table][k] === v) ?? fallback;
const BUILTIN_PHOTO = 'builtin:example-photo';

/* widths are stored as grid columns, so they keep working if the grid changes:
   "full", {"columns": 1, "of": 4} (= 200px), {"columns": 1, "of": 8} (= 80px), or {"px": 30} */
function widthToFile(px) {
  px = +px;
  if (px >= GRID.width) return 'full';
  for (const of of [4, 8, 12]) {
    const col = (GRID.width - (of - 1) * GRID.gutter) / of;
    const columns = (px + GRID.gutter) / (col + GRID.gutter);
    if (Number.isInteger(columns) && columns >= 1 && columns <= of) return { columns, of };
  }
  return { px };
}
function widthFromFile(w, fallback) {
  if (w === 'full') return GRID.width;
  if (typeof w === 'number') return w;
  if (w && w.columns && w.of) {
    const col = (GRID.width - (w.of - 1) * GRID.gutter) / w.of;
    return Math.round(w.columns * col + (w.columns - 1) * GRID.gutter);
  }
  if (w && w.px) return +w.px;
  return fallback;
}

/* keys the editor understands, per block type. Everything else in a block is kept as it is
   and written back when saving, so files from newer editors don't lose data */
const KNOWN = [
  'id',
  'type',
  'style',
  'color',
  'text',
  'icon',
  'width',
  'asset',
  'lang',
  'script',
  'direction',
  'gap',
  'children',
  'grid',
  'rotation',
  'fit',
  'free',
  'chart',
  'rows',
  'value',
  'collapsed',
  'align',
  'verticalAlign',
  'variables',
  'bind',
  'overflow',
  'quality',
  'logo',
  'logoWidth',
];
/* the group settings (GROUP) in the file, the same for a group and a page: direction, gap, align (where the
   blocks of a column sit), verticalAlign (where the blocks of a row sit) */
function groupToFile(o) {
  const g = groupOf(o);
  return {
    direction: g.dir,
    gap: g.gap,
    ...(g.align !== 'left' ? { align: g.align } : {}),
    ...(g.va !== 'top' ? { verticalAlign: g.va } : {}),
  };
}
const groupFromFile = (b, base) => groupOf({ dir: b.direction, gap: b.gap, align: b.align, va: b.verticalAlign }, base);
const extras = (o, known) => {
  const x = {};
  for (const k in o) if (!known.includes(k)) x[k] = o[k];
  return Object.keys(x).length ? x : undefined;
};

/* ---------- editor → file ---------- */

function docToFile(d, { zip = false } = {}) {
  const assets = new Map(); /* src → asset entry */
  const files = []; /* for the ZIP: {name, blob} */
  const asset = (src, type, extra = {}) => {
    if (!src) return undefined;
    if (assets.has(src)) return assets.get(src).id;
    const id = `${type}-${assets.size + 1}`;
    const m = /^data:([^;,]+)/.exec(src);
    const entry = { id, type, mimeType: m ? m[1] : undefined, ...extra, src };
    if (zip && m) {
      const ext =
        { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/svg+xml': 'svg', 'image/webp': 'webp', 'image/gif': 'gif' }[
          m[1]
        ] || 'bin';
      entry.src = `assets/${id}.${ext}`;
      files.push({ name: entry.src, blob: dataUrlToBlob(src) });
    }
    assets.set(src, entry);
    return id;
  };
  const block = (n) => {
    const b = { id: n.id };
    switch (n.type) {
      case 'text':
        Object.assign(b, { type: 'text', style: FILE_NAMES.textStyle[n.size] || n.size, color: n.color, text: n.text });
        /* every line made as wide as the box: smaller when too wide (shrink), bigger when narrower (grow) */
        if (n.shrink || n.grow) b.fit = { shrink: !!n.shrink, grow: !!n.grow };
        break;
      case 'icon':
        Object.assign(b, {
          type: 'icon',
          icon: CUSTOM[n.icon]
            ? {
                asset: asset('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(CUSTOM[n.icon].svg), 'icon', {
                  label: CUSTOM[n.icon].label,
                }),
              }
            : n.icon,
          width: widthToFile(n.size),
          color: n.color,
          ...(+n.rot ? { rotation: +n.rot } : {}),
        });
        break;
      case 'image':
        Object.assign(b, {
          type: 'image',
          style: FILE_NAMES.imageStyle[n.style] || n.style,
          width: widthToFile(n.width),
          asset: asset(n.src, 'image'),
        });
        break;
      case 'divider':
        Object.assign(b, { type: 'divider', width: widthToFile(n.width), color: n.color });
        break;
      case 'claim':
        Object.assign(b, { type: 'claim', lang: n.lang, color: n.color });
        break;
      case 'logo':
        Object.assign(b, { type: 'logo', script: n.script, color: n.color });
        if (+n.width && +n.width < 920) b.width = widthToFile(n.width);
        break;
      case 'qr':
        /* a QR code: what it says, its quality (error correction L, M, Q, H), the Volt logo in its middle */
        Object.assign(b, {
          type: 'qr',
          text: String(n.text ?? ''),
          quality: qrEcc(n),
          logo: qrHasLogo(n),
          /* the logo in the middle: Tiny (80px) or one column */
          logoWidth: widthToFile(+n.logoW === 80 ? 80 : 200),
          script: n.script || 'Latn',
          width: widthToFile(n.width),
          color: n.color,
        });
        break;
      case 'pagebreak':
        b.type = 'page-break';
        break;
      case 'section':
        Object.assign(b, {
          type: 'group',
          ...groupToFile(n),
          children: n.children.map(block),
        });
        /* a bar chart, its height in rows of the grid (bars side by side); a bar's value and colour */
        if (n.chart === 'bar') Object.assign(b, { chart: 'bar', rows: +n.rows || CHART.rowsDefault });
        /* a bar chart in a row: its own width (px, whole columns of the page grid) */
        if (n.chart === 'bar' && +n.width) b.width = +n.width;
        if (n.value != null) b.value = +n.value || 0;
        if (n.color) b.color = n.color;
        /* hidden in the layers list (only there; the page shows it as always) */
        if (n.collapsed) b.collapsed = true;
        break;
    }
    /* the place of a block in a grid group: column and row (from 0) from its top left, columns and rows it takes */
    if (n.g) b.grid = { column: n.g.x, row: n.g.y, columns: n.g.w, rows: n.g.h, align: n.g.va || 'top' };
    /* a Volt logo in a special place of a page (a corner, or the middle at the top or bottom) */
    if (n.g && n.g.ha && n.g.ha !== 'left') b.grid.alignX = n.g.ha;
    /* exactly in the middle of the group across / down, off the grid lines */
    if (n.g && n.g.cx) b.grid.centerX = true;
    if (n.g && n.g.cy) b.grid.centerY = true;
    if (n.g && n.g.spot) b.grid.place = FILE_NAMES.logoPos[n.g.spot];
    /* the place of a block in a free group: px from its top left, width (and height of images) */
    if (n.fr) b.free = { x: n.fr.x, y: n.fr.y, width: n.fr.w, ...(n.fr.h ? { height: n.fr.h } : {}) };
    /* variables (js/variables.js): a group's values and rows; a colour, icon or image from a variable */
    if (n.type === 'section' && varsToFile(n.vars)) b.variables = varsToFile(n.vars);
    if (n.bind && Object.keys(n.bind).length) b.bind = { ...n.bind };
    /* a group or text that may go on on the next page when the page is full */
    if (n.overflow === true && (n.type === 'section' || n.type === 'text')) b.overflow = 'continue';
    return { ...n.x, ...b };
  };
  normalizeDoc(d);
  const page = (p, blocks) => {
    const background = { color: p.bg };
    if (p.photo) background.photo = p.photoSrc ? asset(p.photoSrc, 'image') : BUILTIN_PHOTO;
    return {
      ...p.x,
      /* a page is a group: its settings as in a group */
      ...groupToFile(p),
      background,
      overflow: p.overflow === false ? 'cut' : 'continue',
      ...(p.collapsed ? { collapsed: true } : {}),
      ...(varsToFile(p.vars) ? { variables: varsToFile(p.vars) } : {}),
      /* automatic pages after it that are folded in the list: the ids of their first blocks */
      ...(p.foldAuto && p.foldAuto.length ? { collapsedAutoPages: [...p.foldAuto] } : {}),
      blocks: blocks.map(block),
    };
  };
  /* the editor's one list of blocks → the blocks of every page */
  const segs = [[]];
  for (const n of d.root.children) {
    if (n.type === 'pagebreak') segs.push([]);
    else segs[segs.length - 1].push(n);
  }
  const now = new Date().toISOString();
  const document = {
    ...d.docExtra,
    canvas: FILE_NAMES.canvas[fmtOf(d)],
    ...(FMT[fmtOf(d)]?.print ? { paper: UI.din } : {}),
    ...(UI.bleed !== PRINT.bleed ? { bleed: UI.bleed } : {}),
    ...(d.view ? { view: { ...d.view } } : {}),
    pages: segs.map((blocks, k) => page(d.pages[k], blocks)),
  };
  /* more documents (from another editor): kept as they were, with their images */
  const more = (d.moreDocs || []).map((raw) => {
    const c = JSON.parse(JSON.stringify(raw));
    mapAssetRefs(c, (old) => {
      const a = d.moreAssets?.[old];
      return a && a.src
        ? asset(a.src, a.entry.type || 'image', extras(a.entry, ['id', 'type', 'mimeType', 'src']))
        : old;
    });
    return c;
  });
  const cached = Object.entries(usedCache(d)).map(([key, src]) => {
    const m = /^data:([^;,]+)/.exec(src),
      e = { id: key, type: 'image', mimeType: m ? m[1] : undefined, cache: true, src };
    if (zip && m) {
      const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' }[m[1]] || 'bin';
      e.src = `assets/cache-${files.length + 1}.${ext}`;
      files.push({ name: e.src, blob: dataUrlToBlob(src) });
    }
    return e;
  });
  const data = {
    ...d.extra,
    format: FILE_FORMAT,
    version: FILE_VERSION,
    generator: { name: APP.name, version: APP.version, url: APP.url },
    meta: { ...d.meta, created: d.meta?.created || now, modified: now },
    documents: [document, ...more],
    assets: [...assets.values(), ...cached],
  };
  return { data, files };
}
/* every reference to an asset inside a document: blocks ("asset", icon {"asset"}) and backgrounds ("photo") */
function mapAssetRefs(o, fn) {
  if (Array.isArray(o)) return o.forEach((x) => mapAssetRefs(x, fn));
  if (!o || typeof o !== 'object') return;
  for (const k in o) {
    const v = o[k];
    if ((k === 'asset' || k === 'photo') && typeof v === 'string' && v !== BUILTIN_PHOTO) o[k] = fn(v);
    else mapAssetRefs(v, fn);
  }
}

function dataUrlToBlob(src) {
  const [head, body] = src.split(',');
  const mime = /^data:([^;,]+)/.exec(head)[1];
  const bytes = head.includes(';base64') ? b64(body) : new TextEncoder().encode(decodeURIComponent(body));
  return new Blob([bytes], { type: mime });
}

/* the save file: a ZIP with document.json and the images */
async function exportProjectZip(d = D) {
  const { data, files } = docToFile(d, { zip: true });
  return zip([{ name: 'document.json', blob: new Blob([JSON.stringify(data, null, 1)]) }, ...files]);
}
/* the same document as one JSON file with the images inside (only for tests and the console) */
function exportProject(d = D) {
  return new Blob([JSON.stringify(docToFile(d).data, null, 1)], { type: 'application/json' });
}
/* "Untitled-2026-12-02T20-54.voltdesign.zip" */
const fileStamp = (t = new Date()) => {
  const z = (n) => String(n).padStart(2, '0');
  return `${t.getFullYear()}-${z(t.getMonth() + 1)}-${z(t.getDate())}T${z(t.getHours())}-${z(t.getMinutes())}`;
};
const safeName = (s) =>
  String(s || SAVE_FILE.untitled)
    .replace(/:/g, '-')
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80) || SAVE_FILE.untitled;
/* names that already carry a date ("Carousel 2026-12-02 21:17") get no second one */
const saveFileNameFor = (name) => {
  const n = safeName(name);
  return (/\d{4}-\d{2}-\d{2}/.test(n) ? n : `${n}-${fileStamp()}`) + SAVE_FILE.extension;
};
const saveFileName = (d = D) => saveFileNameFor(d.meta?.name);

/* ---------- file → editor ---------- */

/* resolves an asset to something the editor can draw: a data URL (kept when saving again) */
async function resolveAsset(a, ctx) {
  if (!a || !a.src) return null;
  if (a.src.startsWith('data:')) return a.src;
  if (ctx.zipFiles && ctx.zipFiles[a.src])
    return blobToDataUrl(new Blob([ctx.zipFiles[a.src]], { type: a.mimeType || '' }));
  const url = withV(new URL(a.src, ctx.baseUrl || location.href).href);
  try {
    return await blobToDataUrl(await (await fetch(url)).blob());
  } catch (_) {
    return url;
  }
}
const blobToDataUrl = (blob) =>
  new Promise((ok, no) => {
    const fr = new FileReader();
    fr.onload = () => ok(fr.result);
    fr.onerror = () => no(fr.error);
    fr.readAsDataURL(blob);
  });

async function fileToDoc(data, ctx = {}) {
  if (data.format === 'volt-social-post') return legacyToDoc(data);
  if (data.format !== FILE_FORMAT) throw new Error('This is not a Volt Design Editor file.');
  if (data.version > FILE_VERSION)
    console.warn(`This file was made with a newer editor (format version ${data.version}). Some parts may be missing.`);

  const srcOf = {}; /* asset id → data URL */
  for (const a of data.assets || []) srcOf[a.id] = await resolveAsset(a, ctx);
  for (const a of data.assets || [])
    if (a.type === 'icon' && srcOf[a.id] && !CUSTOM[a.id])
      await addSvg(await (await fetch(srcOf[a.id])).text(), a.label || 'Icon', a.id);

  /* version 2: documents → pages → blocks. Version 1: one document, its pages and one list of blocks */
  const v2 = Array.isArray(data.documents);
  const docIn = v2 ? data.documents[0] || {} : data.document || {};
  const pagesIn = v2 ? docIn.pages || [] : data.pages || [];
  const fmt = fromFile('canvas', docIn.canvas || pagesIn[0]?.canvas, 'post');
  if (DIN_SIZES[docIn.paper]) UI.din = docIn.paper;
  UI.bleed = typeof docIn.bleed === 'number' && docIn.bleed >= 0 ? Math.min(PRINT.maxBleed, docIn.bleed) : PRINT.bleed;
  const used = new Set();
  const nodeId = (want) => {
    const ok = typeof want === 'string' && want && !used.has(want);
    const v = ok ? want : id();
    used.add(v);
    const m = /^n(\d+)$/.exec(v);
    if (m) uid = Math.max(uid, +m[1]);
    return v;
  };
  const block = (b) => {
    const n = block0(b),
      g = b && b.grid;
    if (n && g && +g.columns >= 1)
      n.g = {
        x: Math.max(0, Math.round(+g.column) || 0),
        y: Math.max(0, Math.round(+g.row) || 0),
        w: Math.round(+g.columns),
        h: Math.max(1, Math.round(+g.rows) || 1),
        va: ['top', 'middle', 'bottom', 'gap', 'edge'].includes(g.align) ? g.align : 'top',
        ...(['center', 'right', 'gap'].includes(g.alignX) ? { ha: g.alignX } : {}),
        ...(g.centerX === true ? { cx: true } : {}),
        ...(g.centerY === true ? { cy: true } : {}),
      };
    const spot = g && fromFile('logoPos', g.place);
    if (n && n.type === 'logo' && n.g && spot) n.g.spot = spot;
    if (n && b.overflow === 'continue' && (n.type === 'section' || n.type === 'text')) n.overflow = true;
    if (n && b.bind) {
      const bd = bindFromFile(b.bind);
      if (bd) n.bind = bd;
    }
    if (n && n.type === 'section' && b.variables) {
      const v = varsFromFile(b.variables);
      if (v) n.vars = v;
    }
    const f = b && b.free;
    if (n && f && +f.width > 0) {
      n.fr = { x: Math.round(+f.x) || 0, y: Math.round(+f.y) || 0, w: Math.round(+f.width) };
      if (+f.height > 0) n.fr.h = Math.round(+f.height);
    }
    return n;
  };
  const block0 = (b) => {
    const x = extras(b, KNOWN),
      base = { x };
    switch (b.type) {
      case 'text':
        return N.text({
          ...base,
          id: nodeId(b.id),
          size: fromFile('textStyle', b.style, 'sub'),
          color: b.color || 'auto',
          text: String(b.text ?? ''),
          ...(b.fit && b.fit.shrink ? { shrink: true } : {}),
          ...(b.fit && b.fit.grow ? { grow: true } : {}),
        });
      case 'icon': {
        const icon = b.icon && typeof b.icon === 'object' ? b.icon.asset : b.icon;
        return N.icon({
          ...base,
          id: nodeId(b.id),
          icon: ICONS[icon] || CUSTOM[icon] ? icon : 'love',
          size: widthFromFile(b.width, 200),
          color: b.color || 'auto',
          ...(+b.rotation && ICON_ROT.includes(+b.rotation) ? { rot: +b.rotation } : {}),
        });
      }
      case 'image':
        return N.image({
          ...base,
          id: nodeId(b.id),
          style: fromFile('imageStyle', b.style, 'event'),
          width: widthFromFile(b.width, 200),
          src: (b.asset && srcOf[b.asset]) || null,
        });
      case 'divider':
        return N.divider({ ...base, id: nodeId(b.id), width: widthFromFile(b.width, 920), color: b.color || 'auto' });
      case 'claim':
        return N.claim({ ...base, id: nodeId(b.id), lang: CLAIM[b.lang] ? b.lang : 'en', color: b.color || 'auto' });
      case 'logo':
        return N.logo({
          ...base,
          id: nodeId(b.id),
          script: SCRIPTS.includes(b.script) ? b.script : 'Latn',
          width: widthFromFile(b.width, 920),
          color: b.color || 'auto',
        });
      case 'qr':
        return N.qr({
          ...base,
          id: nodeId(b.id),
          text: String(b.text ?? ''),
          ecc: QR_LEVEL[b.quality] ? b.quality : 'H',
          logo: b.logo !== false,
          logoW: widthFromFile(b.logoWidth, 200) <= 80 ? 80 : 200,
          script: SCRIPTS.includes(b.script) ? b.script : 'Latn',
          width: widthFromFile(b.width, 920),
          color: b.color || 'auto',
        });
      case 'page-break':
        return { ...N.pagebreak(), x, id: nodeId(b.id) };
      case 'group':
        return N.section((b.children || []).map(block).filter(Boolean), {
          x,
          id: nodeId(b.id),
          ...groupFromFile(b, GROUP.defaults),
          ...(b.chart === 'bar' ? { chart: 'bar', rows: Math.max(1, Math.round(+b.rows) || CHART.rowsDefault) } : {}),
          ...(b.chart === 'bar' && +b.width > 0 ? { width: +b.width } : {}),
          ...(b.value != null && isFinite(+b.value) ? { value: Math.max(0, +b.value) } : {}),
          ...(typeof b.color === 'string' ? { color: b.color } : {}),
          ...(b.collapsed === true ? { collapsed: true } : {}),
        });
      default:
        console.warn('Unknown block type, skipped:', b.type);
        return null;
    }
  };
  const page = (q) => {
    const lg = q.logo || {},
      bg = q.background || {};
    const show = lg.show || 'logo';
    const w = widthFromFile(lg.width, undefined),
      size = show === 'claim' ? 920 : w;
    const photo = bg.photo ? (bg.photo === BUILTIN_PHOTO ? null : srcOf[bg.photo] || null) : null;
    /* a page of today is a group (direction, gap …); older pages have a layout and a logo, which normalizeDoc
       turns into blocks */
    const now = q.direction != null && q.layout == null;
    const p = page0(fmt, {
      ...(now ? groupFromFile(q, GROUP.page) : {}),
      layout: fromFile('layout', q.layout, undefined),
      bg: BGS.includes(bg.color) ? bg.color : 'purple',
      photo: !!bg.photo,
      photoSrc: photo,
      overflow: q.overflow !== 'cut',
      logo: {
        ...(size !== undefined ? { size } : show === 'none' ? { size: 0 } : {}),
        ...(show === 'none' ? { show: false } : {}),
        ...(fromFile('logoPos', lg.position) ? { pos: fromFile('logoPos', lg.position) } : {}),
        kind: show === 'claim' ? 'claim' : 'logo',
        script: SCRIPTS.includes(lg.script) ? lg.script : 'Latn',
        lang: CLAIM[lg.lang] ? lg.lang : 'en',
        color: ['white', 'purple'].includes(lg.color) ? lg.color : 'auto',
      },
    });
    if (q.collapsed === true) p.collapsed = true;
    if (q.variables) {
      const v = varsFromFile(q.variables);
      if (v) p.vars = v;
    }
    if (Array.isArray(q.collapsedAutoPages)) {
      const ids = q.collapsedAutoPages.filter((v) => typeof v === 'string');
      if (ids.length) p.foldAuto = ids;
    }
    if (now) {
      delete p.layout;
      delete p.logo;
    }
    p.x = extras(q, [
      'canvas',
      'layout',
      'direction',
      'gap',
      'align',
      'verticalAlign',
      'background',
      'logo',
      'overflow',
      'collapsed',
      'collapsedAutoPages',
      'variables',
      'blocks',
    ]);
    return p;
  };
  const pages = pagesIn.map(page);
  let children;
  if (v2) {
    children = [];
    pagesIn.forEach((q, k) => {
      if (k) children.push(N.pagebreak());
      children.push(...(q.blocks || []).map(block).filter(Boolean));
    });
  } else children = (data.blocks || []).map(block).filter(Boolean);
  const cache = {};
  for (const a of data.assets || []) if (a.cache === true && srcOf[a.id]) cache[a.id] = srcOf[a.id];
  const d = {
    fmt,
    pages: pages.length ? pages : [page0(fmt)],
    root: N.section(children),
    ...(Object.keys(cache).length ? { cache } : {}),
    view: docIn.view && docIn.view.zoom > 0 ? { ...docIn.view } : undefined,
    meta: data.meta ? { ...data.meta } : undefined,
    extra: extras(data, [
      'format',
      'version',
      'generator',
      'meta',
      'document',
      'documents',
      'pages',
      'blocks',
      'assets',
    ]),
    docExtra: v2 ? extras(docIn, ['canvas', 'paper', 'bleed', 'view', 'pages']) : undefined,
  };
  if (v2 && data.documents.length > 1) {
    d.moreDocs = data.documents.slice(1);
    d.moreAssets = {};
    const byId = Object.fromEntries((data.assets || []).map((a) => [a.id, a]));
    mapAssetRefs(JSON.parse(JSON.stringify(d.moreDocs)), (id) => {
      if (byId[id]) d.moreAssets[id] = { entry: byId[id], src: srcOf[id] };
      return id;
    });
  }
  if (!v2) v1Breaks(d, +docIn.pageCount || 1);
  return normalizeDoc(d);
}
/* version 1 files: a page full of blocks continued on the next page, which had its own settings.
   Those places become real page breaks, so the pages look as before */
function v1Breaks(d, pageCount) {
  const F = FMT[fmtOf(d)],
    avail = F.h - 2 * F.pad,
    v = { fmt: fmtOf(d), layout: d.pages[0].layout, bg: 'purple', logo: d.pages[0].logo, root: { children: [] } },
    out = [];
  let page = 0,
    h = 0,
    first = true;
  for (const n of [...d.root.children]) {
    if (n.type === 'pagebreak') {
      page++;
      h = 0;
      first = true;
      continue;
    }
    const bh = measure(MCTX, n, 920, v, 'left').h;
    if (!first && h + 80 + bh > avail + 0.5) {
      page++;
      h = 0;
      if (page < d.pages.length) out.push(n.id); /* this page had its own settings: a real break */
    }
    h += (first ? 0 : 80) + bh;
    first = false;
  }
  for (const nid of out)
    d.root.children.splice(
      d.root.children.findIndex((c) => c.id === nid),
      0,
      N.pagebreak(),
    );
  /* empty pages at the end (the old "pageCount": the minimum number of pages) */
  for (let k = page + 1; k < pageCount; k++) d.root.children.push(N.pagebreak());
  d.pages.length = Math.min(d.pages.length, breaksOf(d).length + 1);
}
const page0 = (fmt, o) => page(fmt, o);

/* files saved before November 2026 ("volt-social-post", versions 1 and 2) */
function legacyToDoc(data) {
  const p = data.post;
  const SCRIPT_CODE = { Latin: 'Latn', Greek: 'Grek', Cyrillic: 'Cyrl' };
  const langCode = (name) => LANGS.find((l) => LANG_NAME[l] === name) || (CLAIM[name] ? name : 'en');
  const fix = (n) => {
    const o = { ...n, id: id() };
    if (o.type === 'claim') o.lang = langCode(o.lang);
    if (o.type === 'logo') o.script = SCRIPT_CODE[o.script] || o.script;
    if (o.children) o.children = o.children.map(fix);
    return o;
  };
  const fmt = FMT[p.format] ? p.format : 'post';
  const raw = p.pages || [{ layout: p.layout, background: p.background, logo: p.logo }];
  const pages = raw.map((q) =>
    page(fmt, {
      layout: q.layout,
      bg: BGS.includes(q.background?.color) ? q.background.color : 'purple',
      photo: !!q.background?.photo,
      photoSrc: q.background?.image || null,
      logo: {
        size: +(q.logo?.size ?? 200),
        script: SCRIPT_CODE[q.logo?.script] || 'Latn',
        kind: q.logo?.show === 'claim' ? 'claim' : 'logo',
        lang: langCode(q.logo?.language),
        color: ['white', 'purple'].includes(q.logo?.color) ? q.logo.color : 'auto',
      },
    }),
  );
  const d = { fmt, pages: pages.length ? pages : [page(fmt)], root: N.section((p.blocks || []).map(fix)) };
  v1Breaks(d, +p.pageCount || pages.length);
  return normalizeDoc(d);
}

/* reads a save file (ZIP: .voltdesign.zip or .volt), an old .json file, or the text of a JSON file */
async function readProject(input) {
  let data,
    ctx = {};
  if (typeof input === 'string') data = JSON.parse(input);
  else {
    const head = new Uint8Array(await input.slice(0, 2).arrayBuffer());
    if (head[0] === 0x50 && head[1] === 0x4b) {
      ctx.zipFiles = await unzip(input);
      const main = ctx.zipFiles['document.json'];
      if (!main) throw new Error('document.json is missing in this file.');
      data = JSON.parse(new TextDecoder().decode(main));
    } else data = JSON.parse(await input.text());
  }
  if (data.format === 'volt-social-post')
    for (const [k, v] of Object.entries(data.assets?.icons || {})) if (!CUSTOM[k]) await addSvg(v.svg, v.label, k);
  return fileToDoc(data, ctx);
}
async function importProject(input) {
  D = await readProject(input);
  render();
}

/* ---------- templates and snippets (templates/index.json) ----------
   An entry is a folder with document.json and assets/ ("quote"), a save file ("quote.voltdesign.zip"),
   or an old single JSON file ("quote.json"). */

let TEMPLATES = []; /* {file, name, description, icon, data, ctx, doc} */
let SNIPPETS = [];

async function loadTemplates() {
  const base = new URL(withV(PATHS.templates), location.href);
  let index;
  try {
    index = await (await fetch(base)).json();
  } catch (err) {
    console.warn('No templates found at', base.href, err);
    return;
  }
  const load = async (file) => {
    try {
      let data, ctx;
      if (/\.zip$|\.volt$/i.test(file)) {
        const zipFiles = await unzip(await (await fetch(withV(new URL(file, base).href))).blob());
        data = JSON.parse(new TextDecoder().decode(zipFiles['document.json']));
        ctx = { zipFiles };
      } else {
        const url = withV(new URL(/\.json$/i.test(file) ? file : file.replace(/\/?$/, '/document.json'), base).href);
        const res = await fetch(url);
        if (!res.ok) throw new Error(res.status + ' ' + res.statusText);
        data = await res.json();
        ctx = { baseUrl: url };
      }
      return {
        file,
        name: data.meta?.name || file,
        description: data.meta?.description || '',
        icon: data.meta?.icon,
        data,
        ctx,
        doc: await fileToDoc(data, ctx),
      };
    } catch (err) {
      console.warn('Could not load template', file, err);
      return null;
    }
  };
  TEMPLATES = (await Promise.all((index.templates || []).map(load))).filter(Boolean);
  SNIPPETS = (await Promise.all((index.snippets || []).map(load))).filter(Boolean);
}

/* a new design from a template: "Event Post 2026-12-02 20:54" */
async function templateDoc(i) {
  const t = TEMPLATES[i];
  const d = await fileToDoc(t.data, t.ctx);
  d.meta = { name: `${t.name} ${dateTimeLabel()}` };
  return d;
}
const dateTimeLabel = (t = new Date()) =>
  fileStamp(t)
    .replace('T', ' ')
    .replace(/-(\d\d)$/, ':$1');

/* the blocks of a snippet, with new ids */
async function snippetBlocks(i) {
  const t = SNIPPETS[i];
  const d = await fileToDoc(t.data, t.ctx);
  return d.root.children.filter((n) => n.type !== 'pagebreak');
}
