import { defineConfig } from 'vite';
import * as lucide from 'lucide';
import * as si from 'simple-icons';

// Inline icons at build/dev time so no icon runtime ships:
//   <i data-lucide="lock-keyhole"></i>  -> Lucide SVG (stroke icons)
//   <i data-si="youtube"></i>           -> simple-icons brand mark (filled)
const pascal = (s) => s.replace(/(^|-)(\w)/g, (_, __, c) => c.toUpperCase());
const attrs = (o) => Object.entries(o).map(([k, v]) => `${k}="${v}"`).join(' ');

function lucideSvg(name) {
  const node = lucide[pascal(name)];
  if (!node) throw new Error(`lucide icon not found: ${name}`);
  const body = node.map(([tag, a]) => `<${tag} ${attrs(a)}/>`).join('');
  return `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
}

function brandSvg(slug) {
  const icon = si[`si${pascal(slug)}`];
  if (!icon) throw new Error(`simple-icon not found: ${slug}`);
  return `<svg class="icon icon--brand" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="${icon.path}"/></svg>`;
}

const inlineIcons = {
  name: 'inline-icons',
  transformIndexHtml: (html) =>
    html
      .replace(/<i data-lucide="([\w-]+)"><\/i>/g, (_, n) => lucideSvg(n))
      .replace(/<i data-si="([\w-]+)"><\/i>/g, (_, n) => brandSvg(n)),
};

// Discord, X and the rest only fetch absolute og:image URLs, so the share tags take the site's public
// address at build time:  SITE_URL=https://example.com npm run build
const shareUrls = {
  name: 'share-urls',
  apply: 'build',
  transformIndexHtml(html) {
    const site = process.env.SITE_URL?.replace(/\/$/, '');
    if (!site) {
      console.warn('\n[share-urls] SITE_URL not set: link previews (Discord, X) need an absolute og:image. Build with SITE_URL=https://your.site\n');
      return html;
    }
    return html
      .replace('content="/og.jpg"', `content="${site}/og.jpg"`)
      .replace('<meta property="og:type"', `<meta property="og:url" content="${site}/">\n  <meta property="og:type"`);
  },
};

export default defineConfig({
  plugins: [inlineIcons, shareUrls],
  build: { assetsInlineLimit: 0 },
});
