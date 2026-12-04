/* ================= modal ================= */
const modal = document.getElementById('modal');
let MODAL_CANCEL = null; /* called when the dialog is closed without choosing (Escape, click outside) */
function cancelModal() {
  if (!modal.classList.contains('on')) return;
  modal.classList.remove('on');
  const f = MODAL_CANCEL;
  MODAL_CANCEL = null;
  f && f();
}
function showModal(title, body, acts, anchor, onCancel) {
  const box = modal.firstElementChild;
  MODAL_CANCEL = onCancel || null;
  modal.classList.toggle('anch', !!anchor);
  box.style.cssText = '';
  if (anchor) {
    const rc = anchor.getBoundingClientRect();
    box.style.top = rc.bottom + 8 + 'px';
    if (rc.left + rc.width / 2 < innerWidth / 2) box.style.left = Math.max(8, rc.left) + 'px';
    else box.style.right = Math.max(8, innerWidth - rc.right) + 'px';
    modal.onclick = (e) => {
      if (e.target === modal) cancelModal();
    };
  } else modal.onclick = null;
  document.getElementById('mTitle').textContent = title;
  document.getElementById('mBody').innerHTML = body;
  const a = document.getElementById('mActs');
  a.innerHTML = '';
  acts.forEach(([label, cls, fn]) => {
    const b = document.createElement(fn && fn.href ? 'a' : 'button');
    b.className = 'mbtn ' + (cls || '');
    b.textContent = label;
    if (fn && fn.href) {
      b.href = fn.href;
      b.download = fn.download;
    } else
      b.onclick = () => {
        MODAL_CANCEL = null;
        modal.classList.remove('on');
        fn && fn();
      };
    a.append(b);
  });
  modal.classList.add('on');
  a.lastChild?.focus();
}
modal.addEventListener('click', (e) => {
  if (e.target === modal) cancelModal();
});

