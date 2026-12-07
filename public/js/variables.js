/* =====================================================================
   Variables. A text can hold variables: {{name}}. Groups and pages give them values (o.vars), and the group
   nearest to the text wins: a value in a group overrides the same variable of the groups around it.
   A group with rows (o.vars.rows) repeats: once per row, every copy with the values of its row.
   Colours, icons and images can take their value from a variable too: n.bind = {color|icon|asset: name}.

   o.vars = {
     cols:   ['date', 'title'],          the variables of the group, in the order of its table
     values: {date: '21.1. 18 Uhr'},     its values (when it doesn't repeat)
     rows:   [{date: …}, {date: …}],     one row per repetition (optional)
     source: {kind: 'ical', url, count}  where the rows were imported from (optional, for "Reload")
     open:   true                        the variables are shown in the layers list
   }
   A value can be text, a colour (a Volt colour, its name, a hex code: the nearest colour that works is used),
   an icon (its id or name) or an image (a link, a data: URL, or asset:<id> for an image kept in the design).
   Images from links are downloaded once and kept in the design (d.cache, saved as assets with "cache": true).
   ===================================================================== */
const VAR_SRC = '\\{\\{\\s*([\\p{L}\\p{N}_.\\-]+)\\s*\\}\\}';
const VAR_RE = new RegExp(VAR_SRC, 'gu');
const VAR_ONE = new RegExp(VAR_SRC, 'uy'); /* sticky: a variable right at lastIndex */
const varNames = (s) => [...String(s ?? '').matchAll(VAR_RE)].map((m) => m[1]);
const cleanVarName = (s) =>
  String(s || '')
    .trim()
    .replace(/\s+/g, '_')
    .replace(/[^\p{L}\p{N}_.\-]/gu, '')
    .slice(0, 40);
const BIND_KINDS = ['color', 'icon', 'asset'];
/* the small picture of a variable in buttons and menus */
const VAR_ICON = '<span class="vbi" aria-hidden="true">{{x}}</span>';
const KIND_NAME_V = { text: 'Text', color: 'Color', icon: 'Icon', asset: 'Image' };

/* the variables of a group or page (made when make is set), with every part there */
function varsOf(o, make = false) {
  if (!o) return null;
  if (!o.vars) {
    if (!make) return null;
    o.vars = {};
  }
  const v = o.vars;
  if (!Array.isArray(v.cols)) v.cols = [];
  if (!v.values || typeof v.values !== 'object') v.values = {};
  return v;
}
/* the names a group or page defines: its columns, its values and the keys of its rows */
function varKeys(o) {
  const v = o && o.vars;
  if (!v) return [];
  const s = new Set([...(v.cols || []), ...Object.keys(v.values || {})]);
  (v.rows || []).forEach((r) => Object.keys(r || {}).forEach((k) => s.add(k)));
  return [...s];
}
const defines = (o, name) => varKeys(o).includes(name);
const isRepeat = (o) => !!(o && o.vars && Array.isArray(o.vars.rows) && o.vars.rows.length);

/* the variables a block (and everything in it) uses: name → kind (text, color, icon, asset; a colour, icon or
   image wins over text, its table cell gets the matching picker; what a group inside defines is left out) */
function usesOf(n, out = new Map()) {
  if (!n) return out;
  if (n.type === 'text' || n.type === 'qr') for (const k of varNames(n.text)) if (!out.has(k)) out.set(k, 'text');
  if (n.bind) for (const kind of BIND_KINDS) if (n.bind[kind]) out.set(n.bind[kind], kind);
  (n.children || []).forEach((c) => {
    /* what a group inside defines itself is its own business, not one more empty field out here */
    if (!varKeys(c).length) return usesOf(c, out);
    usesOf(c, new Map()).forEach((kind, k) => {
      if (!defines(c, k) && (!out.has(k) || kind !== 'text')) out.set(k, kind);
    });
  });
  return out;
}
const usesOfAll = (kids) => kids.reduce((m, k) => usesOf(k, m), new Map());

