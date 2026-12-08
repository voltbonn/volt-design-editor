/* ================= colours: Auto and allowed colours follow the page background and the size ================= */
/* display name of a colour token, e.g. purple-light → Purple Light */
const cname = (k) =>
  k === 'auto'
    ? 'Auto'
    : k
        .split('-')
        .map((w) => w[0].toUpperCase() + w.slice(1))
        .join(' ');
const bgKind = (d) => (d.photo ? 'photo' : d.bg);
/* big = Title, Headline 1–3, icons from 200px, dividers, claim. small = Subtitle, Text, Text Small, icons up to 120px */
const isBig = (n) =>
  n.type === 'text' ? ['title', 'h1', 'h2', 'h3'].includes(n.size) : n.type === 'icon' ? +n.size > 120 : true;
const hasMulti = (n) => n.type === 'icon' && !!MULTI_OF[n.icon];
const multiOnly = (n) => n.type === 'icon' && !!ICONS[n.icon]?.multiOnly;
const multiName = (n) => MULTI_META[MULTI_OF[n.icon]]?.name || 'Multicolor';
/* the colour of a bar decides the colours on it like a page background: light bars like white, dark ones like purple */
const barKind = (c) =>
  c === 'white' || c.endsWith('-light') ? 'white' : c === 'purple' || c.endsWith('-dark') ? 'purple' : c;
/* the page as the blocks in a bar see it: the bar's colour as background (fill: the real colour) */
const barView = (bar, d) => {
  const c = colorKey(bar, d);
  return { ...d, bg: barKind(c), fill: PAL[c], photo: false };
};
/* ================= contrast to what is really behind a block =================
   The preview measures, before it draws, the pixels behind every text, icon, divider, claim, logo and QR code: the
   page drawn without the block and without everything above it (js/pages.js measureBehind). BEHIND.get(design)[id]:
   lo and hi, the luminance of the darker and the lighter part of it, near, the Volt colour nearest to it, flat,
   whether it is one colour (not a photo). null: nothing behind it (a transparent page). Every colour needs
   CONTRAST.small, .big or .qr to both lo and hi (js/config.js) */
const BEHIND = new WeakMap();
const LUM = {};
const luminance = (hex) => {
  if (LUM[hex] != null) return LUM[hex];
  const v = parseInt(hex.slice(1), 16),
    c = [(v >> 16) & 255, (v >> 8) & 255, v & 255].map((x) => {
      x /= 255;
      return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
    });
  return (LUM[hex] = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]);
};
const lumRatio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
const contrast = (a, b) => lumRatio(luminance(a), luminance(b));
/* light: more contrast to purple dark than to white */
const isLight = (l) => lumRatio(1, l) < lumRatio(l, luminance(PAL['purple-dark']));
/* the blocks whose colour must stand out from what is behind them */
const checksContrast = (n) => ['text', 'icon', 'divider', 'claim', 'logo', 'qr'].includes(n.type);
const needOf = (n) => (n.type === 'qr' ? CONTRAST.qr : isBig(n) ? CONTRAST.big : CONTRAST.small);
/* what is behind a block: measured (or null: nothing), else the page colour or the bar's (undefined: a photo
   that isn't measured yet) */
function behindOf(n, d) {
  const m = d._doc && BEHIND.get(d._doc);
  if (m && n.id in m) return m[n.id];
  if (d.fill) return behindOfHex(d.fill);
  if (d.bg === 'transparent' && !d.photo) return null;
  return d.photo ? undefined : behindOfHex(PAL[d.bg] || PAL.white);
}
const behindOfHex = (hex) => {
  const l = luminance(hex);
  return {
    lo: l,
    hi: l,
    mid: l,
    near: VOLT_COLORS.find((c) => PAL[c] === hex) || 'white',
    flat: true,
    light: isLight(l),
  };
};
/* the contrast of a colour to what is behind: to its lighter or darker part, whichever is less */
const ratioTo = (c, B) => (B ? Math.min(lumRatio(luminance(PAL[c]), B.lo), lumRatio(luminance(PAL[c]), B.hi)) : 21);
/* ================= the colour rules =================
   For texts, icons, dividers, the claim, the logo and QR codes, by what is really behind them:
   - the contrast must be there (CONTRAST, js/config.js)
   - on white and purple (purple dark too), on a photo and with nothing behind: every colour
   - on another Volt colour: the colours of its own hue, white, purple and purple dark
   - Auto: white or purple, whichever has more contrast; purple dark when neither has enough
   - the Volt logo exists in white and purple only; multicolour icons work on white and purple only
   Bars (groups of a bar chart) are backgrounds: every colour but the page's own */
