// After the fifth ticket the illustration follows actual margin snapshots.
// A stopped car must never roll on to the close, even in the replay.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { act } from '../../games/kachi-investor/agents/informed.mjs';
import { rideData } from '../../games/kachi-investor/game/coaster.js';

const url = new URL(process.env.KACHI_URL || new URL('../../exports/kachi-investor.html', import.meta.url));
const browser = await chromium.launch();
const page = await browser.newPage({ hasTouch:true, locale:'zh-CN', viewport:{width:390,height:844} });
const snapshot = () => page.evaluate(() => window.__GA__.snapshot());
const tap = selector => page.tap(selector);
const errors = [];
page.on('pageerror', error => errors.push(error.message));
page.setDefaultTimeout(5000);

async function walk(seed, choice) {
  url.searchParams.set('seed', seed);
  await page.goto(url.href);
  await tap('[data-ga-ui=start]');
  for (let i = 0; i < 4; i++) {
    const args = await page.evaluate(() => ({observation: window.__GA__.env.observe(), legal: window.__GA__.legalActions()}));
    await tap(`[data-ga-action="${act(args)}"]`);
  }
  assert.equal(await page.locator('.ride').count(), 0);
  await tap(`[data-ga-action="${choice}"]`);
  await tap('[data-compare="4"]');
}

// Running through the opening immediately would hide mixed clock origins.
// Leave the invitation open and pause mid-run before opening the comparison.
async function delayedStart() {
  const screen = await browser.newPage({ viewport: { width:375, height:667 }, locale:'zh-CN' });
  const epoch = Date.UTC(2026, 0, 1);
  await screen.clock.install({ time: epoch });
  await screen.clock.pauseAt(epoch + 60000);
  try {
    await screen.goto(url.href);
    await screen.waitForFunction(() => window.__GA__ != null, null, { polling:50, timeout:5000 });
    const click = selector => screen.evaluate(s => document.querySelector(s).click(), selector);
    const stage = () => screen.getAttribute('.ride [aria-pressed=true]', 'data-stage');
    await screen.clock.fastForward(15000);
    await click('[data-ga-ui=start]');
    await click('#pause');
    await screen.clock.fastForward(45000);
    await click('[data-ga-ui=resume]');
    for (let i = 0; i < 4; i++) {
      const args = await screen.evaluate(() => ({
        observation: window.__GA__.env.observe(), legal: window.__GA__.legalActions(),
      }));
      await click('[data-ga-action="' + act(args) + '"]');
    }
    await click('[data-ga-action=leverage-5]');
    await click('[data-compare="4"]');
    assert.equal(await stage(), '0');
    const car = screen.locator('.ride .car').first();
    const start = await car.getAttribute('transform');
    await screen.clock.runFor(650);
    assert.notEqual(await car.getAttribute('transform'), start, 'car stayed parked after waiting on the invitation and pause menu');
    for (const [ms, expected] of [[550,'1'], [1100,'2'], [1100,'3']]) {
      await screen.clock.runFor(ms);
      assert.equal(await stage(), expected);
    }
    console.log('After 15s on the invitation and 45s paused, cars move by 650ms and finish by 3400ms');
  } finally { await screen.close(); }
}

try {
  await delayedStart();
  await walk(1042,'leverage-5');
  const before = await snapshot();
  const chosen = before.result.walk;
  assert.ok(chosen.liquidated);
  await page.waitForSelector('.ride .car.stopped');
  await page.waitForSelector('.ride [data-stage="3"][aria-pressed=true]');
  const car = page.locator('.ride .car').last();
  const stopped = await car.getAttribute('transform');
  const money = await page.evaluate(() => {
    const state = window.__GA__.snapshot();
    return state.result.walk.path.map(p => [window.GAME_RULES.money(p.equity),window.GAME_RULES.money(p.required)]);
  });
  for (const i of [3,2,1,0,2,3]) {
    await tap(`[data-stage="${i}"]`);
    const row = await page.locator('.ride tbody tr:last-child td').allTextContents();
    assert.deepEqual(row.slice(0,2), money[Math.min(2,i)]);
    assert.equal(row[2], i >= 2 ? '已清算' : '在途');
    assert.equal((await car.getAttribute('transform')) === stopped, i >= 2);
  }
  for (const width of [320,390,1280]) {
    await page.setViewportSize({width,height:width===320 ? 568 : 844});
    assert.ok(await page.locator('#compare').evaluate(el=>el.scrollWidth <= el.clientWidth));
    await page.screenshot({path:`exports/kachi-previews/${width}-ride.png`});
  }
  await tap('.run-ride');
  await tap('.run-ride');
  assert.equal(await page.textContent('.run-ride'), '发车 ›');
  await tap('.run-ride');
  await page.keyboard.press('Escape');
  assert.deepEqual(await snapshot(), before);
  await tap('[data-compare="4"]');
  await page.emulateMedia({ reducedMotion:'reduce' });
  await tap('[data-stage="1"]');
  await tap('.run-ride');
  assert.equal(await page.getAttribute('[data-stage="2"]', 'aria-pressed'), 'true');
  await tap('#compare-close');
  assert.deepEqual(await snapshot(), before);

  // Higher valleys may let both cars finish.
  const cases = await page.evaluate(() => {
    const R = window.GAME_RULES;
    return [-0.12,-0.15,-0.18].map(dip=> {
      const results = [2,5].map(n=>({walk:R.marginPath(330150,n,[-.03,dip,.08])}));
      return {dip,results};
    });
  });
  for (const {dip,results} of cases) {
    const {cars,course} = rideData(results);
    assert.equal(course.length,4);
    assert.equal(cars[1].stopped,dip === -.18);
    assert.equal(cars[1].path.length,cars[1].stopped ? 3 : 4);
  }
  assert.deepEqual(errors,[]);
  console.log('Ride replay: normal, pause, reduced motion, three valleys, locked liquidation and unchanged ledger');
} finally { await browser.close(); }
