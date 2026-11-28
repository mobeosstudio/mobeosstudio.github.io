// Parity: site port (src/engine) vs the REAL app engine (packages/engine TS sources, bundled by tests/engine_bundle.mjs).
// Run: node --test tests/engine_parity.test.mjs
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { loadRealEngine } from './engine_bundle.mjs';
import * as site from '../src/engine/index.js';

let real;
before(async () => { real = await loadRealEngine(); });

// Run fn on both sides; identical value OR identical error message. Rationals/arrays compared deeply.
function same(name, args) {
  const run = (impl) => {
    try { return { ok: impl[name](...args) }; } catch (e) { return { err: e.message }; }
  };
  const a = run(real); const b = run(site);
  assert.deepStrictEqual(b, a, `${name}(${JSON.stringify(args)})`);
  return a;
}

// Small seeded PRNG so sweeps are reproducible.
function prng(seed) { let s = seed >>> 0; return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; }

test('exports present on both sides', () => {
  for (const k of Object.keys(site)) assert.equal(typeof site[k], typeof real[k], k);
  assert.deepStrictEqual(site.GAUGE_ABS_MIN, real.GAUGE_ABS_MIN);
  assert.deepStrictEqual(site.GAUGE_ABS_MAX, real.GAUGE_ABS_MAX);
});

test('(a) gauge: mmToStitches / mmToRows, explicit cases', () => {
  const g = (stitches, perMm) => ({ stitches, perMm });
  const cases = [
    [300, g(22, 100)], [0, g(22, 100)], [1, g(22, 100)], [4.5, g(22, 100)],
    ['455', g('22.5', 100)], ['455,5', g('22,5', 100)], [1000, g(30, 100)],
    [250, g(10, 100)], [50, g(1, 100)],              // exact .5 -> half to even (both directions)
    [150, g(1, 100)], [250, g(1, 100)],
    [1e9, g(40, 100)], [123456789, g('10.8', 100)],  // huge
    [300, g(0, 100)], [300, g(22, 0)], [-5, g(22, 100)], ['abc', g(22, 100)],
    [300, g(22, 102)], [864, g('18.5', '100')],
    [300, { stitches: { n: 2500, d: 127 }, perMm: 100 }],
    [Number.MAX_SAFE_INTEGER, g(2, 1)],
    [1e21, g(22, 100)], [0.1, g(22, 100)], [1e-7, g(22, 100)],
  ];
  assert.ok(cases.length >= 20);
  for (const [mm, gg] of cases) { same('mmToStitches', [mm, gg]); same('mmToRows', [mm, gg]); }
});

test('(a) gauge: inch gauge -> per 100 mm -> stitches, cm vs inch sets', () => {
  const sets = [[20, 4], [22, 4], ['22.5', 4], [18, '4'], [20, '4 1/2'], [7, 1], [30, 10], ['5.5', '1/2'],
    [20, '4"'], [20, '4in'], [24, '4½'], [24, '4 ½'], [0, 4], [20, 0], [-1, 4], ['x', 4], [20, '4 1/0'], [20, '4 5/4'],
    [3, 4], [40, 4], [41, 4], [2.99, 4], [1e6, 4], [20, 1e6]];
  assert.ok(sets.length >= 20);
  for (const [n, inch] of sets) {
    const r = same('gaugeFromInches', [n, inch]);
    if (r.ok) for (const mm of [0, 1, 25, 254, 300, 1016, 1500, 9999]) {
      same('mmToStitches', [mm, { stitches: r.ok, perMm: 100 }]);
      same('mmToRows', [mm, { stitches: r.ok, perMm: 100 }]);
    }
  }
});

