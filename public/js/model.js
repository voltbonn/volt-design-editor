/* ================= document model =================
   A design is a document: one format (D.fmt) and pages. Every page has its settings (D.pages[k]) and its
   blocks. Inside the editor the blocks of all pages are one list (D.root.children), split by page
   breaks: page k is everything between break k-1 and break k, so moving a block to another page is a
   move in that list. A page that is full continues on automatic pages (unless its overflow is off). */
let uid = 0;
const id = () => 'n' + ++uid;
const N = {
  text: (o = {}) => ({ id: id(), type: 'text', size: 'sub', color: 'auto', text: '', ...o }),
  icon: (o = {}) => ({ id: id(), type: 'icon', icon: 'love', size: 200, color: 'auto', ...o }),
  image: (o = {}) => ({ id: id(), type: 'image', style: 'event', width: 200, src: null, ...o }),
  divider: (o = {}) => ({ id: id(), type: 'divider', width: 920, color: 'auto', ...o }),
  claim: (o = {}) => ({ id: id(), type: 'claim', lang: 'de', color: 'auto', ...o }),
  logo: (o = {}) => ({ id: id(), type: 'logo', script: 'Latn', width: 920, color: 'auto', ...o }),
  /* a QR code: what it says (text), its quality (ecc, see QR_ECC), the Volt logo in its middle (logo, logoW: 80 or
     200 for one column, script) */
  qr: (o = {}) => ({
    id: id(),
    type: 'qr',
    text: QR.text,
    ecc: 'H',
    logo: true,
    logoW: 200,
    script: 'Latn',
    width: 920,
    color: 'auto',
    ...o,
  }),
  pagebreak: () => ({ id: id(), type: 'pagebreak' }),
  section: (children = [], o = {}) => ({ id: id(), type: 'section', dir: 'column', gap: 80, children, ...o }),
};
/* a bar chart: a group (chart 'bar') whose rows and columns are its bars. dir 'row': the bars stand side by side
   and are as high as their value in percent of the chart (which is rows grid rows high); dir 'column': they lie
   below each other and are as wide as their value in percent. A bar has a value and a colour; free and grid groups in a chart lie over it */
N.bar = (value = 50, kids) =>
  N.section(kids || [N.text({ size: 'h3' }), N.text({ size: 'text' })], {
    gap: 20,
    value,
    color: 'auto',
  });
N.chart = () =>
  N.section(
    [
      N.bar(25),
      N.bar(100),
      N.section([N.icon({ icon: 'next-page', size: 120, rot: -45, color: 'white', fr: { x: 360, y: 530, w: 160 } })], {
        dir: 'free',
      }),
    ],
    { chart: 'bar', dir: 'row', gap: 40 },
  );
const row = (kids) => N.section(kids, { dir: 'row', gap: 40 });
const col40 = (kids) => N.section(kids, { gap: 40 });
/* layouts: where the content sits (see ALIGNS in js/config.js) */
const isLayout = (l) => l === 'split' || ALIGNS.includes(l);
const layoutOf = (d) => {
  const id = isLayout(d.layout) ? d.layout : 'bl';
  if (id === 'split') return { id, anchor: 'split', align: 'left' };
  return {
    id,
    anchor: { t: 'top', m: 'middle', b: 'bottom' }[id[0]],
    align: { l: 'left', c: 'center', r: 'right' }[id[1]],
  };
};
const layoutName = (id) =>
  id === 'split' ? 'Top and bottom' : id === 'mc' ? 'Center' : `${LAYOUT_NAME[id[0]]} ${LAYOUT_NAME[id[1]]}`;
/* where the logo may sit: any corner when the content is on the left or right, top or bottom in the
   middle when it is centred */
const logoSpots = (layout) => (layout !== 'split' && layout[1] === 'c' ? ['tc', 'bc'] : ['tl', 'tr', 'bl', 'br']);
/* where the logo goes when you pick a layout: away from the content, on its side */
function defaultLogoPos(layout, fmt) {
  if (layout === 'split') return 'tr';
  const [v, h] = layout;
  if (h === 'c') return v === 't' ? 'bc' : 'tc';
  if (fmt === 'reel') return 'd' + h; /* below the 3:4 crop */
  return (v === 't' ? 'b' : 't') + h;
}
const logoPosName = (p) =>
  ({ t: 'Top', b: 'Bottom', u: 'Above the fold', d: 'Below the fold' })[p[0]] +
  ' ' +
  { l: 'left', c: 'center', r: 'right' }[p[1]];
/* ================= group settings =================
   A page is a group too: both have exactly the same settings, from here. A setting added for groups is there
   for pages as well (the menus, the layout and the save file all read GROUP).
   dir: column (blocks flow below each other), row (side by side), grid (on the page grid) or free (to the pixel);
   gap: between the blocks of a column; align: where the blocks of a column sit (left, center, right);
   va: where the blocks of a row sit (top, middle, bottom) */
