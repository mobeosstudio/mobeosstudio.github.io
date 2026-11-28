// Parity: site wording port (src/engine/appToolsFormat.js + src/i18n/tools.json) vs the REAL app code (toolsFormat.ts, languages.ts), 9 languages.
// Run: node --test tests/appformat_parity.test.mjs
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadRealAppFormat } from './appformat_bundle.mjs';
import * as tools from '../src/engine/appTools.js';
import { makeFormat, pluralIndexOf, decimalSeparatorOf } from '../src/engine/appToolsFormat.js';

const DICT = JSON.parse(readFileSync(new URL('../src/i18n/tools.json', import.meta.url), 'utf8'));
const LANGS = ['en', 'ru', 'uk', 'de', 'es', 'fr', 'it', 'pl', 'pt'];
let real;
before(async () => { real = await loadRealAppFormat(); });
const use = (l) => { globalThis.__tools = { dict: DICT[l], lang: l }; return makeFormat(DICT[l], l); };

test('tools.json: 9 languages, same keys, same placeholders as en', () => {
  assert.deepEqual(Object.keys(DICT).sort(), [...LANGS].sort());
  const keys = Object.keys(DICT.en);
  assert.ok(keys.length >= 60);
  const ph = (s) => (s.match(/\{\w+\}/g) || []).sort().join();
  for (const l of LANGS) {
    assert.deepEqual(Object.keys(DICT[l]), keys, l);
    for (const k of keys) assert.equal(ph(DICT[l][k]), ph(DICT.en[k]), `${l}.${k}`);
  }
});

test('plural / decimal rules equal languages.ts', () => {
  for (const l of LANGS) {
    for (let n = 0; n <= 130; n++) assert.equal(pluralIndexOf(l, n), real.pluralIndexOf(l, n), `${l} ${n}`);
    assert.equal(decimalSeparatorOf(l), real.decimalSeparatorOf(l === 'en' ? 'en-US' : l));
  }
});

test('num / stitchWord / increaseWord / decreaseWord', () => {
  for (const l of LANGS) {
    const f = use(l);
    for (const d of [0, 1, 2]) for (const v of [0, 1, 22.35, 22.349, 66.666, 1234.5, 0.05, 2.5, 99.995, 101, 1e6 + 0.5]) assert.equal(f.num(v, d), real.num(v, d), `${l} num ${v}/${d}`);
    for (let n = 0; n <= 130; n++) {
      assert.equal(f.stitchWord(n), real.stitchWord(n), `${l} st ${n}`);
      assert.equal(f.increaseWord(n), real.increaseWord(n));
      assert.equal(f.decreaseWord(n), real.decreaseWord(n));
    }
  }
});

test('describeDistribution: all branches, 9 languages', () => {
  const pairs = [[80, 100], [100, 80], [60, 60], [60, 90], [60, 120], [60, 30], [60, 31], [1, 2], [2, 1], [88, 96], [96, 88], [100, 150], [150, 100], [7, 14], [8, 4], [12, 18], [3, 4], [90, 96], [90, 84], [20, 22], [20, 18], [21, 25], [24, 12]];
  let checked = 0; const kinds = new Set();
  for (const l of LANGS) {
    const f = use(l);
    for (const [a, b] of pairs) {
      const d = tools.evenDistribution(a, b);
      if ('error' in d) continue;
      kinds.add(`${d.kind}/${d.cycle.length}/${d.repeats > 1}/${d.kind === 'dec' && d.from - 2 * d.changes === 0}`);
      assert.deepStrictEqual(f.describeDistribution(d), real.describeDistribution(d), `${l} ${a}->${b}`);
      checked++;
    }
  }
  assert.ok(checked > 150 && kinds.size >= 8, `${checked} ${kinds.size}`);
});

test('result lines per tool: composed from the REAL pieces exactly as tools.tsx does', () => {
  for (const l of LANGS) for (const units of ['metric', 'imperial']) {
    const f = use(l);
    const th = (k, p) => real.th(k, p);
    const per = units === 'metric' ? th('perMetric') : th('perImperial');
    for (const [st, w, rows, h] of [['22', '10', '30', '10'], ['22', '4', '', ''], ['', '', '30', '4"'], ['', '', '', ''], ['18,5', '7 1/2', '26', '½']]) {
      const s1 = tools.swatchGaugeShown(st, w, units); const s2 = tools.swatchGaugeShown(rows, h, units);
      const exp = [];
      if (s1 !== null) exp.push(th('gaResultSt', { per, v: real.num(s1) }));
      if (s2 !== null) exp.push(th('gaResultRows', { per, v: real.num(s2) }));
      assert.deepStrictEqual(f.gaugeLines(st, w, rows, h, units), exp.length ? exp : null);
    }
    for (const [c, a, b] of [['100', '22', '20'], ['100', '20', '22'], ['80', '18', '18'], ['64', '22,5', '19.5'], ['', '1', '1'], ['101', '22', '21'], ['1', '1', '1']]) {
      const r = tools.rescaleScreen(c, a, b);
      let exp = null;
      if (r) {
        exp = [th('rsResult', { n: r.rounded, w: real.stitchWord(r.rounded) })];
        if (Math.abs(r.exact - r.rounded) > 0.05) exp.push(th('rsExact', { x: real.num(r.exact, 2) }));
        exp.push(th(r.direction === 'less' ? 'rsLess' : r.direction === 'more' ? 'rsMore' : 'rsSame'));
      }
      assert.deepStrictEqual(f.rescaleLines(c, a, b), exp, `${l} ${c}|${a}|${b}`);
    }
    for (const [a, b] of [['80', '100'], ['100', '80'], ['60', '60'], ['', '5'], ['x', '9'], ['5.5', '9'], ['60', '120'], ['60', '31'], ['60', '121'], ['60', '30']]) {
      const d = tools.evenScreen(a, b);
      const exp = d === null ? null : 'error' in d ? [th(d.error === 'tooManyInc' ? 'evErrInc' : d.error === 'tooManyDec' ? 'evErrDec' : 'evErrInt')] : real.describeDistribution(d);
      assert.deepStrictEqual(f.evenLines(a, b), exp, `${l} ${a}|${b}`);
    }
    for (const [g, sw, sh, aw, ah, m] of [['4', '10', '10', '50', '60', '200'], ['4', '4', '4', '20', '24', '218'], ['4', '10', '10', '50', '60', ''], ['0', '10', '10', '50', '60', '200'], ['3,7', '9.5', '10', '30', '45', '133']]) {
      const r = tools.yarnScreen(g, sw, sh, aw, ah, m, units);
      let exp = null;
      if (r) {
        exp = [th('yaResult', { g: real.num(r.need, 0) }), th('yaReserve', { g: real.num(r.reserve, 0) })];
        if (r.length !== null) exp.push(units === 'metric' ? th('yaLength', { m: real.num(r.length, 0) }) : th('yaLengthYd', { y: real.num(r.length, 0) }));
      }
      assert.deepStrictEqual(f.yarnLines(g, sw, sh, aw, ah, m, units), exp, `${l} ${units} ${g}`);
    }
  }
});
