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
const row = (kids) => N.section(kids, { dir: 'row', gap: 40 });
const col40 = (kids) => N.section(kids, { gap: 40 });
const layoutsOf = (f) => LAYOUTS[f];
const layoutOf = (d) => layoutsOf(d.fmt).find((l) => l.id === d.layout) || layoutsOf(d.fmt)[0];
/* settings of one page: layout (of the document's format), background, the logo (or the claim),
   and whether a full page continues on automatic pages (overflow) or cuts off what doesn't fit */
function page(fmt, o = {}) {
  const L = LAYOUTS[fmt].find((l) => l.id === o.layout) || LAYOUTS[fmt][0];
  const { fmt: _f, ...rest } = o;
  return {
    bg: 'purple',
    photo: false,
    photoSrc: null,
    overflow: true,
    ...rest,
    layout: L.id,
    logo: { size: L.size, script: 'Latn', kind: 'logo', lang: 'en', color: 'auto', ...(o.logo || {}) },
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
