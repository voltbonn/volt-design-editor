/* The frame of every academy page: the top bar, the list of chapters (a sidebar on wide screens,
   a full-screen menu behind the "Chapters" button on phones) and the chapter itself. */
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { TOC } from './chapters.js';
import { Icon } from './icons.jsx';
import { startOffline } from './offline.js';

/* the small message at the bottom: a new version is ready (offline.js) */
function Toast() {
  const [msg, setMsg] = useState(null);
  useEffect(() => startOffline(setMsg), []);
  if (!msg) return null;
  return (
    <div className="atoast" role="status">
      <span>{msg.text}</span>
      <button onClick={() => setMsg(null)}>Later</button>
      <button
        className="go"
        onClick={() => {
          setMsg(null);
          msg.action();
        }}
      >
        {msg.label}
      </button>
    </div>
  );
}

function Toc({ onPick }) {
  return (
    <nav className="toc" aria-label="Chapters">
      {TOC.map((part) => (
        <section key={part.id} className="tocpart">
          <h2>{part.title}</h2>
          <ul>
            {part.chapters.map((c) => (
              <li key={c.slug} className={c.parent ? 'sub' : undefined}>
                <NavLink to={`/${c.slug}/`} onClick={onPick}>
                  {c.title}
                </NavLink>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </nav>
  );
}

export function Layout() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    document.body.classList.toggle('menuopen', open);
    if (!open) return;
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, [open]);

  return (
    <div className="acad">
      <header className="ahd">
        <Link to="/welcome/" className="abrand" aria-label="Volt Design Academy">
          <img src="/assets/logos/volt-Latn-200.svg" alt="" />
          Design Academy
        </Link>
        <a className="abtn" href="/">
          <Icon name="edit" size={20} />
          <span>Design Editor</span>
        </a>
      </header>
      <aside className="aside">
        <Toc />
      </aside>
      <main className="amain">
        <Outlet />
      </main>
      <button className="chapbtn" aria-expanded={open} aria-controls="chapmenu" onClick={() => setOpen(true)}>
        <Icon name="menu" size={22} />
        Chapters
      </button>
      {open && (
        <div className="chapmenu" id="chapmenu" role="dialog" aria-modal="true" aria-label="Chapters">
          <div className="chaphd">
            <span>Chapters</span>
            <button className="iconbtn" aria-label="Close" onClick={() => setOpen(false)}>
              <Icon name="close" />
            </button>
          </div>
          <Toc onPick={() => setOpen(false)} />
        </div>
      )}
      <Toast />
    </div>
  );
}
