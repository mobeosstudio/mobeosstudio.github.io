// Port of the APP Tools-tab WORDING: apps/mobile/src/lib/toolsFormat.ts (num, stitchWord, describeDistribution)
// + the plural/decimal rules of apps/mobile/src/lib/languages.ts + th()/tp() of apps/mobile/src/i18n/index.ts
// + the result-line composition of apps/mobile/app/(tabs)/tools.tsx (source branch claude/release-104 of knit_app).
// Strings come from src/i18n/tools.json (the app's own, native-checked texts, verbatim). Parity: tests/appformat_parity.test.mjs.
import { evenScreen, rescaleScreen, roundShown, swatchGaugeShown, yarnScreen } from './appTools.js';

/** languages.ts decimalSeparatorOf: a point only for English, a comma everywhere else. */
export const decimalSeparatorOf = (lang) => (lang === 'en' || lang === 'en-US' || lang === 'en-GB' ? '.' : ',');

/** languages.ts pluralIndexOf: ru/uk one|few|many, pl own rule, fr 0 is singular, others one|other. */
export function pluralIndexOf(lang, n) {
  const a = Math.abs(n);
  if (lang === 'ru' || lang === 'uk') {
    const m100 = a % 100;
    const m10 = a % 10;
    if (m100 > 10 && m100 < 20) return 2;
    if (m10 === 1) return 0;
    if (m10 >= 2 && m10 <= 4) return 1;
    return 2;
  }
  if (lang === 'pl') {
    if (a === 1) return 0;
    const m100 = a % 100;
    const m10 = a % 10;
    if (m10 >= 2 && m10 <= 4 && !(m100 >= 12 && m100 <= 14)) return 1;
    return 2;
  }
  if (lang === 'fr') return a < 2 ? 0 : 1;
  return a === 1 ? 0 : 1;
}

/**
 * Formatter bound to one language. `dict` is the flat key->string table of that language (tools.json[lang]).
 * Mirrors th()/tp()/num()/stitchWord()/describeDistribution() of the app.
 */
export function makeFormat(dict, lang) {
  const th = (key, params) => {
    let s = dict[key] ?? key;
    if (params) for (const [k, v] of Object.entries(params)) s = s.split(`{${k}}`).join(String(v));
    return s;
  };
  const tp = (key, n) => {
    const forms = th(key).split('|');
    return forms[Math.min(pluralIndexOf(lang, n), forms.length - 1)] ?? '';
  };
  const stitchWord = (n) => tp('plStitch', n);
  const increaseWord = (n) => tp('plIncrease', n);
  const decreaseWord = (n) => tp('plDecrease', n);
  const num = (v, digits = 1) => String(roundShown(v, digits)).replace('.', decimalSeparatorOf(lang));

  /** The lines shown under the «even increases and decreases» calculator (toolsFormat.describeDistribution). */
  function describeDistribution(d) {
    if (d.kind === 'none') return [th('evNone')];
    const inc = d.kind === 'inc';
    const lines = [
      th(inc ? 'evIncHead' : 'evDecHead', { k: d.changes, w: inc ? increaseWord(d.changes) : decreaseWord(d.changes), a: d.from, b: d.to }),
    ];
    const plain = d.from - (inc ? 0 : 2 * d.changes);
    if (!inc && plain === 0) {
      lines.push(th('evDecAll'));
    } else {
      const c = d.cycle;
      if (c.length === 1) lines.push(th(inc ? 'evIncOne' : 'evDecOne', { a: c[0] ?? 0 }));
      else if (c.length === 2) lines.push(th(inc ? 'evIncTwo' : 'evDecTwo', { a: c[0] ?? 0, b: c[1] ?? 0 }));
      else lines.push(th(inc ? 'evIncMany' : 'evDecMany', { list: c.join(', ') }));
      const mark = th(inc ? 'evInc' : 'evDec');
      const block = c.map((x) => `${x}, ${mark}`).join(', ');
      lines.push(th('evSteps', { s: d.repeats > 1 ? `${block} (${th('evRepeat', { n: d.repeats, w: tp('plTimes', d.repeats) })})` : block }));
    }
    lines.push(th('evCheck', { b: d.to, w: stitchWord(d.to) }));
    lines.push(th('evNote'));
    return lines;
  }

  const unitWord = (units) => (units === 'metric' ? th('unitCm') : th('unitIn'));
  const perWord = (units) => (units === 'metric' ? th('perMetric') : th('perImperial'));

  // ---- result lines per tool, composed as GaugeTool / RescaleTool / EvenTool / YarnTool in tools.tsx; null = «fill in the fields» ----
  function gaugeLines(st, w, rows, h, units) {
    const per = perWord(units);
    const sts = swatchGaugeShown(st, w, units);
    const rws = swatchGaugeShown(rows, h, units);
    const lines = [];
    if (sts !== null) lines.push(th('gaResultSt', { per, v: num(sts) }));
    if (rws !== null) lines.push(th('gaResultRows', { per, v: num(rws) }));
    return lines.length ? lines : null;
  }

  function rescaleLines(count, from, to) {
    const r = rescaleScreen(count, from, to);
    if (!r) return null;
    const lines = [th('rsResult', { n: r.rounded, w: stitchWord(r.rounded) })];
    if (r.showExact) lines.push(th('rsExact', { x: num(r.exact, 2) }));
    lines.push(th(r.direction === 'less' ? 'rsLess' : r.direction === 'more' ? 'rsMore' : 'rsSame'));
    return lines;
  }

  function evenLines(from, to) {
    const d = evenScreen(from, to);
    if (d === null) return null;
    if ('error' in d) return [d.error === 'tooManyInc' ? th('evErrInc') : d.error === 'tooManyDec' ? th('evErrDec') : th('evErrInt')];
    return describeDistribution(d);
  }

  function yarnLines(grams, sw, sh, aw, ah, metres, units) {
    const r = yarnScreen(grams, sw, sh, aw, ah, metres, units);
    if (r === null) return null;
    const lines = [th('yaResult', { g: num(r.need, 0) }), th('yaReserve', { g: num(r.reserve, 0) })];
    if (r.length !== null) lines.push(units === 'metric' ? th('yaLength', { m: num(r.length, 0) }) : th('yaLengthYd', { y: num(r.length, 0) }));
    return lines;
  }

  return { th, tp, num, stitchWord, increaseWord, decreaseWord, describeDistribution, unitWord, perWord, gaugeLines, rescaleLines, evenLines, yarnLines };
}
