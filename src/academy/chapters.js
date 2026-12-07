/* The chapter list (content/academy/chapters.js) joined with its MDX files. */
import { PARTS, CHAPTERS } from '../../content/academy/chapters.js';

const FILES = import.meta.glob('../../content/academy/*.mdx');

export { PARTS, CHAPTERS };
export const bySlug = (slug) => CHAPTERS.find((c) => c.slug === slug);
export const indexOf = (slug) => CHAPTERS.findIndex((c) => c.slug === slug);
export const loadChapter = (c) => FILES['../../content/academy/' + c.file]();
/* the parts that have chapters, each with its chapters */
export const TOC = PARTS.map((p) => ({ ...p, chapters: CHAPTERS.filter((c) => c.part === p.id) })).filter(
  (p) => p.chapters.length,
);
