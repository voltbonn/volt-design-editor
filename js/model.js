/* ================= document model =================
   A design is a document: one format (D.fmt) and pages. Every page has its settings (D.pages[k]) and its
   blocks. Inside the editor the blocks of all pages are one list (D.root.children), split by page
   breaks: page k is everything between break k-1 and break k, so moving a block to another page is a
   move in that list. A page that is full continues on automatic pages (unless its overflow is off). */
let uid = 0;
const id = () => 'n' + ++uid;
const N = {
  text: (o = {}) => ({ id: id(), type: 'text', size: 'sub', color: 'auto', text: 'Lorem ipsum dolor sit amet.', ...o }),
  icon: (o = {}) => ({ id: id(), type: 'icon', icon: 'love', size: 200, color: 'auto', ...o }),
  image: (o = {}) => ({ id: id(), type: 'image', style: 'event', width: 200, src: null, ...o }),
  divider: (o = {}) => ({ id: id(), type: 'divider', width: 920, color: 'auto', ...o }),
  claim: (o = {}) => ({ id: id(), type: 'claim', lang: 'de', color: 'auto', ...o }),
  logo: (o = {}) => ({ id: id(), type: 'logo', script: 'Latn', color: 'auto', ...o }),
  pagebreak: () => ({ id: id(), type: 'pagebreak' }),
  section: (children = [], o = {}) => ({ id: id(), type: 'section', dir: 'column', gap: 80, children, ...o }),
};
/* a bar chart: a group (chart 'bar') whose rows and columns are its bars. dir 'row': the bars stand side by side
   and are as high as their value (the highest is rows grid rows high); dir 'column': they lie below each other
   and are as wide as their value. A bar has a value and a colour; free and grid groups in a chart lie over it */
N.bar = (value = 50, kids) =>
  N.section(kids || [N.text({ size: 'h3', text: `${value} seats` }), N.text({ size: 'text', text: '2026' })], {
    gap: 20,
    value,
    color: 'auto',
  });
N.chart = () =>
  N.section(
    [
      N.bar(14, [N.text({ size: 'h3', text: '14 seats' }), N.text({ size: 'text', text: '2021' })]),
      N.bar(62, [N.text({ size: 'h3', text: '62 seats' }), N.text({ size: 'text', text: '2026' })]),
      N.section([N.icon({ icon: 'next-page', size: 120, rot: -45, color: 'white', fr: { x: 360, y: 530, w: 160 } })], {
        dir: 'free',
      }),
    ],
    { chart: 'bar', dir: 'row', rows: 7, gap: 40 },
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
  if (fmt === 'reel') return 'b' + h; /* below the 3:4 crop */
  return (v === 't' ? 'b' : 't') + h;
}
const logoPosName = (p) => (p[0] === 't' ? 'Top' : 'Bottom') + ' ' + { l: 'left', c: 'center', r: 'right' }[p[1]];
/* settings of one page: layout, background, the logo (on or off, Tiny or One column, where, which script),
   and whether a full page continues on automatic pages (overflow) or cuts off what doesn't fit */
function page(fmt, o = {}) {
  const { fmt: _f, ...rest } = o;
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
  const c = JSON.parse(JSON.stringify(n));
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