test('(a) gauge: inchesToMm / mmToInches / parseInches / roundHalfEven', () => {
  const inch = ['0', '1', '7 1/2', '7½', '7 ½', '7 1/2', '7.5', '7,5', '¾', '1/2', '3/8', '34"', '34″', '34in', '34 IN', '0.01',
    '1/0', '7 3/2', '-1', '7 1/2.5', '1000000', 'abc', '', '12½½', '99999999999999999999'];
  for (const s of inch) { same('parseInches', [s]); same('inchesToMm', [s]); }
  for (const mm of [0, 1, 25, 26, 254, 864, 450, 1e9, -5, 1.5, NaN, Number.MAX_SAFE_INTEGER]) same('mmToInches', [mm]);
  for (const [n, d] of [[5, 2], [7, 2], [-5, 2], [-7, 2], [1, 3], [0, 1], [5, 0], [5, -2], [1.5, 2], [1e15, 7]]) same('roundHalfEven', [n, d]);
});

test('(a) gauge: random sweep (cm + inch pipelines, 400 sets)', () => {
  const rnd = prng(7);
  for (let i = 0; i < 400; i++) {
    const st = (3 + rnd() * 37).toFixed(rnd() < 0.5 ? 0 : 2);
    const inchMode = rnd() < 0.5;
    const gs = inchMode ? real.gaugeFromInches(st, 4) : { n: Math.round(Number(st) * 100), d: 100 };
    const size = (10 + rnd() * 190).toFixed(rnd() < 0.5 ? 0 : 1);
    const mm = inchMode ? real.inchesToMm(size) : real.inchesToMm('0') + Math.round(Number(size) * 10);
    same('mmToStitches', [mm, { stitches: gs, perMm: 100 }]);
    same('inchesToMm', [size]);
  }
});

test('(b) distribute: distributeEvenly round, all kinds', () => {
  const kinds = ['incBetween', 'inc', 'incFromStitch', 'dec2', 'dec3'];
  const nk = [[80, 12], [100, 7], [60, 60], [60, 30], [60, 20], [1, 1], [2, 1], [3, 1], [0, 0], [10, 0], [5, 6], [9, 4], [120, 1],
    [88, 13], [200, 199], [64, 8], [10, 3], [7, 7], [1000, 333], [100000, 777], [Number.MAX_SAFE_INTEGER, 5]];
  assert.ok(nk.length >= 20);
  for (const kind of kinds) for (const [n, k] of nk) {
    same('distributeEvenly', [n, k, kind]);
    same('distributeEvenly', [n, k, kind, 'round']);
  }
});

test('(b) distribute: distributeEvenly flat layout + invalid input', () => {
  const kinds = ['incBetween', 'incFromStitch', 'dec2', 'dec3'];
  const nk = [[80, 12], [81, 12], [81, 11], [80, 11], [60, 1], [60, 2], [60, 3], [5, 5], [10, 0], [0, 0], [100, 50], [99, 33], [9, 4], [7, 3], [1000, 37]];
  for (const kind of kinds) for (const [n, k] of nk) same('distributeEvenly', [n, k, kind, 'flat']);
  for (const bad of [[-1, 2, 'dec2'], [10, -1, 'dec2'], [10.5, 2, 'dec2'], [10, 2.5, 'inc'], [10, 2, 'nope'], [10, 2, 'dec2', 'ring'],
    [NaN, 1, 'inc'], [Infinity, 1, 'inc'], ['10', 2, 'inc'], [10, 6, 'dec2'], [10, 11, 'incFromStitch'], [10, 4, 'dec3']]) same('distributeEvenly', bad);
});

test('(b) distribute: distributeRows', () => {
  const rk = [[100, 8], [100, 100], [1, 1], [0, 0], [10, 0], [10, 11], [37, 5], [1000, 7], [12, 12], [13, 12], [2, 1], [999, 1],
    [1e9, 12345], [Number.MAX_SAFE_INTEGER, 3], [-1, 2], [10, -1], [10.5, 2], [5, 0], [60, 59], [60, 30], [61, 30]];
  assert.ok(rk.length >= 20);
  for (const [R, k] of rk) same('distributeRows', [R, k]);
});

