// Copies the size grids of the Knitmetry app to the site WITHOUT changes (numbers are never retyped or recomputed).
//   node scripts/sync_size_grids.mjs [<commit-or-ref>]    (default: the commit below, branch tmp/merge-110-trial)
// Writes: src/data/sizeGrids.data.ts (byte copy), src/data/sizeGridsText.json (app strings, 9 languages),
//         src/data/SIZEGRIDS_SOURCE.md (hash, date, command).
import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const APP = 'D:/Project/knit_app';
const DEFAULT_REF = '5305a2bdfdfbb762b412af47bf1df687f65c82c3';
const BRANCH = 'tmp/merge-110-trial';
const LANGS = ['ru', 'en', 'uk', 'de', 'es', 'fr', 'it', 'pl', 'pt'];
const DATA_PATH = 'apps/mobile/src/lib/sizeGrids.data.ts';
const I18N_DIR = 'apps/mobile/src/i18n';
// every sg* key plus the screen title/hint and the unit words used in the notes
const KEY_RE = /^(sg[A-Za-z]+|toolsSizeGridsCard|toolsSizeGridsHint|unitCm|unitIn|garmentHat|wzHead|wzPreset[A-Za-z]*)$/;
const I18N_FILES = ['home', 'feedback', '']; // <lang>.home.ts, <lang>.feedback.ts (hat presets), <lang>.ts (garmentHat, wzHead)
const HAT_PATH = 'apps/mobile/src/lib/hatInput.ts';

const ref = process.argv[2] ?? DEFAULT_REF;
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const git = (...a) => execFileSync('git', ['-C', APP, ...a], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const hash = git('rev-parse', '--verify', `${ref}^{commit}`).trim();
const date = git('log', '-1', '--format=%cI', hash).trim();
const show = (p) => git('show', `${hash}:${p}`);

// 1) data file, byte for byte
const data = show(DATA_PATH);
mkdirSync(resolve(root, 'src/data'), { recursive: true });
writeFileSync(resolve(root, 'src/data/sizeGrids.data.ts'), data);

// 2) strings: lines like `  key: 'text',` of <lang>.home.ts (a value may sit on the next line)
const LINE = /^\s*([A-Za-z0-9_]+):\s*('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|`(?:[^`\\]|\\.)*`)\s*,?\s*$/gm;
const text = {};
for (const lang of LANGS) {
  const out = {};
  for (const part of I18N_FILES) {
    const src = show(`${I18N_DIR}/${lang}${part ? '.' + part : ''}.ts`);
    for (const m of src.matchAll(LINE)) if (KEY_RE.test(m[1])) out[m[1]] = new Function(`return ${m[2]}`)();
  }
  text[lang] = out;
}
const ruKeys = Object.keys(text.ru).sort();
for (const lang of LANGS) {
  const miss = ruKeys.filter((k) => !(k in text[lang]));
  if (miss.length) throw new Error(`${lang}: missing keys ${miss.join(', ')}`);
}
const sorted = Object.fromEntries(LANGS.map((l) => [l, Object.fromEntries(ruKeys.map((k) => [k, text[l][k]]))]));
writeFileSync(resolve(root, 'src/data/sizeGridsText.json'), JSON.stringify(sorted, null, 1) + '\n');

// 2b) hat head circumference: HEAD_AGE_SOURCE_MM and HAT_AGES cut out of hatInput.ts as they stand (no recomputing here;
//     the preset formula round((a+b)/2) is the app's headForAge(), applied in src/engine/sizeGridsFormat.js)
const hat = show(HAT_PATH);
writeFileSync(resolve(root, 'src/data/hatInput.source.txt'), hat);
const block = hat.match(/HEAD_AGE_SOURCE_MM[^=]*=\s*\{([^}]*)\}/)?.[1];
const order = hat.match(/HAT_AGES[^=]*=\s*\[([^\]]*)\]/)?.[1];
if (!block || !order) throw new Error('HEAD_AGE_SOURCE_MM / HAT_AGES not found in hatInput.ts');
const ages = {};
for (const m of block.matchAll(/(\w+):\s*(null|\[\s*(\d+)\s*,\s*(\d+)\s*\])/g)) ages[m[1]] = m[2] === 'null' ? null : [Number(m[3]), Number(m[4])];
const ageOrder = [...order.matchAll(/'(\w+)'/g)].map((m) => m[1]);
if (ageOrder.length !== Object.keys(ages).length || ageOrder.some((a) => !(a in ages))) throw new Error('hat ages mismatch');
writeFileSync(resolve(root, 'src/data/hatHeadAges.json'), JSON.stringify({ order: ageOrder, sourceMm: ages }, null, 1) + '\n');

// 3) provenance
writeFileSync(resolve(root, 'src/data/SIZEGRIDS_SOURCE.md'), `# Size grids: source

Copied from the Knitmetry app repository \`${APP}\` (not edited, not recomputed).

- commit: \`${hash}\` (branch \`${BRANCH}\`), committed ${date}
- synced: ${new Date().toISOString().slice(0, 10)}
- \`sizeGrids.data.ts\` = \`${DATA_PATH}\` byte for byte (generated in the app from kb/size_systems.json and kb/body_sizes.json)
- \`sizeGridsText.json\` = ${ruKeys.length} app strings (\`sg*\`, \`toolsSizeGrids*\`, \`unitCm\`, \`unitIn\`, \`garmentHat\`, \`wzHead\`, \`wzPreset*\`) from \`${I18N_DIR}/<lang>.home.ts\`, \`<lang>.feedback.ts\`, \`<lang>.ts\`, languages: ${LANGS.join(', ')}
- \`hatHeadAges.json\` = \`HEAD_AGE_SOURCE_MM\` + \`HAT_AGES\` of \`${HAT_PATH}\` (mm; [a, b]; null = newborn, no number), cut out of the file by the script; \`hatInput.source.txt\` = that file as is. Wizard preset = \`round((a+b)/2)\` (the app's \`headForAge()\`). Per the comment in hatInput.ts: baby/toddler/child/teen [a, b] = female and male median (P50) of kb/body_measure_stats.json \`head_circumference-*\`; woman/man [a, b] = CYC range of kb/body_sizes.json (\`head-woman\`, \`head-man\`); newborn has no preset (kb marks the cells "disputed").
- wording rules: \`apps/mobile/src/lib/sizeGridsFormat.ts\`, screen \`apps/mobile/src/screens/SizeGridsScreen.tsx\`; ported in \`src/engine/sizeGridsFormat.js\`

Reproduce:

\`\`\`
node scripts/sync_size_grids.mjs ${hash}
\`\`\`
`);
console.log(`synced ${hash}: ${data.split('\n').length} data lines, ${ruKeys.length} keys x ${LANGS.length} languages`);