const GROUP = {
  keys: ['dir', 'gap', 'align', 'va'],
  defaults: { dir: 'column', gap: 80, align: 'left', va: 'top' },
  /* a new page */
  page: { dir: 'grid', gap: 80, align: 'left', va: 'top' },
  ok: {
    dir: (v) => ['column', 'row', 'grid', 'free'].includes(v),
    gap: (v) => +v > 0,
    align: (v) => ['left', 'center', 'right'].includes(v),
    va: (v) => ['top', 'middle', 'bottom'].includes(v),
  },
};
/* the group settings of a group or page, every one valid */
function groupOf(o, base = GROUP.defaults) {
  const g = {};
  for (const k of GROUP.keys) g[k] = o && GROUP.ok[k](o[k]) ? (k === 'gap' ? +o[k] : o[k]) : base[k];
  return g;
}
/* the rows of the page grid that fit on a page of the format */
const pageRows = (F) => Math.max(1, Math.floor((F.h - 2 * F.pad + ROW_GAP) / ROW_STEP + 1e-6));
/* special places of a Volt logo on a page that is a grid: the corners and the middle at the top and bottom of
   the page grid; on a Story or Reel also above and below the fold (u, d: 125px from the edge of the page, on a
   Reel outside the 3:4 crop). x, y from the top left of the page grid, w the width of the logo */
const LOGO_SPOTS = ['tl', 'tc', 'tr', 'bl', 'bc', 'br', 'ul', 'uc', 'ur', 'dl', 'dc', 'dr'];
const FOLD = 125;
const hasFold = (F) => F === FMT.reel || F === FMT.story;
const spotsOf = (F) => LOGO_SPOTS.filter((s) => hasFold(F) || 'tb'.includes(s[0]));
function spotBox(F, spot, w, h) {
  const x = spot[1] === 'l' ? 0 : spot[1] === 'r' ? F.cw - w : (F.cw - w) / 2,
    v = spot[0],
    y = v === 't' ? 0 : v === 'u' ? FOLD - F.pad : v === 'd' ? F.h - FOLD - F.pad - h : F.h - 2 * F.pad - h;
  return { x, y, w, h };
}
const spotName = (F, spot) => logoPosName(spot);
/* the cell of the page grid that is the same as a logo place, if there is one (else the logo keeps the place) */
function logoCell(F, pos, w, script = 'Latn') {
  if (w !== 200) return null;
  const a = logoArt(script, F.col),
    rows = rowsFor((F.col * a.h) / a.w);
  const C = F.cols,
    R = pageRows(F),
    x = pos[1] === 'l' ? 0 : pos[1] === 'r' ? C - 1 : C % 2 ? (C - 1) / 2 : -1;
  if (x < 0) return null;
  if (pos[0] === 't') return { x, y: 0, w: 1, h: 1, va: 'top' };
  if (F === FMT.reel) return null; /* (the last row reaches down to the bottom padding) */
  return { x, y: R - rows, w: 1, h: rows, va: 'bottom' };
}
/* a page from before December 2026 (a layout and a logo of its own) becomes a grid: the logo a block in its
   place, the content a column flow over the whole page, at the top, in the middle or at the bottom as before */
function migratePage(d, k) {
  const F = FMT[d.fmt] || FMT.post,
    p = d.pages[k],
    L = layoutOf(p),
    C = F.cols,
    R = pageRows(F),
    br = breaksOf(d),
    s = k ? d.root.children.indexOf(br[k - 1]) + 1 : 0,
    e = br[k] ? d.root.children.indexOf(br[k]) : d.root.children.length,
    blocks = d.root.children.slice(s, e),
    out = [],
    lg = p.logo;
  if (lg && lg.show && +lg.size < 920) {
    const w = +lg.size <= 80 ? 80 : 200,
      b = N.logo({ script: lg.script || 'Latn', color: lg.color || 'auto', width: w });
    const pos = lg.pos || 'tl',
      spot = F === FMT.reel && pos[0] === 'b' ? 'd' + pos[1] : pos; /* (below the 3:4 crop) */
    b.g = logoCell(F, pos, w, b.script) || { x: 0, y: 0, w: 1, h: 1, va: 'top', spot };
    out.push(b);
  }
  if (blocks.length) {
    const col = (kids, va) =>
      N.section(kids, { gap: 80, align: L.align, g: { x: 0, y: 0, w: C, h: va === 'top' ? 1 : R, va } });
    if (L.anchor === 'split' && blocks.length > 1)
      out.push(col(blocks.slice(0, -1), 'top'), col(blocks.slice(-1), 'bottom'));
    else out.push(col(blocks, L.anchor === 'split' ? 'top' : L.anchor));
  }
  d.root.children.splice(s, e - s, ...out);
  delete p.layout;
  delete p.logo;
  Object.assign(p, groupOf({}, GROUP.page));
}
/* settings of one page (before December 2026): layout, background, the logo (on or off, Tiny or One column, where, which script),
   and whether a full page continues on automatic pages (overflow) or cuts off what doesn't fit */
