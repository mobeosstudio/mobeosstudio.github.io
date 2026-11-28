// Builds the REAL app Tools-tab logic (apps/mobile on branch claude/release-104) into one ESM file with the site's rolldown.
// Files are read with `git show` into node_modules/.cache (gitignored). i18n and @knit/engine are stubbed: none of the
// tested number functions use them (only text/format helpers do).
import { build } from 'rolldown';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const REPO = process.env.KNIT_REPO_DIR || 'D:/Project/knit_app';
const BRANCH = process.env.KNIT_APP_BRANCH || 'claude/release-104';
const dir = path.resolve(here, '../node_modules/.cache/app-tools-real');
const FILES = ['toolsCalc', 'toolsScreen', 'toolsFormat', 'units'];

export async function loadRealAppTools() {
  mkdirSync(path.join(dir, 'lib'), { recursive: true });
  for (const f of FILES) {
    const src = execFileSync('git', ['-C', REPO, 'show', `${BRANCH}:apps/mobile/src/lib/${f}.ts`], { encoding: 'utf8', maxBuffer: 1 << 24 });
    writeFileSync(path.join(dir, 'lib', `${f}.ts`), src);
  }
  writeFileSync(path.join(dir, 'i18n.ts'),
    "export const activeDecimalSeparator = (): string => '.';\nexport const th = (k: string): string => k;\nexport const tp = (k: string): string => k;\n");
  writeFileSync(path.join(dir, 'engineStub.ts'), "export const formatInches = (): string => '';\n");
  writeFileSync(path.join(dir, 'languages.ts'), 'export type AppLanguage = string;\n');
  writeFileSync(path.join(dir, 'entry.ts'), [
    "export * from './lib/toolsCalc';",
    "export { swatchGaugeShown, yarnNeedGrams } from './lib/toolsScreen';",
    "export { num } from './lib/toolsFormat';",
    "export { MM_PER_INCH, parseNumber, displayToMm, parseLengthToMm, parseLengthExactMm, parsePositiveNumber, gaugeToPer100mm, per100mmToGauge } from './lib/units';",
  ].join('\n'));
  await build({
    input: path.join(dir, 'entry.ts'),
    resolve: { alias: { '@knit/engine': path.join(dir, 'engineStub.ts') } },
    output: { file: path.join(dir, 'real.mjs'), format: 'esm' },
    logLevel: 'silent',
  });
  return import(pathToFileURL(path.join(dir, 'real.mjs')).href + '?t=' + Date.now());
}