/* ================= events ================= */
document.addEventListener('click', (e) => {
  const t = e.target;
  const o = t.closest('.pop [data-v]');
  if (o && POP) {
    if (!o.disabled) pick(o.dataset.v);
    return;
  }
  const p = t.closest('[data-pop]');
  if (p) {
    openPop(p);
    return;
  }
  if (t.closest('.pop')) return;
  const b = t.closest('button');
  if (!b) return;
  const d = b.dataset;
  if (b.id === 'homeBtn') homeClicked(b);
  else if (b.id === 'saveBtn') saveDesign();
  else if (d.del) {
    detach(d.del);
    render();
  } else if (d.dup) {
    duplicateNode(d.dup);
  } else if (d.dir) {
    const [i, v] = d.dir.split(':'),
      n = find(i).node;
    if (v === 'grid' && n.dir === 'row') gridFromRow(n);
    if (v === 'free' && n.dir !== 'free') freeFromLayout(n);
    n.dir = v;
    render();
  } else if (b.id === 'presentBtn') {
    if (presRunning()) stopPresentation();
    else startPresentation('first');
  } else if (b.id === 'guidesBtn') {
    UI.guides = !UI.guides;
    renderBar();
    draw();
  } else if (d.addpage != null) addPage(+d.addpage);
  else if (d.addbar) addBar(d.addbar);
  else if (d.addlayer) addLayer(...d.addlayer.split(':'));
  else if (d.fold) toggleFold(d.fold);
  else if (d.goto) jumpTo({ id: d.goto });
});
document.addEventListener('pointerdown', (e) => {
  if (POP && !e.target.closest('.pop') && !e.target.closest(POP.sel)) closePop();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && modal.classList.contains('on')) {
    cancelModal();
    return;
  }
  if (!POP) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    closePop(true);
  } else if (e.key === 'Enter' && document.activeElement?.matches('.psearch')) {
    e.preventDefault();
    POP.el.querySelector('.opt:not([hidden])')?.click();
  } else if (
    (e.key === 'ArrowDown' || e.key === 'ArrowUp') &&
    (document.activeElement?.tagName !== 'INPUT' || document.activeElement.matches('.psearch'))
  ) {
    const items = [...POP.el.querySelectorAll('.psearch,[data-v]:not(:disabled),label')].filter(
      (x) => !x.hidden && !x.closest('[hidden]'),
    );
    const i = items.indexOf(document.activeElement);
    if (items.length) {
      e.preventDefault();
      items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus();
    }
  }
});
addEventListener('resize', () => {
  placePop();
});
document.getElementById('pscroll').addEventListener('scroll', placePop);
document.addEventListener('change', async (e) => {
  const t = e.target,
    d = t.dataset,
    f = t.files && t.files[0];
  if (!f) return;
  t.value = '';
  try {
    if (d.file) {
      const src = await loadScaled(f);
      find(d.file).node.src = src;
      render();
    } else if (d.bgfile != null) {
      const p = D.pages[+d.bgfile || 0];
      p.photoSrc = await loadScaled(f);
      p.photo = true;
      closePop();
      render();
    } else if (d.svg) {
      const k = await addSvg(await f.text(), f.name);
      if (!k) throw new Error('svg');
      find(d.svg).node.icon = k;
      closePop();
      render();
    }
  } catch (err) {
    console.error(err);
    showModal('That didn’t work', '<p>The file could not be read. Please try another one.</p>', [['OK']]);
  }
});
document.addEventListener('input', (e) => {
  const d = e.target.dataset;
  if (d.k === 'text') {
    find(d.id).node.text = e.target.value;
    grow(e.target);
    draw();
    noteChange(800);
  } else if (d.value != null && e.target.matches('input[data-value]')) {
    /* the value of a bar: the chart follows while you type */
    const v = parseFloat(String(e.target.value).replace(',', '.'));
    if (isFinite(v) && v >= 0) {
      find(d.value).node.value = Math.min(100, v);
      draw();
      noteChange(800);
    }
  } else if (e.target.matches('.pop .psearch')) filterPop(e.target.value);
  else if (e.target.id === 'titleIn') sizeTitle(e.target);
  else if (d.bleed != null) setBleed(e.target);
});
/* the design's name: click to edit, saved when you leave the field. Enter keeps it, Escape undoes */
const titleIn = document.getElementById('titleIn');
titleIn.addEventListener('focus', () => titleIn.select());
titleIn.addEventListener('blur', () => commitTitle(titleIn));
titleIn.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') titleIn.blur();
  else if (e.key === 'Escape') {
    titleIn.value = designName();
    titleIn.blur();
  }
});
/* Ctrl/Cmd + S saves in this browser */
document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && VIEW_NAME === 'editor') {
    e.preventDefault();
    saveDesign();
  }
});
/* uploaded SVG: sanitised, rendered, then cropped edge to edge so width is fixed and height follows the shape */
async function addSvg(text, name, key) {
  const dom = new DOMParser().parseFromString(text, 'image/svg+xml'),
    svg = dom.querySelector('svg');
  if (!svg) return null;
  svg.querySelectorAll('script,foreignObject,image,a,use,style').forEach((x) => x.remove());
  svg.querySelectorAll('*').forEach((x) =>
    [...x.attributes].forEach((a) => {
      const k = a.name.toLowerCase();
      if (k.startsWith('on') || k.includes('href')) x.removeAttribute(a.name);
    }),
  );
  const vb = (svg.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number);
  const vw = vb[2] || parseFloat(svg.getAttribute('width')) || 100,
    vh = vb[3] || parseFloat(svg.getAttribute('height')) || 100;
  if (!svg.getAttribute('viewBox')) svg.setAttribute('viewBox', `0 0 ${vw} ${vh}`);
  const S = 1200 / Math.max(vw, vh);
  svg.setAttribute('width', vw * S);
  svg.setAttribute('height', vh * S);
  const clean = new XMLSerializer().serializeToString(svg),
    url = URL.createObjectURL(new Blob([clean], { type: 'image/svg+xml' }));
  const im = await new Promise((ok, no) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = no;
    i.src = url;
  }).catch(() => null);
  if (!im) return null;
  const c = document.createElement('canvas');
  c.width = Math.ceil(vw * S);
  c.height = Math.ceil(vh * S);
  const g = c.getContext('2d');
  g.drawImage(im, 0, 0, c.width, c.height);
  const px = g.getImageData(0, 0, c.width, c.height).data;
  let x0 = c.width,
    y0 = c.height,
    x1 = -1,
    y1 = -1;
  for (let y = 0; y < c.height; y++)
    for (let x = 0; x < c.width; x++)
      if (px[(y * c.width + x) * 4 + 3] > 8) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  if (x1 < 0) return null;
  const m = document.createElement('canvas');
  m.width = x1 - x0 + 1;
  m.height = y1 - y0 + 1;
  m.getContext('2d').drawImage(c, -x0, -y0);
  const k = key || 'custom-' + (Object.keys(CUSTOM).length + 1) + '-' + Math.random().toString(36).slice(2, 6);
  CUSTOM[k] = {
    label: (name || '').replace(/\.svg$/i, '') || 'Your icon',
    w: m.width,
    h: m.height,
    mask: m,
    url: m.toDataURL(),
    svg: clean,
  };
  return k;
}
/* drag and drop: blocks move within and between pages (onto the head of a page: to its start) */
function detach(nid) {
  const r = find(nid);
  if (!r || !r.parent) return null;
  r.parent.children.splice(r.parent.children.indexOf(r.node), 1);
  return r.node;
}
/* the layers list: drag a block or group by its handle. The others make room (animated), the list scrolls
   at its edges, Escape puts everything back (SortableJS, js/vendor/sortable.min.js) */
