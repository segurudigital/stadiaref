// stadiaref/core: the core rules, the built-in profiles, the registry,
// and a third-party profile registered through the public API.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { validate, classify, parse, registerProfile, profiles, RECORD_TYPES, RESERVED_PREFIXES } from '../../src/core/index.js';
import { classifyTitan, titan } from '../../src/core/profiles/titan.js';

const ROOT = path.resolve(import.meta.dirname, '../..');
const fixtures = JSON.parse(fs.readFileSync(path.join(ROOT, 'test/fixtures/v5-data-ref/expected-2.5.0.json'), 'utf8'));
const fixtureNames = Object.keys(fixtures).filter((k) => !k.startsWith('_'));

describe('core rules', () => {
  test('valid addresses', () => {
    for (const a of ['home', 'home-hero', 'a1-b2-c3', 'x'.repeat(160), '0-1']) {
      assert.deepEqual(validate(a), { valid: true, problems: [] }, a);
    }
  });

  test('each rule reports a problem', () => {
    const cases = {
      'Home': ['uppercase letters'],
      'home_hero': ['underscore'],
      'home hero': ['spaces'],
      'home.hero': ['characters other than a-z, 0-9 and hyphens'],
      '-home': ['starts with a hyphen'],
      'home-': ['ends with a hyphen'],
      'home--hero': ['two hyphens in a row'],
      ['x'.repeat(161)]: ['longer than 160 characters'],
      '': ['empty'],
    };
    for (const [a, problems] of Object.entries(cases)) {
      assert.deepEqual(validate(a), { valid: false, problems }, JSON.stringify(a));
    }
    assert.deepEqual(validate(null), { valid: false, problems: ['not a string'] });
    assert.deepEqual(validate(42), { valid: false, problems: ['not a string'] });
  });

  test('several problems at once', () => {
    assert.deepEqual(validate('-Home_x--y-'), { valid: false, problems: ['uppercase letters', 'underscore', 'starts with a hyphen', 'ends with a hyphen', 'two hyphens in a row'] });
  });

  test('the docs example', () => {
    assert.deepEqual(validate('Home_Hero'), { valid: false, problems: ['uppercase letters', 'underscore'] });
  });

  test('every profile inherits them', () => {
    for (const profile of ['generic', 'app', 'titan', 'record', 'rule']) {
      assert.equal(validate('ops-app-Jobs', { profile }).valid, false, profile);
      assert.equal(classify('ops-app-Jobs', { profile, context: { depth: 0, hasAddressedChildren: false } }), 'unclassified', profile);
    }
  });
});

describe('generic profile', () => {
  test('is the default', () => {
    assert.equal(classify('home-hero', { context: { depth: 0, hasAddressedChildren: false } }), 'section');
    assert.equal(parse('home-hero').profile, 'generic');
  });

  test('tier from nesting', () => {
    const c = (depth, hasAddressedChildren) => classify('home-anything', { context: { depth, hasAddressedChildren } });
    assert.equal(c(0, false), 'section');
    assert.equal(c(0, true), 'section');
    assert.equal(c(1, true), 'block');
    assert.equal(c(3, true), 'block');
    assert.equal(c(1, false), 'element');
    assert.equal(c(2, false), 'element');
  });

  test('no context: unclassified', () => {
    assert.equal(classify('home-hero'), 'unclassified');
    assert.equal(classify('home-hero', { profile: 'generic' }), 'unclassified');
    assert.equal(classify('home-hero', { context: {} }), 'unclassified');
  });

  test('any address that passes the core rules is valid', () => {
    assert.deepEqual(validate('anything-goes-123', { profile: 'generic' }), { valid: true, problems: [] });
  });

  test('parse', () => {
    assert.deepEqual(parse('home-plans-card-02'), { address: 'home-plans-card-02', profile: 'generic', parts: { segments: ['home', 'plans', 'card', '02'] } });
    assert.deepEqual(parse('Bad'), { address: 'Bad', profile: 'generic', parts: null });
  });
});