test('(b) distribute: invariants hold on the site port (sum checks, 500 random)', () => {
  const rnd = prng(11);
  for (let i = 0; i < 500; i++) {
    const n = Math.floor(rnd() * 300); const k = Math.floor(rnd() * (n + 1));
    for (const [kind, w] of [['inc', 0], ['incFromStitch', 1], ['dec2', 2], ['dec3', 3]]) {
      const a = same('distributeEvenly', [n, k, kind]);
      if (a.ok && k > 0) assert.equal(a.ok.reduce((x, y) => x + y, 0) + w * k, n);
      same('distributeEvenly', [n, k, kind, 'flat']);
    }
    if (k > 0 && k <= n) same('distributeRows', [n, k]);
  }
});

test('(d) yarn: estimateYarn', () => {
  const base = { garmentAreaMm2: 250000, swatch: { widthMm: 100, heightMm: 100, grams: 4 }, yarn: { metersPerSkein: 200, gramsPerSkein: 50 }, reservePercent: 10 };
  const w = (o) => ({ ...base, ...o });
  const cases = [
    base, w({ garmentAreaMm2: 0 }), w({ garmentAreaMm2: 1 }), w({ garmentAreaMm2: 1e9 }), w({ garmentAreaMm2: '123456.789' }),
    w({ reservePercent: 0 }), w({ reservePercent: '12.5' }), w({ reservePercent: 100 }), w({ reservePercent: -1 }),
    w({ swatch: { widthMm: 0, heightMm: 100, grams: 4 } }), w({ swatch: { widthMm: 100, heightMm: 0, grams: 4 } }), w({ swatch: { widthMm: 100, heightMm: 100, grams: 0 } }),
    w({ swatch: { widthMm: '95.5', heightMm: '102.25', grams: '3.7' } }),
    w({ yarn: { metersPerSkein: 0, gramsPerSkein: 50 } }), w({ yarn: { metersPerSkein: 200, gramsPerSkein: 0 } }),
    w({ yarn: { metersPerSkein: 133, gramsPerSkein: 25 } }), w({ yarn: { metersPerSkein: '112.5', gramsPerSkein: '40' } }),
    w({ garmentAreaMm2: -5 }), w({ garmentAreaMm2: 50000, reservePercent: 5 }), w({ garmentAreaMm2: 400000, swatch: { widthMm: 150, heightMm: 150, grams: 9 } }),
    w({ garmentAreaMm2: 1.5 }), w({ garmentAreaMm2: Number.MAX_SAFE_INTEGER }), w({ garmentAreaMm2: 'x' }), w({ reservePercent: 1e-7 }),
  ];
  assert.ok(cases.length >= 20);
  for (const c of cases) same('estimateYarn', [c]);
  const rnd = prng(3);
  for (let i = 0; i < 300; i++) {
    same('estimateYarn', [{
      garmentAreaMm2: Math.floor(rnd() * 2e6),
      swatch: { widthMm: (50 + rnd() * 100).toFixed(1), heightMm: (50 + rnd() * 100).toFixed(1), grams: (1 + rnd() * 9).toFixed(2) },
      yarn: { metersPerSkein: Math.floor(50 + rnd() * 400), gramsPerSkein: Math.floor(20 + rnd() * 100) },
      reservePercent: (rnd() * 25).toFixed(1),
    }]);
  }
});

test('rational helpers parity', () => {
  for (const s of ['0', '1', '1.5', '1,5', '-1', '007', '1e3', '1.2.3', ' 3 ', '', '99999999999999999999']) { same('parseDecimal', [s]); same('toRational', [s]); }
  for (const x of [0, 1, 1.5, -1, NaN, Infinity, 1e21, 1e-7, { n: 4, d: 6 }, { n: 1, d: 0 }]) same('toRational', [x]);
  for (const s of ['1/2', '7 1/2', '7½', '¾', '1/0', '0/5', '7 8/8', '7.5.5', 'a']) same('parseMixedNumber', [s]);
  for (const [n, d, m] of [[5, 2, 'halfEven'], [7, 2, 'halfEven'], [-5, 2, 'halfEven'], [5, 2, 'up'], [-5, 2, 'up'], [5, 2, 'down'], [-5, 2, 'down'], [6, 3, 'up'], [5, 2, 'bad']]) {
    same('roundRational', [{ n, d }, m]);
  }
});
