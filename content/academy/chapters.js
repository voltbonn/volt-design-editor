/* The Design Academy: every chapter, in reading order.
   The sidebar, the chapter pages, the links to the next chapter and academy-all.md
   are made from this list. A chapter is one MDX file in this folder (file).
   A chapter with "parent" is shown indented below that chapter in the sidebar. */
export const PARTS = [
  { id: 'start', title: 'Start' },
  { id: 'basics', title: 'Basics' },
  { id: 'social', title: 'Social media' },
  { id: 'photo', title: 'Photos and video' },
  { id: 'print', title: 'Documents and print' },
  { id: 'more', title: 'More guidelines' },
];

export const CHAPTERS = [
  { slug: 'welcome', title: 'Welcome', part: 'start', file: 'welcome.mdx' },

  { slug: 'logo', title: 'Logo', part: 'basics', file: 'logo.mdx' },
  { slug: 'tagline', title: 'Tagline and sub-brands', part: 'basics', file: 'tagline.mdx' },
  { slug: 'colors', title: 'Colors', part: 'basics', file: 'colors.mdx' },
  { slug: 'typography', title: 'Typography', part: 'basics', file: 'typography.mdx' },
  { slug: 'layout', title: 'Columns, rows and sizes', part: 'basics', file: 'layout.mdx' },
  { slug: 'backgrounds', title: 'Backgrounds', part: 'basics', file: 'backgrounds.mdx' },
  { slug: 'icons', title: 'Icons', part: 'basics', file: 'icons.mdx' },
  { slug: 'illustrations', title: 'Illustrations and emojis', part: 'basics', file: 'illustrations.mdx' },

  { slug: 'social-media', title: 'Social media', part: 'social', file: 'social-media.mdx' },
  { slug: 'components', title: 'Components', part: 'social', file: 'components.mdx' },
  { slug: 'templates', title: 'Templates and examples', part: 'social', file: 'templates.mdx' },
  { slug: 'instagram', title: 'Instagram', part: 'social', file: 'instagram.mdx' },
  { slug: 'facebook', title: 'Facebook', part: 'social', file: 'facebook.mdx' },
  { slug: 'linkedin', title: 'LinkedIn', part: 'social', file: 'linkedin.mdx' },
  { slug: 'x-bluesky', title: 'X and Bluesky', part: 'social', file: 'x-bluesky.mdx' },
  { slug: 'tiktok', title: 'TikTok', part: 'social', file: 'tiktok.mdx' },
  { slug: 'youtube', title: 'YouTube', part: 'social', file: 'youtube.mdx' },
  { slug: 'haiilo', title: 'Haiilo', part: 'social', file: 'haiilo.mdx' },

  { slug: 'photos', title: 'Photos', part: 'photo', file: 'photos.mdx' },
  { slug: 'video', title: 'Video toolkit', part: 'photo', file: 'video.mdx' },

  { slug: 'documents', title: 'Documents and slides', part: 'print', file: 'documents.mdx' },
  { slug: 'print', title: 'Print material', part: 'print', file: 'print.mdx' },
  { slug: 'presentations', title: 'Presentations', part: 'print', file: 'presentations.mdx' },

  { slug: 'design-principles', title: 'Design principles', part: 'more', file: 'design-principles.mdx' },
  { slug: 'brand-voice', title: 'Brand and voice', part: 'more', file: 'brand-voice.mdx' },
  { slug: 'accessibility', title: 'Accessibility', part: 'more', file: 'accessibility.mdx' },
  { slug: 'websites', title: 'Websites', part: 'more', file: 'websites.mdx' },
  { slug: 'ui-components', title: 'Digital components', part: 'more', file: 'ui-components.mdx', parent: 'websites' },
  { slug: 'newsletter', title: 'Newsletter', part: 'more', file: 'newsletter.mdx' },
  { slug: 'files-export', title: 'Files and export', part: 'more', file: 'files-export.mdx' },
  { slug: 'glossary', title: 'Glossary', part: 'more', file: 'glossary.mdx' },
];
