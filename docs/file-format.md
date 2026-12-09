# Volt Design Editor: save file format

Save files and templates use exactly the same format. A design you save can be put into `templates/` and used as a template right away.

A **save file** is a ZIP file named `<name>-<date>T<time>.voltdesign.zip`, for example `Untitled-2026-12-02T20-54.voltdesign.zip`. Inside:

| Path            | What it is                                                              |
| --------------- | ----------------------------------------------------------------------- |
| `document.json` | The design (described below)                                            |
| `assets/…`      | The images, for example `assets/image-1.jpg`. Later also videos or GIFs |

A **template** is the same thing: either such a ZIP file, or the same files unzipped in a folder (`templates/quote/document.json` and `templates/quote/assets/…`). Unzipped folders are easier to read and change by hand.

The designs the editor keeps in the browser (IndexedDB) are stored as the same ZIP.

The editor still opens older files: `.volt` (the same ZIP) and `.json` (one JSON file with the images embedded as `data:` URLs).

## Rules that keep files working for a long time

- `format` is always `"volt-design"`. `version` is a whole number. It only goes up when an older editor could no longer read the file correctly. Adding new optional fields does not change it.
- Every block has an `id` and a `type`. A block type the editor doesn't know is skipped with a warning, the rest of the file still opens.
- Fields the editor doesn't know are kept. When you open a file from a newer editor and save it again, those fields are written back unchanged.
- Lists are arrays of objects (`documents`, `pages`, `blocks`, `assets`), so more of everything can be added later.
- Codes follow standards: languages are BCP 47 tags (`de`, `en`, `hbs-Latn`), scripts are ISO 15924 codes (`Latn`, `Grek`, `Cyrl`), dates are ISO 8601.
- Widths are grid columns instead of pixels, so they keep working if the grid changes.
- Files saved before November 2026 (`"format": "volt-social-post"`) still open. They are converted when opened.

## Structure

A design holds **documents**. A document has one format (`canvas`) for all its pages, and **pages**. A page has its settings and its **blocks**. The editor shows one document for now; more documents in a file are kept when you save it again.

When a page is full, the rest continues on automatic pages with the same settings (`"overflow": "continue"`). With `"overflow": "cut"` everything stays on the page and what doesn't fit is cut off. Automatic pages are not stored: they come from the content.

## Example

```json
{
  "format": "volt-design",
  "version": 2,
  "generator": { "name": "Volt Design", "version": "2026.12.02", "url": "https://design.volt.link" },
  "meta": {
    "name": "Quote",
    "description": "Insta post, top and bottom",
    "created": "2026-11-30T09:00:00.000Z",
    "modified": "2026-11-30T09:10:00.000Z"
  },
  "documents": [
    {
      "canvas": "instagram-post",
      "view": { "zoom": 0.5, "x": 540, "y": 720 },
      "pages": [
        {
          "layout": "top-and-bottom",
          "background": { "color": "purple" },
          "logo": { "show": "logo", "width": { "columns": 1, "of": 4 }, "position": "top-right", "script": "Latn" },
          "overflow": "continue",
          "blocks": [{ "id": "n1", "type": "text", "style": "title", "color": "auto", "text": "Lorem ipsum **dolor**" }]
        },
        {
          "layout": "bottom-left",
          "background": { "color": "white" },
          "logo": { "show": "none", "width": { "columns": 1, "of": 4 }, "position": "top-left", "script": "Latn" },
          "overflow": "cut",
          "blocks": [
            {
              "id": "n3",
              "type": "group",
              "direction": "row",
              "gap": 40,
              "children": [
                {
                  "id": "n4",
                  "type": "image",
                  "style": "person",
                  "width": { "columns": 1, "of": 4 },
                  "asset": "image-1"
                },
                {
                  "id": "n5",
                  "type": "text",
                  "style": "subtitle",
                  "color": "purple-light",
                  "text": "MEP & Volt Mitgründer"
                }
              ]
            }
          ]
        }
      ]
    }
  ],
  "assets": [{ "id": "image-1", "type": "image", "mimeType": "image/jpeg", "src": "assets/image-1.jpg" }]
}
```

## Top level

| Field               | Meaning                                                                                                          |
| ------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `format`, `version` | See above. Version 2 since December 2026                                                                         |
| `generator`         | The program that wrote the file. Informational                                                                   |
| `meta`              | `name`, `description` (shown for templates), `icon` (Material Symbol, for mini templates), `created`, `modified` |
| `documents`         | The documents, see below                                                                                         |
| `assets`            | Images and uploaded icons, referenced by `id` from all documents                                                 |

