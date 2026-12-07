/* =====================================================================
   Volt drawings: icons, multicolour icons, logos and claims.
   They are plain SVG files in assets/, listed in assets/assets.json.
   To add an icon: put an SVG (flattened paths, no strokes) into
   assets/icons/ and add a line to assets.json.
   ===================================================================== */

/* a vector path, turned into a Path2D the first time it is drawn */
class VP {
  constructor(d) {
    this.d = d;
  }
  get p() {
    return this._p || (this._p = new Path2D(this.d));
  }
}

let ICONS = {}; /* id → {label, w, h, ds, paths, multiOnly?} */
let ICON_KEYS = []; /* icons in the order of the icon picker */
let MULTI = {}; /* multicolour drawing id → {w, h, clip, parts: [[role, VP]]} */
let MULTI_OF = {}; /* icon id → its multicolour drawing id */
let MULTI_META = {}; /* multicolour drawing id → {name, …} from assets.json */
let LOGO = {}; /* script → width → drawing */
let CLAIM = {}; /* language code → drawing */
let LANGS = []; /* claim languages (BCP 47 codes) in the order of assets.json */
let LANG_NAME = {}; /* language code → English name */

/* colours in the multicolour SVG files (as exported from Figma on purple, so these stay as they are in the files) and the role they play:
   fg = white on purple, purple on white. bg = the page colour. accent = purple light */
const MULTI_ROLES = { '#FFFFFF': 'fg', '#502379': 'bg', '#9F83B9': 'accent' };

/* reads an SVG file: its size and the d attribute of every path (and of a clip path, if there is one) */
async function loadSvg(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not load ${url}`);
  const doc = new DOMParser().parseFromString(await res.text(), 'image/svg+xml');
  const svg = doc.documentElement;
  const vb = (svg.getAttribute('viewBox') || `0 0 ${svg.getAttribute('width')} ${svg.getAttribute('height')}`)
    .split(/[\s,]+/)
    .map(Number);
  const clip = svg.querySelector('clipPath path');
  const paths = [...svg.querySelectorAll('path')].filter((p) => !p.closest('clipPath'));
  return {
    w: vb[2],
    h: vb[3],
    clip: clip ? clip.getAttribute('d') : null,
    paths: paths.map((p) => ({ d: p.getAttribute('d'), fill: (p.getAttribute('fill') || '').toUpperCase() })),
  };
}

const art = (s) => ({ w: s.w, h: s.h, ds: s.paths.map((p) => p.d), paths: s.paths.map((p) => new VP(p.d)) });

async function loadAssets() {
  const base = new URL(withV(PATHS.assets), location.href);
  const man = await (await fetch(base)).json();
  const url = (f) => withV(new URL(f, base).href);
  const all = (list, fn) => Promise.all(list.map(async (e) => fn(e, await loadSvg(url(e.file)))));

  await Promise.all([
    all(man.icons, (e, s) => {
      ICONS[e.id] = { label: e.label, ...art(s) };
    }),
    all(man.multicolor, (e, s) => {
      MULTI[e.id] = {
        w: s.w,
        h: s.h,
        clip: s.clip ? new VP(s.clip) : null,
        parts: s.paths.map((p) => [MULTI_ROLES[p.fill] || p.fill, new VP(p.d)]),
      };
      MULTI_META[e.id] = e;
      if (e.icon) MULTI_OF[e.icon] = e.id;
      /* an icon that only exists in colour (News): its one-colour fallback is everything but the background */
      if (e.multicolorOnly) {
        const ds = s.paths.filter((p) => MULTI_ROLES[p.fill] !== 'bg').map((p) => p.d);
        ICONS[e.icon || e.id] = {
          label: e.label || e.id,
          w: s.w,
          h: s.h,
          ds,
          paths: ds.map((d) => new VP(d)),
          multiOnly: true,
        };
      }
    }),
    all(man.logos, (e, s) => {
      (LOGO[e.script] = LOGO[e.script] || {})[e.width] = art(s);
    }),
    all(man.claims, (e, s) => {
      CLAIM[e.lang] = art(s);
      LANG_NAME[e.lang] = e.name;
    }),
  ]);
  ICON_KEYS = [
    ...man.icons.map((e) => e.id),
    ...man.multicolor.filter((e) => e.multicolorOnly).map((e) => e.icon || e.id),
  ];
  LANGS = man.claims.map((e) => e.lang);
}

/* the logo has its own drawing for 80, 200 and 920px */
const logoArt = (script, size) => {
  const L = LOGO[script] || LOGO.Latn;
  return L[size >= 920 ? 920 : size >= 200 ? 200 : 80];
};
const claimArt = (l) => CLAIM[l] || CLAIM.en;
