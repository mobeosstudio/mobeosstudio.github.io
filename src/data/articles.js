// Статьи читаются из public/articles/index.json — того же файла, который скачивает приложение (формат v1, см. public/articles/README.md).
import fs from 'node:fs';
import path from 'node:path';
import { marked } from 'marked';
import { ENABLED } from '../i18n/locales';

const ROOT = path.resolve('public/articles');
// Черновики (draft: true) на сайт не попадают; для проверки вёрстки: SITE_DRAFTS=1 npm run build
const SHOW_DRAFTS = process.env.SITE_DRAFTS === '1';

function readIndex() {
  const raw = JSON.parse(fs.readFileSync(path.join(ROOT, 'index.json'), 'utf8'));
  if (raw.v !== 1) throw new Error('articles/index.json: v must stay 1');
  return raw.articles ?? [];
}

/** Список опубликованных статей; у каждой — только те языки, для которых есть файл и язык включён на сайте. */
export function listArticles() {
  return readIndex()
    .filter((a) => SHOW_DRAFTS || !a.draft)
    .map((a) => ({
      ...a,
      langs: (a.langs ?? []).filter(
        (l) => ENABLED.includes(l) && a.title?.[l] && fs.existsSync(path.join(ROOT, a.id, `${l}.md`)),
      ),
    }))
    .filter((a) => a.langs.length > 0);
}

export function articlesFor(locale) {
  return listArticles().filter((a) => a.langs.includes(locale));
}

/** Markdown статьи -> HTML. Картинки `img/…` — относительные внутри папки статьи. */
export function renderArticle(id, locale) {
  const md = fs.readFileSync(path.join(ROOT, id, `${locale}.md`), 'utf8');
  const html = marked.parse(md, { async: false, gfm: true });
  return html
    .replace(/<img([^>]*?) src="(?!https?:|\/)([^"]+)"/g, `<img$1 loading="lazy" src="/articles/${id}/$2"`)
    .replace(/<a href="(https?:[^"]+)"/g, '<a rel="noopener" href="$1"');
}
