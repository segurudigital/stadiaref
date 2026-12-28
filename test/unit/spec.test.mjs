// docs/spec/stadia-address-core.md must describe the core as built: its
// example table, word lists and limits are checked against src/core.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { validate, classify, parse, MAX_LENGTH, SURFACES, RECORD_TYPES, RESERVED_PREFIXES } from '../../src/core/index.js';
import { BLOCK_TYPES, ELEMENT_NOUNS } from '../../src/core/profiles/titan.js';

const ROOT = path.resolve(import.meta.dirname, '../..');
const SPEC = fs.readFileSync(path.join(ROOT, 'docs/spec/stadia-address-core.md'), 'utf8');

function section(heading) {
  const start = SPEC.indexOf(heading);
  assert.ok(start !== -1, heading);
  const next = SPEC.indexOf('\n## ', start + heading.length);
  return SPEC.slice(start, next === -1 ? undefined : next);
}

const codes = (line) => [...line.matchAll(/`([^`]+)`/g)].map((m) => m[1]);

test('every row of the examples table matches the core', () => {
  const rows = section('## 10. Examples').split('\n').filter((l) => /^\| `/.test(l));
  assert.ok(rows.length >= 15, 'the table has rows');
  for (const row of rows) {
    const [address, core, generic, app, titan] = row.split('|').slice(1, -1).map((c) => c.trim().replace(/`/g, ''));
    const v = (profile) => (validate(address, { profile }).valid ? 'valid' : 'invalid');
    assert.equal(v('generic'), core, address + ': core rules');
    assert.equal(v('generic'), generic, address + ': generic');
    assert.equal(v('app'), app, address + ': app');
    assert.equal(classify(address, { profile: 'titan' }), titan, address + ': titan');
  }
});

test('the titan word lists and the app surfaces are the ones in the core', () => {
  const titan = section('### 8.3 `titan`');
  const line = (label) => codes(titan.split('\n').find((l) => l.startsWith('- **' + label)));
  assert.deepEqual(line('Block types').sort(), Object.keys(BLOCK_TYPES).sort());
  assert.deepEqual(line('Element nouns').sort(), Object.keys(ELEMENT_NOUNS).sort());
  const app = section('### 8.2 `app`');
  const surfaces = app.split('\n').find((l) => l.trim().startsWith('`app`, `pwa`'));
  assert.deepEqual(codes(surfaces), SURFACES);
});

test('the record types and reserved prefixes are the ones in the core', () => {
  const record = section('### 8.4 `record`');
  const line = (label) => codes(record.split('\n').find((l) => l.startsWith('- **' + label)));
  assert.deepEqual(line('Types'), RECORD_TYPES);
  assert.deepEqual(line('Reserved prefixes'), RESERVED_PREFIXES);
  assert.deepEqual(Object.keys(parse('m4c-job-1042', { profile: 'record' }).parts), ['tenant', 'type', 'number']);
  assert.deepEqual(Object.keys(parse('rh-fb-260909-k3m7q', { profile: 'record' }).parts), ['tenant', 'type', 'number']);
  assert.deepEqual(parse('sds-g-04', { profile: 'rule' }).parts, { id: 'g-04' });
});

test('the length limit and the parse shapes', () => {
  assert.ok(SPEC.includes('no more than **160 characters**'));
  assert.equal(MAX_LENGTH, 160);
  assert.deepEqual(Object.keys(parse('home-hero-heading-01-01-primary', { profile: 'titan' }).parts), ['tier', 'prefix', 'element', 'number', 'instance', 'role']);
  assert.deepEqual(Object.keys(parse('home-hero-card-01', { profile: 'titan' }).parts), ['tier', 'prefix', 'blockType', 'number']);
  assert.deepEqual(Object.keys(parse('home-hero', { profile: 'titan' }).parts), ['tier', 'segments']);
  assert.deepEqual(Object.keys(parse('ops-app-jobs', { profile: 'app' }).parts), ['product', 'surface', 'path']);
  assert.deepEqual(Object.keys(parse('home-hero', { profile: 'generic' }).parts), ['segments']);
  assert.equal(parse('Home', { profile: 'generic' }).parts, null);
});

test('the core rules grammar accepts and rejects what the core does', () => {
  const grammar = /^[a-z0-9]+(-[a-z0-9]+)*$/;
  for (const a of ['a', 'home', 'home-hero-01', '2024', 'x'.repeat(160), 'Home', 'home_hero', 'home--hero', '-a', 'a-', '', 'é', 'a.b', 'x'.repeat(161)]) {
    assert.equal(validate(a).valid, grammar.test(a) && a.length <= 160, JSON.stringify(a));
  }
});

test('the version in the header is the newest row of the version table', () => {
  const header = SPEC.match(/^\*\*Version ([\d.]+)\*\*/m)[1];
  const newest = section('## 11. Versioning').match(/^\| (\d+\.\d+) \|/m)[1];
  assert.equal(header, newest);
});

test('the core regular expression is the core grammar', () => {
  const source = section('## 3. The core rules').match(/^\^.+\$$/m)[0];
  const re = new RegExp(source);
  for (const a of ['a', 'home-hero-01', '2024', 'Home', 'home_hero', 'home--hero', '-a', 'a-', '', 'é', 'a.b', 'a\n']) {
    assert.equal(re.test(a), validate(a).valid, JSON.stringify(a));
  }
});

test('the titan regular expressions give the tiers the core gives', () => {
  const titan = section('### 8.3 `titan`');
  const rules = [...titan.matchAll(/^(element|block|section) +(\^.+\$)$/gm)].map(([, tier, source]) => [
    tier,
    new RegExp(source.replace('ELEMENTS', Object.keys(ELEMENT_NOUNS).join('|')).replace('BLOCKS', Object.keys(BLOCK_TYPES).join('|'))),
  ]);
  assert.equal(rules.length, 5);
  const tierOf = (a) => (rules.find(([, re]) => re.test(a)) || ['unclassified'])[0];

  // Every address of one to seven segments from words that matter to the rules.
  const words = ['hom', 'heading', 'item', 'loop', '01', '1', 'h1'];
  let level = [''];
  let checked = 0;
  const seen = new Set();
  for (let n = 1; n <= 7; n++) {
    level = level.flatMap((head) => words.map((w) => (head ? head + '-' + w : w)));
    for (const a of level) {
      const want = classify(a, { profile: 'titan' });
      if (tierOf(a) !== want) assert.fail(`${a}: spec says ${tierOf(a)}, core says ${want}`);
      seen.add(want);
      checked++;
    }
  }
  assert.ok(checked > 900000);
  assert.deepEqual([...seen].sort(), ['block', 'element', 'section', 'unclassified']);

  for (const a of ['hom-builds-link-01-01-feature-image', 'hom-hero-cta-01-01-learn-more', 'plan-def-110-hero-image-01-02-feature-image', 'hom-hero-cta-01-01-learn-02', 'hom-builds-link-01-01-item-02']) {
    assert.equal(tierOf(a), classify(a, { profile: 'titan' }), a);
  }
});
