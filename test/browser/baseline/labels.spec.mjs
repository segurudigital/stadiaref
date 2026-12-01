// Baseline on the 3.0 names: labels on test/demo.html in each mode, click-to-copy, the
// clipboard fallback, surface detection, void hosts and hidden ancestors.
import { test, expect } from '@playwright/test';
import { harness, open, countVisible, visibleFullLabelRefs, shadow } from './helpers.mjs';

const DEMO_AUTHORED = ['home-01-hero-standard', 'home-02-features-grid', 'home-07-cta-banner', 'home-08-footer'];

// Label clicks copy here, as in 3.2 (click: 'copy'); the card is in card.spec.mjs.
async function demo(page, query = '') {
  await open(page, '/test/demo.html' + query);
  await page.evaluate(() => window.stadiaref.init({ click: 'copy' }).show());
}

test.describe('demo page label counts', () => {
  test('defaults: four authored addresses, Full mode', async ({ page }) => {
    await demo(page);
    expect(await page.evaluate(() => document.querySelectorAll('[data-ref]').length)).toBe(4);
    expect(await visibleFullLabelRefs(page)).toEqual([...DEMO_AUTHORED].sort());
    expect(await countVisible(page, '.stadiaref-ref-icon')).toBe(0);
  });

  test('Icons mode shows one dot per address', async ({ page }) => {
    await demo(page);
    await page.evaluate(() => window.stadiaref.setLabels('icons'));
    expect(await countVisible(page, '.stadiaref-ref-icon')).toBe(4);
    expect(await countVisible(page, '.stadiaref-ref-full-label')).toBe(0);
    // tooltips are laid out but transparent until hover
    expect(await page.evaluate(() => Array.from(((document.getElementById('stadiaref-host') || {}).shadowRoot || document).querySelectorAll('.stadiaref-ref-tooltip')).map((t) => getComputedStyle(t).opacity))).toEqual(['0', '0', '0', '0']);
  });

  test('Off mode shows nothing', async ({ page }) => {
    await demo(page);
    await page.evaluate(() => window.stadiaref.setLabels('off'));
    expect(await countVisible(page, '.stadiaref-ref-icon, .stadiaref-ref-full-label, .stadiaref-ref-tooltip')).toBe(0);
  });

  test('hidden toolbar shows no labels in any mode', async ({ page }) => {
    await open(page, '/test/demo.html?hidden');
    for (const s of ['icons', 'off', 'full']) {
      await page.evaluate((v) => window.stadiaref.setLabels(v), s);
      expect(await countVisible(page, '.stadiaref-ref-icon, .stadiaref-ref-full-label, .stadiaref-ref-tooltip')).toBe(0);
    }
  });

  test('class converter adds the testimonials address', async ({ page }) => {
    await demo(page, '?cc=1');
    expect(await visibleFullLabelRefs(page)).toEqual([...DEMO_AUTHORED, 'home-03-testimonials'].sort());
  });

  test('auto-ref labels every candidate; authored ones keep their value', async ({ page }) => {
    await demo(page, '?ar=1');
    const autos = await page.evaluate(() => Array.from(document.querySelectorAll('[data-stadiaref-auto]')).map((e) => [e.getAttribute('data-ref'), e.getAttribute('data-stadiaref-auto-tier')]));
    expect(autos.length).toBe(AUTO_COUNT_DEMO);
    // Over http the slug is the path, sanitised: /test/demo.html → "test-demo-html".
    for (const [ref] of autos) expect(ref).toMatch(/^test-demo-html-\d{2}-[a-z0-9]+$/);
    for (const r of DEMO_AUTHORED) expect(await page.locator(`[data-ref="${r}"]`).count()).toBe(1);
    // Every label is shown or folded into a "+N" badge; which ones fold
    // depends on label size (2.5.0 folded two).
    const folded = await page.evaluate(() => ((document.getElementById('stadiaref-host') || {}).shadowRoot || document).querySelectorAll('.stadiaref-ref-full-label.stadiaref-ref-clustered').length);
    expect(await countVisible(page, '.stadiaref-ref-full-label') + folded).toBe(4 + AUTO_COUNT_DEMO);
    if (folded) expect(await countVisible(page, '.stadiaref-cluster-badge')).toBeGreaterThan(0);
  });

  test('auto-ref section depth numbers by position in the section list', async ({ page }) => {
    await open(page, '/test/demo.html?ar=1');
    await page.evaluate(() => window.stadiaref.show());
    // Target: Sections has no 3.0 control; this is the 2.x call on the new global.
    await page.evaluate(() => window.stadiaref.setDepth('section'));
    const autos = await page.evaluate(() => Array.from(document.querySelectorAll('[data-stadiaref-auto]')).map((e) => e.getAttribute('data-ref')));
    // The two unaddressed sections keep the addresses they were given when the
    // page loaded with auto-address on (2.5.0 renumbered them: -03-, -04-).
    expect(autos).toEqual(['test-demo-html-25-section', 'test-demo-html-28-section']);
  });
});

