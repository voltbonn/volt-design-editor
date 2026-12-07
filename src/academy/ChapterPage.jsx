/* One chapter: its MDX file, its source, and the links to the chapters before and after it. */
import { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import { CHAPTERS, bySlug, indexOf, loadChapter, PARTS } from './chapters.js';
import { components } from './components.jsx';
import { Icon } from './icons.jsx';

export function ChapterPage() {
  const { slug } = useParams();
  const c = bySlug(slug);
  const [mod, setMod] = useState(null);

  useEffect(() => {
    if (!c) return;
    let live = true;
    setMod(null);
    loadChapter(c).then((m) => live && setMod(m));
    document.title = `${c.title} · Volt Design Academy`;
    return () => {
      live = false;
    };
  }, [c]);

  /* after a chapter loads: to the heading named in the address, or to the top */
  useEffect(() => {
    if (!mod) return;
    const id = decodeURIComponent(location.hash.slice(1));
    const el = id && document.getElementById(id);
    if (el) el.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [mod]);

  if (!c) return <Navigate to="/welcome/" replace />;
  const i = indexOf(slug),
    prev = CHAPTERS[i - 1],
    next = CHAPTERS[i + 1],
    part = PARTS.find((p) => p.id === c.part);
  const Content = mod?.default;
  const fm = mod?.frontmatter || {};

  return (
    <article className="chapter">
      <p className="kicker">{part?.title}</p>
      {Content ? <Content components={components} /> : <div className="loading" aria-busy="true" />}
      {fm.source && <p className="source">Source: {fm.source}</p>}
      <nav className="pager" aria-label="More chapters">
        {prev ? (
          <Link to={`/${prev.slug}/`} className="pg prev">
            <small>
              <Icon name="back" size={18} />
              Previous
            </small>
            {prev.title}
          </Link>
        ) : (
          <span />
        )}
        {next && (
          <Link to={`/${next.slug}/`} className="pg next">
            <small>
              Next
              <Icon name="next" size={18} />
            </small>
            {next.title}
          </Link>
        )}
      </nav>
    </article>
  );
}
