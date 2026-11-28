// Parity: site port src/engine/appTools.js vs the REAL app Tools-tab code (apps/mobile, branch claude/release-104).
// Run: node --test tests/apptools_parity.test.mjs
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { loadRealAppTools } from './apptools_bundle.mjs';
import * as site from '../src/engine/appTools.js';

let real;
before(async () => { real = await loadRealAppTools(); });

function run(impl, name, args) {
  try { return { ok: impl[name](...args) }; } catch (e) { return { err: e.message }; }
}
function same(name, args) {
  const a = run(real, name, args); const b = run(site, name, args);
  assert.deepStrictEqual(b, a, `${name}(${JSON.stringify(args)})`);
  return a;
}
function prng(seed) { let s = seed >>> 0; return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; }

const TEXTS = ['', ' ', '0', '1', '4', '10', '22', '22.5', '22,5', '7 1/2', '7½', '7 ½', '½', '¾', '1/2', '1/0', '3/4"', '4"', '4″', '4”', '10.0', 'abc', '-3', '1e3', '12 3/8', '0.5', '100', '2.54', '1000', '99999', '7 1/2½'];

test('units: parseNumber and length parsers', () => {
  assert.ok(TEXTS.length >= 20);
  for (const t of TEXTS) {
    same('parseNumber', [t]); same('parsePositiveNumber', [t]);
    for (const u of ['metric', 'imperial']) { same('parseLengthToMm', [t, u]); same('parseLengthExactMm', [t, u]); }
  }
});

test('units: displayToMm and gauge conversions', () => {
  const vals = [0, 1, 0.5, 4, 10, 12.7, 20, 22, 22.5, 18.1, 40, 100, 1e6, -1, NaN, 2.54, 25.4, 101.6];
  for (const v of vals) for (const u of ['metric', 'imperial']) {
    same('displayToMm', [v, u]); same('gaugeToPer100mm', [v, u]); same('per100mmToGauge', [v, u]);
  }
  assert.equal(site.MM_PER_INCH, real.MM_PER_INCH);
});

test('per100mm', () => {
  const c = [[22, 100], [30, 120], [18, 101.6], [0, 100], [20, 0], [-1, 100], [NaN, 100], [20, Infinity], [1, 1], [1e9, 1e-3], [5, 33], [0.5, 12], [22, 254], [100, 1e6], [7, 7], [3.3, 9.9], [1e-9, 1], [1, 1e9], [13, 2.54], [26, 101.6], [20, 100.00001], [1e308, 1e-308]];
  assert.ok(c.length >= 20);
  for (const a of c) same('per100mm', a);
});

test('rescaleCount (restitch for another gauge)', () => {
  const c = [[100, 22, 20], [100, 20, 22], [80, 18, 18], [64, 22.5, 19.5], [1, 1, 1], [0, 22, 20], [100, 0, 20], [100, 22, 0], [-5, 22, 20], [100, NaN, 20],
    [101, 22, 20], [99, 22, 20], [50, 20, 25], [50, 25, 20], [88, 7, 11], [200, 40, 3], [200, 3, 40], [1e9, 22, 21], [0.5, 1, 1], [2.5, 1, 1], [3.5, 1, 1], [100, 2.5, 5], [45, 18.5, 22.25], [12, 18, 27], [1000, 10.8, 11.2]];
  assert.ok(c.length >= 20);
  for (const a of c) same('rescaleCount', a);
  const rnd = prng(5);
  for (let i = 0; i < 500; i++) same('rescaleCount', [Math.floor(rnd() * 400), +(8 + rnd() * 32).toFixed(1), +(8 + rnd() * 32).toFixed(1)]);
});

test('spread and evenDistribution', () => {
  const c = [[80, 100], [100, 80], [60, 60], [60, 90], [60, 120], [60, 121], [60, 30], [60, 31], [60, 29], [1, 2], [2, 1], [1, 1], [0, 5], [5, 0], [-3, 5], [5.5, 8], [10, 10],
    [88, 96], [96, 88], [100, 150], [150, 100], [7, 14], [7, 15], [8, 4], [8, 3], [1000, 1337], [1337, 1000], [12, 18], [3, 4]];
  assert.ok(c.length >= 20);
  for (const a of c) same('evenDistribution', a);
  for (const [t, p] of [[10, 3], [0, 3], [7, 7], [3, 7], [100, 1], [100, 0], [1e6, 997]]) same('spread', [t, p]);
  const rnd = prng(9);
  for (let i = 0; i < 600; i++) same('evenDistribution', [1 + Math.floor(rnd() * 300), 1 + Math.floor(rnd() * 300)]);
});

test('yarnGrams / yarnMetres / withReserve / yarnLength', () => {
  const g = [[4, 100, 100, 250000], [4, 100, 100, 0], [0, 100, 100, 1], [4, 0, 100, 1], [4, 100, 0, 1], [4, 100, 100, -1], [NaN, 1, 1, 1], [3.7, 95.5, 102.25, 123456], [10, 101.6, 101.6, 1e6],
    [1, 1, 1, 1], [1e6, 1, 1, 1e6], [5, 150, 150, 400000], [2.5, 99.9, 100.1, 55555], [8, 254, 254, 1e7], [4, 100, 100, 1e-6], [100, 10, 10, 10]];
  const fill = [[4, 100, 100, 3], [4, 100, 100, 77777], [6, 120, 130, 90000], [9, 101.6, 76.2, 300000]];
  for (const a of [...g, ...fill]) same('yarnGrams', a);
  const m = [[100, 200], [0, 200], [100, 0], [55.5, 133], [1, 1], [NaN, 1], [1e9, 1e9], [37.37, 112.5], [250, 99.9], [0.1, 0.1]];
  for (const a of m) same('yarnMetres', a);
  for (const a of [[100, 10], [100, 0], [100, -5], [0, 10], [55.5, 12.5], [1e9, 100], [33.3, 33.3], [10, NaN], [1, 1e-9], [1234.5, 7.7]]) same('withReserve', a);
  const l = [];
  for (const u of ['metric', 'imperial']) for (const a of [[100, 200], [110, 133], [55.5, 437], [0, 100], [100, 0], [1, 1], [NaN, 3], [250, 218.7], [1e6, 1e6], [77, 100]]) l.push([...a, u]);
  l.push([100, 200, 'bogus']);
  assert.ok(l.length + g.length >= 20);
  for (const a of l) same('yarnLength', a);
});