function page(fmt, o = {}) {
  const { fmt: _f, ...rest } = o;
  /* a page of today: a group (its type, gap and alignment, see GROUP), its background and overflow */
  if (rest.dir) return { bg: 'purple', photo: false, photoSrc: null, overflow: true, ...rest, ...groupOf(rest) };
  /* before December 2026 a page had a layout and a logo of its own; normalizeDoc makes them blocks */
  const def = PAGE_DEFAULTS[fmt] || PAGE_DEFAULTS.post;
  let layout = o.layout,
    pos0 = null;
  if (layout === 'pt') {
    layout = 'tl'; /* the old layout "Pure text": text from the top, logo top right */
    pos0 = 'tr';
  }
  if (!isLayout(layout)) layout = def.layout;
  const lg = { ...(o.logo || {}) },
    size = +(lg.size ?? def.logo);
  const logo = {
    script: 'Latn',
    color: 'auto',
    ...lg,
    show: lg.show ?? size > 0,
    /* 920: the old full width logo or claim, made a block by normalizeDoc */
    size: size >= 920 ? 920 : size === 80 ? 80 : size > 0 ? 200 : def.logo || 200,
    pos: lg.pos || pos0 || defaultLogoPos(layout, fmt),
  };
  if (!logoSpots(layout).includes(logo.pos)) logo.pos = defaultLogoPos(layout, fmt);
  return {
    bg: 'purple',
    photo: false,
    photoSrc: null,
    overflow: true,
    ...rest,
    layout,
    logo,
  };
}
function doc(o, children) {
  const { fmt = 'post', ...p } = o;
  return { fmt, pages: [page(fmt, p)], root: N.section(children) };
}
const copyPage = (p) => JSON.parse(JSON.stringify(p));
/* a copy of a block (a row or column with everything in it), with new ids */
function cloneNode(n) {
  /* (without the marks of a block split over pages, and without the room kept where a part was) */
  const c = JSON.parse(JSON.stringify(n, (k, v) => (k[0] === '_' ? undefined : v)));
  const strip = (x) => {
    if (x.children) x.children = x.children.filter((k) => k.type !== 'spacer').map(strip);
    return x;
  };
  strip(c);
  const re = (x) => {
    x.id = id();
    (x.children || []).forEach(re);
  };
  re(c);
  return c;
}
const breaksOf = (d) => d.root.children.filter((c) => c.type === 'pagebreak');
/* every page has its settings and its page break: adds what is missing */
function normalizeDoc(d) {
  if (!FMT[d.fmt]) d.fmt = 'post';
  if (!d.pages.length) d.pages.push(page(d.fmt));
  const n = breaksOf(d).length + 1;
  while (d.pages.length < n) d.pages.push(copyPage(d.pages[d.pages.length - 1]));
  for (let k = n; k < d.pages.length; k++) d.root.children.push(N.pagebreak());
  for (const p of d.pages) {
    delete p.fmt;
    if (p.overflow === undefined) p.overflow = true;
  }
  /* a full width logo or claim of a page (before December 2026) becomes a block at the top or bottom of the page */
  d.pages.forEach((p, k) => {
    const lg = p.logo;
    if (!lg) return;
    if (+lg.size >= 920) {
      const b =
        lg.kind === 'claim'
          ? N.claim({ lang: lg.lang || 'en', color: lg.color || 'auto' })
          : N.logo({ script: lg.script || 'Latn', color: lg.color || 'auto' });
      const br = breaksOf(d),
        start = k ? d.root.children.indexOf(br[k - 1]) + 1 : 0,
        end = br[k] ? d.root.children.indexOf(br[k]) : d.root.children.length;
      d.root.children.splice(lg.pos?.[0] === 'b' ? end : start, 0, b);
      lg.show = false;
      lg.size = 200;
      lg.color = 'auto';
    }
    delete lg.kind;
    delete lg.lang;
  });
  delete d.pageCount;
  for (let k = d.pages.length - 1; k >= 0; k--) {
    const p = d.pages[k];
    if (p.dir == null) migratePage(d, k);
    else Object.assign(p, groupOf(p, GROUP.page));
  }
  return d;
}
/* the design being edited */
let D = doc({ layout: 'tl' }, []);
const CUSTOM = {}; /* uploaded SVG icons: {label,w,h,mask(canvas),url,svg} */
const UI = {
  guides: false,
  din: 'A4',
  scale: 1 /* PNG and JPG export: 1x, 2x or 3x */,
  bleed: PRINT.bleed /* print PDF, mm */,
};
