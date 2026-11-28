// Port of packages/engine (knit_app monorepo) @ b2d5bdce. Dependency-free ESM, no TS. Parity: tests/engine_parity.test.mjs
// Source: packages/engine/src/rational/index.ts (rational, add, mul, div, roundRational, parseDecimal, toRational, parseMixedNumber)
const MAX = BigInt(Number.MAX_SAFE_INTEGER);

function gcd(a, b) {
  a = a < 0n ? -a : a;
  b = b < 0n ? -b : b;
  while (b !== 0n) [a, b] = [b, a % b];
  return a;
}

function fromBig(n, d) {
  if (d === 0n) throw new Error('Rational: zero denominator');
  if (d < 0n) { n = -n; d = -d; }
  const g = gcd(n, d) || 1n;
  n /= g;
  d /= g;
  if (n > MAX || n < -MAX || d > MAX) throw new Error('Rational: value exceeds Number.MAX_SAFE_INTEGER');
  return { n: Number(n), d: Number(d) };
}

export function rational(n, d = 1) {
  if (!Number.isSafeInteger(n) || !Number.isSafeInteger(d)) {
    throw new Error('rational: arguments must be safe integers');
  }
  return fromBig(BigInt(n), BigInt(d));
}

function big(r) {
  if (!Number.isSafeInteger(r.n) || !Number.isSafeInteger(r.d) || r.d <= 0) {
    throw new Error('Rational: invalid value');
  }
  return [BigInt(r.n), BigInt(r.d)];
}

export function add(a, b) {
  const [an, ad] = big(a); const [bn, bd] = big(b);
  return fromBig(an * bd + bn * ad, ad * bd);
}
export function mul(a, b) {
  const [an, ad] = big(a); const [bn, bd] = big(b);
  return fromBig(an * bn, ad * bd);
}
export function div(a, b) {
  const [an, ad] = big(a); const [bn, bd] = big(b);
  if (bn === 0n) throw new Error('div: division by zero');
  return fromBig(an * bd, ad * bn);
}

function floorDiv(n, d) {
  const q = n / d;
  return n % d !== 0n && n < 0n ? q - 1n : q;
}

/** mode: 'halfEven' | 'up' | 'down' */
export function roundRational(r, mode) {
  const [n, d] = big(r);
  const f = floorDiv(n, d);
  const rem = n - f * d;
  let res;
  if (rem === 0n) res = f;
  else if (mode === 'down') res = f;
  else if (mode === 'up') res = f + 1n;
  else if (mode === 'halfEven') {
    const twice = 2n * rem;
    if (twice < d) res = f;
    else if (twice > d) res = f + 1n;
    else res = f % 2n === 0n ? f : f + 1n;
  } else throw new Error(`roundRational: unknown mode ${String(mode)}`);
  if (res > MAX || res < -MAX) throw new Error('roundRational: result exceeds safe integer range');
  return Number(res);
}

const DEC_RE = /^(-?)(\d+)(?:[.,](\d+))?$/;

export function parseDecimal(s, opts = {}) {
  if (typeof s !== 'string') throw new Error('parseDecimal: not a string');
  if (/\d[eE][+-]?\d/.test(s)) throw new Error(`parseDecimal: exponent notation not supported "${s}"`);
  const m = DEC_RE.exec(s.trim());
  if (!m) throw new Error(`parseDecimal: invalid number "${s}"`);
  const [, sign, int, frac = ''] = m;
  if (sign && !opts.allowNegative) throw new Error(`parseDecimal: negative not allowed "${s}"`);
  const digits = BigInt(int + frac);
  return fromBig(sign ? -digits : digits, 10n ** BigInt(frac.length));
}

/** number | string | Rational -> Rational */
export function toRational(x, opts = {}) {
  if (typeof x === 'string') return parseDecimal(x, opts);
  if (typeof x === 'number') {
    if (Number.isSafeInteger(x)) {
      if (x < 0 && !opts.allowNegative) throw new Error(`toRational: negative not allowed ${x}`);
      return rational(x);
    }
    if (!Number.isFinite(x)) throw new Error('toRational: not finite');
    return parseDecimal(String(x), opts);
  }
  const [n, d] = big(x);
  return fromBig(n, d);
}

const FRAC_RE = /^(\d+)\/(\d+)$/;
const MIXED_RE = /^(\d+)[  ]+(\d+)\/(\d+)$/;
export const FRACTION_SYMBOLS = {
  '¼': [1, 4], '½': [1, 2], '¾': [3, 4], '⅛': [1, 8], '⅜': [3, 8], '⅝': [5, 8], '⅞': [7, 8],
};
const SYMBOL_RE = /^(?:(\d+)[  ]*)?([¼½¾⅛⅜⅝⅞])$/;

export function parseMixedNumber(s) {
  if (typeof s !== 'string') throw new Error('parseMixedNumber: not a string');
  const t = s.trim();
  const frac = (num, den) => {
    if (BigInt(den) === 0n) throw new Error(`parseMixedNumber: zero denominator "${s}"`);
    return fromBig(BigInt(num), BigInt(den));
  };
  let m = FRAC_RE.exec(t);
  if (m) return frac(m[1], m[2]);
  m = MIXED_RE.exec(t);
  if (m) {
    const [, whole, num, den] = m;
    if (BigInt(den) === 0n) throw new Error(`parseMixedNumber: zero denominator "${s}"`);
    if (BigInt(num) >= BigInt(den)) throw new Error(`parseMixedNumber: improper fraction in mixed number "${s}"`);
    return add(fromBig(BigInt(whole), 1n), frac(num, den));
  }
  m = SYMBOL_RE.exec(t);
  if (m) {
    const [num, den] = FRACTION_SYMBOLS[m[2]];
    const f = rational(num, den);
    return m[1] === undefined ? f : add(fromBig(BigInt(m[1]), 1n), f);
  }
  return parseDecimal(t);
}
