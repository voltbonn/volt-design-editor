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
/* the Volt logo exists in white or purple only: white on purple and photos, purple on white, and on every other colour both work */
const logoKey = (d) => (d.photo || d.bg === 'purple' || d.bg === 'red' ? 'white' : 'purple');
const logoAllowed = (d) =>
  new Set(d.photo || d.bg === 'purple' ? ['white'] : d.bg === 'white' ? ['purple'] : ['white', 'purple']);
/* the logo of a page follows the background */
const pageLogoKey = (d) => logoKey(d);
/* the colour of a bar decides the colours on it like a page background: light bars like white, dark ones like purple */
const barKind = (c) =>
  c === 'white' || c.endsWith('-light') ? 'white' : c === 'purple' || c.endsWith('-dark') ? 'purple' : c;
/* the page as the blocks in a bar see it: the bar's colour as background (fill: the real colour) */
const barView = (bar, d) => {
  const c = colorKey(bar, d);
  return { ...d, bg: barKind(c), fill: PAL[c], photo: false };
};
/* QR codes: every colour with a strong contrast to what is behind them (at least QR.contrast : 1), so phones can
   read them. On a photo only white; on a transparent page every colour (it isn't known yet what comes behind) */
const luminance = (hex) => {
  const v = parseInt(hex.slice(1), 16),
    c = [(v >> 16) & 255, (v >> 8) & 255, v & 255].map((x) => {
      x /= 255;
      return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
    });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const contrast = (a, b) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => p - q);
  return (y + 0.05) / (x + 0.05);
};
const qrBehind = (d) => d.fill || (d.photo || d.bg === 'transparent' ? null : PAL[d.bg]);
function qrAllowed(d) {
  if (d.photo && !d.fill) return new Set(['white']);
  const b = qrBehind(d);
  return new Set(VOLT_COLORS.filter((c) => !b || contrast(PAL[c], b) >= QR.contrast));
}
/* purple on white (and on a transparent page), else the colour with the most contrast (white on purple) */
function qrAuto(d) {
  const b = qrBehind(d);
  if (!b || b === PAL.white) return d.photo && !d.fill ? 'white' : 'purple';
  return VOLT_COLORS.reduce((best, c) => (contrast(PAL[c], b) > contrast(PAL[best], b) ? c : best), 'white');
}
function autoColor(n, d) {
  /* a transparent page: Auto as on white */
  const b0 = bgKind(d),
    b = b0 === 'transparent' ? 'white' : b0,
    big = isBig(n);
  if (n.type === 'qr') return qrAuto(d);
  /* bars: darker than the page (lighter than a white page) */
  if (n.type === 'section')
    return b === 'white' ? 'purple' : b === 'photo' || b === 'purple' ? 'purple-dark' : b + '-dark';
  if (n.type === 'logo') return logoKey(d);
  if (multiOnly(n) && (b0 === 'purple' || b0 === 'white')) return 'multi';
  if (b === 'photo') return 'white';
  if (b === 'purple') return (n.type === 'icon' && big) || n.type === 'divider' ? 'purple-light' : 'white';
  if (b === 'white') {
    if (n.type === 'icon') {
      const s = +n.size;
      return s <= 120 ? 'purple-dark' : s <= 200 ? 'purple' : 'purple-light';
    }
    return n.type === 'text' && !big ? 'purple-dark' : 'purple';
  }
  if (n.type === 'text') return big ? 'purple' : 'purple-dark';
  if (n.type === 'claim') return 'purple-dark';
  return b + '-dark';
}
function allowed(n, d) {
  const b = bgKind(d),
    big = isBig(n),
    s = new Set();
  if (n.type === 'logo') return logoAllowed(d);
  if (n.type === 'qr') return qrAllowed(d);
  /* a transparent page: every colour (it isn't known yet what comes behind it) */
  if (b === 'transparent') {
    VOLT_COLORS.forEach((c) => s.add(c));
    return s;
  }
  /* bars: every colour but the page's own */
  if (n.type === 'section') {
    ['white', ...HUES.flatMap((h) => [h + '-light', h, h + '-dark'])].forEach((c) => c !== d.bg && s.add(c));
    return s;
  }
  /* multicolour versions only work on purple and white */
  if (multiOnly(n) && (b === 'purple' || b === 'white')) {
    s.add('multi');
    return s;
  }
  if (hasMulti(n) && (b === 'purple' || b === 'white')) s.add('multi');
  /* headings on purple: purple light, white and the full tones of the other hues */
  if (n.type === 'text' && big && b === 'purple') {
    ['purple-light', 'white', ...HUES.filter((h) => h !== 'purple')].forEach((c) => s.add(c));
    return s;
  }
  /* big icons on purple or white: purple light/dark, the full tones of the other hues, plus white (on purple) or purple (on white) */
  if (n.type === 'icon' && big && (b === 'purple' || b === 'white')) {
    ['purple-light', 'purple-dark', b === 'purple' ? 'white' : 'purple', ...HUES.filter((h) => h !== 'purple')].forEach(
      (c) => s.add(c),
    );
    return s;
  }
  if (b === 'photo' || b === 'purple') {
    s.add('white');
    HUES.forEach((h) => s.add(h + '-light'));
    if (big) HUES.filter((h) => h !== 'purple').forEach((h) => s.add(h));
  } else if (b === 'white') {
    if (big) HUES.forEach((h) => [h + '-light', h, h + '-dark'].forEach((c) => s.add(c)));
    else {
      HUES.forEach((h) => s.add(h + '-dark'));
      s.add('purple');
    }
  } else {
    ['purple-dark', 'white', b + '-dark'].forEach((c) => s.add(c));
    if (big) {
      s.add('purple');
      s.add(b + '-light');
    }
  }
  return s;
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
function fixColors() {
  if (!LAST) return;
  LAST.pages.forEach((p, i) => {
    const v = pv(D, i, p.blocks);
    /* blocks in a bar follow the bar's colour */
    const fx = (n, v, parent) => {
      if (n.color && n.color !== 'auto' && !n._near && !allowed(n, v).has(n.color)) n.color = 'auto';
      const inner = isBarIn(n, parent) ? barView(n, v) : v;
      (n.children || []).forEach((c) => fx(c, inner, n));
    };
    p.blocks.forEach((b) => fx(b, v, null));
  });
}
