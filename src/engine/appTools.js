// Port of the APP «Инструменты» (Tools) tab number logic. NOT packages/engine: these live in apps/mobile.
// Source branch claude/release-104 (knit_app):
//   apps/mobile/src/lib/toolsCalc.ts   @ 21f07563  (per100mm, rescaleCount, spread, evenDistribution, yarnGrams, yarnMetres, withReserve, yarnLength)
//   apps/mobile/src/lib/toolsScreen.ts @ d5ac64d4  (swatchGaugeShown, yarnNeedGrams)
//   apps/mobile/src/lib/units.ts       @ d5ac64d4  (only the input/unit parts that touch numbers)
//   apps/mobile/src/lib/toolsFormat.ts @ (num rounding only), apps/mobile/app/(tabs)/tools.tsx (screen composition: reserve 10 %)
// Parity: tests/apptools_parity.test.mjs. Plain JS floats, exactly like the app (no rational arithmetic here).

const pos = (n) => Number.isFinite(n) && n > 0;

// ---- units.ts ----
export const MM_PER_INCH = 25.4;

/** "7 1/2", "7½", "7.5", "7,5", "1/2" -> number; anything else -> null. */
export function parseNumber(text) {
  const VULGAR = { '¼': 0.25, '½': 0.5, '¾': 0.75, '⅛': 0.125, '⅜': 0.375, '⅝': 0.625, '⅞': 0.875 };
  let s = text.trim().replace(',', '.').replace(/[″"”]/g, '').trim();
  if (s === '') return null;
  let extra = 0;
  const last = s.slice(-1);
  const v = VULGAR[last];
  if (v !== undefined) {
    extra = v;
    s = s.slice(0, -1).trim();
    if (s === '') return extra;
  }
  const frac = /^(?:(\d+)\s+)?(\d+)\/(\d+)$/.exec(s);
  if (frac) {
    const den = Number(frac[3]);
    if (den === 0) return null;
    return Number(frac[1] ?? 0) + Number(frac[2]) / den + extra;
  }
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  return Number(s) + extra;
}

/** Display value (cm or inches) -> integer mm. units: 'metric' | 'imperial' */
export function displayToMm(value, units) {
  return Math.round(units === 'metric' ? value * 10 : value * MM_PER_INCH);
}

export function parseLengthToMm(text, units) {
  const v = parseNumber(text);
  return v === null ? null : displayToMm(v, units);
}

/** NOT rounded to whole mm (4 in stays 101.6 mm). */
export function parseLengthExactMm(text, units) {
  const v = parseNumber(text);
  return v === null ? null : units === 'metric' ? v * 10 : v * MM_PER_INCH;
}

export function parsePositiveNumber(text) {
  const v = parseNumber(text);
  return v !== null && v > 0 ? v : null;
}

/** Gauge per 10 cm (metric) or per 4 in (imperial) -> per 100 mm. */
export function gaugeToPer100mm(value, units) {
  return units === 'metric' ? value : (value * 100) / (4 * MM_PER_INCH);
}

export function per100mmToGauge(per100, units) {
  return units === 'metric' ? per100 : (per100 * 4 * MM_PER_INCH) / 100;
}

// ---- toolsCalc.ts ----
export function per100mm(count, lengthMm) {
  if (!pos(count) || !pos(lengthMm)) return null;
  return (count * 100) / lengthMm;
}

/** Restitch: pattern count at gaugeFrom -> count at the knitter's gaugeTo (same unit). */
export function rescaleCount(count, gaugeFrom, gaugeTo) {
  if (!pos(count) || !pos(gaugeFrom) || !pos(gaugeTo)) return null;
  const exact = (count * gaugeTo) / gaugeFrom;
  return { exact, rounded: Math.round(exact) };
}

/** `total` split into `parts` whole numbers differing by at most 1 (Bresenham). */
export function spread(total, parts) {
  const out = [];
  for (let i = 0; i < parts; i++) out.push(Math.floor(((i + 1) * total) / parts) - Math.floor((i * total) / parts));
  return out;
}

const gcd = (a, b) => (b === 0 ? a : gcd(b, a % b));

/** Even inc/dec from `from` to `to` stitches across one row. Returns Distribution or { error }. */
export function evenDistribution(from, to) {
  if (!Number.isInteger(from) || !Number.isInteger(to) || from <= 0 || to <= 0) return { error: 'invalid' };
  if (from === to) return { kind: 'none', from, to, changes: 0, segments: [], cycle: [], repeats: 0 };
  const inc = to > from;
  const k = Math.abs(to - from);
  if (inc && k > from) return { error: 'tooManyInc' };
  if (!inc && 2 * k > from) return { error: 'tooManyDec' };
  const plain = inc ? from : from - 2 * k;
  const segments = spread(plain, k);
  const repeats = gcd(plain, k);
  const cycle = segments.slice(0, k / repeats);
  return { kind: inc ? 'inc' : 'dec', from, to, changes: k, segments, cycle, repeats };
}

export function yarnGrams(swatchGrams, swatchWidthMm, swatchHeightMm, areaMm2) {
  if (!pos(swatchGrams) || !pos(swatchWidthMm) || !pos(swatchHeightMm) || !pos(areaMm2)) return null;
  return (swatchGrams * areaMm2) / (swatchWidthMm * swatchHeightMm);
}

export function yarnMetres(grams, metresPer100g) {
  if (!pos(grams) || !pos(metresPer100g)) return null;
  return (grams * metresPer100g) / 100;
}

export function withReserve(grams, pct) {
  return grams * (1 + pct / 100);
}

const METRES_PER_YARD = 0.9144;

/** metres (metric) or yards (imperial) for `grams`, given per-100 g label value. */
export function yarnLength(grams, per100g, units) {
  if (!pos(grams) || !pos(per100g)) return null;
  if (units === 'metric') return yarnMetres(grams, per100g);
  const metres = yarnMetres(grams, per100g * METRES_PER_YARD);
  return metres === null ? null : metres / METRES_PER_YARD;
}

// ---- toolsScreen.ts ----
/** Typed count + typed length -> number shown "per 10 cm / per 4 in". */
export function swatchGaugeShown(countText, lengthText, units) {
  const n = parsePositiveNumber(countText);
  const mm = parseLengthExactMm(lengthText, units);
  if (n === null || !mm) return null;
  const per = per100mm(n, mm);
  return per === null ? null : per100mmToGauge(per, units);
}

export function yarnNeedGrams(gramsText, swW, swH, aW, aH, units) {
  const g = parsePositiveNumber(gramsText);
  const sw = parseLengthExactMm(swW, units);
  const sh = parseLengthExactMm(swH, units);
  const aw = parseLengthExactMm(aW, units);
  const ah = parseLengthExactMm(aH, units);
  if (g === null || !sw || !sh || !aw || !ah) return null;
  return yarnGrams(g, sw, sh, aw * ah);
}

// ---- screen composition (apps/mobile/app/(tabs)/tools.tsx) ----
export const YARN_RESERVE_PCT = 10;

/** toolsFormat.num without the locale separator: round to `digits` decimals (value shown by the app). */
export function roundShown(v, digits = 1) {
  const f = 10 ** digits;
  return Math.round(v * f) / f;
}

/** Restitch screen: three typed fields -> { rounded, exact, direction } or null. */
export function rescaleScreen(countText, fromText, toText) {
  const c = parsePositiveNumber(countText);
  const a = parsePositiveNumber(fromText);
  const b = parsePositiveNumber(toText);
  const r = c !== null && a !== null && b !== null ? rescaleCount(c, a, b) : null;
  if (!r) return null;
  return { rounded: r.rounded, exact: r.exact, showExact: Math.abs(r.exact - r.rounded) > 0.05, direction: b > a ? 'less' : b < a ? 'more' : 'same' };
}

/** Even screen: two typed fields -> evenDistribution result, or { error: 'invalid' }; null while a field is empty. */
export function evenScreen(fromText, toText) {
  if (fromText.trim() === '' || toText.trim() === '') return null;
  const a = parseNumber(fromText);
  const b = parseNumber(toText);
  // веб: числа вне разумного предела не считаем (иначе spread() выделяет массив в миллионы элементов на каждый ввод)
  if (a !== null && b !== null && (!Number.isSafeInteger(a) || !Number.isSafeInteger(b) || a > 10000 || b > 10000)) return { error: 'invalid' };
  return a !== null && b !== null ? evenDistribution(a, b) : { error: 'invalid' };
}

/** Yarn screen: need (g), +10 % reserve (g), length (m or yd; null when label length empty/invalid). */
export function yarnScreen(gramsText, swW, swH, aW, aH, metresText, units) {
  const need = yarnNeedGrams(gramsText, swW, swH, aW, aH, units);
  if (need === null) return null;
  const reserve = withReserve(need, YARN_RESERVE_PCT);
  const m = parsePositiveNumber(metresText);
  const length = m !== null ? yarnLength(reserve, m, units) : null;
  return { need, reserve, length };
}