const hueOf = (c) => HUES.find((h) => c === h || c.startsWith(h + '-'));
/* what is behind, for the rules: 'any' (white, purple, a photo, nothing) or a hue */
function behindKind(n, d) {
  const B = behindOf(n, d);
  if (!B || !B.flat || ['white', 'purple', 'purple-dark'].includes(B.near)) return 'any';
  return hueOf(B.near) || 'any';
}
const onWhiteOrPurple = (n, d) => {
  const B = behindOf(n, d);
  return !!B && B.flat && (B.near === 'white' || B.near === 'purple');
};
function ruleColors(n, d) {
  if (n.type === 'logo') return ['white', 'purple'];
  const multi = hasMulti(n) && onWhiteOrPurple(n, d);
  if (multiOnly(n) && multi) return ['multi'];
  const k = behindKind(n, d),
    list =
      k === 'any'
        ? VOLT_COLORS
        : VOLT_COLORS.filter((c) => hueOf(c) === k || c === 'white' || c === 'purple' || c === 'purple-dark');
  return multi ? ['multi', ...list] : list;
}
/* the colours that reach the contrast. When none does (e.g. small text on red: white has 4.1 : 1), the ones that
   come closest, so there is still something to choose */
function contrastOk(n, d, list) {
  const B = behindOf(n, d);
  if (!B) return list;
  const need = needOf(n),
    r = list.map((c) => [c, c === 'multi' ? need : ratioTo(c, B)]),
    ok = r.filter(([, x]) => x >= need);
  if (ok.length) return ok.map(([c]) => c);
  /* (to the middle of what is behind: on a busy photo the colours between light and dark come closest to both, but
     read worst) */
  const mid = list.map((c) => [c, c === 'multi' ? 0 : lumRatio(luminance(PAL[c]), B.mid ?? B.lo)]),
    best = Math.max(0, ...mid.map(([, x]) => x));
  return mid.filter(([, x]) => x >= best - 0.05).map(([c]) => c);
}
const fmtRatio = (x) => (x >= 10 ? Math.round(x) : Math.floor(x * 10) / 10).toString() + ':1';
/* Auto: white or purple, whichever has more contrast; purple dark when neither reaches it (and when nothing does, the
   one of them that comes closest) */
function autoColor(n, d) {
  if (!checksContrast(n)) return autoRule(n, d);
  if (multiOnly(n) && hasMulti(n) && onWhiteOrPurple(n, d)) return 'multi';
  const B = behindOf(n, d);
  /* nothing behind (a transparent page): as on white; a photo not measured yet: white */
  if (!B) return B === null ? 'purple' : 'white';
  const need = needOf(n),
    r = (c) => ratioTo(c, B),
    best = (l) => l.reduce((a, c) => (r(c) > r(a) ? c : a)),
    two = ['white', 'purple'].filter((c) => r(c) >= need);
  if (two.length) return best(two);
  if (n.type !== 'logo' && r('purple-dark') >= need) return 'purple-dark';
  const pool = n.type === 'logo' ? ['white', 'purple'] : ['white', 'purple', 'purple-dark'],
    by = (c) => lumRatio(luminance(PAL[c]), B.mid ?? B.lo);
  return pool.reduce((a, c) => (by(c) > by(a) ? c : a));
}
/* bars: darker than the page (lighter than a white page) */
function autoRule(n, d) {
  const b = bgKind(d) === 'transparent' ? 'white' : bgKind(d);
  if (n.type === 'section')
    return b === 'white' ? 'purple' : b === 'photo' || b === 'purple' ? 'purple-dark' : b + '-dark';
  return 'white';
}
/* the colours that work: the rules for what is behind the block, of those the ones that reach the contrast */
function allowed(n, d) {
  if (checksContrast(n)) return new Set(contrastOk(n, d, ruleColors(n, d)));
  const s = new Set();
  /* bars: every colour but the page's own (on a transparent page every colour) */
  if (n.type === 'section')
    ['white', ...HUES.flatMap((h) => [h + '-light', h, h + '-dark'])].forEach((c) => c !== d.bg && s.add(c));
  return s;
}
/* why a colour doesn't work here, for the colour menu */
function colorWhy(n, c, d = pvOf(n)) {
  const B = behindOf(n, d);
  if (B && c !== 'multi' && ratioTo(c, B) < needOf(n))
    return `contrast ${fmtRatio(ratioTo(c, B))}, needs ${fmtRatio(needOf(n))}`;
  if (n.type === 'logo') return 'the Volt logo is white or purple only';
  if (c === 'multi') return 'multicolor works on white and purple only';
  const k = behindKind(n, d);
  if (k !== 'any') return `on ${cname(B.near)} only ${cname(k).toLowerCase()} tones, white, purple and purple dark`;
  return 'too little contrast';
}
const colorKey = (n, d) =>
  n.color === 'auto'
    ? autoColor(n, d)
    : allowed(n, d).has(n.color)
      ? n.color
      : n._near /* a colour from a variable: the nearest one that works here */
        ? nearestAllowed(n, d)
        : autoColor(n, d);
const colorOf = (n, d) => PAL[colorKey(n, d)] || PAL.white;
const MULTI_CSS = {
  multi: `linear-gradient(135deg,${PAL.white} 0 40%,${PAL['purple-light']} 40% 70%,${PAL.purple} 70%)`,
  rainbow: `linear-gradient(${PAL.red} 0 17%,${PAL.orange} 0 34%,${PAL.yellow} 0 50%,${PAL.green} 0 67%,${PAL.blue} 0 84%,${PAL['purple-dark']} 0)`,
};
const swatchOf = (n, d) => {
  const k = colorKey(n, d);
  return k === 'multi' ? MULTI_CSS[n.icon === 'love' ? 'rainbow' : 'multi'] : PAL[k];
};
