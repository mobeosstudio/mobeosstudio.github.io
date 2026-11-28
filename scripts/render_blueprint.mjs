#!/usr/bin/env node
// Renders blueprint SVGs from an EXACT knit_app commit (own scratch worktree, nothing from other worktrees' code).
// Usage: node scripts/render_blueprint.mjs <commit-hash> raglan   (env SITE_OUT = output dir)
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, lstatSync, mkdirSync, readdirSync, realpathSync, writeFileSync } from 'node:fs';
import { symlinkSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = 'D:/Project/knit_app';
const DEPS = 'D:/Project/knit_app/.claude/worktrees/visual-pattern-e58e7f'; // third-party node_modules only (read-only)
const HERE = dirname(fileURLToPath(import.meta.url));
const TEMPLATES = { raglan: { file: 'blueprint/_site_raglan.test.ts', out: 'D:/Project/site_repo/public/media/pieces/raglan', fixture: 'engine fixture R2 (raglanPullover, bust 940 mm, gauge 20x28 per 100 mm)' } };

const [hash, piece] = process.argv.slice(2);
const tpl = TEMPLATES[piece];
if (!hash || !tpl) { console.error('usage: render_blueprint.mjs <commit-hash> raglan'); process.exit(2); }
const outDir = resolve(process.env.SITE_OUT ?? tpl.out);
const git = (...a) => execFileSync('git', ['-C', REPO, ...a], { encoding: 'utf8' }).trim();
const fullHash = git('rev-parse', '--verify', `${hash}^{commit}`);
const wt = `D:/ClaudeTemp/site_blueprint_wt_${process.pid}`;
const junctions = [];
const link = (target, path) => { symlinkSync(resolve(target), resolve(path), 'junction'); junctions.push(resolve(path)); };
const thirdParty = (src, dst) => { // real dir at dst, junction per top-level entry (skip @knit)
  mkdirSync(dst, { recursive: true });
  for (const e of readdirSync(src)) if (e !== '@knit') link(join(src, e), join(dst, e));
};

let created = false;
try {
  git('worktree', 'add', '--detach', wt, fullHash); created = true;
  thirdParty(join(DEPS, 'node_modules'), join(wt, 'node_modules'));
  const pk = join(wt, 'packages');
  mkdirSync(join(wt, 'node_modules/@knit'), { recursive: true });
  for (const name of readdirSync(pk)) {
    if (!existsSync(join(pk, name, 'package.json'))) continue;
    link(join(pk, name), join(wt, 'node_modules/@knit', name));
    const src = join(DEPS, 'packages', name, 'node_modules');
    if (existsSync(src)) thirdParty(src, join(pk, name, 'node_modules'));
  }
  // resolution check: workspace packages must live inside the new worktree
  const real = realpathSync(join(wt, 'node_modules/@knit/engine'));
  if (!real.split(sep).join('/').toLowerCase().startsWith(wt.toLowerCase() + '/')) throw new Error(`@knit/engine resolves outside worktree: ${real}`);
  console.log('@knit/engine ->', real);

  copyFileSync(join(HERE, tpl.file), join(pk, 'schematic/test/_site_raglan.test.ts'));
  const r = spawnSync(process.execPath, [join(wt, 'node_modules/vitest/vitest.mjs'), 'run', 'test/_site_raglan.test.ts'], {
    cwd: join(pk, 'schematic'), stdio: 'inherit', env: { ...process.env, WRITE_SITE: '1', SITE_OUT: outDir },
  });
  if (r.status !== 0) throw new Error(`vitest exit ${r.status}`);
  let branch = '';
  try { branch = git('branch', '--all', '--contains', fullHash, '--format=%(refname:short)').split('\n').filter(Boolean).join(', '); } catch {}
  writeFileSync(join(outDir, 'SOURCE'), `commit: ${fullHash}\nbranch: ${branch || 'unknown'}\ndate: ${new Date().toISOString()}\nfixture: ${tpl.fixture}\n`);
  console.log('done ->', outDir);
} finally {
  for (const j of junctions.reverse()) { // junctions only: rmdir never recurses into the target
    try { if (lstatSync(j).isSymbolicLink() || existsSync(j)) spawnSync('cmd', ['/c', 'rmdir', j.split('/').join(sep)], { stdio: 'ignore' }); } catch {}
  }
  if (created) try { git('worktree', 'remove', '--force', wt); } catch (e) { console.error('worktree remove failed', e.message); }
}
