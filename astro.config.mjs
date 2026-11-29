import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

const SITE = 'https://mobeosstudio.com';
export default defineConfig({
  site: SITE,
  trailingSlash: 'ignore',
  build: { format: 'directory' },
  integrations: [sitemap({
    // /p/ и страницы-переходники /<lang>/knitmetry/ (noindex, ведут на мост) в карту не попадают;
    // английский мост /knitmetry/ и /privacy лежат в public/, поэтому добавлены вручную
    filter: (p) => !p.includes('/p/') && !/^https:\/\/mobeosstudio\.com\/[a-z]{2}\/knitmetry\/$/.test(p),
    customPages: [`${SITE}/knitmetry/`, `${SITE}/privacy`],
  })],
});
