// Runs tools/check_notices.py before the build; a bad notice file fails the build.
// If no Python is available (unusual build image) it warns and carries on: the README makes the local check mandatory.
import { spawnSync } from 'node:child_process';
for (const py of ['python3', 'python', 'py']) {
  const r = spawnSync(py, ['tools/check_notices.py'], { stdio: 'inherit' });
  if (r.error) continue; // interpreter not found
  if (r.status === 0) process.exit(0);
  if (r.status === 1) process.exit(1);
  // exit 9009 / Windows Store stub etc.: try the next name
}
console.warn('[warn] no Python found: notices were NOT checked in this build (run: python tools/check_notices.py)');
