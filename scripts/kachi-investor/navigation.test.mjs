// Run after npm run build, or set KACHI_URL to the served game.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { act } from '../../games/kachi-investor/agents/informed.mjs';

const url = new URL(process.env.KACHI_URL || new URL('../../exports/kachi-investor.html', import.meta.url));
url.searchParams.set('seed', 1042);
url.searchParams.set('tier', 'standard');
const start = '[data-ga-ui="start"]:enabled';

// Check before tapping. Playwright normally scrolls a hidden target into view,
// which would mask a missing ticket or an offscreen start button.
async function visible(page, selector, count, context) {
  const issues = await page.locator(selector).evaluateAll((nodes, expected) => {
    if (nodes.length !== expected) return [`expected ${expected} elements, found ${nodes.length}`];
    const errors = [];
    for (const el of nodes) {
      const { top, left, bottom, right, width, height } = el.getBoundingClientRect();
      const name = el.id || el.textContent.trim().slice(0, 20);
      if (!width || !height || top < 0 || left < 0 || right > innerWidth || bottom > innerHeight) {
        errors.push(`${name} outside viewport [${left},${top} – ${right},${bottom}]`);
      }
      if (el.matches('button') && (el.disabled || width < 44 || height < 44)) {
        errors.push(`${name} disabled or small (${width} × ${height})`);
      }
      const hit = document.elementFromPoint(left + width / 2, top + height / 2);
      if (!el.contains(hit)) errors.push(`${name} obstructed`);
    }
    return errors;
  }, count);
  assert.deepEqual(issues, [], `${context} ${selector}: ${issues.join(', ')}`);
}

async function landscape(page, size, compact) {
  if (compact) await page.locator(start).scrollIntoViewIfNeeded();
  await visible(page, start, 1, size);
  await page.tap(start);
  if (compact) {
    const ticket = page.locator('.ticket').first();
    await ticket.scrollIntoViewIfNeeded();
    await visible(page, '.ticket:first-child', 1, size);
    await ticket.tap();
    assert.equal(await page.evaluate(() => window.__GA__.snapshot().index), 1);
    return;
  }
  for (let i = 0; i < 6; i++) {
    const context = `${size} stop ${i + 1}`;
    await visible(page, '#capital, #score, #floor', 3, context);
    await visible(page, '.ticket', 3, context);
    const args = await page.evaluate(() => ({
      observation: window.__GA__.env.observe(), legal: window.__GA__.legalActions(),
    }));
    assert.equal(args.observation.index, i, context);
    await page.tap(`[data-ga-action="${act(args)}"]`);
  }
  assert.equal(await page.evaluate(() => window.__GA__.snapshot().outcome), 'won', size);
}

async function shortEnding(page, size, width) {
  for (const outcome of ['won', 'lost']) {
    for (let i = 0; i < 6; i++) {
      const args = await page.evaluate(() => ({
        observation: window.__GA__.env.observe(), legal: window.__GA__.legalActions(),
      }));
      const action = outcome === 'lost' && i === 5 ? 'wallet-send' : act(args);
      await page.tap(`[data-ga-action="${action}"]`);
    }
    const context = size + ' ' + outcome;
    assert.equal(await page.evaluate(() => window.__GA__.snapshot().outcome), outcome);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    if (width >= 360 || outcome === 'won') {
      await visible(page, '.recap button', 6, context);
      await visible(page, '.ending-actions button', 3, context);
    }
    if (outcome === 'won') {
      if (width >= 360) await visible(page, '#letter-open, #mission', 2, context);
      await page.tap('.recap button[data-compare="1"]');
      await page.waitForSelector('#compare[open]');
      await page.tap('#compare-close');
      await page.tap('#retry-same');
    }
  }
}

async function pauseFocus(page) {
  await page.tap('[data-ga-action="allocate-balanced"]');
  const snapshot = () => page.evaluate(() => window.__GA__.snapshot());
  const before = await snapshot();
  for (const selector of ['.compare-link', '.stop[data-stop="2"]', '.speech', '#sound', '.ticket:nth-child(2)']) {
    const control = page.locator(selector);
    if (await control.getAttribute('aria-haspopup') === 'dialog' || selector === '.compare-link') {
      await control.tap();
      await page.waitForSelector('#compare[open]');
      await page.keyboard.press('Escape');
      await page.waitForSelector('#compare', { state: 'hidden' });
    } else {
      await control.focus();
    }
    const focused = () => control.evaluate(el => el === document.activeElement);
    assert.ok(await focused(), `initial focus on ${selector}`);
    // Pause twice without refocusing the trigger. Tapping pause must not
    // overwrite the saved control with #pause itself.
    for (const touch of [false, true]) {
      if (touch) await page.tap('#pause');
      else await page.keyboard.press('Escape');
      assert.ok(await page.isVisible('#menu'));
      if (touch) await page.tap('[data-ga-ui="resume"]');
      else await page.keyboard.press('Escape');
      assert.ok(await page.isHidden('#menu'));
      assert.ok(await focused(), `${touch ? 'tap' : 'Escape'} resume lost ${selector}`);
      assert.deepEqual(await snapshot(), before, 'pause changed the trade');
    }
  }
}

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ hasTouch: true, locale: 'zh-CN', reducedMotion: 'reduce' });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  for (const [width, height] of [[390, 844], [375, 667], [360, 740], [320, 568],
    [667, 375], [640, 360], [844, 390], [568, 320]]) {
    const size = `${width} × ${height}`;
    await page.setViewportSize({ width, height });
    await page.goto(url.href);
    await page.waitForSelector(start);
    if (width > height) {
      await landscape(page, size, width < 640);
    } else {
      await page.tap(start);
      await page.locator('#route').scrollIntoViewIfNeeded();
      await visible(page, '.stop', 6, size);
      if (width === 390) await pauseFocus(page);
      else await shortEnding(page, size, width);
    }
    console.log(size, 'navigation passed');
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
