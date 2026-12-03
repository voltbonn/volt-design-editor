/* =====================================================================
   Volt Design Editor: every colour, in one place.

   Change a colour here and it changes everywhere: in the designs, in the
   PNG, JPG, SVG and PDF exports, in the print PDF (CMYK) and in the editor
   itself. This file runs before the page is drawn and copies every colour
   into a CSS custom property, which the stylesheets use:

     --c-<name>       the colour, e.g. var(--c-green)
     --c-<name>-rgb   its red, green and blue, for see-through versions,
                      e.g. rgb(var(--c-purple-dark-rgb) / 20%)

   rgb:  the colour on screens (sRGB).
   cmyk: the colour in the print PDF, in percent [C, M, Y, K], for
         ISO Coated v2 (ECI) / FOGRA39, the colour profile embedded in
         the print PDF. Converted from rgb with that profile (relative
         colorimetric, black point compensation). Replace them with the
         official Volt CMYK values when you have them.

   The installed app's title bar colour is also written in
   manifest.webmanifest (theme_color), which can't read this file.
   ===================================================================== */
const COLORS = {
  /* the Volt colours: the designs use these */
  white: { rgb: '#FFFFFF', cmyk: [0, 0, 0, 0] },
  'purple-light': { rgb: '#9F83B9', cmyk: [44, 53, 2, 0] },
  purple: { rgb: '#502379', cmyk: [82, 98, 3, 11] },
  'purple-dark': { rgb: '#29123D', cmyk: [87, 95, 22, 61] },
  'blue-light': { rgb: '#C1E2F1', cmyk: [28, 2, 5, 0] },
  blue: { rgb: '#82D0F4', cmyk: [50, 1, 2, 0] },
  'blue-dark': { rgb: '#094865', cmyk: [87, 47, 24, 47] },
  'green-light': { rgb: '#72D7A6', cmyk: [55, 0, 48, 0] },
  green: { rgb: '#1BBE6F', cmyk: [74, 0, 75, 0] },
  'green-dark': { rgb: '#0E6038', cmyk: [84, 23, 83, 44] },
  'yellow-light': { rgb: '#FDD568', cmyk: [1, 17, 67, 0] },
  yellow: { rgb: '#FDC220', cmyk: [0, 26, 90, 0] },
  'yellow-dark': { rgb: '#8E6801', cmyk: [11, 39, 98, 47] },
  'orange-light': { rgb: '#EFBF8F', cmyk: [5, 29, 47, 0] },
  orange: { rgb: '#FF8000', cmyk: [0, 61, 100, 0] },
  'orange-dark': { rgb: '#804000', cmyk: [12, 66, 98, 53] },
  'red-light': { rgb: '#E7A290', cmyk: [7, 44, 40, 1] },
  red: { rgb: '#E63E12', cmyk: [0, 85, 98, 0] },
  'red-dark': { rgb: '#741F09', cmyk: [18, 90, 93, 55] },

  /* the editor only (never in a design) */
  viewport: { rgb: '#EDE8F2' } /* background of the preview, hover on white buttons */,
  'home-band': { rgb: '#F3F0F6' } /* background of the template row on the start page */,
  highlight: { rgb: '#FF1A88' } /* hover outline in the preview, flashing layer, guides */,
  'logo-guide': { rgb: '#00B8FF' } /* outline of the logo in the guides */,
  'neon-green': { rgb: '#D1FF1A' } /* moving a block in the preview: the group it goes into */,
  'neon-blue': { rgb: '#621AFF' } /* moving a block in the preview: the other groups */,
  'saved-text': { rgb: '#12A35C' } /* "Saved": a darker green, easier to read */,
  unsaved: { rgb: '#F2B400' } /* "Unsaved changes": a darker yellow */,
  'warning-bg': { rgb: '#FFF3CC' } /* the warning at the bottom of the preview */,
  black: { rgb: '#000000', cmyk: [0, 0, 0, 100] },
};
/* the colours of the designs, in the order of the colour pickers */
const VOLT_COLORS = Object.keys(COLORS).slice(0, 19);

(() => {
  const css = [];
  for (const [k, c] of Object.entries(COLORS)) {
    const v = parseInt(c.rgb.slice(1), 16);
    css.push(`--c-${k}:${c.rgb}`, `--c-${k}-rgb:${(v >> 16) & 255} ${(v >> 8) & 255} ${v & 255}`);
  }
  const st = document.createElement('style');
  st.textContent = `:root{${css.join(';')}}`;
  document.head.append(st);
})();
/* a colour by name, e.g. clr('purple'), and see-through, e.g. clrA('purple-dark', 0.45) */
const clr = (k) => COLORS[k].rgb;
const clrA = (k, a) => {
  const v = parseInt(COLORS[k].rgb.slice(1), 16);
  return `rgba(${(v >> 16) & 255},${(v >> 8) & 255},${v & 255},${a})`;
};
