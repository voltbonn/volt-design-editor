/* =====================================================================
   Start page: start a new design (blank or from a template) and the
   list of your designs in this browser.
   ===================================================================== */

let THUMB_URLS = []; /* object URLs of the design previews, freed on the next render */

function renderHome() {
  const h = document.getElementById('home');
  const tiles =
    `<button class="tile" data-new="blank"><span class="tslot"><span class="tth blank">${ms('add')}</span></span><span class="tname">Blank design</span><small>Instagram post, empty</small></button>` +
    TEMPLATES.map((t, i) => {
      const n = paginate(t.doc).pages.length,
        [w, h] = thumbBox(t.doc);
      return `<button class="tile${i >= 5 ? ' later' : ''}" data-new="${i}"><span class="tslot"><span class="tth" style="width:${w}px;height:${h}px"><canvas data-th="${i}" aria-hidden="true"></canvas>${n > 1 ? `<i class="pcount">${n} pages</i>` : ''}</span></span><span class="tname">${esc(t.name)}</span><small>${esc(t.description)}</small></button>`;
    }).join('') +
    /* only the first five in the row; this tile opens all of them (like "All templates" above) */
    (TEMPLATES.length > 5
      ? `<button class="tile moretile" data-more="1"><span class="tslot"><span class="tth blank">${unfoldIcon('more', 56)}</span></span><span class="tname">All templates</span><small>${TEMPLATES.length - 5} more</small></button>`
      : '');
  h.innerHTML = `<header class="hhd"><h1 aria-label="${esc(APP.name)}"><img class="hlogo" src="assets/logos/volt-Latn-200.svg" alt="" />Design</h1><div class="about"><button class="btn soft" id="aboutBtn" aria-expanded="false" aria-controls="aboutPop"><svg class="infoic" viewBox="0 -960 960 960" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M480-280q17 0 28.5-11.5T520-320v-160q0-17-11.5-28.5T480-520q-17 0-28.5 11.5T440-480v160q0 17 11.5 28.5T480-280Zm0-320q17 0 28.5-11.5T520-640q0-17-11.5-28.5T480-680q-17 0-28.5 11.5T440-640q0 17 11.5 28.5T480-600Zm0 520q-83 0-156-31.5T197-197q-54-54-85.5-127T80-480q0-83 31.5-156T197-763q54-54 127-85.5T480-880q83 0 156 31.5T763-763q54 54 85.5 127T880-480q0 83-31.5 156T763-197q-54 54-127 85.5T480-80Z"/></svg>About</button><div class="aboutpop" id="aboutPop" hidden><a href="mailto:${esc(APP.contact)}">${ms('mail')}Contact</a><a href="https://voltdeutschland.org/datenschutz" target="_blank" rel="noopener">${ms('open_in_new')}Datenschutz</a><a href="https://voltdeutschland.org/impressum" target="_blank" rel="noopener">${ms('open_in_new')}Impressum</a></div></div></header>
  <section class="gal" id="gal" aria-labelledby="galH">
   <div class="galin">
    <div class="galhd"><h2 id="galH">Start a new design</h2><button class="btn galall" id="galAll" aria-expanded="false" aria-controls="galRow">All templates${unfoldIcon('more')}</button></div>
    <div class="galwrap"><div class="galrow" id="galRow">${tiles}</div><div class="galfade" aria-hidden="true"></div></div>
   </div>
  </section>
  <section class="mine" aria-labelledby="mineH">
   <div class="minehd"><h2 id="mineH">Your designs</h2><label class="btn soft" title="Open a save file (.voltdesign.zip)">${ms('folder_open')}Open save file<input class="vh" type="file" accept=".zip,.volt,.json,application/zip,application/json" id="openFile"></label></div>
   <div class="dlist" id="dlist" role="list"><p class="dnote">Loading …</p></div>
   <p class="dnote">Your designs are kept in this browser on this device, not online. Export a save file to keep a copy or to move a design to another device.</p>
  </section>
  ${academyHtml()}
  ${inspireHtml()}`;
  inspCols();
  drawHomeThumbs();
  renderDesignList();
  galEdge();
  academySwatches();
}
/* Design Academy (academy/, its own pages): five topics, each tile opens its chapter.
   The pictures sit in the bottom left corner, as far from the edges as the text (--tp); their
   viewBox is the exact outline of the shapes, so nothing adds space around them */
