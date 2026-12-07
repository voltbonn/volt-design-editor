/* Vite builds two things into dist/:
   - public/: the editor and the start page, copied as they are (plain scripts, no build step)
   - academy/: the Design Academy, a React app whose chapters are the MDX files in content/academy/ */
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import mdx from '@mdx-js/rollup';
import remarkGfm from 'remark-gfm';
import remarkFrontmatter from 'remark-frontmatter';
import remarkMdxFrontmatter from 'remark-mdx-frontmatter';
import remarkMdxImages from 'remark-mdx-images';
import rehypeSlug from 'rehype-slug';
import fs from 'node:fs';
import path from 'node:path';
import { CHAPTERS } from './content/academy/chapters.js';

const CONTENT = path.resolve('content/academy');

/* the dev server: "/" is the editor (public/index.html), every academy address is the academy app */
function routes() {
  return {
    name: 'volt-routes',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        const u = req.url.split('?')[0];
        if (u === '/') req.url = '/index.html';
        else if (u.startsWith('/academy') && !path.extname(u)) req.url = '/academy/index.html';
        next();
      });
    },
  };
}

/* after the build: one page per chapter (so a link straight to a chapter works on GitHub Pages,
   without a server) and academy-all.md, every chapter in one file */
function chapterPages() {
  return {
    name: 'volt-chapter-pages',
    apply: 'build',
    closeBundle() {
      const dir = path.resolve('dist/academy');
      const shell = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
      const all = [];
      for (const c of CHAPTERS) {
        const out = path.join(dir, c.slug);
        fs.mkdirSync(out, { recursive: true });
        fs.writeFileSync(
          path.join(out, 'index.html'),
          shell.replace(/<title>[^<]*<\/title>/, `<title>${c.title} · Volt Design Academy</title>`),
        );
        const src = fs.readFileSync(path.join(CONTENT, c.file), 'utf8');
        all.push(
          src
            .replace(/^---[\s\S]*?---\n/, '')
            .replace(/^import .*\n/gm, '')
            .trim(),
        );
      }
      fs.writeFileSync(path.join(dir, 'academy-all.md'), all.join('\n\n---\n\n') + '\n');
    },
  };
}

export default defineConfig({
  appType: 'mpa',
  plugins: [
    routes(),
    {
      enforce: 'pre',
      ...mdx({
        remarkPlugins: [remarkGfm, remarkFrontmatter, remarkMdxFrontmatter, remarkMdxImages],
        rehypePlugins: [rehypeSlug],
        providerImportSource: undefined,
      }),
    },
    react({ include: /\.(jsx|js|mdx)$/ }),
    chapterPages(),
  ],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    assetsDir: 'academy/assets',
    rollupOptions: { input: { academy: path.resolve('academy/index.html') } },
  },
});
