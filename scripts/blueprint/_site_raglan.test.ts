import { it } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import { buildRaglan } from '@knit/engine';
import { RAGLAN_FIXTURES } from '../../engine/test/helpers/raglan.fixtures';
import { raglanInput } from '../../engine/test/helpers/raglan';
import { RAGLAN_SCHEMATIC_LABELS, renderRaglanSchematic, renderRaglanWholeSchematic, type RaglanSchematicLocale } from '../src/index';

const OUT = process.env.SITE_OUT ?? 'D:/Project/site_repo/public/media/pieces/raglan';
const LANGS: [string, RaglanSchematicLocale][] = [['en', 'en-US'], ['ru', 'ru'], ['uk', 'uk'], ['de', 'de'], ['es', 'es'], ['fr', 'fr'], ['it', 'it'], ['pl', 'pl'], ['pt', 'pt']];
it.runIf(process.env.WRITE_SITE === '1')('write site raglan svgs', () => {
  console.log('ENGINE_RESOLVED', import.meta.resolve('@knit/engine'));
  const fx = RAGLAN_FIXTURES.find((f) => f.name === 'R2')!;
  const inp = raglanInput(fx);
  const b: any = buildRaglan(inp);
  if (!b.ok) throw new Error('build failed');
  const input = { pattern: b.pattern, input: inp } as any;
  mkdirSync(OUT, { recursive: true });
  for (const [lang, loc] of LANGS) {
    const o = { units: lang === 'en' ? 'in' : 'cm', theme: 'light', labels: RAGLAN_SCHEMATIC_LABELS[loc], decimal: lang === 'en' ? '.' : ',' } as const;
    writeFileSync(`${OUT}/whole-${lang}.svg`, renderRaglanWholeSchematic(input, { ...o, idPrefix: `rw-${lang}` }));
    writeFileSync(`${OUT}/parts-${lang}.svg`, renderRaglanSchematic(input, { ...o, idPrefix: `rp-${lang}` }));
  }
});