const ACADEMY_TILES = [
  /* Material Symbols Rounded, filled: explore (a compass, what the principles are) */
  ['design-principles', 'Design Principles', 'Clear, recognisable and easy to use',
    '<svg class="atart" viewBox="80 -880 800 800" width="800" height="800" aria-hidden="true"><path d="M480-440q-17 0-28.5-11.5T440-480q0-17 11.5-28.5T480-520q17 0 28.5 11.5T520-480q0 17-11.5 28.5T480-440Zm0 360q-82 0-155-31.5t-127.5-86Q143-252 111.5-325T80-480q0-83 31.5-156t86-127Q252-817 325-848.5T480-880q83 0 156 31.5T763-763q54 54 85.5 127T880-480q0 82-31.5 155T763-197.5q-54 54.5-127 86T480-80Zm0-60q142 0 241-99.5T820-480q0-142-99-241t-241-99q-141 0-240.5 99T140-480q0 141 99.5 240.5T480-140Zm0 0q-141 0-240.5-99.5T140-480q0-142 99.5-241T480-820q142 0 241 99t99 241q0 141-99 240.5T480-140Zm64-261q5-2 8.5-5.5t5.5-8.5l118-241q5-10-2.5-17.5T656-676L415-558q-5 2-8.5 5.5T401-544L283-303q-5 10 2.5 17.5T303-283l241-118Z"/></svg>'],
  /* "Aa" in Ubuntu Bold, as outlines (with the font's kerning) */
  ['typography', 'Typeface', 'Ubuntu and Inter Black',
    '<svg class="atart" viewBox="0 0 1188 704" width="1188" height="704" aria-hidden="true"><path d="M534 693Q523 657 510 619Q496 581 483 543H213Q200 581 186 619Q173 657 162 693H0Q39 581 74 486Q109 391 142 307Q176 223 208 148Q241 72 276 0H425Q459 72 492 148Q525 223 558 307Q592 391 627 486Q662 581 701 693ZM347 157Q342 172 332 198Q322 224 309 258Q296 292 280 333Q265 374 249 419H446Q430 374 415 333Q400 292 386 258Q373 224 363 198Q353 172 347 157ZM971 589Q993 589 1013 588Q1033 587 1045 585V472Q1036 470 1018 468Q1000 466 985 466Q964 466 946 468Q927 471 913 478Q899 485 891 497Q883 509 883 527Q883 562 906 576Q930 589 971 589ZM959 153Q1025 153 1069 168Q1113 183 1140 211Q1166 239 1177 279Q1188 319 1188 368V678Q1156 685 1099 694Q1042 704 961 704Q910 704 868 695Q827 686 797 666Q767 645 751 612Q735 579 735 531Q735 485 754 453Q772 421 803 402Q834 383 874 374Q914 366 957 366Q986 366 1008 368Q1031 371 1045 375V361Q1045 323 1022 300Q999 277 942 277Q904 277 867 282Q830 288 803 298L784 178Q797 174 816 170Q836 165 859 162Q882 158 908 156Q933 153 959 153Z"/></svg>'],
  /* the squares are drawn by academySwatches(), as many as fit */
  ['colors', 'Color', 'Purple and White, with four accents', '<div class="atsw" aria-hidden="true"></div>'],
  /* Material Symbols Rounded, filled: photo_camera and interests */
  ['photos', 'Photography', 'Authentic and unstaged',
    '<svg class="atart" viewBox="80 -840 800 720" width="800" height="720" aria-hidden="true"><path d="M480-267q72 0 121-49t49-121q0-73-49-121.5T480-607q-73 0-121.5 48.5T310-437q0 72 48.5 121T480-267Zm0-60q-48 0-79-31.5T370-437q0-48 31-79t79-31q47 0 78.5 31t31.5 79q0 47-31.5 78.5T480-327ZM140-120q-24 0-42-18t-18-42v-513q0-23 18-41.5t42-18.5h147l55-66q8-11 20-16t26-5h184q14 0 26 5t20 16l55 66h147q23 0 41.5 18.5T880-693v513q0 24-18.5 42T820-120H140Z"/></svg>'],
  ['illustrations', 'Illustrations + Icons', 'Topics told in pictures',
    '<svg class="atart" viewBox="100.5 -860 779.5 740" width="779.5" height="740" aria-hidden="true"><path d="m105-565 149-268q5-8 11.52-11.5 6.53-3.5 14.5-3.5 7.98 0 14.48 3.5T306-833l149 268q5 7.69 4.5 15.38-.5 7.7-4.5 14.62-3.82 6.75-10.71 10.87Q437.41-520 429-520H131q-8.46 0-15.38-4.17-6.93-4.17-10.77-11-3.85-6.83-4.35-14.5-.5-7.66 4.5-15.33Zm176 445q-66 0-113-47t-47-113q0-66 47-113t113-47q66 0 113 47t47 113q0 66-47 113t-113 47Zm239-30v-260q0-12.75 8.63-21.38Q537.25-440 550-440h260q12.75 0 21.38 8.62Q840-422.75 840-410v260q0 12.75-8.62 21.37Q822.75-120 810-120H550q-12.75 0-21.37-8.63Q520-137.25 520-150Zm141-386-60-51q-69-58-95-91.5T480-753q0-45 31.5-76t78.5-31q26 0 50 12t40 35q16-23 40-35t50-12q47 0 78.5 31t31.5 76q0 41-26 74.5T759-587l-60 51q-8.05 7-19.02 7-10.98 0-18.98-7Z"/></svg>'],
];
/* The colour tile: a mosaic of the Volt colours, the bottom row first, from the left. Shuffled once,
   so that no colour touches itself or one it clashes with (orange and red, neon next to neon, ...),
   and kept like that. The tile shows the part of it that fits, from the bottom left; the bottom
   left 5 x 2 (all a phone shows) has the main colours only, neon and orange come further out.
   Purple itself is the tile; no light or dark shades but Purple Light and Purple Dark */
