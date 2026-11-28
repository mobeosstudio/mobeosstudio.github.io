// Builds the REAL app wording code (toolsFormat.ts + languages.ts, branch claude/release-104) with rolldown.
// i18n is replaced by a stub that reads globalThis.__tools = { dict, lang } and applies the app's own th()/tp() algorithm
// with the REAL languages.ts plural/decimal rules (so the dictionary lookup is the only stubbed part).
import { build } from 'rolldown';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const REPO = process.env.KNIT_REPO_DIR || 'D:/Project/knit_app';
const BRANCH = process.env.KNIT_APP_BRANCH || 'claude/release-104';
const dir = path.resolve(here, '../node_modules/.cache/app-format-real');

const I18N_STUB = `
import { decimalSeparatorOf, pluralIndexOf } from './lib/languages';
const g = () => { const t = (globalThis as any).__tools; return { dict: t.dict, lang: t.lang === 'en' ? 'en-US' : t.lang }; };
export const activeDecimalSeparator = (): string => decimalSeparatorOf(g().lang);
export function th(key: string, params?: Record<string, string | number>): string {
  let s: string = g().dict[key] ?? key;
  if (params) for (const [k, v] of Object.entries(params)) s = s.split('{' + k + '}').join(String(v));
  return s;
}
export function tp(key: string, n: number): string {
  const forms = th(key).split('|');
  return forms[Math.min(pluralIndexOf(g().lang, n), forms.length - 1)] ?? '';
}
export { pluralIndexOf, decimalSeparatorOf };
`;

export async function loadRealAppFormat() {
  mkdirSync(path.join(dir, 'lib'), { recursive: true });
  for (const f of ['toolsFormat', 'toolsCalc', 'languages']) {
    const src = execFileSync('git', ['-C', REPO, 'show', `${BRANCH}:apps/mobile/src/lib/${f}.ts`], { encoding: 'utf8', maxBuffer: 1 << 24 });
    writeFileSync(path.join(dir, 'lib', `${f}.ts`), src);
  }
  writeFileSync(path.join(dir, 'i18n.ts'), I18N_STUB);
  writeFileSync(path.join(dir, 'entry.ts'), [
    "export { num, stitchWord, increaseWord, decreaseWord, describeDistribution } from './lib/toolsFormat';",
    "export { th, tp, pluralIndexOf, decimalSeparatorOf } from './i18n';",
  ].join('\n'));
  await build({
    input: path.join(dir, 'entry.ts'),
    resolve: { alias: { '../i18n': path.join(dir, 'i18n.ts') } },
    output: { file: path.join(dir, 'real.mjs'), format: 'esm' },
    logLevel: 'silent',
  });
  return import(pathToFileURL(path.join(dir, 'real.mjs')).href + '?t=' + Date.now());
}
