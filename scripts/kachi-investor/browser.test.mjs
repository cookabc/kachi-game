// Exercise the same entry a player uses. Defaults to the generated offline
// file. Set KACHI_URL to test the HTTP package or development server.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { act } from '../../games/kachi-investor/agents/informed.mjs';
const url = process.env.KACHI_URL || new URL('../../exports/kachi-investor.html', import.meta.url).href;
const browser = await chromium.launch();
const issues = [];
const shots = 'exports/kachi-previews';
const action = id => '[data-ga-action="' + id + '"]';
const start = '[data-ga-ui="start"]';
const snapshot = page => page.evaluate(() => window.__GA__.snapshot());

async function open(width, height, reducedMotion = 'no-preference') {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: width < 1000, reducedMotion });
  page.setDefaultTimeout(5000);
  if (url.startsWith('file:')) {
    page.on('request', req => { if (/^https?:/.test(req.url())) issues.push('offline request: ' + req.url()); });
  }
  page.on('pageerror', error => issues.push(error.message));
  page.on('response', res => { if (!res.ok() && res.status() !== 304) issues.push(res.url()); });
  await page.goto(url + '?seed=1042');
  await page.waitForFunction(() => window.__GA__ && document.body.classList.contains('painted'));
  return page;
}

async function walk(width, height) {
  const page = await open(width, height);
  const capture = async tag => {
    await page.waitForTimeout(285);
    await page.screenshot({path: shots + '/' + width + 'x' + height + '-' + tag + '.png'});
    const info = await page.evaluate(() => {
      const sheet = document.querySelector('#commission');
      const last = document.querySelector('.ticket:last-child, .end-back');
      return {
        overflow: document.documentElement.scrollWidth - innerWidth,
        bottom: last?.getBoundingClientRect().bottom - innerHeight,
        clipped: sheet.scrollHeight - sheet.clientHeight,
      };
    });
    if (info.overflow > 1 || (height >= 720 && (info.bottom > 1 || info.clipped > 1))) {
      issues.push({ width, tag, ...info });
    }
  };
  const tap = selector => width < 1000 ? page.tap(selector) : page.click(selector);
  await capture('ready');
  await tap(start);
  for (let i = 0; i < 6; i++) {
    await capture(i);
    const args = await page.evaluate(() => ({observation: window.__GA__.env.observe(), legal: window.__GA__.legalActions()}));
    assert.equal(args.observation.index, i);
    assert.equal(await page.locator('.evidence').isVisible(), true);
    assert.equal(await page.locator('#speech').isVisible(), true);
    if (i === 4) {
      const before = await snapshot(page);
      await tap('[data-compare="3"]');
      assert.equal(await page.locator('.alternative').count(), 3);
      await capture('compare');
      await tap('#compare-close');
      assert.deepEqual(await snapshot(page), before);
    }
    await tap(action(act(args)));
  }
  await capture('end');
  assert.equal((await snapshot(page)).score, 100);
  assert.equal(await page.locator('.stop.done').count(), 6);
  await tap('[data-compare="5"]');
  await page.keyboard.press('Escape');
  if (width === 1024) {
    await tap('.end-back');
    assert.ok(await page.isVisible('#ready'));
    await page.close();
    return;
  }
  await tap('#retry-next');
  assert.equal((await snapshot(page)).seed, 1043);
  console.log(width, height, 'six decisions, comparison, win, replay');
  await page.close();
}

