# Volt Design Editor

A visual editor for Volt social media posts, stories, reel covers and print (DIN A, DIN lang), following the Volt design. Live at **https://design.volt.link**.

- Pages with their own blocks, layout, background and logo; one format for all pages (Instagram post, story, reel cover, square, LinkedIn, Facebook, slides 4:3 and 16:9, DIN A and DIN lang upright or landscape), each with its own grid. A full page continues on automatic pages, or cuts off what doesn't fit
- Groups stack blocks, put them side by side, place them on the page grid or anywhere to the pixel; bar charts from your numbers fit the grid
- QR codes in every colour with enough contrast to what is behind them, with a quality to choose (error correction) and the Volt logo in the middle, in a round cutout
- A page can be transparent (no background): PNG, SVG and PDF stay see-through, the editor shows a checkerboard
- Present: the pages one at a time, as big as they fit, in a window of their own that follows your changes live (Space, click or → for the next page, ← back, Esc ends it)
- The colour rules of the Volt design are built in, checked against what is really behind every block (the page, a photo, images, bars): the contrast must be there (WCAG AA: 4.5:1 for text and QR codes, 3:1 for headlines and big graphics); on white, purple and photos every colour works, on another Volt colour its own hue, white, purple and purple dark. Auto is white or purple, purple dark when both have too little contrast. The colour menu shows every colour's contrast and the minimum. A chosen colour that doesn't work on the background stays chosen (Auto is used meanwhile) and comes back when it works again
- Start page with templates and your designs. Designs are kept in the browser (IndexedDB), never on a server, and saved automatically
- Export as PNG or JPG (1x, 2x, 3x), ZIP with single pages, vector PDF or SVG, or a print PDF (PDF/X-4, CMYK, ISO Coated v2 / FOGRA39, with bleed)
- Download the save file (`.voltdesign.zip`, the button next to "Saved"): the editable design with its images, in the same format as the templates
- Works offline and can be installed as an app, the Design Academy included: the first visit of any page downloads the whole site (service worker `sw.js`, `manifest.webmanifest`)

## Run it locally

