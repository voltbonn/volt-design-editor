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
  } else if (d.dir) {
    const [i, v] = d.dir.split(':');
    find(i).node.dir = v;
    render();
  } else if (b.id === 'guidesBtn') {
    UI.guides = !UI.guides;
    renderBar();
    draw();
  } else if (b.id === 'pgPlus') {
    D.pageCount = LAST.pages.length + 1;
    render();
    clampView();
    applyView();
  } else if (b.id === 'pgMinus') {
    D.pageCount = Math.max(LAST.content, LAST.pages.length - 1);
    render();
    clampView();
    applyView();
  }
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
  } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    const items = [...POP.el.querySelectorAll('[data-v]:not(:disabled),label')];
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
document.getElementById('panel').addEventListener('scroll', placePop);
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
  } else if (e.target.id === 'titleIn') sizeTitle(e.target);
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
/* drag and drop. Page breaks stay in the top level list */
function detach(nid) {
  const r = find(nid);
  if (!r || !r.parent) return null;
  r.parent.children.splice(r.parent.children.indexOf(r.node), 1);
  return r.node;
}
let drag = null,
  target = null;
const tree = document.getElementById('tree');
tree.addEventListener('pointerdown', (e) => {
  const h = e.target.closest('[data-handle]');
  if (h) h.closest('.node').draggable = true;
});
tree.addEventListener('pointerup', () => {
  if (!drag) tree.querySelectorAll('.node[draggable]').forEach((n) => (n.draggable = false));
});
tree.addEventListener('dragstart', (e) => {
  const n = e.target.closest('.node');
  if (!n) return;
  closePop();
  drag = n.dataset.node;
  n.classList.add('dragging');
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/plain', drag);
});
const clearMarks = () =>
  tree
    .querySelectorAll('.drop-before,.drop-after,.drop-in')
    .forEach((x) => x.classList.remove('drop-before', 'drop-after', 'drop-in'));
tree.addEventListener('dragover', (e) => {
  if (!drag) return;
  const n = e.target.closest('.node');
  if (!n) return;
  e.preventDefault();
  clearMarks();
  const nid = n.dataset.node;
  const dn = find(drag).node;
  if (contains(dn, nid)) {
    target = null;
    return;
  }
  const isS = n.classList.contains('sec'),
    inKids = isS && e.target.closest('.kids') === n.querySelector(':scope>.kids');
  const hd = n.querySelector(':scope>.hd,:scope>.card,:scope>.pbl'),
    r = hd.getBoundingClientRect(),
    y = (e.clientY - r.top) / r.height;
  let pos = inKids ? 'in' : y < 0.5 ? 'before' : isS ? 'in' : 'after';
  if (dn.type === 'pagebreak') {
    if (find(nid).parent !== D.root) {
      target = null;
      return;
    }
    if (pos === 'in') pos = y < 0.5 ? 'before' : 'after';
  }
  target = { nid, pos };
  n.classList.add(pos === 'in' ? 'drop-in' : 'drop-' + pos);
});
tree.addEventListener('drop', (e) => {
  e.preventDefault();
  clearMarks();
  if (!drag || !target) return;
  const node = detach(drag);
  const r = find(target.nid);
  if (target.pos === 'in') r.node.children.push(node);
  else {
    const i = r.parent.children.indexOf(r.node);
    r.parent.children.splice(target.pos === 'before' ? i : i + 1, 0, node);
  }
  target = null;
  render();
});
tree.addEventListener('dragend', () => {
  drag = null;
  target = null;
  clearMarks();
  tree.querySelectorAll('.node[draggable]').forEach((n) => {
    n.draggable = false;
    n.classList.remove('dragging');
  });
});