test('screens: swatchGaugeShown / yarnNeedGrams (typed text -> number)', () => {
  for (const u of ['metric', 'imperial']) {
    for (const cnt of ['22', '18', '0', '', 'x', '22,5']) for (const len of ['10', '4', '4"', '7 1/2', '0', '', '12.7', '½', '1/0']) {
      same('swatchGaugeShown', [cnt, len, u]);
    }
    for (const a of [['4', '10', '10', '50', '60'], ['4', '4', '4', '20', '24'], ['0', '10', '10', '50', '60'], ['4', '', '10', '50', '60'], ['3,7', '9.5', '10 1/4', '30', '45'], ['4', '10', '10', '0', '60'],
      ['10', '4"', '4"', '22 1/2', '18½'], ['x', '1', '1', '1', '1'], ['12', '15', '15', '100', '150'], ['4', '10', '10', '1/0', '60']]) same('yarnNeedGrams', [...a, u]);
  }
});

test('screen composition: rescale / even / yarn / num rounding', () => {
  // composed in the test from the REAL functions exactly as tools.tsx does
  const rescaleReal = (c, a, b) => {
    const C = real.parseNumber(c), A = real.parseNumber(a), B = real.parseNumber(b);
    const pos = (x) => (x !== null && x > 0 ? x : null);
    const cc = pos(C), aa = pos(A), bb = pos(B);
    const r = cc !== null && aa !== null && bb !== null ? real.rescaleCount(cc, aa, bb) : null;
    if (!r) return null;
    return { rounded: r.rounded, exact: r.exact, showExact: Math.abs(r.exact - r.rounded) > 0.05, direction: bb > aa ? 'less' : bb < aa ? 'more' : 'same' };
  };
  for (const a of [['100', '22', '20'], ['100', '20', '22'], ['80', '18', '18'], ['64', '22,5', '19.5'], ['', '1', '1'], ['100', '0', '20'], ['x', '1', '1'], ['100', '22', '21.99'], ['50', '4 1/2', '5']]) {
    assert.deepStrictEqual(site.rescaleScreen(...a), rescaleReal(...a), a.join('|'));
  }
  const evenReal = (f, t) => {
    if (f.trim() === '' || t.trim() === '') return null;
    const a = real.parseNumber(f), b = real.parseNumber(t);
    return a !== null && b !== null ? real.evenDistribution(a, b) : { error: 'invalid' };
  };
  for (const a of [['80', '100'], ['100', '80'], ['60', '60'], ['', '5'], ['5', ''], ['5.5', '9'], ['x', '9'], ['10', '1/2'], ['7 1/2', '9'], ['60', '120'], ['60', '30'], ['60', '31']]) {
    assert.deepStrictEqual(site.evenScreen(...a), evenReal(...a), a.join('|'));
  }
  const yarnReal = (g, w, h, aw, ah, m, u) => {
    const need = real.yarnNeedGrams(g, w, h, aw, ah, u);
    if (need === null) return null;
    const reserve = real.withReserve(need, 10);
    const mm = real.parseNumber(m);
    const v = mm !== null && mm > 0 ? mm : null;
    return { need, reserve, length: v !== null ? real.yarnLength(reserve, v, u) : null };
  };
  for (const u of ['metric', 'imperial']) for (const a of [['4', '10', '10', '50', '60', '200'], ['4', '4', '4', '20', '24', '218'], ['4', '10', '10', '50', '60', ''], ['4', '10', '10', '50', '60', 'x'], ['0', '10', '10', '50', '60', '200'], ['3,7', '9.5', '10', '30', '45', '133']]) {
    assert.deepStrictEqual(site.yarnScreen(...a, u), yarnReal(...a, u), a.join('|') + u);
  }
  for (const [v, d] of [[22.35, 1], [22.349, 1], [66.666, 2], [1234.5, 0], [0.05, 1], [0.045, 2], [2.5, 0], [-1.25, 1], [1e9 + 0.55, 1], [5, 3]]) {
    assert.equal(site.roundShown(v, d), Number(real.num(v, d)), `${v}/${d}`);
  }
});

test('random sweep: full pipelines (cm and in)', () => {
  const rnd = prng(21);
  for (let i = 0; i < 400; i++) {
    const u = rnd() < 0.5 ? 'metric' : 'imperial';
    const n = String(1 + Math.floor(rnd() * 60)); const len = (1 + rnd() * 20).toFixed(rnd() < 0.5 ? 0 : 1).replace('.', rnd() < 0.5 ? '.' : ',');
    same('swatchGaugeShown', [n, len, u]);
    same('yarnNeedGrams', [(1 + rnd() * 9).toFixed(1), len, len, String(10 + Math.floor(rnd() * 90)), String(10 + Math.floor(rnd() * 90)), u]);
    same('yarnLength', [rnd() * 600, 50 + rnd() * 400, u]);
  }
});