/* the page a block is on (its index in D.pages) */
function pageIndexOf(nid) {
  const t = topOf(nid);
  let k = 0;
  for (const c of D.root.children) {
    if (c === t) return k;
    if (c.type === 'pagebreak') k++;
  }
  return 0;
}
/* the groups around a block, nearest first, then its page (with self: the block itself first, if it is a group) */
function scopesOf(nid, self = false) {
  const r = find(nid),
    out = [];
  if (!r) return out;
  if (self && r.node.type === 'section') out.push(r.node);
  let p = r.parent;
  while (p && p !== D.root) {
    out.push(p);
    p = find(p.id)?.parent;
  }
  const pg = D.pages[pageIndexOf(nid)];
  if (pg) out.push(pg);
  return out;
}
/* a variable that no group around the block (nor its page) has: shown struck through */
const varBroken = (nid, name) => !scopesOf(nid).some((s) => defines(s, name));
/* the value a block sees for a variable (the first row, when a group repeats) */
function varValueFor(nid, name, scopes = scopesOf(nid)) {
  for (const s of scopes) {
    const v = s.vars;
    if (!v) continue;
    const x = isRepeat(s) ? v.rows[0]?.[name] : v.values?.[name];
    if (x != null && x !== '') return String(x);
  }
  return '';
}
/* every variable name in the design: used in a text, a colour, icon or image, or defined by a group or page */
function allVarNames(d = D) {
  const s = new Set();
  const walk = (n) => {
    usesOf(n).forEach((_, k) => s.add(k));
    varKeys(n).forEach((k) => s.add(k));
    (n.children || []).forEach(walk);
  };
  d.root.children.forEach(walk);
  d.pages.forEach((p) => varKeys(p).forEach((k) => s.add(k)));
  return [...s];
}
/* a variable a block uses that no group around it has yet: the nearest group (or the page) gets it */
function ensureDefined(nid, name, value = '') {
  const sc = scopesOf(nid);
  if (!sc.length || sc.some((s) => defines(s, name))) return;
  const t = sc[0],
    v = varsOf(t, true);
  if (!v.cols.includes(name)) v.cols.push(name);
  if (value !== '') {
    if (isRepeat(t)) t.vars.rows.forEach((r) => (r[name] = r[name] || value));
    else v.values[name] = value;
  }
  if (v.open == null) v.open = true;
}
/* the owner of variables by its key in the list: a group's id, or p<k> for page k */
const varOwner = (key) => (/^p\d+$/.test(key) ? D.pages[+key.slice(1)] : find(key)?.node);
/* the columns of a group's table: its own variables and the ones used below it, in order */
function varCols(o, below, keep = true) {
  /* in the order they are used (the first use first), then the ones the group has but nothing uses */
  const s = [...new Set([...below.keys(), ...varKeys(o)])];
  if (keep) varsOf(o, true).cols = s;
  return s;
}