const ACADEMY_MOSAIC = ['RDGBRGDWYB', 'YWRLWYBGLW', 'GLBYGRLRBO', 'WYGRLVGYWD', 'RVLBWYRDNG', 'YGRYGBWGBW', 'DWBLRDYRLY', 'GRYGBWGBWR'];
const MOSAIC_COLORS = { W: 'white', Y: 'yellow', B: 'blue', G: 'green', R: 'red', L: 'purple-light', D: 'purple-dark', O: 'orange', N: 'purple-neon', V: 'blue-neon', M: 'red-neon' };
function academyHtml() {
  const arrow = '<svg viewBox="0 -960 960 960" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M647-440H200q-17 0-28.5-11.5T160-480q0-17 11.5-28.5T200-520h447L451-716q-12-12-11.5-28t12.5-28q12-11 28-11.5t28 11.5l264 264q6 6 8.5 13t2.5 15q0 8-2.5 15t-8.5 13L508-188q-12 12-28 11.5T452-189q-11-12-11.5-28t11.5-28l195-195Z"/></svg>';
  return `<section class="acad" aria-labelledby="acadH">
   <div class="acadin">
    <div class="acadhd"><h2 id="acadH">Design Academy</h2><a class="btn acadgo" href="/academy/">Open the Academy${arrow}</a></div>
    <p class="acaddesc">How to design for Volt: logo, colours, typography, photos, social media and print, from the Volt Brand Manual and the Social Media Design Guide.</p>
    <div class="acadrow">${ACADEMY_TILES.map(
      ([slug, name, line, art]) =>
        `<a class="acadtile" href="/academy/${slug}/"><span class="atname">${name}</span><small>${line}</small>${art}</a>`,
    ).join('')}</div>
   </div>
  </section>`;
}
/* the squares of the colour tile: as far apart as half their distance to the edges (--tp), each
   twice as big as that gap; as many as fit under the text (as far from it as from the edges), every
   square whole, centred in the tile, at the bottom. Again whenever the tile or its text changes size */
let SWATCH_RO = null;
function academySwatches() {
  const box = document.querySelector('.atsw');
  if (!box) return;
  const tile = box.parentElement,
    text = tile.querySelector('small');
  const draw = () => {
    const m = parseFloat(getComputedStyle(tile).getPropertyValue('--tp')) || 16,
      g = m / 2,
      step = 3 * g /* a square (2g) and the gap after it */,
      cols = Math.min(ACADEMY_MOSAIC[0].length, Math.max(0, Math.floor((tile.clientWidth - 2 * m + g) / step))),
      rows = Math.min(
        ACADEMY_MOSAIC.length,
        Math.max(0, Math.floor((tile.clientHeight - m - text.offsetTop - text.offsetHeight - m + g) / step)),
      );
    box.style.width = cols ? `${cols * step - g}px` : '0';
    box.style.gridTemplateColumns = `repeat(${cols}, ${2 * g}px)`;
    let html = '';
    for (let r = rows - 1; r >= 0; r--)
      for (let c = 0; c < cols; c++) html += `<i style="background:var(--c-${MOSAIC_COLORS[ACADEMY_MOSAIC[r][c]]})"></i>`;
    box.innerHTML = html;
  };
  SWATCH_RO?.disconnect();
  SWATCH_RO = new ResizeObserver(draw);
  SWATCH_RO.observe(tile);
  SWATCH_RO.observe(text);
}
/* the row of templates runs to the window's edges; at its start and end its tiles line up with the heading */
function galEdge() {
  const r = document.getElementById('galRow'),
    h = document.getElementById('galH');
  if (!r || !h) return;
  r.style.setProperty(
    '--edge',
    Math.round(h.getBoundingClientRect().left - homeEl.getBoundingClientRect().left) + 'px',
  );
}
addEventListener('resize', galEdge);
/* a template's preview has the shape of its first page: as big as fits in the tile's 152 × 203 (an Insta post,
   3:4, fills it; css/home.css .tslot), at the bottom, so all names start on one line */
