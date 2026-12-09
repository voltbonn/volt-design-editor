/* =====================================================================
   Volt Design Editor: configuration
   Everything here can be changed by hand. The values follow the
   Volt Social Media Templates 2026 Figma file (1080px wide canvas).
   ===================================================================== */

/* the version of the files (written into index.html by tools/stamp.py). Every file is loaded
   with it in its address, so browsers and Cloudflare never mix old and new files */
const BUILD = document.querySelector('meta[name="build"]')?.content || '';
const withV = (u) =>
  BUILD && !/^(data|blob):/.test(u) && !/[?&]v=/.test(u) ? u + (u.includes('?') ? '&' : '?') + 'v=' + BUILD : u;
/* where the editor finds its files (relative to index.html) */
const APP = {
  name: 'Volt Design',
  version: '2026.12.02',
  url: 'https://design.volt.link',
  contact: 'design@voltdeutschland.org' /* the "Contact" button on the start page */,
};
const PATHS = {
  assets: 'assets/assets.json' /* icons, multicolour icons, logos and claims (SVG) */,
  templates: 'templates/index.json' /* the templates and snippets shown in the editor */,
  serviceWorker: 'sw.js' /* keeps the editor and the academy working offline */,
  examplePhoto: withV('assets/images/example-photo.svg'),
  pdfFonts: {
    inter: 'assets/fonts/pdf/inter-black.ttf',
    u400: 'assets/fonts/pdf/ubuntu-regular.ttf',
    u700: 'assets/fonts/pdf/ubuntu-bold.ttf',
    u400i: 'assets/fonts/pdf/ubuntu-italic.ttf',
  },
};

/* the grid: content width and gutter. Sizes in files are given in columns of a grid,
   e.g. one column of the 4 column grid = 200px, one column of the 8 column grid = 80px */
const GRID = { width: 920, gutter: 40, margin: 80, canvas: 1080 };

/* colours of the Volt design: name → hex (screen). They are set in js/palette.js, with their CMYK values for print */
const PAL = Object.fromEntries(VOLT_COLORS.map((k) => [k, COLORS[k].rgb]));
const HUES = ['purple', 'blue', 'green', 'yellow', 'orange', 'red'];
/* colours that need dark text or icons on top (used for the check marks in the colour pickers) */
const LIGHTISH = [
  'white',
  'purple-light',
  'blue-light',
  'blue',
  'green-light',
  'yellow-light',
  'yellow',
  'orange-light',
  'red-light',
  'transparent',
];
/* page backgrounds you can choose */
/* page backgrounds you can choose. Transparent: no background at all (PNG, SVG and PDF stay see-through, a JPG
   gets white); the editor shows a checkerboard there */
const BGS = ['purple', 'white', 'blue', 'green', 'yellow', 'orange', 'red', 'transparent'];

