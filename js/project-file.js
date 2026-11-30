/* =====================================================================
   Project files ("volt-design" format). Templates use the same format:
   save a design, put the file into templates/, list it in
   templates/index.json, and it shows up as a template.

   Two ways to store a project:
   - .json  one readable file, images are embedded as data URLs
   - .volt  a ZIP with document.json and the images in assets/
   The format is described in docs/file-format.md.
   ===================================================================== */

const FILE_FORMAT = 'volt-design';
const FILE_VERSION = 1; /* raise when the format changes in a way older editors can't read */

/* names in the file ↔ names inside the editor */
const FILE_NAMES = {
  canvas: { post: 'instagram-post', story: 'instagram-story', reel: 'reel-cover', dina: 'din-a', dinl: 'din-long' },
  layout: { bl: 'bottom-left', tl: 'top-left', bc: 'bottom-center', pt: 'text-top', split: 'top-and-bottom' },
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
];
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
        break;
      case 'pagebreak':
        b.type = 'page-break';
        break;
      case 'section':
        Object.assign(b, {
          type: 'group',
          direction: n.dir === 'row' ? 'row' : 'column',
          gap: +n.gap || 80,
          children: n.children.map(block),
        });
        break;
    }
    return { ...n.x, ...b };
  };
  const P = paginate(d);
  const page = (p) => {
    const lg = p.logo,
      size = +lg.size;
    const logo = !size
      ? { show: 'none' }
      : size >= 920 && lg.kind === 'claim'
        ? { show: 'claim', width: 'full', lang: lg.lang, color: lg.color || 'auto' }
        : { show: 'logo', width: widthToFile(size), script: lg.script, color: lg.color || 'auto' };
    const background = { color: p.bg };
    if (p.photo) background.photo = p.photoSrc ? asset(p.photoSrc, 'image') : BUILTIN_PHOTO;
    return { ...p.x, layout: FILE_NAMES.layout[p.layout] || p.layout, background, logo };
  };
  const now = new Date().toISOString();
  const document = {
    canvas: FILE_NAMES.canvas[d.fmt],
    ...(FMT[d.fmt].print ? { paper: UI.din } : {}),
    pageCount: +d.pageCount || 1,
  };
  const pages = d.pages.slice(0, P.pages.length).map(page);
  const blocks = d.root.children.map(block);
  const data = {
    ...d.extra,
    format: FILE_FORMAT,
    version: FILE_VERSION,
    generator: { name: APP.name, version: APP.version, url: APP.url },
    meta: { ...d.meta, created: d.meta?.created || now, modified: now },
    document,
    pages,
    blocks,
    assets: [...assets.values()],
  };
  return { data, files };
}

function dataUrlToBlob(src) {
  const [head, body] = src.split(',');
  const mime = /^data:([^;,]+)/.exec(head)[1];
  const bytes = head.includes(';base64') ? b64(body) : new TextEncoder().encode(decodeURIComponent(body));
  return new Blob([bytes], { type: mime });
}

/* the two ways to save */
function exportProject() {
  return new Blob([JSON.stringify(docToFile(D).data, null, 1)], { type: 'application/json' });
}
async function exportProjectZip() {
  const { data, files } = docToFile(D, { zip: true });
  return zip([{ name: 'document.json', blob: new Blob([JSON.stringify(data, null, 1)]) }, ...files]);
}

/* ---------- file → editor ---------- */

