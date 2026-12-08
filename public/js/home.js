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
  h.innerHTML = `<header class="hhd"><h1 aria-label="${esc(APP.name)}"><img class="hlogo" src="assets/logos/volt-Latn-200.svg" alt="" />Design Editor</h1><div class="about"><button class="btn soft" id="aboutBtn" aria-expanded="false" aria-controls="aboutPop"><svg class="infoic" viewBox="0 -960 960 960" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M480-280q17 0 28.5-11.5T520-320v-160q0-17-11.5-28.5T480-520q-17 0-28.5 11.5T440-480v160q0 17 11.5 28.5T480-280Zm0-320q17 0 28.5-11.5T520-640q0-17-11.5-28.5T480-680q-17 0-28.5 11.5T440-640q0 17 11.5 28.5T480-600Zm0 520q-83 0-156-31.5T197-197q-54-54-85.5-127T80-480q0-83 31.5-156T197-763q54-54 127-85.5T480-880q83 0 156 31.5T763-763q54 54 85.5 127T880-480q0 83-31.5 156T763-197q-54 54-127 85.5T480-80Z"/></svg>About</button><div class="aboutpop" id="aboutPop" hidden><a href="mailto:${esc(APP.contact)}">${ms('mail')}Contact</a><a href="https://voltdeutschland.org/datenschutz" target="_blank" rel="noopener">${ms('open_in_new')}Datenschutz</a><a href="https://voltdeutschland.org/impressum" target="_blank" rel="noopener">${ms('open_in_new')}Impressum</a></div></div></header>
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
}
/* Design Academy (academy/, its own pages): five topics, each tile opens its chapter */
const ACADEMY_TILES = [
  ['design-principles', 'Philosophy', 'Clear, recognisable and easy to use',
    '<path class="a1" d="M18 132 120 92v18L18 150Z"/><path class="a2" d="M58 132 200 77v18L58 150Z"/><path class="a1" d="M98 132 200 93v18L98 150Z"/>'],
  ['typography', 'Typeface', 'Ubuntu and Inter Black',
    '<text class="a2" x="196" y="142" text-anchor="end" font-family="Ubuntu" font-weight="700" font-size="96">Aa</text>'],
  ['colors', 'Color', 'Purple and White, with four accents',
    '<path fill="var(--c-white)" d="M40 150 200 89v15L80 150Z"/><path fill="var(--c-green)" d="M80 150 200 104v15L120 150Z"/><path fill="var(--c-yellow)" d="M120 150 200 119v15L160 150Z"/><path fill="var(--c-blue)" d="M160 150 200 134v16Z"/><path fill="var(--c-red)" d="M0 150 200 74v15L40 150Z"/>'],
  ['photos', 'Photography', 'Authentic and unstaged',
    '<path class="l" d="M86 66H68v18M168 66h18v18M86 140H68v-18M168 140h18v-18"/><circle class="l" cx="127" cy="103" r="21"/><circle class="a2" cx="127" cy="103" r="7"/>'],
  ['illustrations', 'Illustration', 'Topics told in pictures',
    '<circle class="a2" cx="160" cy="78" r="16"/><path class="a1" d="M60 150 112 92l28 32 18-18 42 44Z"/><path class="a2" d="M20 150 62 112l38 38Z"/>'],
];
function academyHtml() {
  const arrow = '<svg viewBox="0 -960 960 960" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M647-440H200q-17 0-28.5-11.5T160-480q0-17 11.5-28.5T200-520h447L451-716q-12-12-11.5-28t12.5-28q12-11 28-11.5t28 11.5l264 264q6 6 8.5 13t2.5 15q0 8-2.5 15t-8.5 13L508-188q-12 12-28 11.5T452-189q-11-12-11.5-28t11.5-28l195-195Z"/></svg>';
  return `<section class="acad" aria-labelledby="acadH">
   <div class="acadin">
    <div class="acadhd"><h2 id="acadH">Design Academy</h2><a class="btn acadgo" href="/academy/">Open the Academy${arrow}</a></div>
    <p class="acaddesc">How to design for Volt: logo, colours, typography, photos, social media and print, from the Volt Brand Manual and the Social Media Design Guide.</p>
    <div class="acadrow">${ACADEMY_TILES.map(
      ([slug, name, line, art]) =>
        `<a class="acadtile${slug === 'colors' ? ' color' : ''}" href="/academy/${slug}/"><span class="atname">${name}</span><small>${line}</small><svg class="atart" viewBox="0 0 200 150" aria-hidden="true">${art}</svg></a>`,
    ).join('')}</div>
   </div>
  </section>`;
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
/* template previews: the first page, whole, at twice the size they are shown (sharp on retina screens) */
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
    renderPost(c.getContext('2d'), d, s);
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