test.describe('click to copy', () => {
  test('clicking a full label copies its address and shows the toast', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await demo(page);
    await page.locator('[data-stadiaref-for="home-02-features-grid"] > .stadiaref-ref-full-label').click();
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('home-02-features-grid');
    const toast = shadow(page, '.stadiaref-toast');
    await expect(toast).toHaveText('Copied: home-02-features-grid');
    await expect(toast).toHaveClass(/stadiaref-toast--visible/);
    // Toast clears after 1800ms. Wait on the class itself: a fixed 1500ms hold
    // after the clipboard poll races the timer under a full suite.
    await expect(toast).not.toHaveClass(/stadiaref-toast--visible/, { timeout: 4000 });
  });

  test('label clicks do not reach the host page', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await demo(page);
    await page.evaluate(() => {
      window.__hostClicks = 0;
      document.querySelector('[data-ref="home-08-footer"]').addEventListener('click', () => { window.__hostClicks++; });
    });
    // Labels follow their elements in the overlay layer: bring it on screen.
    await page.locator('[data-ref="home-08-footer"]').scrollIntoViewIfNeeded();
    await page.locator('[data-stadiaref-for="home-08-footer"] > .stadiaref-ref-full-label').click();
    expect(await page.evaluate(() => window.__hostClicks)).toBe(0);
  });

  test('without the clipboard API, falls back to execCommand and still toasts', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(Navigator.prototype, 'clipboard', { get: () => undefined, configurable: true });
      window.__execCopy = [];
      const orig = document.execCommand.bind(document);
      document.execCommand = function (cmd) {
        if (cmd === 'copy') window.__execCopy.push(document.activeElement && document.activeElement.value);
        return orig.apply(document, arguments);
      };
    });
    await demo(page);
    await page.locator('[data-stadiaref-for="home-01-hero-standard"] > .stadiaref-ref-full-label').click();
    expect(await page.evaluate(() => window.__execCopy)).toEqual(['home-01-hero-standard']);
    await expect(shadow(page, '.stadiaref-toast')).toHaveText('Copied: home-01-hero-standard');
  });

  test('a rejected clipboard write falls back to execCommand', async ({ page }) => {
    await page.addInitScript(() => {
      window.__execCopy = 0;
      const orig = document.execCommand.bind(document);
      document.execCommand = function (cmd) { if (cmd === 'copy') window.__execCopy++; return orig.apply(document, arguments); };
      Object.defineProperty(Navigator.prototype, 'clipboard', { get: () => ({ writeText: () => Promise.reject(new Error('denied')) }), configurable: true });
    });
    await demo(page);
    await page.locator('[data-stadiaref-for="home-01-hero-standard"] > .stadiaref-ref-full-label').click();
    await expect.poll(() => page.evaluate(() => window.__execCopy)).toBe(1);
  });
});