## Documents

| Field    | Meaning                                                                                                           |
| -------- | ----------------------------------------------------------------------------------------------------------------- |
| `canvas` | The format of all pages (see Values)                                                                              |
| `paper`  | Only for DIN A: `A0` … `A6`, the paper size of the PDF                                                            |
| `bleed`  | Optional: the bleed of the print PDF in mm (default 3)                                                            |
| `view`   | Optional, where you were in the editor: `zoom` (1 = 100%) and `x`, `y`, the middle of the window in design pixels |
| `pages`  | The pages, in order                                                                                               |

## Version 1

Files of version 1 (before December 2026) have one `document` (`canvas`, `paper`, `pageCount`, `view`), a list `pages` with the settings of each page, and one list `blocks` for all pages, split by `page-break` blocks. The editor opens them and saves them as version 2.

## Values

**canvas**: `instagram-post` (1080 × 1440), `instagram-story` (1080 × 1920), `reel-cover`, `square` (1080 × 1080), `linkedin-post` (1080 × 1350), `facebook-post` (1200 × 630), `slide-4-3` (1080 × 810), `slide-16-9` (1920 × 1080), `din-a`, `din-a-landscape`, `din-long`, `din-long-landscape`. Each canvas has its own grid (columns of 200 px, or 280 px for DIN A, with 40 px gaps); a width of `full` always means the whole content width of the canvas.

**layout**: where the content sits, a 3 × 3 grid: `top-left`, `top-center`, `top-right`, `middle-left`, `middle-center`, `middle-right`, `bottom-left`, `bottom-center`, `bottom-right`, or `top-and-bottom` (the last block sits at the bottom). Every format has every layout. Older files may say `text-top`: that is `top-left` with the logo `top-right`.

**colours**: `auto` or a colour token: `white`, `purple`, `purple-light`, `purple-dark`, and `blue`, `green`, `yellow`, `orange`, `red`, each also with `-light` and `-dark`. Icons with a multicolour version also take `multi`. If a colour isn't allowed on the page background, the editor uses `auto`.

**width**: `"full"` (920px), `{ "columns": 1, "of": 4 }` (200px), `{ "columns": 2, "of": 4 }` (440px), `{ "columns": 1, "of": 8 }` (80px), `{ "columns": 2, "of": 12 }` (120px), or `{ "px": 30 }` for sizes outside the grid.

## Pages

```json
{
  "layout": "bottom-left",
  "background": { "color": "purple", "photo": "builtin:example-photo" },
  "logo": { "show": "logo", "width": { "columns": 1, "of": 4 }, "position": "top-right", "script": "Latn" },
  "overflow": "continue",
  "blocks": []
}
```