/* formats: h = canvas height, pad = top and bottom padding from the Figma grids */
const FMT = {
  post: { cat: 'social', h: 1440, pad: 125, name: 'Insta post', ratio: '3:4', sub: '1080 × 1440' },
  story: { cat: 'social', h: 1920, pad: 255, name: 'Insta story', ratio: '9:16', sub: '1080 × 1920' },
  reel: {
    cat: 'social',
    h: 1920,
    pad: 365,
    name: 'Reel / TikTok cover',
    ratio: '9:16',
    sub: 'Story size, content inside the 3:4 crop',
  },
  square: { cat: 'social', h: 1080, pad: 110, name: 'Square', ratio: '1:1', sub: '1080 × 1080' },
  linkedin: { cat: 'social', h: 1350, pad: 80, name: 'LinkedIn post', ratio: '4:5', sub: '1080 × 1350' },
  facebook: {
    cat: 'social',
    w: 1200,
    h: 630,
    pad: 105,
    name: 'Facebook post',
    ratio: '1.91:1',
    sub: '1200 × 630, also link previews',
  },
  slide43: { cat: 'slides', h: 810, pad: 85, name: 'Slide 4:3', ratio: '4:3', sub: '1080 × 810' },
  slide169: {
    cat: 'slides',
    w: 1920,
    h: 1080,
    pad: 85,
    cols: 7,
    name: 'Slide 16:9',
    ratio: '16:9',
    sub: '1920 × 1080',
  },
  dina: {
    cat: 'print',
    h: 1528,
    pad: 114,
    cols: 3,
    col: 280,
    name: 'DIN A',
    ratio: 'A4, A3 …',
    sub: 'Posters and flyers, print grid',
    print: true,
  },
  dinah: {
    cat: 'print',
    w: 1528,
    h: 1080,
    pad: 110,
    cols: 4,
    col: 280,
    name: 'DIN A landscape',
    ratio: 'A4, A3 …',
    sub: 'Posters and flyers, print grid',
    print: true,
  },
  dinl: {
    cat: 'print',
    h: 2291,
    pad: 165,
    name: 'DIN lang',
    ratio: '99 × 210 mm',
    sub: 'Also 1/3 A4 flyers, print grid',
    print: true,
  },
  dinlh: {
    cat: 'print',
    w: 2291,
    h: 1080,
    pad: 110,
    cols: 9,
    name: 'DIN lang landscape',
    ratio: '210 × 99 mm',
    sub: 'Also 1/3 A4 flyers, print grid',
    print: true,
  },
};
/* the groups of formats in the format menu */
const FMT_CATS = [
  ['social', 'Social media'],
  ['slides', 'Presentations'],
  ['print', 'Print'],
];
/* every format: w = canvas width (default 1080), cols columns of col px (default 4 × 200) with 40px
   gaps, centred. cw = the content width, m = the margin left and right (both worked out here) */
for (const f of Object.values(FMT)) {
  f.w = f.w || 1080;
  f.cols = f.cols || 4;
  f.col = f.col || 200;
  f.cw = f.cols * f.col + (f.cols - 1) * 40;
  f.m = (f.w - f.cw) / 2;
}
/* paper widths in mm for the DIN A export */
const DIN_SIZES = { A0: 841, A1: 594, A2: 420, A3: 297, A4: 210, A5: 148, A6: 105 };
/* their heights in mm (the PDF uses the exact paper size) */
const DIN_HEIGHTS = { A0: 1189, A1: 841, A2: 594, A3: 420, A4: 297, A5: 210, A6: 148 };
const PAGE_GAP = 80; /* space between DIN A pages in the preview, like a real document */

/* where the content sits on a page: a 3 × 3 grid (t/m/b = top, middle, bottom; l/c/r = left, center,
   right), or "Top and bottom" (split: the last block sits at the bottom). Left or right content is
   aligned to that side, centred content is centred. Every format has every layout */
const ALIGNS = ['tl', 'tc', 'tr', 'ml', 'mc', 'mr', 'bl', 'bc', 'br'];
const LAYOUT_NAME = { t: 'Top', m: 'Middle', b: 'Bottom', l: 'left', c: 'center', r: 'right' };
/* the layout and logo of a new page, per format. logo: width in px, 0 = no logo */
const PAGE_DEFAULTS = {
  post: { layout: 'bl', logo: 200 },
  story: { layout: 'bl', logo: 0 },
  reel: { layout: 'bl', logo: 80 },
  dina: { layout: 'bl', logo: 200 },
  dinl: { layout: 'bl', logo: 200 },
  dinah: { layout: 'bl', logo: 200 },
  dinlh: { layout: 'bl', logo: 200 },
  square: { layout: 'bl', logo: 200 },
  linkedin: { layout: 'bl', logo: 200 },
  facebook: { layout: 'ml', logo: 200 },
  slide43: { layout: 'tl', logo: 200 },
  slide169: { layout: 'tl', logo: 200 },
};
/* the logo of a page: Tiny or One column. It sits in a corner when the content is on the left or
   right, and top or bottom in the middle when the content is centred. The full width logo and the
   claim are blocks of their own (Add block) */
const LOGO_SIZES = [
  [80, 'Tiny'],
  [200, 'One column'] /* one column of the format: 280px on DIN A */,
];
/* widths of the Volt logo block: the three drawings of the logo (one column is 280px on DIN A) */
const LOGO_W = [
  [80, 'Tiny'],
  [200, 'One column'],
  [920, 'Full width'],
];
/* scripts of the Volt logo (ISO 15924 codes) */
const SCRIPTS = ['Latn', 'Grek', 'Cyrl'];
const SCRIPT_NAME = { Latn: 'Latin', Grek: 'Greek', Cyrl: 'Cyrillic' };