test.describe('label structure', () => {
  test('each address gets link, icon, tooltip and full label once, in its slot in the overlay layer', async ({ page }) => {
    await open(page, harness({ page: { startHidden: false } }));
    const kinds = await page.evaluate(() => Array.from(document.getElementById('stadiaref-host').shadowRoot.querySelector('[data-stadiaref-for="home-hero"]').children)
      .map((c) => c.className.split(' ')[0]));
    expect(kinds).toEqual(['stadiaref-ref-link', 'stadiaref-ref-icon', 'stadiaref-ref-tooltip', 'stadiaref-ref-full-label']);
    // The slot sits over the element's box.
    const [slot, el] = await page.evaluate(() => [document.getElementById('stadiaref-host').shadowRoot.querySelector('[data-stadiaref-for="home-hero"]'), document.querySelector('[data-ref="home-hero"]')]
      .map((n) => { const r = n.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; }));
    expect(slot).toEqual(el);
    // 3.0: a tier tag and the address (2.5.0: "section · home-hero").
    const label = page.locator('[data-stadiaref-for="home-hero"] > .stadiaref-ref-full-label');
    await expect(label.locator('.stadiaref-ref-tag')).toHaveText('SEC');
    await expect(label.locator('.stadiaref-ref-address')).toHaveText('home-hero');
    await expect(page.locator('[data-stadiaref-for="home-hero"] > .stadiaref-ref-icon')).toHaveText('S');
  });

  test('luminance check marks labels on dark backgrounds', async ({ page }) => {
    await open(page, harness({ page: { startHidden: false } }));
    await expect(page.locator('[data-stadiaref-for="home-features"] > .stadiaref-ref-full-label')).toHaveClass(/stadiaref-on-dark/);
    await expect(page.locator('[data-stadiaref-for="home-hero"] > .stadiaref-ref-full-label')).toHaveClass(/stadiaref-on-light/);
  });

  test('nothing is added to a labelled element: no label nodes, no position: relative (3.4)', async ({ page }) => {
    await open(page, harness({ page: { startHidden: false } }));
    expect(await page.evaluate(() => {
      const el = document.querySelector('[data-ref="home-hero"]');
      return [el.style.position, Array.from(el.querySelectorAll('*')).filter((c) => /stadiaref-/.test(c.getAttribute('class') || '')).length];
    })).toEqual(['', 0]);
  });

  test('labels, toolbar and toast are in the shadow root; no stylesheet in the page (3.4)', async ({ page }) => {
    await open(page, harness({ page: { startHidden: false } }));
    expect(await page.evaluate(() => !!document.getElementById('stadiaref-styles'))).toBe(false);
    expect(await page.evaluate(() => document.querySelectorAll('[class*="stadiaref-"]').length)).toBe(0);
    expect(await shadow(page, '.stadiaref-layer .stadiaref-ref-full-label').count()).toBeGreaterThan(0);
    expect(await page.evaluate(() => !!document.querySelector('.stadiaref-toolbar'))).toBe(false);
    expect(await shadow(page, '.stadiaref-toolbar').count()).toBe(1);
    expect(await shadow(page, '.stadiaref-toast').count()).toBe(1);
  });

  test('a void element (an <img>) is labelled in its slot, with nothing added beside it (3.4)', async ({ page }) => {
    await open(page, harness({ page: { startHidden: false }, pre: "document.addEventListener('DOMContentLoaded',function(){document.querySelector('main').insertAdjacentHTML('beforeend','<div id=wrap><img data-ref=\"home-photo\" width=200 height=100 alt=\"\" src=\"data:image/gif;base64,R0lGODlhAQABAAAAACw=\"></div>');});" }));
    const slot = shadow(page, '[data-stadiaref-for="home-photo"]');
    await expect(slot.locator('.stadiaref-ref-full-label .stadiaref-ref-address')).toHaveText('home-photo');
    expect(await page.evaluate(() => document.getElementById('wrap').children.length)).toBe(1);
    await expect(async () => {
      const [s, img] = [await slot.boundingBox(), await page.locator('[data-ref="home-photo"]').boundingBox()];
      expect([Math.round(s.width), Math.round(s.height)]).toEqual([Math.round(img.width), Math.round(img.height)]);
    }).toPass();
    expect(await visibleFullLabelRefs(page)).toContain('home-photo');
  });

  test('labels inside a display:none ancestor are suppressed and come back', async ({ page }) => {
    await open(page, harness({ page: { startHidden: false }, pre: "document.addEventListener('DOMContentLoaded',function(){document.querySelector('main').insertAdjacentHTML('beforeend','<div id=menu style=\"display:none\"><nav data-ref=\"home-menu\">menu</nav></div>');});" }));
    expect(await visibleFullLabelRefs(page)).not.toContain('home-menu');
    await page.evaluate(() => { document.getElementById('menu').style.display = 'block'; });
    await expect.poll(() => visibleFullLabelRefs(page)).toContain('home-menu');
  });
});

// Measured on 2.5.0 (Target All on the demo page): every unaddressed
// candidate in the selector lists, demo controls included, gets an address.
// 3.0 numbers them 01–31 from a counter; 2.5.0 used positions in the full
// candidate list.
// The demo gained two buttons in stage 10 (31 before); 2.5.0 agrees on
// the same page (legacy-vs-2.5.0.spec.mjs).
const AUTO_COUNT_DEMO = 33;
