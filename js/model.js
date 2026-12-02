/* ================= document model: one list of blocks, page breaks split it into pages ================= */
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
/* settings of one page: format, layout, background and the logo (or the claim) */
function page(fmt, o = {}) {
  const L = LAYOUTS[fmt].find((l) => l.id === o.layout) || LAYOUTS[fmt][0];
  return {
    bg: 'purple',
    photo: false,
    photoSrc: null,
    ...o,
    fmt,
    layout: L.id,
    logo: { size: L.size, script: 'Latn', kind: 'logo', lang: 'en', color: 'auto', ...(o.logo || {}) },
  };
}
function doc(o, children) {
  const { fmt = 'post', ...p } = o;
  return { pageCount: 1, pages: [page(fmt, p)], root: N.section(children) };
}
function docPages(fmt, pages, children) {
  return { pageCount: pages.length, pages: pages.map((p) => page(p.fmt || fmt, p)), root: N.section(children) };
}
/* the design being edited */
let D = doc({ layout: 'tl' }, []);
const CUSTOM = {}; /* uploaded SVG icons: {label,w,h,mask(canvas),url,svg} */
const UI = { guides: false, din: 'A4', scale: 1 /* PNG and JPG export: 1x, 2x or 3x */ };
