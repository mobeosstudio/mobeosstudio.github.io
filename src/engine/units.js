// Port of packages/engine @ b2d5bdce. Source: src/units/index.ts (parseInches, inchesToMm, mmToInches, roundHalfEven)
import { div, mul, parseMixedNumber, rational, roundRational } from './rational.js';

export function roundHalfEven(numerator, denominator) {
  if (!Number.isSafeInteger(numerator) || !Number.isSafeInteger(denominator)) {
    throw new Error('roundHalfEven: arguments must be safe integers');
  }
  if (!(denominator > 0)) throw new Error('roundHalfEven: denominator must be > 0');
  return roundRational(rational(numerator, denominator), 'halfEven');
}

const INCH_SUFFIX_RE = /\s*(?:"|″|in)$/i;

export function parseInches(s) {
  if (typeof s !== 'string') throw new Error('parseInches: not a string');
  return parseMixedNumber(s.trim().replace(INCH_SUFFIX_RE, ''));
}

/** inches (Rational or string) -> whole mm, one half-even rounding */
export function inchesToMm(x) {
  const r = typeof x === 'string' ? parseInches(x) : x;
  if (r.n < 0) throw new Error('inchesToMm: negative not allowed');
  return roundRational(mul(r, { n: 127, d: 5 }), 'halfEven');
}

export function mmToInches(mm) {
  if (!Number.isSafeInteger(mm)) throw new Error('mmToInches: mm must be a safe integer');
  return div(rational(mm), { n: 127, d: 5 });
}