- `background.color`: `purple`, `white`, `blue`, `green`, `yellow`, `orange`, `red`, or `transparent` (no background: PNG, SVG and PDF are see-through, a JPG gets white; the editor shows a checkerboard)
- `background.photo` (optional): an asset id, or `builtin:example-photo`
- `logo.show`: `logo` or `none` (`width`, `position` and `script` are kept, so it comes back the same when switched on)
- `logo.width`: `{ "columns": 1, "of": 8 }` (tiny, 80px) or `{ "columns": 1, "of": 4 }` (one column, 200px)
- `logo.position`: `top-left`, `top-right`, `bottom-left`, `bottom-right` when the content is on the left or right; `top-center` or `bottom-center` when it is centred
- `logo.script`: `Latn`, `Grek` or `Cyrl`
- Older files may have a full width logo (`"width": "full"`) or `"show": "claim"`: the editor makes it a logo or claim block at the top or bottom of the page.
- `overflow`: `continue` (a full page continues on automatic pages, the default) or `cut` (what doesn't fit is cut off)

Groups (not free groups or bar charts) and texts can have `"overflow": "continue"` too: when the page is full, a group goes on on the next page between its blocks (a column), in its blocks (a row) or between its rows (a grid), a text between its lines. Without it a block moves to the next page as a whole (or, at the top of a page, runs over its bottom). A repeating group with `overflow` goes on between its repetitions; each repetition stays whole.

- `collapsed` (optional): `true` when the page's blocks are hidden in the editor's list
- `collapsedAutoPages` (optional): the automatic pages after it that are folded in the editor's list, by the `id` of their first block
- `blocks`: the content of the page

## Blocks

| type         | Fields                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `text`       | `style` (`title`, `headline-1`, `subtitle`, `headline-2`, `headline-3`, `text`, `text-small`), `color`, `text`, `fit` (optional, `{ "shrink": true, "grow": true }`: every line gets the font size that makes it as wide as the box, smaller when too wide, bigger when narrower). In the text, `**bold**` and `_italic_` work, and `{{name}}` is a variable (see below). An empty line starts a new paragraph                                                                                                                  |
| `icon`       | `icon` (an id from `assets/assets.json`, or `{ "asset": "icon-1" }` for an uploaded SVG), `width`, `color`, `rotation` (optional, degrees: `7`, `-7`, `45`, `90`, `135`, `180`, `-135`, `-90`, `-45`; only the drawing turns, the icon takes the same room)                                                                                                                                                                                                                                                                     |
| `image`      | `style` (`event`, `person`, `photo`), `width`, `asset` (missing = placeholder)                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `divider`    | `width`, `color`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `claim`      | `lang`, `color`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `logo`       | `script`, `color`, `width` (optional: Tiny 80 px, one column, or full width when left out)                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `qr`         | `text` (what the code says, usually a link; written as UTF-8, at most 2953 bytes at `L` down to 1273 at `H`, the rest is left out), `quality` (`L`, `M`, `Q`, `H`: the error correction, 7 to 30 % may be damaged), `logo` (`true`: the Volt logo in the middle, in a round cutout; needs `Q` or `H`), `logoWidth` (`{ "columns": 1, "of": 8 }` Tiny 80 px or `{ "columns": 1, "of": 4 }` one column; a logo too big for the code takes the smaller size or goes), `script` (of the logo), `width`, `color` (see colours below) |
| `group`      | `direction` (`column`, `row`, `grid` or `free`), `gap` (px: 80 or 40, only used by columns), `children`. A bar chart also has `chart` (`"bar"`) and `rows`; its bars have `value` and `color`. `collapsed: true` hides its blocks in the editor's list                                                                                                                                                                                                                                                                          |
| `page-break` | Only in version 1 files: the next block starts a new page                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |

### Colours

`color` is `auto` or a Volt colour (`white`, `purple-light`, `purple`, `purple-dark`, and `-light`, plain and `-dark` of `blue`, `green`, `yellow`, `orange`, `red`). A chosen colour is always kept in the file, also when it doesn't work where the block is: the editor then uses Auto, and the chosen colour comes back when it works again. Whether a colour works depends on what is really behind the block (the page, a photo, images, bars):

- the contrast must be at least 4.5:1 for text (and QR codes), 3:1 for titles, headlines 1–3, icons from 200 px, dividers, the claim and the logo (WCAG AA)
- on white, purple (and purple dark), on a photo and on a transparent page with nothing behind: every colour
- on another Volt colour: the colours of its hue, white, purple and purple dark
- the Volt logo is white or purple; multicolour icons work on white and purple
- `auto`: white or purple, whichever has more contrast; purple dark when both have too little

### Grid groups

The blocks of a group with `"direction": "grid"` sit freely on the page grid (columns of 200 px, or 280 px for DIN A, with 40 px gaps; rows of 90 px with 20 px gaps). Each block has its place in `grid`, counted from the top left of the group, starting at 0:

```json
{ "type": "image", "style": "photo", "grid": { "column": 1, "row": 0, "columns": 2, "rows": 3, "align": "top" } }
```

`columns` and `rows` are the size. Images fill it; every other block is as wide as its columns and as high as it needs (at least `rows`), and sits at the `top`, `middle` or `bottom` of its rows (`align`). The group is as high as its blocks and starts on a row line of the page.

`"centerX": true` puts a block exactly in the middle of the group across, and `"centerY": true` exactly in the middle down (right on a page: in the middle of the page's content area), off the grid lines; `column` or `row` are then ignored. Such a block may reach past the edges of the grid: a 920 × 920 px QR code centred down a square post reaches 30 px into the top and bottom padding, and never makes the page longer.

### Free groups

The blocks of a group with `"direction": "free"` sit anywhere, to the pixel. Each block has its place in `free`, in px from the top left of the group (so they move with it): `{ "x": 360, "y": 120, "width": 160 }`. Images (and bar charts with bars side by side) also have a `height` and fill `width` × `height`; icons are `width` wide and as high as their drawing; every other block is `width` wide and as high as it needs. Blocks may reach above or beside the group, to lie over other blocks. The group is as high as its blocks reach below its top.

### Bar charts

A group with `"chart": "bar"` is a bar chart. Its groups with `direction` `column` or `row` are its bars; every bar has a `value` (a percentage, 0 to 100; the highest bar fills the chart, the others are as big as their value is next to it) and a `color` (`auto`, or any colour but the page's). With `"direction": "row"` the bars stand side by side, all equally wide with 40 px between them; the chart is `rows` rows of the page grid high (or the rows or `height` it has in a grid or free group) and the bars are as high as their values make them, all standing on the bottom. With `"direction": "column"` the bars lie below each other, 20 px apart, each as many rows high as its blocks need and as wide as its value makes it. The blocks in a bar have 40 px padding and 20 px between them, and their colours follow the bar's colour. Other groups in a chart (`grid` or `free`) lie over the whole chart, e.g. an arrow between the bars. In a row, a chart may have a `width` (px, whole columns of the page grid); otherwise it shares the row's room with the other texts and groups. A chart starts on a row line of the page.

```json
{ "type": "group", "chart": "bar", "direction": "row", "rows": 7, "children": [
  { "type": "group", "direction": "column", "value": 25, "color": "auto", "children": [ … ] },
  { "type": "group", "direction": "column", "value": 100, "color": "white", "children": [ … ] },
  { "type": "group", "direction": "free", "children": [ { "type": "icon", "icon": "next-page", "rotation": -45, "free": { "x": 360, "y": 530, "width": 160 } } ] }
] }
```

### Variables and repetitions

A text can contain variables: `{{date}}`. Names are letters, digits, `_`, `.` and `-`. Their values are set on a group around the text, or on its page, in `variables`; the nearest one wins (a group inside overrides the group around it, and every group overrides the page). A variable no group or page around it has a value for is drawn as nothing (the editor strikes its name through).

```json
{ "type": "group", "direction": "row", "variables": {
  "columns": ["date", "title", "color"],
  "values": { "date": "21.1. 18 Uhr", "title": "Meet & Greet", "color": "blue" },
  "open": true
}, "children": [ … ] }
```

- `columns` (optional): the variables the group has, also ones nothing uses yet (the editor shows them in the order they are first used)
- `values` (optional): name → value, always strings
- `rows` (optional): a list of `values`. Then the group repeats once per row, one below the other (`gap` px between them, default 80), each copy with the values of its row; `values` are not used then
- `source` (optional): where the rows came from: `{ "kind": "csv", "name": "events.csv" }` or `{ "kind": "ical", "url": "https://…/calendar.ics", "from": "2026-12-06T00:00", "to": "2027-01-05T00:00" }` (the time span of the events, local time) (or `name` for an uploaded file), plus `at`, when it was imported. The editor uses it to load a calendar again
- `open` (optional): `true` when the editor shows the variables of the group, `false` when they are folded

Pages take `variables` too (without `rows`).

A block can also take its colour, icon or image from a variable: `"bind": { "color": "color" }`, `{ "icon": "icon" }` or, on images, `{ "asset": "image" }` (the value is the name of the variable). The block's own `color`, `icon` or `asset` is used while the variable has no value.

- colour values: a colour token (`blue`, `blue-light`), its name (`Blue Light`), a German name (`hellblau`, `dunkelgrün`), a hex code (`#82D0F4`) or `rgb(…)`. The nearest colour allowed on the page is used
- icon values: an icon id from `assets/assets.json` or its label
- image values: a URL, a `data:` URL, or the `id` of a cached asset (below)

## Assets

```json
{ "id": "image-1", "type": "image", "mimeType": "image/jpeg", "src": "assets/image-1.jpg" }
```

`src` is usually a path inside the ZIP (`assets/image-1.jpg`). It can also be a `data:` URL or a URL. In an unzipped template, paths are relative to its `document.json`. Uploaded SVG icons are assets with `"type": "icon"` and a `label`.

Images that variables use are kept in the file as assets with `"cache": true`, so the design works without the internet. Their `id` is the URL they came from (or `asset:<name>` for an uploaded one), the value the variable has: `{ "id": "https://example.org/photo.jpg", "type": "image", "cache": true, "src": "assets/cache-1.jpg" }`.