const THUMB_W = 152,
  THUMB_H = 203;
function thumbBox(d) {
  const f = FMT[fmtOf(d, 0)],
    s = Math.min(THUMB_W / f.w, THUMB_H / f.h);
  return [Math.round(f.w * s), Math.round(f.h * s)];
}
/* template previews: the first page, whole, at twice the size they are shown (sharp on retina screens). Like in
   the editor, empty texts and QR codes show their placeholder */
function drawHomeThumbs() {
  if (VIEW_NAME !== 'home') return;
  document.querySelectorAll('#home canvas[data-th]').forEach((c) => {
    const d = TEMPLATES[c.dataset.th]?.doc;
    if (!d) return;
    const H = FMT[fmtOf(d, 0)].h,
      W = FMT[fmtOf(d, 0)].w,
      s = Math.min((2 * THUMB_W) / W, (2 * THUMB_H) / H);
    c.width = Math.round(W * s);
    c.height = Math.round(H * s);
    PH = true;
    try {
      renderPost(c.getContext('2d'), d, s);
    } finally {
      PH = false;
    }
  });
}
const fmtSize = (b) =>
  b < 1024 ? `${b} B` : b < 1024 * 1024 ? `${Math.round(b / 1024)} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`;
function fmtDate(iso) {
  const t = new Date(iso);
  if (isNaN(t)) return '';
  const time = t.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
    today = new Date(),
    y = new Date(Date.now() - 86400000),
    same = (a, b) => a.toDateString() === b.toDateString();
  if (same(t, today)) return `Today, ${time}`;
  if (same(t, y)) return `Yesterday, ${time}`;
  return (
    t.toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      ...(t.getFullYear() === today.getFullYear() ? {} : { year: 'numeric' }),
    }) + (t.getFullYear() === today.getFullYear() ? `, ${time}` : '')
  );
}
async function renderDesignList() {
  const el = document.getElementById('dlist');
  if (!el) return;
  let list;
  try {
    list = await listDesigns();
  } catch (err) {
    console.error(err);
    el.innerHTML = `<p class="dnote">This browser does not let the editor keep designs (${esc(err.message || err)}). You can still make designs and export them.</p>`;
    return;
  }
  THUMB_URLS.forEach((u) => URL.revokeObjectURL(u));
  THUMB_URLS = [];
  list.sort((a, b) => (b.modified || '').localeCompare(a.modified || ''));
  if (!list.length) {
    el.innerHTML = '<p class="dnote empty">No designs yet. Start with a blank design or a template above.</p>';
    return;
  }
  el.innerHTML =
    `<div class="drow dhead" aria-hidden="true"><span></span><span>Name</span><span>Last changed</span><span class="dsize">Size</span><span></span><span></span></div>` +
    list
      .map((r) => {
        let th = '';
        if (r.thumb instanceof Blob) {
          const u = URL.createObjectURL(r.thumb);
          THUMB_URLS.push(u);
          th = `<img src="${u}" alt="">`;
        }
        return `<div class="drow" role="listitem"><button class="dopen" data-open="${esc(r.id)}"><span class="dth">${th}</span><span class="dname">${esc(r.name || SAVE_FILE.untitled)}<small>${r.pages || 1} ${r.pages > 1 ? 'pages' : 'page'} · ${esc(FMT[r.format]?.name || '')}</small></span><span class="ddate">${esc(fmtDate(r.modified))}</span><span class="dsize">${fmtSize(r.size || 0)}</span></button><button class="ib" data-dl="${esc(r.id)}" data-name="${esc(r.name || '')}" aria-label="Download the save file of ${esc(r.name || '')}" title="Download save file">${ms('download')}</button><button class="ib" data-deldesign="${esc(r.id)}" data-name="${esc(r.name || '')}" aria-label="Delete ${esc(r.name || '')}" title="Delete">${ms('delete')}</button></div>`;
      })
      .join('');
}
/* all templates: the row of templates opens into a grid right there (the header stays); the tiles that are on
   screen before and after spring to their places, the others fade in or out where they are on screen, and the
   band grows with them. A click while it moves turns it round from where it is */