/* text styles, exactly as in Figma (cap-height trimmed, line heights rounded like Figma, Balance wrap).
   fam: inter (Inter Black) or ubuntu. size in px, lh = line height, ps = paragraph spacing */
const TS = {
  title: { name: 'Title', fam: 'inter', size: 140, lh: 1.15, ps: 0 },
  h1: { name: 'Headline 1', fam: 'inter', size: 86.5248, lh: 1.25, ps: 0 },
  sub: { name: 'Subtitle', fam: 'ubuntu', size: 43.2624, lh: 1.45, ps: 47 },
  h2: { name: 'Headline 2', fam: 'inter', size: 43.2624, lh: 1.3, ps: 0 },
  h3: { name: 'Headline 3', fam: 'inter', size: 28.8416, lh: 1.1, ps: 0 },
  text: { name: 'Text', fam: 'ubuntu', size: 28.8416, lh: 1.4, ps: 40 },
  small: { name: 'Text Small', fam: 'ubuntu', size: 21.6312, lh: 1.4, ps: 30 },
};
const TS_ORDER = ['title', 'h1', 'sub', 'h2', 'h3', 'text', 'small'];
/* cap height of the fonts (used to trim the text box to the letters) */
const CAP = { inter: 2048 / 2816, ubuntu: 693 / 1000 };

/* sizes you can pick: [px, label, description] */
/* 120px only inside the bars of a bar chart (one column minus the 40px padding on both sides) */
const ICON_W = [
  [30, '30px', 'Bullet points only'],
  [120, '120px', 'Inside a bar one column wide', 'bar'],
  [200, '200px', 'One column'],
  [440, '440px', 'Two columns'],
  [920, '920px', 'Full width'],
];
/* the corner radius of an image (its style): [style, name, description] */
const IMG_STYLE = [
  ['event', 'Event', '50px corners, fills the row height'],
  ['person', 'Person', 'Fully round'],
  ['normal', 'None', 'Sharp corners, 3:4'],
];
/* rotations of an icon, in degrees: the 45° steps, and ±7° to tilt it a little. Only the drawing turns,
   the icon takes the same room as before */
const ICON_ROT = [0, 7, -7, 45, 90, 135, 180, -135, -90, -45];
const IMG_W = [
  [200, '200px', 'One column'],
  [440, '440px', 'Two columns'],
  [920, '920px', 'Full width'],
];
/* QR codes: their widths, their quality (how much of the code may be covered or damaged and it still works:
   the error correction of the QR standard) and the Volt logo in their middle */
const QR_W = [
  [200, '200px', 'One column'],
  [440, '440px', 'Two columns'],
  [680, '680px', 'Three columns'],
  [920, '920px', 'Full width'],
];
const QR_ECC = [
  ['L', 'Low', 'Smallest code, 7 % may be damaged'],
  ['M', 'Medium', '15 % may be damaged'],
  ['Q', 'High', '25 % may be damaged'],
  ['H', 'Highest', '30 % may be damaged, best with the logo'],
];
const QR = {
  text: '' /* what a new QR code says (empty: its field shows a placeholder) */,
  /* the Volt logo in the middle: Tiny (80px) or One column (200px, 280px on DIN A), like every Volt logo. Its round
     cutout is as big as the logo needs (the logo fills logoFill of its diameter) */
  logoFill: 0.84,
  /* the biggest cutout per quality, in parts of the code's width (the logo needs High or Highest: the cutout covers
     modules, which the error correction makes up for). Tested with jsQR on versions 3 to 22: High fails from 0.40,
     Highest from 0.48, so these keep a good margin for real cameras */
  cut: { Q: 0.28, H: 0.36 },
  minVersionLogo: 3 /* with a logo at least 29 × 29 modules, so the cutout doesn't reach the corner squares */,
};
/* the least contrast a colour needs to what is really behind it (WCAG 2.2 AA): small text 4.5 : 1 (1.4.3), big
   text and graphics 3 : 1 (1.4.3 large text, 1.4.11). Big = Title, Headline 1–3, icons from 200px, dividers, the
   claim and the logo (js/colors.js isBig). A QR code needs as much as small text, so phones read it in any light */