// Measure samples from the real browser output bus in a fresh context. The
// analyser is a passive tap, never connected to a microphone or a second output.
async function audio() {
  const page = await open(1280, 800);
  await page.click(start);
  assert.equal(await page.getAttribute('#sound', 'aria-pressed'), 'false');
  await page.evaluate(() => {
    const create = AudioContext.prototype.createGain;
    AudioContext.prototype.createGain = function () {
      const master = create.call(this);
      AudioContext.prototype.createGain = create;
      const analyser = this.createAnalyser();
      analyser.fftSize = 8192;
      master.connect(analyser);
      const samples = new Float32Array(analyser.fftSize);
      window.readPeak = () => {
        analyser.getFloatTimeDomainData(samples);
        return samples.reduce((peak, value) => Math.max(peak, Math.abs(value)), 0);
      };
      return master;
    };
  });
  const peak = () => page.evaluate(() => window.readPeak());
  await page.click('#sound');
  await page.waitForFunction(() => window.readPeak?.() > 0.01);
  await page.waitForTimeout(550);
  assert.equal(await peak(), 0);
  await page.click(action('allocate-balanced'));
  await page.waitForFunction(() => window.readPeak() > 0.01);
  const level = await peak();
  assert.ok(level > 0 && level < 1);
  await page.click('#sound');
  await page.waitForTimeout(350);
  await page.click(action('order-market'));
  await page.waitForTimeout(100);
  assert.equal(await peak(), 0);
  console.log('audio on, stamp peak', level.toFixed(3), 'muted ticket silent');
  await page.close();
}

async function keyboard() {
  const page = await open(1280, 800, 'reduce');
  const press = key => page.keyboard.press(key);
  await page.click('[data-tier="practice"]');
  assert.equal((await snapshot(page)).tier.id, 'practice');
  await page.click(start);
  const initial = await snapshot(page);
  for (const trigger of ['[data-stop="5"]', '.speech', '[data-pocket="0"]', '#mission']) {
    await page.click(trigger);
    assert.ok(await page.isVisible('#compare'));
    await press('Escape');
    assert.deepEqual(await snapshot(page), initial);
  }
  await page.click('#sound');
  await page.focus('.ticket');
  await press('Tab');
  const selected = await page.evaluate(() => document.activeElement.dataset.gaAction);
  await press('Escape');
  await page.fill('#next-seed','0');
  await page.click('#use-seed');
  assert.equal((await snapshot(page)).seed, 1042);
  assert.ok(await page.isVisible('#menu'));
  await press('Escape');
  assert.equal(await page.evaluate(() => document.activeElement.dataset.gaAction), selected);
  await press('Enter');
  assert.equal((await snapshot(page)).records.length, 1);
  await press('Escape');
  await page.fill('#next-seed','42');
  await page.click('#use-seed');
  assert.equal((await snapshot(page)).seed, 42);
  assert.ok(await page.isVisible('#ready'));
  await page.click('[data-tier="strict"]');
  await page.reload();
  await page.waitForFunction(() => window.__GA__);
  assert.equal((await snapshot(page)).tier.id, 'strict');
  assert.equal(await page.getAttribute('#sound','aria-pressed'), 'true');
  await press('Enter');
  for (let n = 0; n < 6; n++) {
    await page.click(action('allocate-cash'));
    for (let i = 1; i < 6; i++) {
      const idle = await page.evaluate(() => window.__GA__.legalActions().find(a => a.idle).id);
      await page.focus(action(idle));
      await press('Enter');
    }
    assert.equal((await snapshot(page)).outcome, 'lost');
    if (n < 5) await press('Enter');
  }
  const list = page.locator('[data-ga-history] li');
  assert.equal(await list.count(), 5);
  const before = await list.allTextContents();
  await page.evaluate(() => window.__GA__.restore(window.__GA__.snapshot()));
  assert.deepEqual(await list.allTextContents(), before);
  await page.click('[data-replay="42"]');
  assert.equal((await snapshot(page)).tier.id, 'strict');
  assert.equal((await snapshot(page)).records.length, 0);
  await press('Escape');
  await page.click('#use-seed');
  await page.click('[data-tier="standard"]');
  await page.click(start);
  await page.click('#source-open');
  await press('Escape');
  assert.equal((await snapshot(page)).records.length, 0);
  await page.evaluate(() => window.__GA__.env.reset({seed:400001,split:'heldout',difficulty:0}));
  assert.equal(await page.textContent('#floor'), '$6,000');
  await page.close();
  console.log('keyboard, tiers, sound preference, pause, invalid seed, replay, five-run history');
}

try {
  for (const size of [[1280,800],[390,844],[320,568],[844,390],[1024,768],[1280,720],[1920,1080],[768,1024]]) await walk(...size);
  await keyboard();
  await audio();
  assert.deepEqual(issues, []);
} finally { await browser.close(); }
