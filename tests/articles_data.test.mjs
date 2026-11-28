import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = 'public/articles';
const idx = JSON.parse(fs.readFileSync(path.join(ROOT, 'index.json'), 'utf8'));
const RULE = /^[a-z0-9][a-z0-9-]{0,63}$/;

test('index.json keeps v = 1 (published app versions reject anything else)', () => assert.equal(idx.v, 1));

test('every article: valid id, folder, language files, titles', () => {
  for (const a of idx.articles) {
    assert.match(a.id, RULE);
    for (const l of a.langs) {
      assert.ok(fs.existsSync(path.join(ROOT, a.id, `${l}.md`)), `${a.id}/${l}.md missing`);
      assert.ok(a.title?.[l], `${a.id}: no title for ${l}`);
    }
    if (a.cover) assert.ok(fs.existsSync(path.join(ROOT, a.cover)), `cover ${a.cover} missing`);
  }
});