const tree = document.getElementById('tree');
let SORTS = [],
  sortCancel = false,
  sorting = false;
function initSort() {
  SORTS.forEach((s) => s.destroy());
  SORTS = [...tree.querySelectorAll('.blist,.kids')].map(
    (el) =>
      new Sortable(el, {
        group: 'blocks',
        handle: '.handle',
        draggable: '.node:not(.cont)',
        filter: '.pauto,.empty',
        preventOnFilter: false,
        animation: 180,
        easing: 'cubic-bezier(.2,.8,.2,1)',
        forceFallback: true,
        fallbackOnBody: true,
        fallbackTolerance: 3,
        swapThreshold: 0.65,
        emptyInsertThreshold: 24,
        scroll: true,
        scrollSensitivity: 90,
        scrollSpeed: 16,
        bubbleScroll: true,
        ghostClass: 'sort-ghost',
        chosenClass: 'sort-chosen',
        dragClass: 'sort-drag',
        fallbackClass: 'sort-drag',
        onStart() {
          closePop();
          sorting = true;
          sortCancel = false;
          document.body.classList.add('sorting');
        },
        onEnd(e) {
          sorting = false;
          document.body.classList.remove('sorting');
          if (sortCancel) {
            sortCancel = false;
            render();
            return;
          }
          if (e.from === e.to && e.oldIndex === e.newIndex) return;
          moveFromTree(e.item.dataset.node, e.to);
        },
      }),
  );
}
/* the block was dropped into a list: put it there in the design too */
function moveFromTree(nid, list) {
  const r = find(nid);
  if (!r) return render();
  const order = [...list.children].filter((el) => el.matches('.node:not(.cont)')).map((el) => el.dataset.node),
    i = order.indexOf(nid),
    from = r.parent,
    node = detach(nid);
  if (list.dataset.kids) {
    /* in front of the block that now follows it (a group on two pages shows its blocks in two lists), else after
       the one before it, else at the end */
    const to = find(list.dataset.kids).node,
      at = (id) => to.children.findIndex((c) => c.id === id),
      next = order
        .slice(i + 1)
        .map(at)
        .find((j) => j >= 0),
      prev = order
        .slice(0, i)
        .reverse()
        .map(at)
        .find((j) => j >= 0);
    to.children.splice(next != null ? next : prev != null ? prev + 1 : to.children.length, 0, node);
    if (to !== from && to.dir === 'grid') delete node.g;
    if (to !== from && to.dir === 'free') delete node.fr;
  } else {
    /* a page: in front of the block that now follows it, or at the end of the page */
    const k = +list.dataset.page,
      next = order
        .slice(i + 1)
        .map((id) => D.root.children.find((c) => c.id === id))
        .find(Boolean),
      br = breaksOf(D)[k];
    const at = next ? D.root.children.indexOf(next) : br ? D.root.children.indexOf(br) : D.root.children.length;
    D.root.children.splice(at, 0, node);
    /* onto a page that is a grid from elsewhere: it finds a place of its own there */
    if (from !== D.root && node.g && D.pages[k]?.dir === 'grid') delete node.g;
  }
  render();
}
document.addEventListener(
  'keydown',
  (e) => {
    if (e.key !== 'Escape' || !sorting) return;
    e.preventDefault();
    e.stopPropagation();
    sortCancel = true;
    /* ends the drag; onEnd then puts everything back */
    for (const t of ['pointerup', 'mouseup', 'touchend'])
      document.dispatchEvent(
        new (t === 'touchend' ? Event : t === 'pointerup' ? PointerEvent : MouseEvent)(t, { bubbles: true }),
      );
  },
  true,
);
/* phones: the layers panel is a sheet at the bottom. Drag its grip up or down (a tap toggles small/half) */
{
  const grip = document.getElementById('grip'),
    right = document.querySelector('.right');
  let start = null;
  const setH = (h) => {
    const max = innerHeight - 70;
    h = Math.max(76, Math.min(max, h));
    right.style.setProperty('--sheet-h', Math.round(h) + 'px');
    document.documentElement.style.setProperty('--sheet-h', Math.round(h) + 'px');
  };
  grip.addEventListener('pointerdown', (e) => {
    start = { y: e.clientY, h: right.offsetHeight, moved: false };
    grip.setPointerCapture(e.pointerId);
  });
  grip.addEventListener('pointermove', (e) => {
    if (!start) return;
    const dy = start.y - e.clientY;
    if (Math.abs(dy) > 4) start.moved = true;
    if (start.moved) setH(start.h + dy);
  });
  const end = () => {
    if (start && !start.moved) setH(right.offsetHeight > 120 ? 76 : innerHeight * 0.45);
    start = null;
  };
  grip.addEventListener('pointerup', end);
  grip.addEventListener('pointercancel', () => (start = null));
}
