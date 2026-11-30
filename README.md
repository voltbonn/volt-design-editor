# Volt Design Editor

A visual editor for Volt social media posts, stories, reel covers and print (DIN A, DIN lang), following the Volt design. Live at **https://design.volt.link**.

- One list of blocks; page breaks split it into pages, and every page has its own layout, background and logo
- The colour rules of the Volt design are built in: only colours that work on the background can be picked
- Export as PNG, JPG, ZIP with single pages, or a vector PDF
- Projects can be saved and opened again (`.volt` or `.json`), in the same format as the templates

## Run it locally

The editor is plain HTML, CSS and JavaScript without a build step. Because it loads its files with `fetch`, it needs a small web server instead of opening `index.html` directly:

```sh
python3 -m http.server 8000
# then open http://localhost:8000
```

Every push to `main` is published by GitHub Pages.

## Where things are

| Path | What's inside |
|---|---|
| `index.html` | The page. Loads the CSS and the scripts in order |
| `css/variables.css` | Colours and sizes of the editor itself |
| `css/*.css` | Styles, one file per part: base, toolbar, preview, layers, popups, modal, fonts |
| `js/config.js` | **Everything you can configure**: post colours, formats, layouts, text styles, sizes, grid, paths |
| `js/assets.js` | Loads the icons, logos and claims listed in `assets/assets.json` |
| `js/model.js` | The design: blocks and pages |
| `js/colors.js` | Which colours are allowed where, and what "Auto" means |
| `js/text.js`, `js/layout.js`, `js/pages.js`, `js/drawing.js` | Drawing a design on a canvas |
| `js/preview.js` | The preview: zoom, pan, guides, hover |
| `js/layers.js`, `js/popups.js`, `js/events.js` | The layers panel and its menus |
| `js/project-file.js` | Saving and opening projects, loading templates |
| `js/export.js`, `js/pdf.js`, `js/zip.js` | Export to images, PDF and ZIP |
| `js/main.js` | Start-up |
| `assets/` | Fonts, icons, multicolour icons, logos, claims, example photo |
| `templates/` | Templates and mini templates, listed in `templates/index.json` |
| `docs/file-format.md` | The project file format |

The scripts are classic scripts that share one global scope, loaded in the order of `index.html`. There are no dependencies.

## Add a template

1. Make the design in the editor.
2. Export → **Project as JSON**.
3. Put the file into `templates/`, give it a `name` and `description` in `meta`, and add the file name to `templates/index.json`.

Mini templates (Add block → Mini templates) work the same way: put them into `templates/snippets/` and list them under `snippets`. Only their blocks are used, and `meta.icon` is the Material Symbol shown in the menu.

## Add an icon

Export the icon from Figma as SVG with flattened paths (no strokes), 200px wide, put it into `assets/icons/`, and add it to `assets/assets.json`. Multicolour icons go into `assets/icons-multicolor/`. In those, white (`#FFFFFF`) means "white on purple, purple on white", Purple (`#502379`) means "the page colour", and Purple Light (`#9F83B9`) stays Purple Light.

## Formatting

The code is formatted with [Prettier](https://prettier.io) (`.prettierrc`): `npx prettier --write "js/*.js" "css/*.css"`.