/* ================= values of colours, icons and images ================= */
const DE_HUE = {
  blau: 'blue',
  gruen: 'green',
  grün: 'green',
  gelb: 'yellow',
  orange: 'orange',
  rot: 'red',
  lila: 'purple',
  violett: 'purple',
  purpur: 'purple',
  weiss: 'white',
  weiß: 'white',
};
const rgbOfHex = (h) => {
  const v = parseInt(h.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
};
/* how far apart two colours look (weighted RGB, "redmean") */
function colorDist(a, b) {
  const r = (a[0] + b[0]) / 2,
    dr = a[0] - b[0],
    dg = a[1] - b[1],
    db = a[2] - b[2];
  return (2 + r / 256) * dr * dr + 4 * dg * dg + (2 + (255 - r) / 256) * db * db;
}
function nearestColor(rgb, list = VOLT_COLORS) {
  let best = null,
    bd = Infinity;
  for (const c of list) {
    if (!COLORS[c]) continue;
    const d = colorDist(rgb, rgbOfHex(COLORS[c].rgb));
    if (d < bd) {
      bd = d;
      best = c;
    }
  }
  return best;
}
/* a value as a Volt colour: "blue", "Blue Light", "hellblau", "#82D0F4", "82d0f4", "rgb(130,208,244)" */
function colorToken(val) {
  const s = String(val ?? '')
    .trim()
    .toLowerCase();
  if (!s) return null;
  if (s === 'auto') return 'auto';
  const t = s.replace(/[\s_]+/g, '-');
  if (VOLT_COLORS.includes(t)) return t;
  const m = /^(hell|dunkel|light|dark)?-?([a-zäöüß]+)-?(hell|dunkel|light|dark)?$/.exec(t);
  if (m) {
    const hue = DE_HUE[m[2]] || m[2],
      sh = m[1] || m[3],
      suf = sh === 'hell' || sh === 'light' ? '-light' : sh === 'dunkel' || sh === 'dark' ? '-dark' : '';
    if (VOLT_COLORS.includes(hue + suf)) return hue + suf;
    if (VOLT_COLORS.includes(hue)) return hue;
  }
  let hex = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/.exec(s);
  if (hex) {
    let h = hex[1];
    if (h.length === 3) h = [...h].map((c) => c + c).join('');
    return nearestColor(rgbOfHex('#' + h));
  }
  const rgb = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/.exec(s);
  if (rgb) return nearestColor([+rgb[1], +rgb[2], +rgb[3]]);
  return null;
}
/* the nearest colour to n.color that works where n is (a colour from a variable that doesn't work there) */
function nearestAllowed(n, d) {
  const ok = [...allowed(n, d)].filter((c) => COLORS[c]);
  if (!ok.length || !COLORS[n.color]) return autoColor(n, d);
  return nearestColor(rgbOfHex(COLORS[n.color].rgb), ok) || autoColor(n, d);
}
/* a value as an icon: its id or its name */
function iconKey(val) {
  const s = String(val ?? '')
    .trim()
    .toLowerCase();
  if (!s) return null;
  if (ICONS[s] || CUSTOM[s]) return s;
  const keys = [...ICON_KEYS, ...Object.keys(CUSTOM)];
  return (
    keys.find((k) => (iconOf(k).label || '').toLowerCase() === s) ||
    keys.find((k) => k.includes(s) || (iconOf(k).label || '').toLowerCase().includes(s)) ||
    null
  );
}
/* images from links: downloaded once, made smaller like uploads and kept in the design (d.cache).
   VIMG: the state of every link (loading, ok, error), for the spinner in the table */
const VIMG = {};
const VIMG_WAIT = new Set(); /* called when a download ends */
const isImgUrl = (s) => /^https?:\/\//i.test(s);
function imageSrc(val, d = D) {
  const s = String(val ?? '').trim();
  if (!s) return null;
  if (/^data:image\//i.test(s)) return s;
  if (d.cache && d.cache[s]) return d.cache[s];
  if (isImgUrl(s)) fetchImage(s, d);
  return null;
}
async function fetchImage(url, d = D) {
  if (VIMG[url] === 'loading' || VIMG[url] === 'error' || (d.cache && d.cache[url])) return;
  VIMG[url] = 'loading';
  VIMG_WAIT.forEach((f) => f(url));
  try {
    const r = await fetch(url, { mode: 'cors' });
    if (!r.ok) throw new Error(r.status + ' ' + r.statusText);
    const blob = await r.blob();
    if (blob.type && !blob.type.startsWith('image/')) throw new Error('not an image: ' + blob.type);
    const src = await loadScaled(blob);
    (d.cache = d.cache || {})[url] = src;
    VIMG[url] = 'ok';
    if (d === D && VIEW_NAME === 'editor') {
      draw();
      noteChange();
    }
  } catch (err) {
    console.warn('Could not download the image', url, err);
    VIMG[url] = 'error';
  }
  VIMG_WAIT.forEach((f) => f(url));
}

/* ================= the design with the values filled in =================
   Before the pages are laid out, every text gets the values of its variables, every bound colour, icon and image
   its value, and every repeating group becomes its copies, one per row (in a column, so they stack). A copy keeps
   the id of its block, so clicking it finds the block; copies after the first are parts (_part), like the rest of a
   group on the next page. Blocks without variables stay the same objects */
const varLookup = (scope, k) => {
  for (const m of scope) {
    const v = m && m[k];
    if (v != null && v !== '') return String(v);
  }
  return '';
};
const substVars = (s, scope) => String(s).replace(VAR_RE, (_, k) => varLookup(scope, k));
function resolveBlocks(kids, scope, d) {
  let changed = false;
  const out = kids.map((k) => {
    const r = resolveOne(k, scope, d);
    if (r !== k) changed = true;
    return r;
  });
  return changed ? out : kids;
}
function resolveSec(n, scope, d) {
  const kids = resolveBlocks(n.children || [], scope, d);
  return kids === n.children ? n : { ...n, children: kids };
}
function resolveOne(n, scope, d) {
  if (n.type === 'section') {
    const v = n.vars,
      base = v && v.values ? [v.values, ...scope] : scope;
    if (!isRepeat(n) || isChart(n)) return resolveSec(n, base, d);
    const copies = v.rows.map((row, i) => {
      const c = { ...resolveSec(n, [row || {}, ...base], d), _rep: i };
      delete c.g;
      delete c.fr;
      /* (the repetitions go on over pages when the group may overflow, each one stays whole) */
      c.overflow = false;
      if (i) c._part = true;
      return c;
    });
    const w = {
      id: n.id,
      type: 'section',
      dir: 'column',
      gap: +v.gap || 80,
      align: 'left',
      children: copies,
      overflow: n.overflow === true,
      _wrap: true,
    };
    if (n.g) w.g = n.g;
    if (n.fr) w.fr = n.fr;
    return w;
  }
  let o = n;
  /* (a QR code may say a variable too, e.g. a different link in every repetition) */
  if ((n.type === 'text' || n.type === 'qr') && typeof n.text === 'string' && n.text.includes('{{'))
    o = { ...o, text: substVars(n.text, scope) };
  const b = n.bind;
  if (b) {
    if (b.color) {
      const t = colorToken(varLookup(scope, b.color));
      if (t) o = { ...o, color: t, _near: true };
    }
    if (b.icon) {
      const k = iconKey(varLookup(scope, b.icon));
      if (k) o = { ...o, icon: k };
    }
    if (b.asset) {
      const src = imageSrc(varLookup(scope, b.asset), d);
      if (src) o = { ...o, src };
    }
  }
  return o;
}
/* the blocks of page k with their values */
const pageScope = (d, k) => (d.pages[k] && d.pages[k].vars && d.pages[k].vars.values ? [d.pages[k].vars.values] : []);
function hasAnyVars(d) {
  if (d.pages.some((p) => p.vars)) return true;
  const walk = (n) =>
    !!n.vars ||
    !!n.bind ||
    ((n.type === 'text' || n.type === 'qr') && typeof n.text === 'string' && n.text.includes('{{')) ||
    (n.children || []).some(walk);
  return d.root.children.some(walk);
}

/* ================= save files =================
   In the file: a group or page has "variables": {"columns", "values", "rows", "source", "open"}, a block that takes a
   colour, icon or image from a variable has "bind": {"color" | "icon" | "asset": name} */
function varsToFile(v) {
  if (!v) return undefined;
  const o = {};
  if (v.cols && v.cols.length) o.columns = [...v.cols];
  const vals = Object.fromEntries(Object.entries(v.values || {}).filter(([, x]) => x !== '' && x != null));
  if (Object.keys(vals).length) o.values = vals;
  if (Array.isArray(v.rows)) o.rows = v.rows.map((r) => ({ ...r }));
  if (v.source) o.source = { ...v.source };
  if (v.gap) o.gap = +v.gap;
  if (v.open != null) o.open = !!v.open;
  return Object.keys(o).length ? o : undefined;
}
function varsFromFile(x) {
  if (!x || typeof x !== 'object') return undefined;
  const str = (o) =>
    Object.fromEntries(
      Object.entries(o && typeof o === 'object' ? o : {})
        .filter(([k]) => cleanVarName(k) === k && k)
        .map(([k, v]) => [k, v == null ? '' : String(v)]),
    );
  const v = {
    cols: Array.isArray(x.columns) ? x.columns.filter((k) => typeof k === 'string' && cleanVarName(k) === k && k) : [],
    values: str(x.values),
  };
  if (Array.isArray(x.rows)) v.rows = x.rows.map(str);
  if (x.source && typeof x.source === 'object') v.source = { ...x.source };
  if (+x.gap > 0) v.gap = +x.gap;
  if (typeof x.open === 'boolean') v.open = x.open;
  return v;
}
const bindFromFile = (b) => {
  if (!b || typeof b !== 'object') return undefined;
  const o = {};
  for (const k of BIND_KINDS) if (typeof b[k] === 'string' && cleanVarName(b[k]) === b[k] && b[k]) o[k] = b[k];
  return Object.keys(o).length ? o : undefined;
};
/* the images from links a design still uses: kept in its file */
function usedCache(d) {
  const c = d.cache || {},
    keys = Object.keys(c);
  if (!keys.length) return {};
  const vals = new Set();
  const add = (v) => {
    if (!v) return;
    Object.values(v.values || {}).forEach((x) => vals.add(String(x).trim()));
    (v.rows || []).forEach((r) => Object.values(r || {}).forEach((x) => vals.add(String(x).trim())));
  };
  const walk = (n) => {
    add(n.vars);
    (n.children || []).forEach(walk);
  };
  d.root.children.forEach(walk);
  d.pages.forEach((p) => add(p.vars));
  return Object.fromEntries(keys.filter((k) => vals.has(k)).map((k) => [k, c[k]]));
}

/* ================= CSV ================= */
function parseCsv(text) {
  text = String(text).replace(/^﻿/, '');
  const first = text.split(/\r?\n/)[0] || '',
    count = (c) => first.split(c).length,
    delim = [',', ';', '\t'].reduce((a, b) => (count(b) > count(a) ? b : a), ',');
  const rows = [];
  let row = [],
    f = '',
    q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          f += '"';
          i++;
        } else q = false;
      } else f += c;
    } else if (c === '"' && f === '') q = true;
    else if (c === delim) {
      row.push(f);
      f = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(f);
      rows.push(row);
      row = [];
      f = '';
    } else f += c;
  }
  if (f !== '' || row.length) {
    row.push(f);
    rows.push(row);
  }
  return rows.filter((r) => r.some((x) => x.trim() !== ''));
}
function toCsv(cols, rows) {
  const q = (s) => {
    s = String(s ?? '');
    return /[",;\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.map(q).join(','), ...rows.map((r) => cols.map((c) => q(r[c])).join(','))].join('\r\n') + '\r\n';
}

/* ================= iCal (.ics) =================
   The events of a calendar, with repeating events (RRULE: daily, weekly, monthly, yearly) expanded */
function parseIcs(text) {
  const lines = String(text)
    .replace(/\r\n[ \t]/g, '')
    .replace(/\n[ \t]/g, '')
    .split(/\r?\n/);
  const unesc = (s) => s.replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1');
  const out = [];
  let ev = null,
    depth = 0;
  for (const line of lines) {
    const m = /^([A-Za-z0-9-]+)((?:;[^:]*)?):(.*)$/.exec(line);
    if (!m) continue;
    const name = m[1].toUpperCase(),
      val = m[3];
    if (name === 'BEGIN') {
      if (val.toUpperCase() === 'VEVENT' && !ev) {
        ev = { EXDATE: [] };
        depth = 0;
      } else if (ev) depth++;
      continue;
    }
    if (name === 'END') {
      if (ev && depth) depth--;
      else if (ev && val.toUpperCase() === 'VEVENT') {
        out.push(ev);
        ev = null;
      }
      continue;
    }
    if (!ev || depth) continue;
    const params = {};
    m[2]
      .split(';')
      .filter(Boolean)
      .forEach((p) => {
        const [k, ...v] = p.split('=');
        params[k.toUpperCase()] = v.join('=').replace(/^"|"$/g, '');
      });
    if (name === 'EXDATE') val.split(',').forEach((x) => ev.EXDATE.push({ value: x, params }));
    else if (!ev[name])
      ev[name] = { value: /^(SUMMARY|LOCATION|DESCRIPTION|URL)$/.test(name) ? unesc(val) : val, params };
  }
  return out;
}
/* wall time in a time zone (TZID) → the moment */
function tzDate(y, mo, d, h, mi, s, tz) {
  const guess = Date.UTC(y, mo, d, h, mi, s);
  try {
    const f = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    });
    let t = guess;
    for (let k = 0; k < 2; k++) {
      const p = Object.fromEntries(f.formatToParts(new Date(t)).map((x) => [x.type, +x.value]));
      const off = Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute, p.second) - t;
      t = guess - off;
    }
    return new Date(t);
  } catch (_) {
    return new Date(y, mo, d, h, mi, s); /* an unknown zone: as written, in the local time */
  }
}
function icsTime(p) {
  if (!p) return null;
  const v = String(p.value).trim(),
    a = /^(\d{4})(\d{2})(\d{2})$/.exec(v);
  if (a || p.params.VALUE === 'DATE') {
    const x = a || /^(\d{4})(\d{2})(\d{2})/.exec(v);
    if (!x) return null;
    return { t: new Date(+x[1], +x[2] - 1, +x[3]), allDay: true };
  }
  const b = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z)?$/.exec(v);
  if (!b) return null;
  const [y, mo, d, h, mi, s] = [+b[1], +b[2] - 1, +b[3], +b[4], +b[5], +(b[6] || 0)];
  if (b[7]) return { t: new Date(Date.UTC(y, mo, d, h, mi, s)), allDay: false };
  if (p.params.TZID) return { t: tzDate(y, mo, d, h, mi, s, p.params.TZID), allDay: false };
  return { t: new Date(y, mo, d, h, mi, s), allDay: false };
}
const WD = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
/* the starts of a (repeating) event from `from` on, at most max of them */
function occurrences(ev, from, max, to = null) {
  const st = icsTime(ev.DTSTART);
  if (!st) return [];
  const en = icsTime(ev.DTEND),
    dur = en ? en.t - st.t : 0,
    ex = new Set(ev.EXDATE.map((x) => icsTime(x)?.t.getTime())),
    out = [],
    add = (t) => {
      if (t >= from - Math.max(dur, 0) && (!to || t < to) && !ex.has(t.getTime()))
        out.push({ start: t, end: new Date(+t + dur), allDay: st.allDay });
    };
  const rr = ev.RRULE && Object.fromEntries(ev.RRULE.value.split(';').map((p) => p.split('=')));
  if (!rr) {
    add(st.t);
    return out;
  }
  const freq = rr.FREQ,
    iv = Math.max(1, +rr.INTERVAL || 1),
    until = rr.UNTIL ? icsTime({ value: rr.UNTIL, params: {} })?.t : null,
    count = +rr.COUNT || Infinity,
    horizon = to || new Date(+from + 3 * 365 * 864e5),
    days = rr.BYDAY ? rr.BYDAY.split(',') : null,
    t0 = st.t;
  let n = 0;
  const take = (t) => {
    if (t < t0) return true;
    if ((until && t > until) || t > horizon || n >= count) return false;
    n++;
    add(t);
    return out.length < max;
  };
  const at = (y, m, d) => new Date(y, m, d, t0.getHours(), t0.getMinutes(), t0.getSeconds());
  for (let i = 0; i < 2000; i++) {
    if (freq === 'DAILY') {
      if (!take(at(t0.getFullYear(), t0.getMonth(), t0.getDate() + i * iv))) break;
    } else if (freq === 'WEEKLY') {
      const wk = at(t0.getFullYear(), t0.getMonth(), t0.getDate() - t0.getDay() + i * 7 * iv),
        ds = (days || [WD[t0.getDay()]]).map((x) => WD.indexOf(x.slice(-2))).sort((a, b) => a - b);
      let go = true;
      for (const dd of ds) if (!(go = take(at(wk.getFullYear(), wk.getMonth(), wk.getDate() + dd)))) break;
      if (!go) break;
    } else if (freq === 'MONTHLY' || freq === 'YEARLY') {
      const y = t0.getFullYear() + (freq === 'YEARLY' ? i * iv : 0),
        mo = freq === 'YEARLY' ? (rr.BYMONTH ? +rr.BYMONTH - 1 : t0.getMonth()) : t0.getMonth() + i * iv;
      let t;
      const bd = days && /^([+-]?\d)?(MO|TU|WE|TH|FR|SA|SU)$/.exec(days[0]);
      if (bd) {
        const nth = +(bd[1] || 1),
          wd = WD.indexOf(bd[2]);
        if (nth > 0) {
          const f = at(y, mo, 1);
          t = at(y, mo, 1 + ((wd - f.getDay() + 7) % 7) + (nth - 1) * 7);
        } else {
          const l = at(y, mo + 1, 0);
          t = at(y, mo + 1, -((l.getDay() - wd + 7) % 7) + (nth + 1) * 7);
        }
        if (t.getMonth() !== ((mo % 12) + 12) % 12) continue;
      } else {
        t = at(y, mo, +rr.BYMONTHDAY || t0.getDate());
        if (t.getDate() !== (+rr.BYMONTHDAY || t0.getDate())) continue; /* (no 31st this month) */
      }
      if (!take(t)) break;
    } else {
      add(t0);
      break;
    }
  }
  return out;
}
/* the events of a calendar from one time to another (at most 200), as rows of values */
function icsRows(text, from = new Date(new Date().setHours(0, 0, 0, 0)), to = new Date(+from + 30 * 864e5)) {
  const all = [];
  for (const ev of parseIcs(text))
    for (const o of occurrences(ev, from, 205, to))
      all.push({
        ...o,
        title: (ev.SUMMARY?.value || '').trim(),
        location: (ev.LOCATION?.value || '').trim(),
        description: (ev.DESCRIPTION?.value || '').trim(),
        url: (ev.URL?.value || '').trim(),
      });
  all.sort((a, b) => a.start - b.start);
  return all.slice(0, 200).map(eventValues);
}
const DE_DAY = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'],
  DE_DAY_LONG = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
