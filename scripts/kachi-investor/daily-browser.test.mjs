import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { act } from '../../games/kachi-investor/agents/informed.mjs';

const url = new URL('../../exports/kachi-investor.html', import.meta.url).href;
const start = '[data-ga-ui=start]:enabled';
const snapshot = page => page.evaluate(() => window.__GA__.snapshot());
const browser = await chromium.launch();
const errors = [];
async function open() {
  const page = await browser.newPage({ reducedMotion:'reduce', hasTouch:true, offline:true });
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', r => { if (/^https?:/.test(r.url())) errors.push('network'); });
  page.setDefaultTimeout(2600);
  return page;
}
async function finish(page, perfect = true) {
  while (!(await snapshot(page)).outcome) {
    const data = await page.evaluate(() => ({ observation: window.__GA__.env.observe(), legal: window.__GA__.legalActions() }));
    await page.tap(`[data-ga-action="${act(data)}"]`);
  }
  assert.equal((await snapshot(page)).score === 100, perfect);
}
try {
  const page = await open();
  const practice = url + '?seed=72&tier=practice&focus=orders';
  for (const [width, height] of [[1360,860],[320,568],[390,844],[844,390],[640,375]]) {
    await page.setViewportSize({ width, height });
    await page.goto(practice);
    await page.waitForSelector(start);
    assert.ok(await page.isVisible('#daily-open'), 'daily invitation missing');
    assert.equal(await page.getAttribute('[data-preview="1"]', 'aria-pressed'), 'true');
    assert.match(await page.innerText('#atlas-detail'), /三口袋分开/);
    assert.equal((await snapshot(page)).index, 0);
    const before = await snapshot(page);
    await page.tap('#daily-open');
    await page.waitForSelector('#daily[open]');
    const date = await page.innerText('#daily-date');
    assert.ok(await page.locator('#daily-date').evaluate(el => el.offsetHeight < 36), width+' splits the date');
    assert.equal(await page.isHidden('#daily-share'), true);
    await page.tap('#daily-prev');
    assert.notEqual(await page.innerText('#daily-date'), date);
    await page.tap('#daily-forward');
    assert.equal(await page.innerText('#daily-date'), date);
    assert.equal(await page.locator('#daily .daily-stamp').count(), 2);
    assert.equal(await page.isDisabled('#daily-forward'), true);
    if (width === 320) {
      await page.fill('#daily-picker', '9999-12-31');
      await page.click('#daily-switch');
      assert.equal(await page.innerText('#daily-date'), date);
      await page.fill('#daily-picker', '2024-02-29');
      await page.click('#daily-switch');
      assert.equal(await page.innerText('#daily-date'), '2024-02-29');
      assert.equal(await page.inputValue('#daily-picker'), '2024-02-29');
    }
    assert.equal(await page.locator('#daily').evaluate(el => el.scrollWidth <= el.clientWidth + 1), true);
    const box = await page.locator('#daily-open').boundingBox();
    assert.ok(box.height >= 44 && box.width >= 44);
    await page.keyboard.press('Escape');
    assert.deepEqual(await snapshot(page), before);
    assert.ok(await page.locator('#daily-open').evaluate(el => el === document.activeElement));
  }
  await page.goto(practice);
  await page.tap(start);
  await page.tap('[data-ga-action=allocate-balanced]');
  await page.reload();
  await page.waitForSelector('#continue-trip');
  const saved = await page.evaluate(() => sessionStorage.getItem('kachi-investor:trip:v1'));
  assert.ok(saved);
  const dated = practice + '&daily=2024-02-29';
  await page.goto(dated);
  await page.waitForSelector('#daily[open]');
  assert.equal(await page.innerText('#daily-date'), '2024-02-29');
  assert.equal((await snapshot(page)).seed, 72);
  await page.tap('#daily-start');
  assert.equal((await snapshot(page)).seed, 20240229);
  assert.equal((await snapshot(page)).tier.id, 'practice');
  assert.equal(await page.locator('#route .daily-stop').count(), 2);
  await page.tap('[data-ga-action=allocate-balanced]');
  const before = await snapshot(page);
  await page.reload();
  await page.tap('#daily-resume');
  assert.deepEqual(await snapshot(page), before);
  await page.tap('#mission');
  assert.match(await page.innerText('#compare-body'), /双章/);
  await page.keyboard.press('Escape');
  await page.tap('#pause');
  await page.tap('#daily-leave');
  assert.equal((await snapshot(page)).seed, 72);
  assert.equal(await page.evaluate(() => sessionStorage.getItem('kachi-investor:trip:v1')), saved);
  assert.equal(new URL(page.url()).searchParams.has('daily'), false);
  await page.goto(dated);
  await page.tap('#daily-resume');
  await finish(page);
  assert.match(await page.innerText('#daily-result'), /双章达成/);
  assert.match(await page.innerText('#daily-result'), /新纪录/);
  await page.tap('#retry-same');
  assert.equal((await snapshot(page)).seed, before.seed);
  await page.tap('[data-ga-action=allocate-cash]');
  await page.tap('#mission');
  assert.match(await page.innerText('#compare-body'), /上次最佳/);
  assert.equal(await page.locator('.daily-split').count(), 1);
  await page.keyboard.press('Escape');
  await finish(page, false);
  assert.match(await page.innerText('#daily-result'), /最佳 100 分/);
  await page.tap('.end-back');
  await page.waitForSelector('#continue-trip');
  assert.equal((await snapshot(page)).seed, 72);
  await page.tap('#continue-trip');
  assert.equal((await snapshot(page)).index, 1);
  assert.equal((await snapshot(page)).seed, 72);
  await page.goto(dated);
  await page.waitForSelector('#daily[open]');
  assert.match(await page.innerText('#daily-best'), /100 分/);
  assert.ok(await page.isHidden('#daily-resume'));
  await page.tap('#daily-close');
  await page.waitForURL(link => !link.searchParams.has('daily'));
  assert.equal(new URL(page.url()).searchParams.has('daily'), false);
  await page.goto(url + '?daily=2025-02-29');
  await page.waitForSelector(start);
  assert.ok(await page.isHidden('#daily'));
  const blocked = await open();
  await blocked.addInitScript(() => {
    for (const key of ['localStorage','sessionStorage']) {
      Object.defineProperty(window, key, { get() { throw Error('blocked'); } });
    }
  });
  await blocked.goto(dated);
  await blocked.tap('#daily-start');
  await finish(blocked);
  assert.match(await blocked.innerText('#daily-result'), /未能保存/);
  assert.deepEqual(errors, []);
  console.log('Daily routes, goals, replayed best, interrupted trips, mobile controls and offline fallback verified');
} finally {
  await browser.close();
}
