/* Gauge calculator: same rule as packages/engine mmToStitches (exact fractions, one rounding, half to even).
   Test "page = engine": packages/engine/test/siteCalc.test.ts */
(function (root, factory) {
  var m = factory();
  if (typeof module === 'object' && module.exports) module.exports = m; else root.KMCalc = m;
})(this, function () {
  function parseDec(s) { // "22", "22,5", "22.50" -> exact fraction; anything else -> null
    s = String(s == null ? '' : s).trim().replace(',', '.');
    if (!/^\d{1,6}(\.\d{1,3})?$/.test(s)) return null;
    var p = s.split('.'), frac = p[1] || '';
    return { n: BigInt(p[0] + frac), d: BigInt(10) ** BigInt(frac.length) };
  }
  function mul(a, b) { return { n: a.n * b.n, d: a.d * b.d }; }
  function div(a, b) { return { n: a.n * b.d, d: a.d * b.n }; }
  function lt(a, b) { return a.n * b.d < b.n * a.d; }
  function roundHalfEven(r) {
    var q = r.n / r.d, rem = r.n % r.d, twice = rem * BigInt(2);
    if (twice > r.d || (twice === r.d && q % BigInt(2) === BigInt(1))) q += BigInt(1);
    return Number(q);
  }
  /** mm -> count by gauge "stitches per perMm", like engine mmToStitches. */
  function mmToCount(mm, stitches, perMm) { return roundHalfEven(div(mul(mm, stitches), perMm)); }
  var F = function (n, d) { return { n: BigInt(n), d: BigInt(d) }; };
  // gauge limits as in engine gauge/start.ts: 3..40 stitches per 4 in = x125/127 per 100 mm; rows: 2.95..100
  var MM100 = F(100, 1), LIM_S = [F(375, 127), F(5000, 127)], LIM_R = [F(375, 127), F(100, 1)], LIM_MM = [F(10, 1), F(3000, 1)];
  /** unit: 'cm' (gauge per 10 cm) or 'in' (gauge per 4 inches; sizes in inches).
      Returns {stitches, rows} or {error: 'gauge'|'size'}. */
  function calc(unit, stS, stR, width, length) {
    var gs = parseDec(stS), gr = parseDec(stR), w = parseDec(width), l = parseDec(length);
    if (!gs || !gr || !w || !l) return { error: 'empty' };
    var inch = unit === 'in';
    // gauge per 100 mm: cm -> as entered; in -> count * 500 / (4 * 127) (engine gaugeFromInches)
    var k = inch ? F(500, 508) : F(1, 1);
    gs = mul(gs, k); gr = mul(gr, k);
    if (lt(gs, LIM_S[0]) || lt(LIM_S[1], gs) || lt(gr, LIM_R[0]) || lt(LIM_R[1], gr)) return { error: 'gauge' };
    var mmK = inch ? F(254, 10) : F(10, 1); // inch -> mm, cm -> mm
    // the app keeps lengths in whole mm (inchesToMm: one half-even rounding), so do the same
    w = F(roundHalfEven(mul(w, mmK)), 1); l = F(roundHalfEven(mul(l, mmK)), 1);
    if (lt(w, LIM_MM[0]) || lt(LIM_MM[1], w) || lt(l, LIM_MM[0]) || lt(LIM_MM[1], l)) return { error: 'size' };
    var st = mmToCount(w, gs, MM100), rw = mmToCount(l, gr, MM100);
    if (st < 1 || rw < 1) return { error: 'size' };
    return { stitches: st, rows: rw };
  }
  return { parseDec: parseDec, mmToCount: mmToCount, calc: calc };
});