/* an event as values: date "21.1. 18 Uhr" (or "21.1." for a whole day), time, day, weekday, title, location … */
function eventValues(e) {
  const s = e.start,
    day = `${s.getDate()}.${s.getMonth() + 1}.`,
    time = e.allDay ? '' : `${s.getHours()}${s.getMinutes() ? ':' + String(s.getMinutes()).padStart(2, '0') : ''} Uhr`,
    iso = (t) => {
      const z = (n) => String(n).padStart(2, '0');
      return (
        `${t.getFullYear()}-${z(t.getMonth() + 1)}-${z(t.getDate())}` +
        (e.allDay ? '' : `T${z(t.getHours())}:${z(t.getMinutes())}`)
      );
    };
  return {
    date: time ? `${day} ${time}` : day,
    time,
    day,
    weekday: DE_DAY[s.getDay()],
    weekday_long: DE_DAY_LONG[s.getDay()],
    title: e.title,
    location: e.location,
    description: e.description,
    url: e.url,
    details: e.location || e.url || '',
    start: iso(s),
    end: iso(e.end),
  };
}
/* which value of an event a column takes, by its name (German or English) */
const ICS_ALIAS = {
  date: ['date', 'datum', 'when', 'wann', 'termin'],
  time: ['time', 'zeit', 'uhrzeit'],
  day: ['day', 'tag'],
  weekday: ['weekday', 'wochentag'],
  weekday_long: ['weekday_long', 'wochentag_lang'],
  title: ['title', 'titel', 'name', 'summary', 'event', 'veranstaltung', 'headline'],
  location: ['location', 'ort', 'place', 'adresse', 'address', 'venue'],
  description: ['description', 'beschreibung', 'info', 'infos'],
  url: ['url', 'link', 'website', 'web'],
  details: ['details', 'detail', 'subtitle', 'untertitel', 'where', 'wo'],
  start: ['start', 'begin', 'beginn'],
  end: ['end', 'ende'],
};
function icsField(col) {
  const c = col.toLowerCase();
  return Object.keys(ICS_ALIAS).find((k) => ICS_ALIAS[k].includes(c)) || null;
}