const CONTRAST = { small: 4.5, big: 3, qr: 4.5 };
const QR_LOGO_W = [
  [80, 'Tiny'],
  [200, 'One column'],
];
const DIV_W = [
  [920, 'Full width', '920px'],
  [440, 'Half width', '440px'],
];
/* the types of a group (and of a page, which is a group too): [value, name in the menu, line below, short name on
   the badge in the layers list] */
const GROUP_TYPES = [
  ['column', 'Column flow', 'Blocks flow below each other', 'Column'],
  ['row', 'Row flow', 'Blocks flow side by side', 'Row'],
  ['grid', 'Grid', 'Place everything on the page grid', 'Grid'],
  ['free', 'Free moving', 'Move and size everything to the pixel, also over other blocks', 'Free'],
];
/* where the blocks of a column flow sit (left, center, right) and those of a row flow (top, middle, bottom) */
const COL_ALIGNS = [
  ['left', 'Left'],
  ['center', 'Center'],
  ['right', 'Right'],
];
const ROW_ALIGNS = [
  ['top', 'Top'],
  ['middle', 'Middle'],
  ['bottom', 'Bottom'],
];
/* bar charts: the height of standing bars in rows of the page grid, the padding in a bar and the gap between its blocks */
const CHART = { rows: [3, 4, 5, 6, 7, 8, 9, 10, 11, 12], rowsDefault: 7, pad: 40, gap: 20 };
const GAPS = [
  [80, 'Gap 80', 'Between blocks'],
  [40, 'Gap 40', 'Very small things, e.g. date and details'],
];

/* blocks in the "Add block" menu: [Material Symbol, name, description] */
const BLOCKS = {
  text: ['title', 'Text', 'Title, headlines, subtitle or text'],
  icon: ['interests', 'Icon', 'Volt icon set or your own SVG'],
  image: ['image', 'Image', 'Event, person or normal photo'],
  divider: ['horizontal_rule', 'Divider', 'Full or half width line'],
  claim: ['campaign', 'Claim', 'The Future, Made in Europe, every language'],
  logo: ['flag', 'Volt logo', 'Full width logo, white or purple'],
  qr: ['qr_code', 'QR code', 'A link to scan, with the Volt logo in the middle'],
  chart: ['bar_chart', 'Bar chart', 'Bars from your numbers, on the page grid'],
  section: ['view_agenda', 'Group', 'Blocks side by side, stacked, on the grid or anywhere'],
};

/* images: uploads are downscaled so the shorter side is at most this many px */
const IMAGE_MAX = 2000;
/* export */
const EXPORT = {
  jpgQuality: 0.92,
  pdfTextResolution: 5 /* scale for text the PDF fonts can't write */,
  scales: [1, 2, 3] /* PNG and JPG sizes: 1x = 1080px wide */,
};
/* the print PDF (PDF/X-4, CMYK). The colour profile is the print condition the CMYK values in
   js/palette.js are made for. To print on another paper (e.g. PSO Coated v3 / FOGRA51, or uncoated),
   put its ICC file into assets/icc/, change the four profile lines and convert the CMYK values */
const PRINT = {
  bleed: 3 /* mm on every side, the usual bleed (Anschnitt) in Germany */,
  maxBleed: 20,
  profile: 'assets/icc/ISOcoated_v2_eci.icc' /* the output intent, embedded in every print PDF */,
  profileName: 'ISO Coated v2 (ECI)',
  condition: 'FOGRA39' /* OutputConditionIdentifier, registered at color.org */,
  conditionInfo: 'Coated FOGRA39 (ISO 12647-2:2004)',
  rgbProfile: 'assets/icc/sRGB_IEC61966-2-1.icc' /* photos stay RGB with this profile; the print shop converts them */,
};
/* save files: a ZIP with document.json and the images in assets/ (see docs/file-format.md) */
const SAVE_FILE = { extension: '.voltdesign.zip', untitled: 'Untitled' };
/* designs are kept in this browser (IndexedDB), never on a server */
const STORAGE = {
  database: 'volt-design-editor',
  autosaveDelay: 700 /* ms after the last change */,
  thumbWidth: 360 /* preview of all pages in "Your designs" */,
  thumbHeight: 120,
};
/* preview */
