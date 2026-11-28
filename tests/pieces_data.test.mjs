// Data checks for the "Patterns / pieces" section: names in 9 languages, measurement keys exist in the app strings, image files exist.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => JSON.parse(fs.readFileSync(path.join(root, p), 'utf8'));
const { pieces } = read('src/data/pieces.json');
const app = read('src/i18n/pieces.app.json');
const LANGS = ['en', 'ru', 'uk', 'de', 'es', 'fr', 'it', 'pl', 'pt'];
const locales = fs.readFileSync(path.join(root, 'src/i18n/locales.ts'), 'utf8');

test('ENABLED locales of the site = the 9 languages checked here', () => {
  const m = locales.match(/ENABLED[^=]*=\s*\[([^\]]*)\]/);
  const enabled = [...m[1].matchAll(/'([a-z]{2})'/g)].map((x) => x[1]);
  assert.deepEqual([...enabled].sort(), [...LANGS].sort());
});

test('11 pieces, unique ids / slugs / order', () => {
  assert.equal(pieces.length, 11);
  for (const f of ['id', 'slug', 'order']) assert.equal(new Set(pieces.map((p) => p[f])).size, pieces.length, f);
  for (const p of pieces) assert.match(p.slug, /^[a-z0-9]+(-[a-z0-9]+)*$/, p.slug);
});

test('every piece has a non-empty name in all 9 languages, equal to the app string', () => {
  for (const p of pieces) {
    for (const l of LANGS) {
      assert.ok(p.name[l]?.trim(), `${p.id} name ${l}`);
      assert.equal(p.name[l], app[l][p.nameKey], `${p.id} name ${l} must be the app's own string`);
    }
  }
});

test('blurb has all 9 language slots (empty until the text step)', () => {
  for (const p of pieces) for (const l of LANGS) assert.equal(typeof p.blurb[l], 'string', `${p.id} blurb ${l}`);
});

test('measurement / gauge keys exist in the app strings of all 9 languages', () => {
  for (const l of LANGS) assert.ok(app[l], `app strings ${l}`);
  for (const p of pieces) {
    assert.ok(p.measurements.length > 0, `${p.id} has measurements`);
    for (const k of [p.nameKey, ...p.measurements, ...p.optionalMeasurements, ...p.gaugeKeys]) {
      for (const l of LANGS) assert.ok(app[l][k]?.trim(), `${p.id}: key ${k} missing in ${l}`);
    }
  }
  for (const k of ['rgMeasures', 'rgMore', 'wzGauge']) for (const l of LANGS) assert.ok(app[l][k]?.trim(), `${k} ${l}`);
});

test('image files exist (photos, thumbnails; schematic when set), width <= 1200', () => {
  for (const p of pieces) {
    assert.ok(p.photos.length > 0, `${p.id} has a photo`);
    for (const ph of p.photos) {
      for (const f of [ph.src, ph.thumb]) assert.ok(fs.existsSync(path.join(root, 'public', f)), `${p.id}: ${f}`);
      assert.ok(ph.width <= 1200 && ph.width > 0 && ph.height > 0, `${p.id} size`);
    }
    assert.ok('schematic' in p, `${p.id} has the optional schematic field`);
    if (p.schematic) {
      assert.ok(fs.existsSync(path.join(root, 'public', p.schematic.src)), `${p.id} schematic file`);
      assert.ok(p.schematic.width > 0 && p.schematic.height > 0);
    }
  }
});

test('every photo is listed in src/data/pieces.sources.md', () => {
  const md = fs.readFileSync(path.join(root, 'src/data/pieces.sources.md'), 'utf8');
  for (const p of pieces) for (const ph of p.photos) assert.ok(md.includes(ph.src), ph.src);
});

import faqData from '../src/data/faq.json' with { type: 'json' };
import ctaData from '../src/i18n/cta.json' with { type: 'json' };
import piecesJson from '../src/data/pieces.json' with { type: 'json' };
test('texts: every piece has a blurb, CTA and FAQ in all 9 languages; no unreplaced placeholders', () => {
  for (const l of ['en', 'ru', 'uk', 'de', 'es', 'fr', 'it', 'pl', 'pt']) {
    assert.ok(ctaData[l]?.length > 20, `cta ${l}`);
    assert.ok(faqData[l]?.length >= 8, `faq ${l}`);
    for (const p of piecesJson.pieces) assert.ok(p.blurb[l]?.trim().length > 40, `blurb ${p.id}/${l}`);
    assert.ok(!JSON.stringify(faqData[l]).includes('SUPPORT_EMAIL'), `placeholder left in faq ${l}`);
  }
});