The editor and the start page are plain HTML, CSS and JavaScript in `public/`, without a build step. The Design Academy (`/academy/`) is a small React app built with [Vite](https://vite.dev); its chapters are MDX files in `content/academy/`.

```sh
npm install
npm run dev      # http://localhost:5173: the editor at /, the academy at /academy/
npm run build    # everything into dist/: public/ as it is, plus the academy
```

Without Node, the editor alone still runs from `public/` with any small web server (`cd public && python3 -m http.server 8000`). Because it loads its files with `fetch`, it needs one instead of opening `index.html` directly.

On `localhost` the offline mode is off, so you always see your latest files. Add `?sw` to the address to test it. The full offline copy needs `offline-files.json`, which only the build writes: `npm run build && npm run preview`, then http://localhost:4173/?sw (DevTools → Application → Service workers → Offline to try it without internet).

Before and after a change that might touch the editor, compare screenshots: `node tests/visual/shots.cjs <address> <folder>` takes the start page and every template on desktop and phone, `python3 tests/visual/compare.py <before> <after>` lists what differs.

`sh tools/deploy-beta.sh` builds the current branch and publishes it on https://beta-design.volt.link (repository voltbonn/volt-design-beta).

### Offline and updates

Everything the site consists of works offline: the editor, the templates, the Design Academy with all its chapters and pictures, and `academy-all.md`. Nothing has to be listed by hand.

- `npm run build` writes `dist/offline-files.json`: every file in `dist/` with a hash of its contents (`vite.config.js`, `offlineFiles`). A new chapter, picture or template is in it automatically.
- `sw.js` (the service worker, registered by the editor in `js/offline.js` and by the academy in `src/academy/offline.js`) downloads all files of that list on the first visit of any page, and from then on every page starts from the browser's copy.
- Every check (when the page opens, comes back into view, goes online, and every 15 minutes) loads the list again. Files that are new or changed (a different hash, so a changed text in a chapter too) are downloaded in the background. Only when all of them are there, the editor or the academy asks whether to update, and then the new files replace the old ones, all at once. So the update works even if the internet is gone by then, and there is never a mix of old and new files.

Without `offline-files.json` (`npm run dev`, or `public/` served as it is) `sw.js` keeps the files the editor loads, as before.

### Before every commit: `python3 tools/stamp.py`

Cloudflare keeps every file for up to 4 hours. Without a version in the address, a browser could get new and old files mixed. So every file is loaded with the version of all files in its address (`js/app.js?v=12e1c93ad4`), and only `index.html` (not kept by Cloudflare) names the version. `tools/stamp.py` computes the version from the files and writes it into `index.html` (`<meta name="build">` and the `?v=` of every script and style) and into `css/fonts.css`. Run it after every change and commit what it changed. Running it twice changes nothing.

## Where things are

| Path (editor files in `public/`)                             | What's inside                                                                                                                                                 |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `index.html`                                                 | The page. Loads the CSS and the scripts in order                                                                                                              |
| `js/palette.js`                                              | **Every colour** (screen and CMYK for print), also copied into CSS as `--c-<name>`                                                                            |
| `css/variables.css`                                          | Sizes and corners of the editor itself                                                                                                                        |
| `css/*.css`                                                  | Styles, one file per part: base, toolbar, preview, layers, popups, modal, fonts                                                                               |
| `js/config.js`                                               | **Everything you can configure**: formats, layouts, text styles, sizes, grid, paths, print PDF                                                                |
| `js/assets.js`                                               | Loads the icons, logos and claims listed in `assets/assets.json`                                                                                              |
| `js/model.js`                                                | The design: blocks and pages                                                                                                                                  |
| `js/colors.js`                                               | Which colours are allowed where, and what "Auto" means                                                                                                        |
| `js/text.js`, `js/layout.js`, `js/pages.js`, `js/drawing.js` | Drawing a design on a canvas                                                                                                                                  |
| `js/preview.js`                                              | The preview: zoom, pan, guides, hover                                                                                                                         |
| `js/reorder.js`                                              | Moving blocks in the preview: the others make room, animated; Escape cancels                                                                                  |
| `js/layers.js`, `js/popups.js`, `js/events.js`               | The layers panel and its menus                                                                                                                                |
| `js/vendor/sortable.min.js`                                  | [SortableJS](https://github.com/SortableJS/Sortable) 1.15.7 (MIT, `js/vendor/sortable.LICENSE.txt`): drag and drop in the layers panel                        |
| `js/qr.js`, `js/vendor/qrcodegen.js`                         | QR codes: the block and its drawing; [QR Code generator](https://github.com/nayuki/QR-Code-generator) (MIT, `js/vendor/qrcodegen.LICENSE.txt`) makes the code |
| `js/variables.js`                                            | Variables (`{{name}}`) and repetitions: values, colours, icons and images from them, CSV and iCal import                                                      |
| `js/textedit.js`, `js/vartable.js`, `css/variables-ui.css`   | The text fields with bold, italic and variables, the variable boxes of groups and the table of repetitions                                                    |
| `js/project-file.js`                                         | Save files: writing and reading them, loading templates                                                                                                       |
| `js/export.js`, `js/pdf.js`, `js/svg.js`, `js/zip.js`        | Export to images, PDF (also PDF/X-4 for print), SVG and ZIP                                                                                                   |
| `js/library.js`                                              | Your designs in the browser (IndexedDB), autosave, the Save button, Home                                                                                      |
| `js/home.js`                                                 | The start page                                                                                                                                                |
| `js/offline.js`, `sw.js`, `manifest.webmanifest`             | Offline mode (the whole site, from `offline-files.json`), updates, installing as an app                                                                       |
| `tools/stamp.py`                                             | Writes the version into `index.html` and `css/fonts.css` (run before every commit)                                                                            |
| `js/main.js`                                                 | Start-up                                                                                                                                                      |
| `assets/`                                                    | Fonts, icons, multicolour icons, logos, claims, example photo                                                                                                 |
| `templates/`                                                 | Templates and mini templates (unzipped save files), listed in `templates/index.json`                                                                          |
| `assets/app/`                                                | App icons                                                                                                                                                     |
| `assets/icc/`                                                | Colour profiles embedded in the print PDF, with their licences                                                                                                |
| `docs/file-format.md`                                        | The save file format                                                                                                                                          |

The scripts are classic scripts that share one global scope, loaded in the order of `index.html`. There are no dependencies.

## Add a template

1. Make the design in the editor.
2. Click the download button next to **Saved** → **Download save file**.
3. Either put the `.voltdesign.zip` into `templates/` as it is, or unzip it into a folder there (`templates/my-template/document.json` and `assets/`). Give it a `name` and `description` in `meta` of `document.json`.
4. Add the file or folder name to `templates/index.json`.

Mini templates (Add block → Mini templates) work the same way: put them into `templates/snippets/` and list them under `snippets`. Only their blocks are used, and `meta.icon` is the Material Symbol shown in the menu.

## Add an icon

Export the icon from Figma as SVG with flattened paths (no strokes), 200px wide, put it into `assets/icons/`, and add it to `assets/assets.json`. Multicolour icons go into `assets/icons-multicolor/`. In those, white (`#FFFFFF`) means "white on purple, purple on white", Purple (`#502379`) means "the page colour", and Purple Light (`#9F83B9`) stays Purple Light.

## Formatting

The code is formatted with [Prettier](https://prettier.io) (`.prettierrc`): `npx prettier --write "js/*.js" "css/*.css" sw.js`.