describe('app profile', () => {
  const ctx = { depth: 0, hasAddressedChildren: true };

  test('needs a product and a known surface', () => {
    for (const a of ['ops-app-jobs', 'ops-pwa', 'shop-mobile-cart', 'site-wp-admin-users', 'site-wp-frontend-home', 'shop-shopify-admin-orders', 'shop-shopify-storefront-pdp']) {
      assert.deepEqual(validate(a, { profile: 'app' }), { valid: true, problems: [] }, a);
    }
    for (const a of ['home-hero', 'app-jobs', 'ops-wp-jobs', 'ops-shopify-jobs', 'ops']) {
      const r = validate(a, { profile: 'app' });
      assert.equal(r.valid, false, a);
      assert.equal(r.problems.length, 1, a);
    }
  });

  test('tier from nesting for a valid address; unclassified otherwise', () => {
    assert.equal(classify('ops-app-jobs', { profile: 'app', context: ctx }), 'section');
    assert.equal(classify('ops-app-jobs-card-02', { profile: 'app', context: { depth: 1, hasAddressedChildren: true } }), 'block');
    assert.equal(classify('ops-app-jobs-card-02-status', { profile: 'app', context: { depth: 2, hasAddressedChildren: false } }), 'element');
    assert.equal(classify('home-hero', { profile: 'app', context: ctx }), 'unclassified');
    assert.equal(classify('ops-app-jobs', { profile: 'app' }), 'unclassified');
  });

  test('parse splits product, surface and the rest', () => {
    assert.deepEqual(parse('ops-app-jobs-card-02', { profile: 'app' }), {
      address: 'ops-app-jobs-card-02', profile: 'app', parts: { product: 'ops', surface: 'app', path: 'jobs-card-02' },
    });
    assert.deepEqual(parse('site-wp-admin-settings-users', { profile: 'app' }).parts, { product: 'site', surface: 'wp-admin', path: 'settings-users' });
    assert.deepEqual(parse('ops-pwa', { profile: 'app' }).parts, { product: 'ops', surface: 'pwa', path: '' });
    assert.equal(parse('home-hero', { profile: 'app' }).parts, null);
  });
});

