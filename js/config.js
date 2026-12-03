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
  name: 'Volt Design Editor',
  version: '2026.12.02',
  url: 'https://design.volt.link',
  contact: 'design@voltdeutschland.org' /* the "Contact" button on the start page */,
};
const PATHS = {
  assets: 'assets/assets.json' /* icons, multicolour icons, logos and claims (SVG) */,
  templates: 'templates/index.json' /* the templates and snippets shown in the editor */,
  serviceWorker: 'sw.js' /* keeps the editor working offline */,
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
];
/* page backgrounds you can choose */
const BGS = ['purple', 'white', 'blue', 'green', 'yellow', 'orange', 'red'];

/* formats: h = canvas height, pad = top and bottom padding from the Figma grids */
const FMT = {
  post: { h: 1440, pad: 125, name: 'Insta post', ratio: '3:4', sub: '1080 × 1440' },
  story: { h: 1920, pad: 255, name: 'Insta story', ratio: '9:16', sub: '1080 × 1920' },
  reel: {
    h: 1920,
    pad: 365,
    name: 'Reel / TikTok cover',
    ratio: '9:16',
    sub: 'Story size, content inside the 3:4 crop',
  },
  dina: { h: 1528, pad: 114, name: 'DIN A', ratio: 'A4, A3 …', sub: 'Posters and flyers, print grid', print: true },
  dinl: {
    h: 2291,
    pad: 165,
    name: 'DIN lang',
    ratio: '99 × 210 mm',
    sub: 'Also 1/3 A4 flyers, print grid',
    print: true,
  },
};
/* paper widths in mm for the DIN A export */
const DIN_SIZES = { A0: 841, A1: 594, A2: 420, A3: 297, A4: 210, A5: 148, A6: 105 };
/* their heights in mm (the PDF uses the exact paper size) */
const DIN_HEIGHTS = { A0: 1189, A1: 841, A2: 594, A3: 420, A4: 297, A5: 210, A6: 148 };
const PAGE_GAP = 80; /* space between DIN A pages in the preview, like a real document */

/* fixed layouts per format. anchor: where the content sits. align: left or center.
   logo: where the logo sits (t/b = top/bottom, l/c/r = left/center/right). size: default logo width */
const POST_LAYOUTS = [
  {
    id: 'bl',
    name: 'Bottom left',
    sub: 'Content at the bottom, logo top left',
    anchor: 'bottom',
    align: 'left',
    logo: 'tl',
    size: 200,
  },
  {
    id: 'tl',
    name: 'Top left',
    sub: 'Content at the top, logo bottom left',
    anchor: 'top',
    align: 'left',
    logo: 'bl',
    size: 200,
  },
  {
    id: 'bc',
    name: 'Bottom center',
    sub: 'Centered content, tiny logo on top',
    anchor: 'bottom',
    align: 'center',
    logo: 'tc',
    size: 80,
  },
  {
    id: 'pt',
    name: 'Pure text',
    sub: 'Text from the top, logo top right',
    anchor: 'top',
    align: 'left',
    logo: 'tr',
    size: 200,
  },
  {
    id: 'split',
    name: 'Top and bottom',
    sub: 'The last block sits at the bottom',
    anchor: 'split',
    align: 'left',
    logo: 'tr',
    size: 0,
  },
];
const LAYOUTS = {
  post: POST_LAYOUTS,
  dina: POST_LAYOUTS,
  dinl: POST_LAYOUTS,
  story: [
    {
      id: 'bl',
      name: 'Bottom left',
      sub: 'Content at the bottom',
      anchor: 'bottom',
      align: 'left',
      logo: 'tl',
      size: 0,
    },
    {
      id: 'bc',
      name: 'Bottom center',
      sub: 'Centered content, logo on top',
      anchor: 'bottom',
      align: 'center',
      logo: 'tc',
      size: 200,
    },
    { id: 'tl', name: 'Top left', sub: 'Content at the top', anchor: 'top', align: 'left', logo: 'bl', size: 0 },
  ],
  reel: [
    {
      id: 'bl',
      name: 'Bottom left',
      sub: 'Tiny logo outside the grid',
      anchor: 'bottom',
      align: 'left',
      logo: 'bl',
      size: 80,
      sizes: [0, 80],
    },
  ],
};
const LOGO_SIZES = [
  [0, 'None'],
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
const ICON_W = [
  [30, '30px', 'Bullet points only'],
  [120, '120px', 'Small, inside one column'],
  [200, '200px', 'One column'],
  [440, '440px', 'Two columns'],
  [920, '920px', 'Full width'],
];
const IMG_STYLE = [
  ['event', 'Event', '50px corners, fills the row height'],
  ['person', 'Person', 'Round'],
  ['normal', 'Normal', 'No corners, 3:4'],
];
const IMG_W = [
  [200, '200px', 'One column'],
  [440, '440px', 'Two columns'],
  [920, '920px', 'Full width'],
];
const DIV_W = [
  [920, 'Full width', '920px'],
  [440, 'Half width', '440px'],
];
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
  section: ['view_agenda', 'Row or column', 'Groups blocks side by side or stacked'],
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
