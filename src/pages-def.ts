// Карта страниц: путь без языка, тема, ключ заголовка в UI (null — название бренда)
export type Theme = 'studio' | 'knit';
export const PAGES: { path: string; theme: Theme; key: string | null; brand?: string }[] = [
  { path: '/', theme: 'studio', key: null, brand: 'Mobeos Studio' },
  { path: '/about', theme: 'studio', key: 'about' },
  { path: '/contact', theme: 'studio', key: 'contact' },
  { path: '/knitmetry', theme: 'knit', key: null, brand: 'Knitmetry' },
  { path: '/knitmetry/tools', theme: 'knit', key: 'tools' },
  { path: '/knitmetry/articles', theme: 'knit', key: 'articles' },
  { path: '/knitmetry/pieces', theme: 'knit', key: 'pieces' },
  { path: '/knitmetry/size-charts', theme: 'knit', key: null, brand: 'Size charts' }, // heading/description: the app's own strings, see [...route].astro
  { path: '/knitmetry/news', theme: 'knit', key: 'news' },
  { path: '/knitmetry/support', theme: 'knit', key: 'faq' },
];