describe('titan profile', () => {
  test('the v5 fixtures classify as in 2.5.0', () => {
    for (const name of fixtureNames) {
      for (const [address, tier] of fixtures[name]) {
        assert.equal(classify(address, { profile: 'titan' }), tier, name + ': ' + address);
      }
    }
  });

  test('the raw Titan grammar is exactly the 2.x classifier', () => {
    for (const name of fixtureNames) {
      for (const [address, tier] of fixtures[name]) assert.equal(classifyTitan(address), tier, address);
    }
  });

  test('the docs examples', () => {
    assert.equal(classify('home-hero', { profile: 'titan' }), 'section');
    assert.equal(classify('home-hero-card-01', { profile: 'titan' }), 'block');
    assert.equal(classify('home-hero-heading-01-01-primary', { profile: 'titan' }), 'element');
    assert.equal(classify('about-team-hero', { profile: 'titan' }), 'section');
  });

  test('the list element and the loop and form slot wrappers (core spec 1.1)', () => {
    // Titan's list rule and data-ref spec 5.3 §4.4; the fixture is
    // test/fixtures/v5-data-ref/slots-and-lists.html.
    const html = fs.readFileSync(path.join(ROOT, 'test/fixtures/v5-data-ref/slots-and-lists.html'), 'utf8');
    const got = Object.fromEntries([...html.matchAll(/data-ref="([^"]+)"/g)].map(([, a]) => [a, classify(a, { profile: 'titan' })]));
    assert.deepEqual(got, {
      'home-cards': 'section',
      'home-cards-card-01': 'block',
      'home-cards-heading-01-01-h3': 'element',
      'home-cards-list-01-01-items': 'element',
      'home-cards-card-02': 'block',
      'home-cards-heading-01-02-h3': 'element',
      'home-cards-list-01-02-items': 'element',
      'home-news': 'section',
      'home-news-loop-01': 'block',
      'home-contact': 'section',
      'home-contact-form-01': 'block',
    });
    // The spec's own examples, with a hyphenated page part.
    for (const a of ['nws-list-loop-01', 'nwp-related-loop-01', 'team-v2-contact-form-03']) {
      assert.equal(classify(a, { profile: 'titan' }), 'block', a);
    }
    assert.deepEqual(parse('home-cards-list-01-02-items', { profile: 'titan' }).parts, { tier: 'element', prefix: 'home-cards', element: 'list', number: '01', instance: '02', role: 'items' });
    assert.deepEqual(parse('home-news-loop-01', { profile: 'titan' }).parts, { tier: 'block', prefix: 'home-news', blockType: 'loop', number: '01' });
    // The 2.x classifier is the same grammar, so it learns them too.
    assert.equal(classifyTitan('home-contact-form-01'), 'block');
    assert.equal(classifyTitan('home-cards-list-01-01-items'), 'element');
  });

  test("Titan 3.8's element roles, a closed list (STADIA-22)", () => {
    // Titan lint's content roles (lint-foundation.mjs isContentRef) plus nav.
    for (const role of ['richtext', 'button', 'img', 'embed', 'video', 'nav', 'product', 'products', 'meta', 'spec', 'item']) {
      const a = 'hom-hero-' + role + '-01-01-body';
      assert.equal(classify(a, { profile: 'titan' }), 'element', a);
      assert.equal(classifyTitan(a), 'element', a);
    }
    assert.deepEqual(parse('hom-hero-richtext-01-01-body', { profile: 'titan' }).parts, { tier: 'element', prefix: 'hom-hero', element: 'richtext', number: '01', instance: '01', role: 'body' });
    assert.equal(classify('hom-hero-heading-01-01-h1', { profile: 'titan' }), 'element');
    // Closed: a role word Titan doesn't list is not an element.
    assert.equal(classify('hom-hero-widget-01-01-body', { profile: 'titan' }), 'section');
    // item stays a block type too.
    assert.equal(classify('hom-faq-item-01', { profile: 'titan' }), 'block');
  });

  test('hyphenated element roles (STADIA-26)', () => {
    const elements = {
      'hom-builds-link-01-01-feature-image': { tier: 'element', prefix: 'hom-builds', element: 'link', number: '01', instance: '01', role: 'feature-image' },
      'hom-hero-cta-01-01-learn-more': { tier: 'element', prefix: 'hom-hero', element: 'cta', number: '01', instance: '01', role: 'learn-more' },
      'plan-def-110-hero-image-01-02-feature-image': { tier: 'element', prefix: 'plan-def-110-hero', element: 'image', number: '01', instance: '02', role: 'feature-image' },
    };
    for (const [address, parts] of Object.entries(elements)) {
      assert.equal(classifyTitan(address), 'element', address);
      assert.equal(titan.classify(address), 'element', address);
      assert.deepEqual(titan.validate(address), [], address);
      assert.deepEqual(titan.parse(address), parts, address);
      assert.equal(classify(address, { profile: 'titan' }), 'element', address);
      assert.deepEqual(validate(address, { profile: 'titan' }), { valid: true, problems: [] }, address);
      assert.deepEqual(parse(address, { profile: 'titan' }).parts, parts, address);
    }
    assert.deepEqual(parse('hom-hero-image-01-01-body-link-02-03-feature-image', { profile: 'titan' }).parts, {
      tier: 'element', prefix: 'hom-hero-image-01-01-body', element: 'link', number: '02', instance: '03', role: 'feature-image',
    });

    for (const address of ['hom-hero', 'hom-hero-feature-image', 'hom-hero-widget-01-01-feature-image', 'hom-hero-cta-1-01-learn-more']) {
      assert.equal(classify(address, { profile: 'titan' }), 'section', address);
    }
    assert.equal(classify('hom-hero-cta-01-01-learn-02', { profile: 'titan' }), 'unclassified');
    for (const address of ['hom-grid-card-01', 'pdp-related-loop', 'hom-builds-link-01-01-item-02']) {
      assert.equal(classify(address, { profile: 'titan' }), 'block', address);
    }
  });

  test('a bare loop or form wrapper is a block (Titan 3.8)', () => {
    for (const a of ['pdp-related-loop', 'shp-grid-loop', 'evt-signup-form', 'team-v2-news-loop']) {
      assert.equal(classify(a, { profile: 'titan' }), 'block', a);
    }
    assert.deepEqual(parse('pdp-related-loop', { profile: 'titan' }).parts, { tier: 'block', prefix: 'pdp-related', blockType: 'loop', number: null });
    // Two segments is still a section.
    assert.equal(classify('shp-loop', { profile: 'titan' }), 'section');
    // The list element whose role is loop stays an element.
    assert.equal(classify('pdp-related-list-01-01-loop', { profile: 'titan' }), 'element');
  });

  test('needs no context; context is ignored', () => {
    assert.equal(classify('home-hero-card-01', { profile: 'titan', context: { depth: 0, hasAddressedChildren: false } }), 'block');
  });

  test('an address outside the grammar is unclassified, with a problem', () => {
    for (const a of [
      'home', 'home-01', 'hero-card-01', 'x-y-card-1', 'home-hero-heading-01-01-02',
      'home-x-constructor-00', 'home-x-prototype-00', 'home-x-tostring-00',
    ]) {
      assert.equal(classify(a, { profile: 'titan' }), 'unclassified', a);
      assert.deepEqual(validate(a, { profile: 'titan' }), { valid: false, problems: ["doesn't match the Titan grammar"] }, a);
    }
  });

  test('inherited object keys are never treated as Titan vocabulary entries', () => {
    // These fall through to the deliberately broad section rule because their
    // last segment is non-numeric; the important invariant is that none can
    // masquerade as an allowlisted element.
    for (const noun of ['constructor', 'prototype', 'toString']) {
      assert.notEqual(classifyTitan('home-x-' + noun + '-00-00-role'), 'element', noun);
    }
  });

  test('parse', () => {
    assert.deepEqual(parse('home-hero-card-01', { profile: 'titan' }).parts, { tier: 'block', prefix: 'home-hero', blockType: 'card', number: '01' });
    assert.deepEqual(parse('team-v2-hero-heading-01-01-primary', { profile: 'titan' }).parts, { tier: 'element', prefix: 'team-v2-hero', element: 'heading', number: '01', instance: '01', role: 'primary' });
    assert.deepEqual(parse('home-hero', { profile: 'titan' }).parts, { tier: 'section', segments: ['home', 'hero'] });
    assert.equal(parse('home-01', { profile: 'titan' }).parts, null);
  });
});

describe('record profile', () => {
  test('a server sequence and a tracking number', () => {
    for (const address of ['m4c-job-1042', 'ec-enq-20931', 'm4c-ap-0007', 'ec-dlv-0401', 'rh-fb-260909-k3m7q', 'm4c-fb-240229-k3m7q']) {
      assert.deepEqual(validate(address, { profile: 'record' }), { valid: true, problems: [] }, address);
    }
    assert.deepEqual(parse('m4c-job-1042', { profile: 'record' }).parts, { tenant: 'm4c', type: 'job', number: '1042' });
    assert.deepEqual(parse('rh-fb-260909-k3m7q', { profile: 'record' }).parts, { tenant: 'rh', type: 'fb', number: '260909-k3m7q' });
    assert.deepEqual(parse('acme1-inv-0007', { profile: 'record' }).parts, { tenant: 'acme1', type: 'inv', number: '0007' });
  });

  test('the SDS address vectors (test/fixtures/sds/address-vectors.json)', () => {
    // Copied from SDS packages/objects/address-vectors.json. SDS reads the
    // display form and normalises; this profile checks the stored form, so
    // ok cases are checked by their stored form and refused cases as typed.
    const vectors = JSON.parse(fs.readFileSync(path.join(ROOT, 'test/fixtures/sds/address-vectors.json'), 'utf8'));
    for (const { stored } of vectors.ok) {
      assert.deepEqual(validate(stored, { profile: 'record' }), { valid: true, problems: [] }, stored);
    }
    const expect = { tenant: /^malformed tenant/, number: /^malformed record number$/, reserved: /^reserved prefix$/, type: /^unknown record type$/ };
    for (const { in: address, problem } of vectors.refused) {
      const got = validate(address, { profile: 'record' });
      assert.equal(got.valid, false, JSON.stringify(address));
      if (expect[problem] && address === address.trim().toLowerCase()) {
        assert.ok(got.problems.some((p) => expect[problem].test(p)), address + ': ' + got.problems.join(', '));
      }
    }
  });

  test('a tenant is one segment of 2 to 12 letters and digits with a letter (SDS)', () => {
    for (const address of ['m-job-1042', '1234-job-1042', 'acme-north-inv-0007', 'abcdefghijklm-job-1']) {
      assert.deepEqual(validate(address, { profile: 'record' }).problems, ['malformed tenant (2 to 12 letters and digits, at least one letter)'], address);
    }
    for (const address of ['ec-job-1', 'm4c-job-1', 'abcdefghijkl-job-1', '4u-job-1']) {
      assert.equal(validate(address, { profile: 'record' }).valid, true, address);
    }
  });

  test('a sequence number has at most 12 digits (SDS)', () => {
    assert.equal(validate('m4c-job-123456789012', { profile: 'record' }).valid, true);
    assert.deepEqual(validate('m4c-job-1234567890123', { profile: 'record' }).problems, ['malformed record number']);
  });

  test('each closed type', () => {
    assert.deepEqual(RECORD_TYPES, ['job', 'enq', 'quo', 'prp', 'ord', 'dlv', 'fb', 'apv', 'rq', 'set', 'inv', 'ap']);
    for (const type of RECORD_TYPES) {
      const address = 'm4c-' + type + '-1042';
      assert.equal(validate(address, { profile: 'record' }).valid, true, address);
      assert.equal(parse(address, { profile: 'record' }).parts.type, type, address);
    }
  });

  test('a wrong type, upper case, a reserved prefix, and a malformed number', () => {
    assert.deepEqual(validate('m4c-ticket-1042', { profile: 'record' }), { valid: false, problems: ['unknown record type'] });
    const upper = validate('M4C-JOB-1042', { profile: 'record' });
    assert.equal(upper.valid, false);
    assert.ok(upper.problems.includes('uppercase letters'));
    assert.equal(parse('M4C-JOB-1042', { profile: 'record' }).parts, null);
    // The display form belongs to SDS. This profile checks the canonical form only.
    assert.equal(validate('M4C·JOB-1042', { profile: 'record' }).valid, false);
    assert.deepEqual(RESERVED_PREFIXES, ['hub', 'vulcan', 'sync', 'print']);
    for (const prefix of RESERVED_PREFIXES) {
      const address = prefix + '-job-1042';
      assert.deepEqual(validate(address, { profile: 'record' }), { valid: false, problems: ['reserved prefix'] }, address);
    }
    for (const address of ['m4c-job-1042a', 'm4c-job-260909-k3m7', 'm4c-fb-261332-k3m7q', 'm4c-fb-260909-iiiii', 'm4c-fb-260229-k3m7q']) {
      assert.deepEqual(validate(address, { profile: 'record' }), { valid: false, problems: ['malformed record number'] }, address);
    }
  });

  test('a valid record address has no page tier', () => {
    assert.equal(classify('m4c-job-1042', { profile: 'record' }), 'unclassified');
    assert.equal(classify('m4c-ticket-1042', { profile: 'record' }), 'unclassified');
  });
});

describe('rule profile', () => {
  test('an sds rule id', () => {
    for (const address of ['sds-g-04', 'sds-w-02', 'sds-o-07', 'sds-cl1']) {
      assert.deepEqual(validate(address, { profile: 'rule' }), { valid: true, problems: [] }, address);
    }
    assert.deepEqual(parse('sds-g-04', { profile: 'rule' }).parts, { id: 'g-04' });
    assert.equal(classify('sds-g-04', { profile: 'rule' }), 'unclassified');
  });

  test('upper case and a missing sds- prefix', () => {
    const upper = validate('SDS-G-04', { profile: 'rule' });
    assert.equal(upper.valid, false);
    assert.ok(upper.problems.includes('uppercase letters'));
    assert.deepEqual(validate('g-04', { profile: 'rule' }), { valid: false, problems: ['not an sds rule id (sds-<id>)'] });
    assert.deepEqual(validate('sds', { profile: 'rule' }), { valid: false, problems: ['not an sds rule id (sds-<id>)'] });
    assert.equal(parse('g-04', { profile: 'rule' }).parts, null);
  });
});

describe('registry', () => {
  test('the built-in profiles are listed', () => {
    for (const n of ['generic', 'app', 'titan', 'record', 'rule']) assert.ok(profiles.includes(n), n);
  });

  test('a taken name throws, so built-ins cannot be replaced', () => {
    for (const name of ['generic', 'app', 'titan', 'record', 'rule']) {
      assert.throws(() => registerProfile({ name, classify: () => 'section' }), /already registered/);
    }
    registerProfile({ name: 'registry-once', classify: () => null });
    assert.throws(() => registerProfile({ name: 'registry-once', classify: () => null }), /already registered/);
  });

  test('a malformed profile throws', () => {
    assert.throws(() => registerProfile(null), TypeError);
    assert.throws(() => registerProfile({ classify: () => null }), TypeError);
    assert.throws(() => registerProfile({ name: '', classify: () => null }), TypeError);
    assert.throws(() => registerProfile({ name: 'no-classify' }), TypeError);
    assert.throws(() => registerProfile({ name: 'bad-validate', classify: () => null, validate: 'x' }), TypeError);
  });

  test('an unknown profile throws', () => {
    assert.throws(() => classify('home', { profile: 'nope' }), /unknown profile "nope"/);
    assert.throws(() => validate('home', { profile: 'nope' }), /unknown profile/);
  });

  test('a profile without validate or parse gets the core rules and segments', () => {
    registerProfile({ name: 'registry-minimal', classify: () => 'element' });
    assert.deepEqual(validate('a-b', { profile: 'registry-minimal' }), { valid: true, problems: [] });
    assert.equal(classify('a-b', { profile: 'registry-minimal' }), 'element');
    assert.deepEqual(parse('a-b', { profile: 'registry-minimal' }).parts, { segments: ['a', 'b'] });
  });

  test('a tier outside the three is unclassified; a profile cannot relax the core rules', () => {
    registerProfile({ name: 'registry-loose', classify: () => 'banner', validate: () => [] });
    assert.equal(classify('a-b', { profile: 'registry-loose' }), 'unclassified');
    registerProfile({ name: 'registry-anything', classify: () => 'section', validate: () => [] });
    assert.equal(classify('Not_Valid', { profile: 'registry-anything' }), 'unclassified');
    assert.equal(validate('Not_Valid', { profile: 'registry-anything' }).valid, false);
  });
});

// A made-up grammar, not modelled on any real product: a word followed by one
// number per tier. "kite-3" is a section, "kite-3-7" a block, "kite-3-7-2" an
// element. None of these fit Titan, whose tails end in a block noun or a word.
test('a third-party profile registered through the public API classifies its own grammar', () => {
  const kite = {
    name: 'kite-test',
    classify(address) {
      const m = /^[a-z]+((?:-\d+){1,3})$/.exec(address);
      if (!m) return null;
      return ['section', 'block', 'element'][m[1].split('-').length - 2];
    },
    validate(address) {
      return /^[a-z]+(-\d+){1,3}$/.test(address) ? [] : ['not word-number form'];
    },
  };
  registerProfile(kite);
  assert.ok(profiles.includes('kite-test'));
  for (const [address, tier] of [['kite-3', 'section'], ['kite-3-7', 'block'], ['kite-3-7-2', 'element']]) {
    assert.equal(classify(address, { profile: 'titan' }), 'unclassified', 'titan: ' + address);
    assert.equal(classify(address, { profile: 'kite-test' }), tier, 'kite-test: ' + address);
  }
  assert.deepEqual(validate('home-hero', { profile: 'kite-test' }), { valid: false, problems: ['not word-number form'] });
});

test('dist/core.mjs imports in plain Node with no DOM globals', () => {
  const out = execFileSync(process.execPath, ['--input-type=module', '-e', `
    if (typeof window !== 'undefined' || typeof document !== 'undefined') throw new Error('DOM globals present');
    const core = await import(${JSON.stringify(path.join(ROOT, 'dist/core.mjs'))});
    console.log(JSON.stringify([core.profiles, core.classify('home-hero-card-01', { profile: 'titan' })]));
  `], { encoding: 'utf8' });
  assert.deepEqual(JSON.parse(out), [['generic', 'app', 'titan', 'record', 'rule'], 'block']);
  const src = fs.readFileSync(path.join(ROOT, 'dist/core.mjs'), 'utf8');
  assert.ok(!/\b(document|window)\b/.test(src), 'no DOM access in core.mjs');
});