/* resolves an asset to something the editor can draw: a data URL (kept when saving again) */
async function resolveAsset(a, ctx) {
  if (!a || !a.src) return null;
  if (a.src.startsWith('data:')) return a.src;
  if (ctx.zipFiles && ctx.zipFiles[a.src])
    return blobToDataUrl(new Blob([ctx.zipFiles[a.src]], { type: a.mimeType || '' }));
  const url = new URL(a.src, ctx.baseUrl || location.href).href;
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

  const fmt = fromFile('canvas', data.document?.canvas, 'post');
  if (FMT[fmt].print && DIN_SIZES[data.document?.paper]) UI.din = data.document.paper;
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
        });
      case 'icon': {
        const icon = b.icon && typeof b.icon === 'object' ? b.icon.asset : b.icon;
        return N.icon({
          ...base,
          id: nodeId(b.id),
          icon: ICONS[icon] || CUSTOM[icon] ? icon : 'love',
          size: widthFromFile(b.width, 200),
          color: b.color || 'auto',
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
          color: b.color || 'auto',
        });
      case 'page-break':
        return { ...N.pagebreak(), x, id: nodeId(b.id) };
      case 'group':
        return N.section((b.children || []).map(block).filter(Boolean), {
          x,
          id: nodeId(b.id),
          dir: b.direction === 'row' ? 'row' : 'column',
          gap: +b.gap || 80,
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
    const size = show === 'none' ? 0 : show === 'claim' ? 920 : widthFromFile(lg.width, undefined);
    const photo = bg.photo ? (bg.photo === BUILTIN_PHOTO ? null : srcOf[bg.photo] || null) : null;
    const p = page0(fmt, {
      layout: fromFile('layout', q.layout, undefined),
      bg: BGS.includes(bg.color) ? bg.color : 'purple',
      photo: !!bg.photo,
      photoSrc: photo,
      logo: {
        ...(size !== undefined ? { size } : {}),
        kind: show === 'claim' ? 'claim' : 'logo',
        script: SCRIPTS.includes(lg.script) ? lg.script : 'Latn',
        lang: CLAIM[lg.lang] ? lg.lang : 'en',
        color: ['white', 'purple'].includes(lg.color) ? lg.color : 'auto',
      },
    });
    p.x = extras(q, ['layout', 'background', 'logo']);
    return p;
  };
  const pages = (data.pages || []).map(page);
  return {
    fmt,
    pageCount: +data.document?.pageCount || pages.length || 1,
    pages: pages.length ? pages : [page0(fmt)],
    root: N.section((data.blocks || []).map(block).filter(Boolean)),
    meta: data.meta ? { created: data.meta.created } : undefined,
    extra: extras(data, ['format', 'version', 'generator', 'meta', 'document', 'pages', 'blocks', 'assets']),
  };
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
  return {
    fmt,
    pageCount: +p.pageCount || pages.length,
    pages: pages.length ? pages : [page(fmt)],
    root: N.section((p.blocks || []).map(fix)),
  };
}

/* opens a project: a .json file, a .volt (ZIP) file, or the text of a JSON file */
async function importProject(input) {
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
  const p = data.post;
  if (data.format === 'volt-social-post')
    for (const [k, v] of Object.entries(data.assets?.icons || {})) if (!CUSTOM[k]) await addSvg(v.svg, v.label, k);
  D = await fileToDoc(data, ctx);
  render();
}

/* ---------- templates and snippets (templates/index.json) ---------- */

let TEMPLATES = []; /* {file, name, description, data, doc} */
let SNIPPETS = []; /* {file, name, description, icon, data} */

async function loadTemplates() {
  const base = new URL(PATHS.templates, location.href);
  let index;
  try {
    index = await (await fetch(base)).json();
  } catch (err) {
    console.warn('No templates found at', base.href, err);
    return;
  }
  const load = async (file) => {
    const url = new URL(file, base);
    try {
      const data = await (await fetch(url)).json();
      return {
        file,
        url: url.href,
        name: data.meta?.name || file,
        description: data.meta?.description || '',
        icon: data.meta?.icon,
        data,
        doc: await fileToDoc(data, { baseUrl: url.href }),
      };
    } catch (err) {
      console.warn('Could not load template', url.href, err);
      return null;
    }
  };
  TEMPLATES = (await Promise.all((index.templates || []).map(load))).filter(Boolean);
  SNIPPETS = (await Promise.all((index.snippets || []).map(load))).filter(Boolean);
}

async function loadTemplate(i) {
  const t = TEMPLATES[i];
  D = await fileToDoc(t.data, { baseUrl: t.url });
  delete D.meta; /* a new design, not the template itself */
  render();
  fitView();
}

/* the blocks of a snippet, with new ids */
async function snippetBlocks(i) {
  const t = SNIPPETS[i];
  const d = await fileToDoc(t.data, { baseUrl: t.url });
  return d.root.children;
}
