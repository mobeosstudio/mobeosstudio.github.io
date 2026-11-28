// Builds the REAL engine (TypeScript sources of the app monorepo) into one ESM file with the site's own rolldown.
// Output goes to node_modules/.cache inside the site repo (gitignored). Nothing is installed.
import { build } from 'rolldown';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const ENGINE = process.env.KNIT_ENGINE_DIR || 'D:/Project/knit_app/packages/engine';
const outDir = path.resolve(here, '../node_modules/.cache/engine-real');

export async function loadRealEngine() {
  mkdirSync(outDir, { recursive: true });
  const entry = path.join(outDir, 'entry.ts');
  const src = (p) => path.join(ENGINE, 'src', p).split(path.sep).join('/');
  writeFileSync(entry, [
    `export { mmToStitches, mmToRows, gaugeFromInches, GAUGE_ABS_MIN, GAUGE_ABS_MAX } from '${src('gauge/index.ts')}';`,
    `export { inchesToMm, mmToInches, parseInches, roundHalfEven } from '${src('units/index.ts')}';`,
    `export { distributeEvenly, distributeRows } from '${src('distribute/index.ts')}';`,
    `export { estimateYarn } from '${src('yarn/index.ts')}';`,
    `export { toRational, parseDecimal, parseMixedNumber, roundRational } from '${src('rational/index.ts')}';`,
  ].join('\n'));
  await build({ input: entry, output: { file: path.join(outDir, 'engine.mjs'), format: 'esm' }, logLevel: 'silent' });
  return import(pathToFileURL(path.join(outDir, 'engine.mjs')).href + '?t=' + Date.now());
}
