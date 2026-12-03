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
const multiName = (n) => MULTI_META[MULTI_OF[n.icon]]?.name || 'Multicolour';
/* the Volt logo exists in white or purple only: white on purple and photos, purple on white, and on every other colour both work */
const logoKey = (d) => (d.photo || d.bg === 'purple' || d.bg === 'red' ? 'white' : 'purple');
const logoAllowed = (d) =>
  new Set(d.photo || d.bg === 'purple' ? ['white'] : d.bg === 'white' ? ['purple'] : ['white', 'purple']);
/* the logo (or claim) the layout places: at full width its colour can be chosen, smaller logos follow the background */
const pageLogoKey = (d) => {
  const c = d.logo.color;
  return +d.logo.size >= 920 && c && c !== 'auto' && logoAllowed(d).has(c) ? c : logoKey(d);
};
function autoColor(n, d) {
  const b = bgKind(d),
    big = isBig(n);
  if (n.type === 'logo') return logoKey(d);
  if (multiOnly(n) && (b === 'purple' || b === 'white')) return 'multi';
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
const colorKey = (n, d) => (n.color === 'auto' || !allowed(n, d).has(n.color) ? autoColor(n, d) : n.color);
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
    const fx = (n) => {
      if (n.color && n.color !== 'auto' && !allowed(n, v).has(n.color)) n.color = 'auto';
      (n.children || []).forEach(fx);
    };
    p.blocks.forEach(fx);
  });
}
