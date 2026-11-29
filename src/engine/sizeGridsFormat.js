// Wording of the size grids, ported 1:1 from apps/mobile/src/lib/sizeGridsFormat.ts of the app (metric units only).
// Numbers come untouched from src/data/sizeGrids.data.ts; the allowance / foundation-garment adjustments are ONLY printed as notes, never applied.
export const GRID_GROUPS = ['women', 'men', 'children'];
export const MEASURES = ['chest', 'waist', 'hip', 'height'];

const GROUP_KEY = { women: 'sgGroupWomen', men: 'sgGroupMen', children: 'sgGroupChildren' };
const FIGURE_KEY = { Misses: 'sgFigMisses', Women: 'sgFigWomen', JrPetite: 'sgFigJrPetite' };
const COL_KEY = { chest: 'sgColChest', waist: 'sgColWaist', hip: 'sgColHip', height: 'sgColHeight' };

export function makeGridFormat(dict, locale, extra) {
  const sep = locale === 'en' ? '.' : ',';
  const fill = (s, p) => Object.entries(p ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), s);
  const th = (key, p) => fill(dict[key] ?? key, p);
  // mm -> cm with up to one decimal, separator by language (app: cmText)
  const cm = (mm) => String(Math.round(mm) / 10).replace('.', sep);
  const unit = th('unitCm');
  const f = (mm) => (mm === undefined ? '—' : cm(mm));
  const fs = (mm) => (mm === undefined ? '—' : `${mm < 0 ? '−' : '+'}${cm(Math.abs(mm))}`);

  const systemName = (s) => (s.variant === null ? s.name : th(s.variant === 'boy' ? 'sgVarBoy' : s.variant === 'girl' ? 'sgVarGirl' : 'sgVarChild', { name: s.name }));
  return {
    th, cm,
    groupLabel: (g) => th(GROUP_KEY[g]),
    measureTitle: (m) => th(COL_KEY[m]),
    systemTitle(s) {
      if (s.figure !== null) return th(FIGURE_KEY[s.figure]);
      if (s.part === null) return th('sgSystem', { name: systemName(s) });
      return th('sgSystemPart', { name: systemName(s), part: th(s.part === 'baby' ? 'sgPartBaby' : 'sgPartChild') });
    },
    rangeText(r) {
      if (!r) return '—';
      const a = cm(r.min), b = cm(r.max);
      return a === b ? a : `${a}–${b}`;
    },
    // measures the system has at least one value for (app: measuresOfGroup over [system])
    columns: (s) => MEASURES.filter((m) => s.rows.some((r) => r[m] !== undefined)),
    unitNote: () => extra.unitNote, // site: no settings / unit switch here, unlike the app
    patternNote: (s) => (s.figure === null ? null : th('sgPatternSizes', { std: s.source.name.split(' / ')[0] ?? '' })),
    nudeNote(s) {
      const a = s.nudeAdjust;
      return a ? th('sgNude', { chest: fs(a.chest), waist: fs(a.waist), hip: fs(a.hip), u: unit }) : null;
    },
    allowanceNote(s) {
      const a = s.allowance;
      return a ? fill(s.allowanceBasis === 'underwear' ? extra.allowanceUnder : extra.allowance, { chest: f(a.chest), waist: f(a.waist), hip: f(a.hip), u: unit }) : null;
    },
    sourceLine(s) {
      const name = s.source.name === 'Craft Yarn Council' ? th('sgSourceCyc')
        : s.source.name !== '' ? s.source.name
        : [...new Set(s.links.map((l) => l.url.replace(/^https?:\/\//, '').split('/')[0] ?? ''))].join(', ');
      return th('sgSource', { name });
    },
  };
}

// ---- Hat head circumference (hatInput.ts: HEAD_AGE_SOURCE_MM, headForAge) ----
const AGE_KEY = { newborn: 'wzPresetNewborn', baby: 'wzPresetBaby', toddler: 'wzPresetToddler', child: 'wzPresetChild', teen: 'wzPresetTeen', woman: 'wzPresetWoman', man: 'wzPresetMan' };
// baby..teen: [a, b] = female / male median (P50); woman, man: [a, b] = CYC range (comment of hatInput.ts)
const CYC_AGES = ['woman', 'man'];
// sources of the medians (Expert 29.11): baby, toddler = CDC Growth Charts; child, teen = AnthroKids (CPSC, NIST, 1977); NHANES is not used
const HAT_SOURCE = { baby: 'CDC Growth Charts', toddler: 'CDC Growth Charts', child: 'AnthroKids (CPSC, NIST, 1977)', teen: 'AnthroKids (CPSC, NIST, 1977)' };

export function hatRows(fmt, hat, extra) {
  const { th } = fmt;
  const cm = fmt.cm;
  return hat.order.map((age) => {
    const src = hat.sourceMm[age];
    const label = th(AGE_KEY[age]);
    if (!src) return { age, label, data: '—', preset: th('wzPresetNewbornNote'), kind: null, source: null };
    const cyc = CYC_AGES.includes(age);
    return {
      age, label,
      data: cyc ? `${cm(src[0])}–${cm(src[1])}` : `${cm(src[0])} / ${cm(src[1])}`,
      preset: cm(Math.round((src[0] + src[1]) / 2)), // headForAge()
      kind: cyc ? extra.hatKindCyc : extra.hatKindP50,
      source: th('sgSource', { name: cyc ? th('sgSourceCyc') : HAT_SOURCE[age] }),
    };
  });
}
