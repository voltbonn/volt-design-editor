/* The two colour tables of the Colors chapter, as on the Volt colour sheet (colors.svg, December 2026).
   Every row is a list of cells, left to right. A cell is
   - null: an empty place
   - { note: [lines] }: a small text above a column (**bold** is bold)
   - a colour: { name, hex, fg: colour of the name, sub: colour of the values, span: 2 for the big
     middle cell, outline: true for white, top / bottom: a small text under the name / above the hex }
   RGB and HSL are calculated from the hex code. CMYK is in the list at the bottom. */
const P = '#502379',
  PD = '#29123D',
  W = '#FFFFFF';

const c = (name, hex, fg, sub, more) => ({ name, hex, fg, sub, ...more });
const white = c('White', '#FFFFFF', P, PD, { span: 2, outline: true });

/* Volt colors with contrast options: the colours to use */
export const MAIN = [
  [
    { note: ['Light and dark', 'shades should', 'only be used', 'to increase', 'the contrast.'] },
    white,
    { note: ['**We never ever**', '**use black.**', 'If you need a', 'dark color, use', '**“Purple Dark”**.'] },
  ],
  [
    c('Purple Light', '#9F83B9', PD, PD),
    c('Purple', '#502379', W, W, { span: 2 }),
    c('Purple Dark', '#29123D', W, '#9F83B9'),
  ],
  [
    c('Blue Light', '#C1E2F1', '#0B587C', PD),
    c('Blue', '#82D0F4', PD, PD, { span: 2 }),
    c('Blue Dark', '#0B587C', W, '#C1E2F1'),
  ],
  [
    c('Green Light', '#72D7A6', '#0E6038', PD),
    c('Green', '#1BBE6F', PD, PD, { span: 2 }),
    c('Green Dark', '#0E6038', W, '#72D7A6'),
  ],
  [
    c('Yellow Light', '#FDD568', '#8E6801', PD),
    c('Yellow', '#FDC220', PD, PD, { span: 2 }),
    c('Yellow Dark', '#8E6801', W, '#FDD568'),
  ],
  [
    c('Red Light', '#E7A290', '#741F09', PD),
    c('Red', '#E63E12', PD, PD, { span: 2 }),
    c('Red Dark', '#741F09', W, '#E7A290'),
  ],
];

/* Extended palette for user interfaces and graphics */
export const EXTENDED = [
  [
    { note: ['Hue stays.', 'Saturation *0.5', 'Lightness =93', '(=purple*3)'] },
    { note: ['Hue stays.', 'Sat. *0.75 / *0.5', 'Light. *1.5 / *2'] },
    white,
    { note: ['Hue stays.', 'Sat. stays.', 'Lightness *0.5'] },
    { note: ['Hue +60', 'Sat. =100', 'Lightness =55'] },
    { note: ['Hue stays.', 'Sat. *0.75', 'Light. *1.5', '(same as for', 'light options)'] },
  ],
  [
    c('Purple Lighter', '#EDE8F2', PD, PD),
    c('Purple Light', '#9F83B9', PD, PD),
    c('Purple', '#502379', W, W, { span: 2 }),
    c('Purple Dark', '#29123D', W, '#9F83B9'),
    c('Purple Neon', '#FF1A88', PD, PD),
    c('Pink', '#F4B1D1', PD, PD, { top: '(Purple Neon Light)' }),
  ],
  [
    c('Blue Lighter', '#E6F0F5', '#094865', '#094865', { bottom: '(From Fitted)' }),
    c('Blue Light', '#C1E2F1', '#094865', '#094865'),
    c('Blue', '#82D0F4', '#094865', PD, { span: 2 }),
    c('Blue Dark', '#094865', W, '#C1E2F1', { bottom: '(From Fitted)' }),
    c('Blue Neon', '#621AFF', W, W),
    null,
  ],
  [
    c('Green Lighter', '#E6F4ED', '#0E6038', '#0E6038'),
    c('Green Light', '#72D7A6', '#0E6038', PD),
    c('Green', '#1BBE6F', PD, PD, { span: 2 }),
    c('Green Dark', '#0E6038', W, '#72D7A6'),
    null,
    null,
  ],
  [
    c('Yellow Lighter', '#F6F1E4', '#8E6801', PD),
    c('Yellow Light', '#FDD568', '#8E6801', PD),
    c('Yellow', '#FDC220', PD, PD, { span: 2 }),
    c('Yellow Dark', '#8E6801', W, '#FDD568'),
    null,
    null,
  ],
  [
    c('Orange Lighter', '#F6EDE4', '#804000', '#804000'),
    c('Orange Light', '#EFBF8F', '#804000', PD),
    c('Orange', '#FF8000', PD, PD, { span: 2 }),
    c('Orange Dark', '#804000', W, '#EFBF8F'),
    null,
    null,
  ],
  [
    c('Red Lighter', '#F5E9E6', '#741F09', '#741F09'),
    c('Red Light', '#E7A290', '#741F09', PD),
    c('Red', '#E63E12', PD, PD, { span: 2 }),
    c('Red Dark', '#741F09', W, '#E7A290'),
    c('Red Neon', '#D1FF1A', PD, PD),
    null,
  ],
];

/* CMYK in percent. White, purple, blue, green, yellow and red: the official values (as in the
   swatches of this chapter). All others: converted from the hex code for ISO Coated v2 (FOGRA39),
   like the editor's print PDF (public/js/palette.js). The neon colours can't be printed: their
   CMYK is only the closest colour. */
export const CMYK = {
  '#FFFFFF': '0 0 0 0',
  '#502379': '82 98 0 12',
  '#82D0F4': '50 0 0 0',
  '#1BBE6F': '80 0 70 0',
  '#FDC220': '0 26 90 0',
  '#FF8000': '0 61 100 0',
  '#E63E12': '0 86 100 0',
  '#9F83B9': '44 53 2 0',
  '#29123D': '87 95 22 61',
  '#C1E2F1': '28 2 5 0',
  '#0B587C': '85 44 18 36',
  '#094865': '87 47 24 47',
  '#72D7A6': '55 0 48 0',
  '#0E6038': '84 23 83 44',
  '#FDD568': '1 17 67 0',
  '#8E6801': '11 39 98 47',
  '#EFBF8F': '5 29 47 0',
  '#804000': '12 66 98 53',
  '#E7A290': '7 44 40 1',
  '#741F09': '18 90 93 55',
  '#EDE8F2': '8 9 2 0',
  '#E6F0F5': '11 3 4 0',
  '#E6F4ED': '12 1 9 0',
  '#F6F1E4': '4 5 13 0',
  '#F6EDE4': '4 7 11 0',
  '#F5E9E6': '4 10 9 0',
  '#FF1A88': '0 94 10 0',
  '#F4B1D1': '2 41 0 0',
  '#621AFF': '85 99 0 0',
  '#D1FF1A': '28 0 97 0',
};
