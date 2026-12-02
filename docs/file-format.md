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
- Lists are arrays of objects (`pages`, `blocks`, `assets`), so more of everything can be added later.
- Codes follow standards: languages are BCP 47 tags (`de`, `en`, `hbs-Latn`), scripts are ISO 15924 codes (`Latn`, `Grek`, `Cyrl`), dates are ISO 8601.
- Widths are grid columns instead of pixels, so they keep working if the grid changes.
- Files saved before November 2026 (`"format": "volt-social-post"`) still open. They are converted when opened.

## Example

```json
{
  "format": "volt-design",
  "version": 1,
  "generator": { "name": "Volt Design Editor", "version": "2026.12.02", "url": "https://design.volt.link" },
  "meta": {
    "name": "Quote",
    "description": "Insta post, top and bottom",
    "created": "2026-11-30T09:00:00.000Z",
    "modified": "2026-11-30T09:10:00.000Z"
  },
  "document": { "canvas": "instagram-post", "pageCount": 1 },
  "pages": [
    {
      "canvas": "instagram-post",
      "layout": "top-and-bottom",
      "background": { "color": "purple" },
      "logo": { "show": "logo", "width": { "columns": 1, "of": 4 }, "script": "Latn", "color": "auto" }
    }
  ],
  "blocks": [
    { "id": "n1", "type": "text", "style": "title", "color": "auto", "text": "Lorem ipsum **dolor**" },
    { "id": "n2", "type": "page-break" },
    {
      "id": "n3",
      "type": "group",
      "direction": "row",
      "gap": 40,
      "children": [
        { "id": "n4", "type": "image", "style": "person", "width": { "columns": 1, "of": 4 }, "asset": "image-1" },
        { "id": "n5", "type": "text", "style": "subtitle", "color": "purple-light", "text": "MEP & Volt Mitgründer" }
      ]
    }
  ],
  "assets": [{ "id": "image-1", "type": "image", "mimeType": "image/jpeg", "src": "assets/image-1.jpg" }]
}
```

## Top level

| Field               | Meaning                                                                                                                                                                                                                                                                  |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `format`, `version` | See above                                                                                                                                                                                                                                                                |
| `generator`         | The program that wrote the file. Informational                                                                                                                                                                                                                           |
| `meta`              | `name`, `description` (shown for templates), `icon` (Material Symbol, for mini templates), `created`, `modified`                                                                                                                                                         |
| `document`          | `canvas` (the format of the first page, for older readers), `paper` (only for DIN A: `A0` … `A6`), `pageCount` (the minimum number of pages), `view` (optional, where you were in the editor: `zoom` (1 = 100%) and `x`, `y`, the middle of the window in design pixels) |
| `pages`             | Settings of each page, in order. If the content needs more pages, the last page's settings are used                                                                                                                                                                      |
| `blocks`            | The content: one list for all pages, split by `page-break` blocks. Content that doesn't fit moves to a new page by itself                                                                                                                                                |
| `assets`            | Images and uploaded icons, referenced by `id`                                                                                                                                                                                                                            |

## Values

**canvas**: `instagram-post` (1080 × 1440), `instagram-story` (1080 × 1920), `reel-cover`, `din-a`, `din-long`

**layout**: `bottom-left`, `top-left`, `bottom-center`, `text-top`, `top-and-bottom`. Not every format has every layout (see `LAYOUTS` in `js/config.js`).

**colours**: `auto` or a colour token: `white`, `purple`, `purple-light`, `purple-dark`, and `blue`, `green`, `yellow`, `orange`, `red`, each also with `-light` and `-dark`. Icons with a multicolour version also take `multi`. If a colour isn't allowed on the page background, the editor uses `auto`.

**width**: `"full"` (920px), `{ "columns": 1, "of": 4 }` (200px), `{ "columns": 2, "of": 4 }` (440px), `{ "columns": 1, "of": 8 }` (80px), `{ "columns": 2, "of": 12 }` (120px), or `{ "px": 30 }` for sizes outside the grid.

## Pages

Every page has its own format: `canvas` (see Values). A page without `canvas` uses `document.canvas`.

```json
{
  "canvas": "instagram-post",
  "layout": "bottom-left",
  "background": { "color": "purple", "photo": "builtin:example-photo" },
  "logo": { "show": "logo", "width": { "columns": 1, "of": 4 }, "script": "Latn", "color": "auto" }
}
```

- `canvas`: the format of this page
- `background.color`: `purple`, `white`, `blue`, `green`, `yellow`, `orange`, `red`
- `background.photo` (optional): an asset id, or `builtin:example-photo`
- `logo.show`: `logo`, `claim` (the claim in the logo position, always full width) or `none`
- `logo.width`: `{ "columns": 1, "of": 8 }` (tiny), `{ "columns": 1, "of": 4 }` (one column) or `"full"`
- `logo.script` (for `logo`), `logo.lang` (for `claim`), `logo.color`: `auto`, `white` or `purple`

## Blocks

| type         | Fields                                                                                                                                                                                            |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `text`       | `style` (`title`, `headline-1`, `subtitle`, `headline-2`, `headline-3`, `text`, `text-small`), `color`, `text`. In the text, `**bold**` and `_italic_` work. An empty line starts a new paragraph |
| `icon`       | `icon` (an id from `assets/assets.json`, or `{ "asset": "icon-1" }` for an uploaded SVG), `width`, `color`                                                                                        |
| `image`      | `style` (`event`, `person`, `photo`), `width`, `asset` (missing = placeholder)                                                                                                                    |
| `divider`    | `width`, `color`                                                                                                                                                                                  |
| `claim`      | `lang`, `color`                                                                                                                                                                                   |
| `logo`       | `script`, `color` (always full width)                                                                                                                                                             |
| `group`      | `direction` (`column` or `row`), `gap` (px: 80 or 40), `children`                                                                                                                                 |
| `page-break` | (none)                                                                                                                                                                                            |

## Assets

```json
{ "id": "image-1", "type": "image", "mimeType": "image/jpeg", "src": "assets/image-1.jpg" }
```

`src` is usually a path inside the ZIP (`assets/image-1.jpg`). It can also be a `data:` URL or a URL. In an unzipped template, paths are relative to its `document.json`. Uploaded SVG icons are assets with `"type": "icon"` and a `label`.
