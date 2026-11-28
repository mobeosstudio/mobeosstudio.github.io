// Port of packages/engine @ b2d5bdce. Source: src/gauge/index.ts (mmToStitches, mmToRows, gaugeFromInches),
// src/gauge/start.ts (GAUGE_ABS_MIN / GAUGE_ABS_MAX: 3..40 stitches per 4 in, K4 = 125/127 per 100 mm)
import { div, mul, rational, roundRational, toRational } from './rational.js';
import { parseInches } from './units.js';

/** gauge = { stitches, perMm }: `stitches` per `perMm` mm. mm -> count, exact, one halfEven rounding. */
export function mmToStitches(mm, gauge) {
  const len = toRational(mm);
  const st = toRational(gauge.stitches);
  const per = toRational(gauge.perMm);
  if (st.n <= 0) throw new Error('mmToStitches: stitches must be > 0');
  if (per.n <= 0) throw new Error('mmToStitches: perMm must be > 0');
  return roundRational(mul(len, div(st, per)), 'halfEven');
}

export const mmToRows = mmToStitches;

/** "N per perInches inches" -> per 100 mm, exact Rational = N*500/(inches*127) */
export function gaugeFromInches(count, perInches = 4) {
  const n = toRational(count);
  const inch = typeof perInches === 'string' ? parseInches(perInches) : toRational(perInches);
  if (n.n <= 0) throw new Error('gaugeFromInches: count must be > 0');
  if (inch.n <= 0) throw new Error('gaugeFromInches: perInches must be > 0');
  return div(mul(n, { n: 500, d: 1 }), mul(inch, { n: 127, d: 1 }));
}

const K4 = div(rational(125), rational(127));
export const GAUGE_ABS_MIN = mul(rational(3), K4);
export const GAUGE_ABS_MAX = mul(rational(40), K4);
