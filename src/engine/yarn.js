// Port of packages/engine @ b2d5bdce. Source: src/yarn/index.ts (estimateYarn)
// Input: { garmentAreaMm2, swatch:{widthMm,heightMm,grams}, yarn:{metersPerSkein,gramsPerSkein}, reservePercent }
import { add, div, mul, rational, roundRational, toRational } from './rational.js';

function positive(name, r) {
  if (r.n <= 0) throw new Error(`estimateYarn: ${name} must be > 0`);
  return r;
}

export function estimateYarn(inp) {
  const area = toRational(inp.garmentAreaMm2);
  if (area.n < 0) throw new Error('estimateYarn: area must be >= 0');
  const sw = positive('swatch.widthMm', toRational(inp.swatch.widthMm));
  const sh = positive('swatch.heightMm', toRational(inp.swatch.heightMm));
  const sg = positive('swatch.grams', toRational(inp.swatch.grams));
  const mps = positive('metersPerSkein', toRational(inp.yarn.metersPerSkein));
  const gps = positive('gramsPerSkein', toRational(inp.yarn.gramsPerSkein));
  const reserve = toRational(inp.reservePercent);
  if (reserve.n < 0) throw new Error('estimateYarn: reservePercent must be >= 0');
  const factor = add(rational(1), div(reserve, rational(100)));
  const gramsExact = mul(mul(div(area, mul(sw, sh)), sg), factor);
  const grams = roundRational(gramsExact, 'up');
  const meters = roundRational(div(mul(gramsExact, mps), gps), 'up');
  const skeins = roundRational(div(gramsExact, gps), 'up');
  return { grams, meters, skeins };
}
