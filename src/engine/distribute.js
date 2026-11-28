// Port of packages/engine @ b2d5bdce. Source: src/distribute/index.ts (distributeEvenly, distributeRows)
// kind: 'incBetween' | 'inc' | 'incFromStitch' | 'dec2' | 'dec3'; layout: 'round' (default) | 'flat'

function checkInt(name, v) {
  if (!Number.isSafeInteger(v) || v < 0) throw new Error(`${name} must be a non-negative integer`);
}

function spread(total, k) {
  const T = BigInt(total); const K = BigInt(k);
  const out = [];
  for (let i = 0n; i < K; i++) out.push(Number(((i + 1n) * T) / K - (i * T) / K));
  return out;
}

function plainTotal(n, k, kind) {
  const w = kind === 'incBetween' || kind === 'inc' ? 0
    : kind === 'incFromStitch' ? 1 : kind === 'dec2' ? 2 : kind === 'dec3' ? 3 : -1;
  if (w < 0) throw new Error(`distributeEvenly: unknown kind ${String(kind)}`);
  if (w > 0 && k > Math.floor(n / w)) {
    throw new Error(`distributeEvenly: ${kind} needs k <= floor(n/${w}); n=${n}, k=${k}`);
  }
  return n - w * k;
}

/** round -> number[] (plain stitches before each op); flat -> { before: number[], after: number } */
export function distributeEvenly(n, k, kind, layout = 'round') {
  checkInt('n', n); checkInt('k', k);
  if (layout !== 'round' && layout !== 'flat') throw new Error(`distributeEvenly: unknown layout ${String(layout)}`);
  if (k === 0) {
    plainTotal(n, k, kind);
    return layout === 'flat' ? { before: [], after: n } : [];
  }
  const P = plainTotal(n, k, kind);
  if (layout === 'round') return spread(P, k);
  const pos = new Array(k);
  const PB = BigInt(P); const KB = BigInt(k);
  for (let i = 0; i < k; i++) {
    const j = k - 1 - i;
    if (i < j) {
      pos[i] = Number(((2n * BigInt(i) + 1n) * PB + KB) / (2n * KB));
      pos[j] = P - pos[i];
    } else if (i === j) {
      pos[i] = Math.floor(P / 2);
    }
  }
  const before = pos.map((p, i) => p - (i === 0 ? 0 : pos[i - 1]));
  return { before, after: P - pos[k - 1] };
}

/** R rows, k events: interval lengths (sum R). k = 0 with R > 0 throws. */
export function distributeRows(R, k) {
  checkInt('R', R); checkInt('k', k);
  if (k === 0) {
    if (R > 0) throw new Error(`distributeRows: k = 0 with R = ${R} rows would lose the rows; handle "no events" in the caller`);
    return [];
  }
  if (k > R) throw new Error(`distributeRows: k must be <= R; R=${R}, k=${k}`);
  return spread(R, k);
}
