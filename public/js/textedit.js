/* =====================================================================
   Text fields. A text field shows what its text does: **bold** looks bold and _italic_ italic, their marks stay
   visible but faint, and so do the braces of variables ({{name}}; the name is struck through where no group
   or page around the text has the variable). What is stored is the plain text, as always.

   Desktop: select text and a small menu above it makes it bold or italic (also Ctrl/Cmd + B and I); a right click
   inserts a variable (one of the groups around the text, another one, or a new one) or makes the selection one.
   Phones: a bar above the keyboard with Bold, Italic and Variable.
   ===================================================================== */
const TX_COARSE = matchMedia('(pointer: coarse)');
const escT = (s) => String(s).replace(/[&<> ]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', ' ': '&nbsp;' })[c]);
const escA = (s) => String(s).replace(/[&"]/g, (c) => ({ '&': '&amp;', '"': '&quot;' })[c]);

/* the parts of one line: text (bold b, italic i), marks (mk) and variables (v). The same rules as runsOf in
   js/text.js, so the field shows what the post shows */
function mdLineTokens(line) {
  const flat = line.replace(VAR_RE, (m) => 'x'.repeat(m.length)),
    out = [];
  let b = false,
    i = false,
    buf = '';
  const push = () => {
    if (buf) out.push({ t: buf, b, i });
    buf = '';
  };
  for (let k = 0; k < line.length; k++) {
    const ch = line[k];
    if (ch === '{' && line[k + 1] === '{') {
      VAR_ONE.lastIndex = k;
      const m = VAR_ONE.exec(line);
      if (m) {
        push();
        out.push({ v: m[1], raw: m[0], b, i });
        k += m[0].length - 1;
        continue;
      }
    }
    if (ch === '*' && line[k + 1] === '*') {
      push();
      out.push({ mk: '**' });
      b = !b;
      k++;
      continue;
    }
    if (ch === '_') {
      const prev = flat[k - 1] || ' ',
        next = flat[k + 1] || ' ';
      if (!i && /[\s(\["']/.test(prev) && /\S/.test(next) && flat.indexOf('_', k + 1) > 0) {
        push();
        out.push({ mk: '_' });
        i = true;
        continue;
      }
      if (i && /\S/.test(prev) && /[\s.,;:!?)"'\]]/.test(next)) {
        push();
        out.push({ mk: '_' });
        i = false;
        continue;
      }
    }
    buf += ch;
  }
  push();
  return out;
}
/* the HTML of a field for a text (nid: the text block, to know which variables it has) */
function txHtml(text, nid) {
  if (!text) return '';
  const html = String(text)
    .split('\n')
    .map((line) =>
      mdLineTokens(line)
        .map((t) => {
          const cls = (t.b ? ' b' : '') + (t.i ? ' i' : '');
          if (t.v) {
            /* plain text, always: the braces faint like the other marks, the name struck through where no group
               or page around the text has the variable */
            const off = nid && varBroken(nid, t.v),
              at = t.raw.indexOf(t.v);
            return (
              `<span class="mk">${escT(t.raw.slice(0, at))}</span>` +
              `<span class="vn${cls}${off ? ' off' : ''}" data-v="${escA(t.v)}"${off ? ' title="No group or page around this text has this variable"' : ''}>${escT(t.v)}</span>` +
              `<span class="mk">${escT(t.raw.slice(at + t.v.length))}</span>`
            );
          }
          if (t.mk) return `<span class="mk">${t.mk}</span>`;
          return cls ? `<span class="${cls.trim()}">${escT(t.t)}</span>` : escT(t.t);
        })
        .join(''),
    )
    .join('\n');
  /* (a last empty line needs something to stand on) */
  return text.endsWith('\n') ? html + '<br data-end="">' : html;
}
/* ---- the field's text and the cursor as positions in it ---- */
const isAtom = (n) => n.nodeType === 1 && (n.dataset.raw != null || n.tagName === 'BR');
function nodeLen(n) {
  if (n.nodeType === 3) return n.nodeValue.replace(/​/g, '').length;
  if (n.nodeType !== 1) return 0;
  if (n.dataset.raw != null) return n.dataset.raw.length;
  if (n.tagName === 'BR') return n.dataset.end != null ? 0 : 1;
  let s = 0;
  for (const c of n.childNodes) s += nodeLen(c);
  return s;
}
function txText(el) {
  if (el.childNodes.length === 1 && el.firstChild.tagName === 'BR') return '';
  let s = '';
  const walk = (n) => {
    for (const c of n.childNodes) {
      if (c.nodeType === 3) s += c.nodeValue;
      else if (c.nodeType === 1) {
        if (c.dataset.raw != null) s += c.dataset.raw;
        else if (c.tagName === 'BR') {
          if (c.dataset.end == null) s += '\n';
        } else if (/^(DIV|P)$/.test(c.tagName)) {
          if (s && !s.endsWith('\n')) s += '\n';
          walk(c);
        } else walk(c);
      }
    }
  };
  walk(el);
  return s.replace(/​/g, '').replace(/ /g, ' ');
}
/* (node, offset) of the selection → position in the text */
function txOffset(root, node, off) {
  if (node === root) {
    let s = 0;
    for (let j = 0; j < off && j < root.childNodes.length; j++) s += nodeLen(root.childNodes[j]);
    return s;
  }
  let acc = 0,
    done = false;
  const walk = (n) => {
    for (const c of n.childNodes) {
      if (c === node) {
        if (c.nodeType === 3) acc += c.nodeValue.slice(0, off).replace(/​/g, '').length;
        else if (isAtom(c)) acc += off ? nodeLen(c) : 0;
        else for (let j = 0; j < off && j < c.childNodes.length; j++) acc += nodeLen(c.childNodes[j]);
        done = true;
        return;
      }
      if (isAtom(c) || c.nodeType === 3) {
        if (c.nodeType === 1 && c.contains(node)) {
          acc += nodeLen(c);
          done = true;
          return;
        }
        acc += nodeLen(c);
        continue;
      }
      if (c.nodeType === 1 && c.contains(node)) {
        walk(c);
        return;
      }
      acc += nodeLen(c);
    }
  };
  walk(root);
  return acc;
}
function txSel(el) {
  const s = getSelection();
  if (!s.rangeCount || !el.contains(s.anchorNode)) return null;
  const r = s.getRangeAt(0);
  return [txOffset(el, r.startContainer, r.startOffset), txOffset(el, r.endContainer, r.endOffset)];
}
/* position in the text → (node, offset) */
function txPoint(root, pos) {
  let acc = 0;
  const walk = (n) => {
    const kids = [...n.childNodes];
    for (let j = 0; j < kids.length; j++) {
      const c = kids[j],
        L = nodeLen(c);
      if (c.nodeType === 3) {
        /* (right after a line break: at the start of what follows, so typing goes on the new line) */
        if (pos < acc + L || (pos === acc + L && !(L && c.nodeValue.endsWith('\n') && kids[j + 1])))
          return [c, Math.min(c.nodeValue.length, pos - acc)];
      } else if (isAtom(c)) {
        if (pos <= acc) return [n, j];
        if (pos < acc + L) return [n, j + 1];
      } else if (c.nodeType === 1 && pos <= acc + L) {
        const r = walk(c);
        if (r) return r;
        return [n, j + 1];
      }
      acc += L;
    }
    return null;
  };
  return walk(root) || [root, root.childNodes.length];
}
function txSetSel(el, a, b = a) {
  const s = getSelection(),
    r = document.createRange(),
    [n1, o1] = txPoint(el, a),
    [n2, o2] = txPoint(el, b);
  try {
    r.setStart(n1, o1);
    r.setEnd(n2, o2);
    s.removeAllRanges();
    s.addRange(r);
  } catch (_) {}
}
/* ---- changes ---- */
const TXH = {}; /* per text block: the undo history [{text, a, b}], and where in it we are */
function txHistory(nid, text, a, b, join) {
  const h = (TXH[nid] = TXH[nid] || { stack: [], i: -1, t: 0 }),
    now = performance.now();
  if (h.stack[h.i]?.text === text) return;
  h.stack.length = h.i + 1;
  /* typing is one step per pause */
  if (join && h.i > 0 && now - h.t < 700) h.stack[h.i] = { text, a, b };
  else h.stack.push({ text, a, b });
  if (h.stack.length > 200) h.stack.shift();
  h.i = h.stack.length - 1;
  h.t = now;
}
const txNode = (el) => find(el.dataset.id)?.node;
/* the text changed in the model: into the post, into the field */
function txSet(el, text, a, b = a, join = false) {
  const n = txNode(el);
  if (!n) return;
  if (!TXH[n.id]) txHistory(n.id, n.text, a, b);
  if (n.text !== text) {
    n.text = text;
    draw();
    noteChange(800);
  }
  /* (the redraw may have rebuilt the list, and with it this field) */
  if (!el.isConnected) el = document.querySelector(`#tree .tx[data-id="${n.id}"]`) || el;
  txPaint(el, text, a, b);
  txHistory(n.id, text, a, b, join);
}
function txPaint(el, text, a, b) {
  const html = txHtml(text, el.dataset.id);
  if (el.innerHTML !== html) el.innerHTML = html;
  /* (always: a redraw may have rebuilt the field with the old caret) */
  if (document.activeElement === el && a != null) {
    const s = txSel(el);
    if (!s || s[0] !== a || s[1] !== b) txSetSel(el, a, b);
  }
}
/* the browser changed the field (typing, deleting, autocorrect): read it back */
function txSync(el) {
  const text = txText(el),
    s = txSel(el) || [text.length, text.length];
  txSet(el, text, s[0], s[1], true);
}
function txInsert(el, str, sel = txSel(el)) {
  const n = txNode(el);
  if (!n) return;
  const t = n.text || '',
    [a, b] = sel || [t.length, t.length];
  txSet(el, t.slice(0, a) + str + t.slice(b), a + str.length);
}
function txUndo(el, dir) {
  const h = TXH[el.dataset.id];
  if (!h) return;
  const j = h.i + dir;
  if (j < 0 || j >= h.stack.length) return;
  h.i = j;
  const s = h.stack[j],
    n = txNode(el);
  n.text = s.text;
  draw();
  noteChange(800);
  if (!el.isConnected) el = document.querySelector(`#tree .tx[data-id="${n.id}"]`) || el;
  el.innerHTML = '';
  txPaint(el, s.text, s.a, s.b);
}
/* bold (**) or italic (_) on the selection, or off again when it already is */
function txWrap(el, mk) {
  const n = txNode(el),
    sel = txSel(el);
  if (!n || !sel) return;
  const t = n.text || '',
    L = mk.length;
  let [a, b] = sel;
  /* (spaces at the edges stay outside) */
  while (a < b && /\s/.test(t[a])) a++;
  while (b > a && /\s/.test(t[b - 1])) b--;
  /* already marked: around the selection, or the selection starts and ends with the marks */
  if (t.slice(a - L, a) === mk && t.slice(b, b + L) === mk && (mk !== '*' || true))
    return txSet(el, t.slice(0, a - L) + t.slice(a, b) + t.slice(b + L), a - L, b - L);
  if (b - a >= 2 * L && t.slice(a, a + L) === mk && t.slice(b - L, b) === mk)
    return txSet(el, t.slice(0, a) + t.slice(a + L, b - L) + t.slice(b), a, b - 2 * L);
  if (mk === '_') {
    /* italic marks need a space (or the start) before and after: whole words, around a bold mark */
    while (a > 0 && /[^\s(\["']/.test(t[a - 1])) a--;
    while (b < t.length && /[^\s.,;:!?)"'\]]/.test(t[b])) b++;
    if (a === b) return;
  }
  if (a === b) return txSet(el, t.slice(0, a) + mk + mk + t.slice(a), a + L);
  txSet(el, t.slice(0, a) + mk + t.slice(a, b) + mk + t.slice(b), a + L, b + L);
}
/* is the selection bold / italic (for the buttons) */
function txState(el) {
  const s = getSelection();
  if (!s.rangeCount) return {};
  let e = s.getRangeAt(0).startContainer;
  if (e.nodeType === 3) e = e.parentElement;
  return { b: !!e?.closest?.('.b'), i: !!e?.closest?.('.i') };
}
/* the variables in the fields: struck through or not (after a group got or lost one) */
function txBadges() {
  document.querySelectorAll('#tree .tx').forEach((el) =>
    el.querySelectorAll('.vn').forEach((b) => {
      const off = varBroken(el.dataset.id, b.dataset.v);
      b.classList.toggle('off', off);
      if (off) b.title = 'No group or page around this text has this variable';
      else b.removeAttribute('title');
    }),
  );
}

/* ---- the field's events (one listener each, for every field in the list) ---- */
const txOf = (t) => t && t.closest && t.closest('.tx');
let TX_COMPOSING = false;
document.addEventListener('compositionstart', (e) => txOf(e.target) && (TX_COMPOSING = true));
document.addEventListener('compositionend', (e) => {
  const el = txOf(e.target);
  if (!el) return;
  TX_COMPOSING = false;
  txSync(el);
});
document.addEventListener('beforeinput', (e) => {
  const el = txOf(e.target);
  if (!el) return;
  const t = e.inputType;
  if (t === 'insertParagraph' || t === 'insertLineBreak') {
    e.preventDefault();
    txInsert(el, '\n');
  } else if (t === 'historyUndo' || t === 'historyRedo') {
    e.preventDefault();
    txUndo(el, t === 'historyUndo' ? -1 : 1);
  } else if (t === 'formatBold' || t === 'formatItalic') {
    e.preventDefault();
    txWrap(el, t === 'formatBold' ? '**' : '_');
  } else if (/^format/.test(t) || t === 'insertFromDrop') e.preventDefault();
});
document.addEventListener('input', (e) => {
  const el = txOf(e.target);
  if (!el || TX_COMPOSING || e.isComposing) return;
  txSync(el);
});
document.addEventListener('paste', (e) => {
  const el = txOf(e.target);
  if (!el) return;
  e.preventDefault();
  txInsert(el, (e.clipboardData?.getData('text/plain') || '').replace(/\r\n?/g, '\n'));
});
document.addEventListener('drop', (e) => txOf(e.target) && e.preventDefault());
document.addEventListener('keydown', (e) => {
  const el = txOf(e.target);
  if (!el) return;
  const mod = e.metaKey || e.ctrlKey,
    k = e.key.toLowerCase();
  if (mod && !e.altKey && (k === 'b' || k === 'i')) {
    e.preventDefault();
    txWrap(el, k === 'b' ? '**' : '_');
  } else if (mod && (k === 'z' || k === 'y')) {
    e.preventDefault();
    txUndo(el, k === 'y' || e.shiftKey ? 1 : -1);
  } else if (e.key === 'Escape' && TXM.el) {
    e.preventDefault();
    txMenuClose();
  }
});
document.addEventListener('focusin', (e) => {
  const el = txOf(e.target);
  if (!el) return;
  const n = txNode(el);
  if (n && !TXH[n.id]) txHistory(n.id, n.text || '', 0, 0);
  txKbShow(el);
});
document.addEventListener('focusout', (e) => {
  if (!txOf(e.target)) return;
  setTimeout(() => {
    if (!txOf(document.activeElement)) {
      txKbShow(null);
      txBarHide();
    }
  }, 0);
});

/* ---- desktop: the small menu above a selection ---- */
const txBar = document.createElement('div');
txBar.className = 'txbar';
txBar.hidden = true;
txBar.innerHTML = `<button data-tx="b" title="Bold (Ctrl/Cmd + B)" aria-label="Bold"><b>B</b></button><button data-tx="i" title="Italic (Ctrl/Cmd + I)" aria-label="Italic"><i>I</i></button>`;
document.body.append(txBar);
txBar.addEventListener('mousedown', (e) => e.preventDefault());
txBar.addEventListener('click', (e) => {
  const b = e.target.closest('[data-tx]'),
    el = txOf(document.activeElement);
  if (!b || !el) return;
  txWrap(el, b.dataset.tx === 'b' ? '**' : '_');
  txBarPlace();
});
function txBarHide() {
  txBar.hidden = true;
}
function txBarPlace() {
  const el = txOf(document.activeElement),
    s = getSelection();
  if (!el || TX_COARSE.matches || !s.rangeCount || s.isCollapsed || !el.contains(s.anchorNode) || TXM.el)
    return txBarHide();
  const r = s.getRangeAt(0).getBoundingClientRect();
  if (!r.width && !r.height) return txBarHide();
  const st = txState(el);
  txBar.querySelector('[data-tx="b"]').classList.toggle('on', st.b);
  txBar.querySelector('[data-tx="i"]').classList.toggle('on', st.i);
  txBar.hidden = false;
  const w = txBar.offsetWidth,
    h = txBar.offsetHeight;
  let top = r.top - h - 8;
  if (top < 8) top = r.bottom + 8;
  txBar.style.top = top + 'px';
  txBar.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px';
}
let txRaf = 0;
document.addEventListener('selectionchange', () => {
  cancelAnimationFrame(txRaf);
  txRaf = requestAnimationFrame(txBarPlace);
});
document.getElementById('pscroll').addEventListener('scroll', () => {
  txBarPlace();
  if (TXM.el && TXM.at === 'sel') txMenuClose();
});

/* ---- phones: Bold, Italic and Variable above the keyboard ---- */
const txKb = document.createElement('div');
txKb.className = 'txkb';
txKb.hidden = true;
txKb.innerHTML = `<button data-kb="b"><b>Bold</b></button><button data-kb="i"><i>Italic</i></button><span class="grow"></span><button data-kb="var">${VAR_ICON}Variable</button>`;
document.body.append(txKb);
const txKbAct = (b) => {
  const el = txOf(document.activeElement);
  if (!b || !el) return;
  if (b.dataset.kb === 'var') {
    const r = b.getBoundingClientRect();
    txMenuOpen(el, { x: r.right, y: r.top, up: true });
  } else txWrap(el, b.dataset.kb === 'b' ? '**' : '_');
};
/* (the field keeps the focus and the keyboard stays) */
txKb.addEventListener(
  'touchstart',
  (e) => {
    e.preventDefault();
    txKbAct(e.target.closest('[data-kb]'));
  },
  { passive: false },
);
txKb.addEventListener('mousedown', (e) => e.preventDefault());
txKb.addEventListener('click', (e) => txKbAct(e.target.closest('[data-kb]')));
function txKbShow(el) {
  if (!el || !TX_COARSE.matches) {
    txKb.hidden = true;
    return;
  }
  txKb.hidden = false;
  txKbPlace();
}
function txKbPlace() {
  if (txKb.hidden) return;
  const vv = window.visualViewport,
    bottom = vv ? vv.offsetTop + vv.height : innerHeight;
  txKb.style.top = bottom - txKb.offsetHeight - 8 + 'px';
  txKb.style.left = (vv ? vv.offsetLeft : 0) + 8 + 'px';
  txKb.style.width = (vv ? vv.width : innerWidth) - 16 + 'px';
}
window.visualViewport?.addEventListener('resize', txKbPlace);
window.visualViewport?.addEventListener('scroll', txKbPlace);

/* ---- the variable menu: right click in a field (desktop), or Variable above the keyboard ---- */
const TXM = { el: null, field: null, sel: null, at: null };
function txMenuClose() {
  TXM.el?.remove();
  TXM.el = null;
}
/* the variables a text can use: those of the groups around it (nearest first), then all others */
function txVarLists(nid) {
  const out = [];
  for (const sc of scopesOf(nid)) for (const k of varKeys(sc)) if (!out.includes(k)) out.push(k);
  for (const k of allVarNames()) if (!out.includes(k)) out.push(k);
  return out;
}
function txMenuOpen(el, pos) {
  txMenuClose();
  txBarHide();
  const n = txNode(el);
  if (!n) return;
  TXM.field = el;
  TXM.sel = txSel(el) || [(n.text || '').length, (n.text || '').length];
  TXM.at = pos.at || null;
  const names = txVarLists(n.id),
    m = document.createElement('div');
  m.className = 'pop txmenu';
  /* the variables, by name (the groups around the text first), then a new one */
  m.innerHTML =
    (names.length
      ? menuHead('Insert variable') +
        names
          .map(
            (k) => `<button class="opt txmv" data-txm="var:${escA(k)}"><span class="grow">${escT(k)}</span></button>`,
          )
          .join('') +
        '<hr>'
      : '') +
    `<button class="opt" data-txm="new"><span class="lead">${ms('add')}</span><span class="grow">New variable<small>Write its name between the braces</small></span></button>`;
  document.body.append(m);
  TXM.el = m;
  /* at the click, above the keyboard bar, kept in the window */
  const w = m.offsetWidth,
    hh = Math.min(m.scrollHeight, innerHeight - 16);
  m.style.maxHeight = hh + 'px';
  const top = pos.up ? pos.y - hh - 8 : pos.y + hh + 8 > innerHeight ? Math.max(8, pos.y - hh) : pos.y;
  m.style.top = Math.max(8, top) + 'px';
  m.style.left = Math.max(8, Math.min(innerWidth - w - 8, pos.up ? pos.x - w : pos.x)) + 'px';
  m.addEventListener('mousedown', (e) => e.preventDefault());
  m.addEventListener('click', (e) => {
    const b = e.target.closest('[data-txm]');
    if (b) txMenuPick(b.dataset.txm);
  });
}
function txMenuPick(v) {
  const el = document.querySelector(`#tree .tx[data-id="${TXM.field?.dataset.id}"]`) || TXM.field,
    n = el && txNode(el);
  txMenuClose();
  if (!n) return;
  el.focus({ preventScroll: true });
  txSetSel(el, TXM.sel[0], TXM.sel[1]);
  /* a variable: its name in braces, where the cursor is (instead of what is selected); a new one: just the
     braces, with the cursor between them */
  if (v === 'new') {
    txInsert(el, '{{}}', TXM.sel);
    const f = document.querySelector(`#tree .tx[data-id="${n.id}"]`) || el;
    txSetSel(f, TXM.sel[0] + 2);
  } else if (v.startsWith('var:')) txInsert(el, `{{${v.slice(4)}}}`, TXM.sel);
}
/* a right click in a field: the cursor goes where you clicked, unless you clicked into what is selected */
let TX_PRE = null;
document.addEventListener('mousedown', (e) => {
  if (e.button === 2 && txOf(e.target)) TX_PRE = txSel(txOf(e.target));
  if (TXM.el && !e.target.closest('.txmenu')) txMenuClose();
});
document.addEventListener('contextmenu', (e) => {
  const el = txOf(e.target);
  if (!el) return;
  e.preventDefault();
  el.focus({ preventScroll: true });
  const pre = TX_PRE;
  TX_PRE = null;
  let at = null;
  const c = document.caretRangeFromPoint?.(e.clientX, e.clientY),
    cp = !c && document.caretPositionFromPoint?.(e.clientX, e.clientY);
  if (c && el.contains(c.startContainer)) at = txOffset(el, c.startContainer, c.startOffset);
  else if (cp && el.contains(cp.offsetNode)) at = txOffset(el, cp.offsetNode, cp.offset);
  if (pre && pre[0] !== pre[1] && (at == null || (at >= pre[0] && at <= pre[1]))) txSetSel(el, pre[0], pre[1]);
  else if (at != null) txSetSel(el, at);
  txMenuOpen(el, { x: e.clientX, y: e.clientY });
});
addEventListener('resize', txMenuClose);
