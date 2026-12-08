/* Building blocks for the chapters. Every MDX file can use them without importing them,
   e.g. <Swatch name="Volt Purple" hex="#502379" rgb="80 35 121" cmyk="82 98 3 11" />. */
import { useState } from 'react';
import { Link } from 'react-router';
import { Icon } from './icons.jsx';
import { TOC } from './chapters.js';

/* readable text on a colour: white on dark colours, purple on light ones */
function onColor(hex) {
  const v = parseInt(hex.replace('#', ''), 16);
  const [r, g, b] = [(v >> 16) & 255, (v >> 8) & 255, v & 255].map((x) => {
    x /= 255;
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.4 ? 'var(--p)' : '#fff';
}

function CopyValue({ label, value }) {
  const [done, setDone] = useState(false);
  if (!value) return null;
  return (
    <button
      className="cval"
      title={`Copy ${label} ${value}`}
      onClick={() => {
        navigator.clipboard?.writeText(value);
        setDone(true);
        setTimeout(() => setDone(false), 1200);
      }}
    >
      <span>{label}</span>
      <b>{value}</b>
      <Icon name={done ? 'check' : 'copy'} size={16} />
    </button>
  );
}

/* a colour with its values; a click on a value copies it */
export function Swatch({ name, hex, rgb, cmyk, children }) {
  return (
    <figure className="swatch">
      <div className="chip" style={{ background: hex, color: onColor(hex) }}>
        <b>{name}</b>
      </div>
      <div className="cvals">
        <CopyValue label="HEX" value={hex} />
        <CopyValue label="RGB" value={rgb} />
        <CopyValue label="CMYK" value={cmyk} />
      </div>
      {children && <figcaption>{children}</figcaption>}
    </figure>
  );
}
export const Swatches = ({ children }) => <div className="swatches">{children}</div>;

/* a colour table like the Volt colour sheet: square corners, cells at least square, the big middle
   cell over two columns. fit: as wide as the text (on phones the screen, with twice the gap at the
   sides); otherwise the table keeps its size and scrolls sideways. rows: see content/academy/color-tables.js */
const bold = (s) => s.split(/\*\*(.+?)\*\*/).map((t, i) => (i % 2 ? <b key={i}>{t}</b> : t));
function hexValues(hex) {
  const v = parseInt(hex.slice(1), 16);
  const rgb = [(v >> 16) & 255, (v >> 8) & 255, v & 255];
  const [r, g, b] = rgb.map((x) => x / 255),
    max = Math.max(r, g, b),
    min = Math.min(r, g, b),
    l = (max + min) / 2,
    d = max - min;
  let h = 0;
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
  return {
    rgb: rgb.join(' '),
    hsl: [Math.round((h * 60 + 360) % 360), Math.round(s * 100), Math.round(l * 100)].join(' '),
  };
}
function ColorCell({ cell, cmyk }) {
  if (!cell) return <div className="ct-c" />;
  if (cell.note)
    return (
      <p className="ct-c ct-note">
        {cell.note.map((line, i) => (
          <span key={i}>{bold(line)}</span>
        ))}
      </p>
    );
  const { name, hex, fg, sub, span, outline, top, bottom } = cell;
  const { rgb, hsl } = hexValues(hex);
  const words = span ? [name] : name.split(' ');
  return (
    <div
      className={'ct-c' + (span ? ' span' : '') + (outline ? ' outline' : '')}
      style={{ background: hex, color: sub }}
    >
      <div>
        <p className="ct-n" style={{ color: fg }}>
          {words.map((w, i) => (
            <span key={i}>{w}</span>
          ))}
        </p>
        {top && <p className="ct-x top">{top}</p>}
      </div>
      <div>
        {bottom && <p className="ct-x">{bottom}</p>}
        <p className="ct-hex">{hex}</p>
        <p className="ct-more">
          <span>
            <i>RGB</i> <b>{rgb}</b>
          </span>
          <span>
            <i>HSL</i> <b>{hsl}</b>
          </span>
          {cmyk[hex] && (
            <span>
              <i>CMYK</i> <b>{cmyk[hex]}</b>
            </span>
          )}
        </p>
      </div>
    </div>
  );
}
export function ColorTable({ rows, cmyk = {}, fit, label }) {
  const cols = rows[0].reduce((n, c) => n + (c?.span || 1), 0);
  return (
    <div className={'ctab ' + (fit ? 'fit' : 'scroll')} role="figure" aria-label={label}>
      <div className="ct-grid" style={{ '--cols': cols }}>
        {rows.flat().map((cell, i) => (
          <ColorCell key={i} cell={cell} cmyk={cmyk} />
        ))}
      </div>
    </div>
  );
}

/* a picture (or any drawing) with a caption */
export function Figure({ src, alt = '', caption, wide, children, bg }) {
  return (
    <figure className={'fig' + (wide ? ' wide' : '')}>
      <div className="figin" style={bg ? { background: bg } : undefined}>
        {src ? <img src={src} alt={alt} loading="lazy" /> : children}
      </div>
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}
/* pictures side by side: two, three or four in a row, one on phones */
export const Gallery = ({ cols = 3, children }) => (
  <div className="gallery" style={{ '--cols': cols }}>
    {children}
  </div>
);

/* do and don't examples */
export const DoDont = ({ children }) => <div className="dodont">{children}</div>;
export function Do({ children, title = 'Do' }) {
  return (
    <div className="dd do">
      <p className="ddh">
        <Icon name="check" size={18} />
        {title}
      </p>
      {children}
    </div>
  );
}
export function Dont({ children, title = "Don't" }) {
  return (
    <div className="dd dont">
      <p className="ddh">
        <Icon name="close" size={18} />
        {title}
      </p>
      {children}
    </div>
  );
}

/* a type sample in the real font and size */
export function Specimen({ font = 'Ubuntu', weight = 400, size = 40, line = 1.15, sample = 'Future made in Europe', children }) {
  return (
    <figure className="specimen">
      <p style={{ fontFamily: font, fontWeight: weight, fontSize: size, lineHeight: line }}>{sample}</p>
      {children && <figcaption>{children}</figcaption>}
    </figure>
  );
}

/* a note, like the yellow notes in the social media guide */
export const Note = ({ title = 'Note', children }) => (
  <aside className="note">
    <p className="noteh">{title}</p>
    {children}
  </aside>
);

/* the grid of a post (social media design guide): 80px left and right, rows of 90px with 20px between,
   columns with 40px between; w and h in px, pad = space at top and bottom */
export function PostGrid({ w = 1080, h = 1440, pad = 125, cols = 4, label }) {
  const side = 80,
    colW = (w - 2 * side - (cols - 1) * 40) / cols,
    rows = Math.floor((h - 2 * pad + 20) / 110);
  return (
    <figure className="pgrid">
      <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={label || `${cols} columns, ${rows} rows on ${w} × ${h} px`}>
        <rect width={w} height={h} fill="var(--p)" />
        {Array.from({ length: cols }, (_, c) => (
          <rect key={'c' + c} x={side + c * (colW + 40)} y={pad} width={colW} height={h - 2 * pad} fill="rgb(255 255 255 / 10%)" />
        ))}
        {Array.from({ length: rows }, (_, r) => (
          <rect key={'r' + r} x={side} y={pad + r * 110} width={w - 2 * side} height={90} fill="rgb(255 255 255 / 14%)" />
        ))}
      </svg>
      <figcaption>
        {label || `${w} × ${h} px`}: {cols} columns of {colW}px, {rows} rows of 90px, {pad}px top and bottom
      </figcaption>
    </figure>
  );
}

/* a link to the files on the Volt Google Drive or in Figma */
export function Download({ href, children = 'Download' }) {
  return (
    <a className="dl" href={href} target="_blank" rel="noopener">
      <Icon name="download" size={20} />
      {children}
    </a>
  );
}

/* every chapter, by part (on the welcome page) */
export function ChapterGrid() {
  return (
    <div className="cgrid">
      {TOC.filter((p) => p.id !== 'start').map((p) => (
        <section key={p.id}>
          <h3>{p.title}</h3>
          <ul>
            {p.chapters.map((c) => (
              <li key={c.slug}>
                <Link to={`/${c.slug}/`}>{c.title}</Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/* links inside the academy stay in the app */
function A({ href = '', ...rest }) {
  if (href.startsWith('/academy/')) return <Link to={href.slice(8)} {...rest} />;
  const ext = /^https?:/.test(href);
  return <a href={href} {...rest} {...(ext ? { target: '_blank', rel: 'noopener' } : {})} />;
}

/* tables scroll sideways on narrow screens */
const Table = (p) => (
  <div className="tablewrap">
    <table {...p} />
  </div>
);

export const components = { Swatch, Swatches, ColorTable, Figure, Gallery, DoDont, Do, Dont, Specimen, Note, PostGrid, Download, ChapterGrid, a: A, table: Table };
