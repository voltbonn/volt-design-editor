/* ================= text: cap-height trim, Balance wrap, **bold** and _italic_ ================= */
function font(fam, size, s) {
  return fam === 'inter'
    ? `${s.i ? 'italic ' : ''}900 ${size}px Inter`
    : `${s.i ? 'italic ' : ''}${s.b ? 700 : 400} ${size}px Ubuntu`;
}
function runsOf(line) {
  const out = [];
  let b = false,
    i = false,
    buf = '';
  const push = () => {
    if (buf) {
      out.push({ t: buf, b, i });
      buf = '';
    }
  };
  for (let k = 0; k < line.length; k++) {
    const ch = line[k];
    if (ch === '*' && line[k + 1] === '*') {
      push();
      b = !b;
      k++;
      continue;
    }
    if (ch === '_') {
      const prev = line[k - 1] || ' ',
        next = line[k + 1] || ' ';
      if (!i && /[\s(\["']/.test(prev) && /\S/.test(next) && line.indexOf('_', k + 1) > 0) {
        push();
        i = true;
        continue;
      }
      if (i && /\S/.test(prev) && /[\s.,;:!?)"'\]]/.test(next)) {
        push();
        i = false;
        continue;
      }
    }
    buf += ch;
  }
  push();
  return out;
}
const same = (a, b) => a.b === b.b && a.i === b.i;
function merge(segs) {
  const o = [];
  for (const s of segs) {
    const l = o[o.length - 1];
    if (l && same(l, s)) l.t += s.t;
    else o.push({ ...s });
  }
  return o;
}
function trimEnd(segs) {
  const o = segs.map((s) => ({ ...s }));
  while (o.length) {
    const l = o[o.length - 1];
    l.t = l.t.replace(/\s+$/, '');
    if (l.t) break;
    o.pop();
  }
  return o;
}
function width(ctx, fam, size, segs) {
  let w = 0;
  for (const s of segs) {
    ctx.font = font(fam, size, s);
    w += ctx.measureText(s.t).width;
  }
  return w;
}
function atomsOf(runs) {
  const chars = [];
  runs.forEach((r) => {
    for (const ch of r.t) chars.push([ch, r]);
  });
  const atoms = [];
  let cur = [];
  chars.forEach(([ch, r], k) => {
    cur.push({ t: ch, b: r.b, i: r.i });
    const nx = chars[k + 1] && chars[k + 1][0];
    if (
      nx &&
      ((/\s/.test(ch) && /\S/.test(nx)) || (ch === '-' && /\S/.test(nx) && k > 0 && /\S/.test(chars[k - 1][0])))
    ) {
      atoms.push(merge(cur));
      cur = [];
    }
  });
  if (cur.length) atoms.push(merge(cur));
  return atoms;
}
function wrap(ctx, fam, size, runs, W) {
  const lines = [];
  let line = [];
  for (const a of atomsOf(runs)) {
    const cand = merge([...line, ...a]);
    if (line.length && width(ctx, fam, size, trimEnd(cand)) > W) {
      lines.push(trimEnd(line));
      line = a.map((s) => ({ ...s }));
    } else line = cand;
  }
  lines.push(trimEnd(line));
  return lines;
}
function balance(ctx, fam, size, runs, W) {
  const g = wrap(ctx, fam, size, runs, W);
  if (g.length < 2) return g;
  let lo = 0,
    hi = W;
  for (let k = 0; k < 14; k++) {
    const mid = (lo + hi) / 2;
    if (wrap(ctx, fam, size, runs, mid).length <= g.length) hi = mid;
    else lo = mid;
  }
  return wrap(ctx, fam, size, runs, hi);
}
/* writing direction of a paragraph: its first strong letter (Arabic, Hebrew … → right to left) */
const RTL_RE = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/,
  LTR_RE = /[A-Za-z\u00C0-\u024F\u0370-\u03FF\u0400-\u04FF]/;
function dirOf(t) {
  for (const ch of String(t)) {
    if (RTL_RE.test(ch)) return 'rtl';
    if (LTR_RE.test(ch)) return 'ltr';
  }
  return 'ltr';
}
const isRtlNode = (n) => n.type === 'text' && dirOf(n.text) === 'rtl';
/* Shrink to fit (n.shrink) and Grow to fit (n.grow): every line gets the font size that makes it exactly as wide
   as the text box, when it is too wide (shrink) or narrower (grow). The lines are found at the normal size */
function fitSize(ctx, T, segs, W, n) {
  if (!n.shrink && !n.grow) return T.size;
  let sz = T.size;
  for (let k = 0; k < 2; k++) {
    const lw = width(ctx, T.fam, sz, segs);
    if (!(lw > 0)) return T.size;
    const next = (sz * W) / lw;
    if ((next < T.size && !n.shrink) || (next > T.size && !n.grow)) return T.size;
    sz = next;
  }
  return sz;
}
/* an empty text shows a placeholder: in the field, and faint in the preview (not in downloads). It takes the
   room of the placeholder everywhere, so nothing moves when you start typing */
const phOf = (n, bar) =>
  bar
    ? /^(title|h\d)$/.test(n.size)
      ? 'Value'
      : 'Label'
    : { title: 'Title', h1: 'Headline', h2: 'Headline', h3: 'Headline', sub: 'Subtitle' }[n.size] || 'Text';
let PH = false;
function measureText(ctx, n, W, d, align) {
  const T = TS[n.size] || TS.sub;
  const raw = String(n.text ?? '').replace(VAR_RE, '') /* (a variable without a value: nothing) */,
    lines = [],
    /* empty: nothing but spaces and markdown (**, _), e.g. "**{{title}}**" while its variable has no value */
    empty = !raw.split('\n').some((ln) => runsOf(ln).some((r) => r.t.trim()));
  (empty ? phOf(n, IN_BAR > 0) : raw)
    .replace(/\r/g, '')
    .split(/\n[ \t]*\n/)
    .forEach((p, pi) => {
      const dir = dirOf(p);
      p.split('\n').forEach((ln) => {
        balance(ctx, T.fam, T.size, runsOf(ln), W).forEach((segs) => lines.push({ segs, dir, pi }));
      });
    });
  let b = 0;
  lines.forEach((l, i) => {
    l.size = fitSize(ctx, T, l.segs, W, n);
    const lh = Math.round(l.size * T.lh),
      cap = Math.round(l.size * CAP[T.fam]);
    b = i ? b + lh + (l.pi !== lines[i - 1].pi ? T.ps : 0) : cap;
    l.base = b;
  });
  /* a part of a text that goes on over pages: only its lines, the first one at the top */
  const all = lines.slice(),
    range = n._lines ? [Math.min(n._lines[0], all.length), Math.min(n._lines[1], all.length)] : [0, all.length],
    first = all[range[0]],
    off = n._lines && first ? first.base - Math.round(first.size * CAP[T.fam]) : 0;
  if (n._lines)
    lines.splice(0, lines.length, ...all.slice(range[0], range[1]).map((l) => ({ ...l, base: l.base - off })));
  const h = lines.length ? lines[lines.length - 1].base : Math.round(T.size * CAP[T.fam]);
  return {
    w: W,
    h,
    kind: 'text',
    lines: all,
    range,
    off,
    draw(x, y) {
      if (empty && !PH) return;
      ctx.fillStyle = colorOf(n, d);
      ctx.textBaseline = 'alphabetic';
      ctx.save();
      /* an empty text (the editor only): its placeholder hollow, only its outline, in its full colour */
      const put = empty
        ? (t, tx, ty) => ctx.strokeText(t, tx, ty)
        : (t, tx, ty) => ctx.fillText(t, tx, ty);
      if (empty) {
        ctx.strokeStyle = ctx.fillStyle;
        ctx.lineJoin = 'round';
      }
      for (const l of lines) {
        const lw = width(ctx, T.fam, l.size, l.segs);
        if (l.dir === 'rtl') {
          /* right to left: starts at the right edge, the runs go leftwards */
          let cx = align === 'center' ? x + (W + lw) / 2 : align === 'right' ? x + W : x + W;
          ctx.direction = 'rtl';
          ctx.textAlign = 'left';
          for (const s of l.segs) {
            ctx.font = font(T.fam, l.size, s);
            const sw = ctx.measureText(s.t).width;
            cx -= sw;
            if (empty) ctx.lineWidth = Math.max(1.5, l.size * 0.03);
            put(s.t, cx, y + l.base);
          }
          ctx.direction = 'ltr';
          ctx.textAlign = 'start';
          continue;
        }
        let cx = x;
        if (align === 'center') cx += (W - lw) / 2;
        else if (align === 'right') cx += W - lw;
        for (const s of l.segs) {
          ctx.font = font(T.fam, l.size, s);
          if (empty) ctx.lineWidth = Math.max(1.5, l.size * 0.03);
          put(s.t, cx, y + l.base);
          cx += ctx.measureText(s.t).width;
        }
      }
      ctx.restore();
    },
  };
}