function toggleGallery(open) {
  const g = document.getElementById('gal'),
    b = document.getElementById('galAll'),
    row = document.getElementById('galRow');
  if (!g) return;
  if (open == null) open = !g.classList.contains('all');
  b.setAttribute('aria-expanded', open);
  b.innerHTML = `All templates${unfoldIcon(open ? 'less' : 'more')}`;
  boxSpring(g, () =>
    layoutFade(
      row.querySelectorAll('.tile'),
      () => {
        g.classList.toggle('all', open);
        if (!open) row.scrollLeft = 0;
      },
      (r) => r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight,
      g,
    ),
  );
}

/* About: Contact, Datenschutz and Impressum in a small menu */
function aboutMenu(open) {
  const b = document.getElementById('aboutBtn'),
    m = document.getElementById('aboutPop');
  if (!b) return;
  if (open == null) open = m.hidden;
  m.hidden = !open;
  b.setAttribute('aria-expanded', open);
}
document.addEventListener('click', (e) => {
  if (!e.target.closest('.about') || e.target.closest('.aboutpop a')) aboutMenu(false);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !document.getElementById('aboutPop')?.hidden) aboutMenu(false);
});
/* what a design on the start page grows into: the whole editor */
const editorTarget = () => document.getElementById('editor');
const homeEl = document.getElementById('home');
homeEl.addEventListener('click', async (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  try {
    if (b.id === 'aboutBtn') aboutMenu();
    else if (b.id === 'galAll') toggleGallery();
    else if (d.more) toggleGallery(true);
    else if (d.new === 'blank') {
      viewMorph(b.querySelector('.tth') || b, () => createDesign(doc({ layout: 'tl' }, [])), editorTarget);
    } else if (d.new != null) {
      const t = await templateDoc(+d.new);
      viewMorph(b.querySelector('.tth') || b, () => createDesign(t), editorTarget);
    } else if (d.open) {
      /* the row grows into the editor */
      viewMorph(
        b.closest('.drow') || b,
        () => {
          history.pushState(null, '', '#/design/' + d.open);
          return openDesign(d.open);
        },
        editorTarget,
      );
    } else if (d.dl) {
      const rec = await getDesignFile(d.dl);
      if (!rec) throw new Error('This design is not in this browser (any more).');
      save(rec.blob, saveFileNameFor(d.name));
    } else if (d.deldesign)
      showModal(
        'Delete this design?',
        `<p>“${esc(d.name || SAVE_FILE.untitled)}” will be removed from this browser. This can’t be undone.</p>`,
        [
          ['Cancel', 'plain'],
          [
            'Delete',
            'danger',
            async () => {
              await deleteDesign(d.deldesign);
              renderDesignList();
            },
          ],
        ],
        b,
      );
  } catch (err) {
    console.error(err);
    showModal('That didn’t work', `<p>${esc(err.message || err)}</p>`, [['OK']]);
  }
});
homeEl.addEventListener('change', async (e) => {
  const t = e.target,
    f = t.files && t.files[0];
  if (t.id !== 'openFile' || !f) return;
  t.value = '';
  try {
    const d = await readProject(f);
    const fromName = f.name
      .replace(/(\.voltdesign)?\.(zip|volt|json)$/i, '')
      .replace(/-\d{4}-\d\d-\d\dT\d\d-\d\d$/, '');
    d.meta = { ...d.meta, name: d.meta?.name || fromName || SAVE_FILE.untitled };
    createDesign(d);
  } catch (err) {
    console.error(err);
    showModal('That didn’t work', '<p>The file could not be read. Please try another one.</p>', [['OK']]);
  }
});
document.addEventListener('keydown', (e) => {
  if (
    e.key === 'Escape' &&
    document.getElementById('gal')?.classList.contains('all') &&
    !modal.classList.contains('on')
  )
    toggleGallery(false);
});
