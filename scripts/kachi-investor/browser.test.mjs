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
    await page.waitForTimeout(tag === 'end' ? 1850 : 285);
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
    if (i === 3) {
      const options = await page.locator('.ticket').allTextContents();
      assert.equal(options.filter(t => t.includes('权利金/股')).length, 2);
      assert.doesNotMatch(await page.textContent('#commission'), /到期回本价|买 1 张/);
    }
    if (i === 5) assert.match(await page.textContent('.requirement'), /网络\u00a0B/);
    if (i === 4) {
      const receipt = await page.textContent('.receipt');
      assert.match(receipt, /按 \$102\.75 试算 \+\$25/);
      assert.match(receipt, /回本价 \$102\.50 · 到期价 \$108/);
      assert.match(receipt, /资金变动 \+\$550/);
      const before = await snapshot(page);
      await tap('[data-compare="3"]');
      assert.equal(await page.locator('.alternative').count(), 3);
      assert.match(await page.textContent('.alternative.picked'), /回本价.*试算.*本局到期/);
      await capture('compare');
      await tap('#compare-close');
      assert.deepEqual(await snapshot(page), before);
    }
    await tap(action(act(args)));
  }
  await capture('end');
  assert.equal((await snapshot(page)).score, 100);
  assert.equal(await page.locator('.stop.done').count(), 6);
  assert.equal(await page.textContent('.seal'), '过关');
  assert.equal(await page.locator('.honours .postage').count(), 1);
  assert.ok(await page.isVisible('#letter-open'));
  if (width === 390) {
    assert.ok(await page.locator('#mission').evaluate(e => e.getBoundingClientRect().bottom <= innerHeight));
    await tap('#mission');
    assert.match(await page.textContent('#compare-body'), /风险线/);
    await tap('#compare-close');
  }
  const finished = await snapshot(page);
  await tap('.balance-open');
  assert.equal(await page.locator('[data-ledger-stop]').count(), 6);
  assert.equal(await page.locator('.balance-book circle').count(), 7);
  await tap('[data-ledger-stop="0"]');
  assert.equal(await page.locator('.chart-line').count(), 3);
  await tap('#compare-close');
  assert.deepEqual(await snapshot(page), finished);
  await tap('[data-compare="0"]');
  assert.equal(await page.locator('.chart-line').count(),3);
  await tap('[data-horizon="last"]');
  assert.match(await page.textContent('.chart-line.chosen .chart-score'), /100\/100 分/);
  await tap('.chart-line.chosen');
  assert.ok(await page.locator('.picked .replay').evaluate(el => el.open));
  assert.equal(await page.locator('.picked .replay li').count(), 6);
  assert.match(await page.textContent('.picked .replay'), /过关.*100 分/s);
  assert.match(await page.textContent('.picked .replay'), /余额相同/);
  assert.ok(await page.locator('#compare').evaluate(el => el.scrollWidth <= el.clientWidth));
  await tap('#compare-close');
  assert.deepEqual(await snapshot(page), finished);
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
  assert.match(await page.textContent('#speech'), /情景 1043.*过关收灯塔的信/);
  assert.equal(await page.textContent('#announce'), await page.textContent('#speech'));
  if (width === 390) await capture('new-trip');
  console.log(width, height, 'six decisions, comparison, win, replay');
  await page.close();
}

// A replay must not inherit the last receipt's sparks or the page's age.
// Compare the street canvas, independently of foreground CSS or history text.
async function streetReplay() {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const epoch = Date.UTC(2026, 0, 1);
  await page.clock.install({ time: epoch });
  await page.clock.pauseAt(epoch + 60_000);
  await page.goto(url);
  await page.waitForFunction(() => !!window.__GA__, null, { polling: 50, timeout: 5000 });
  await page.clock.runFor(320);
  await page.evaluate(() => document.querySelector('[data-ga-ui="start"]').click());
  const render = async () => {
    await page.evaluate(() => window.__GA__.reset(1042));
    await page.clock.runFor(160);
    await page.evaluate(() => window.__GA__.step('allocate-balanced'));
    await page.clock.runFor(1008);
    return page.evaluate(() => {
      const plate = document.querySelector('#plate');
      const pixels = plate.getContext('2d').getImageData(0, 0, plate.width, plate.height).data;
      const saved = window.previousStreet;
      window.previousStreet = pixels;
      return saved ? pixels.every((v, i) => v === saved[i]) : false;
    });
  };
  await render();
  await page.clock.runFor(528);
  await page.evaluate(() => window.__GA__.step('order-limit'));
  await page.clock.runFor(64);
  assert.ok(await render(), 'second stop must match after a replay during a stamp');
  await page.close();
  console.log('replay resets the street clock and clears active stamp effects');
}

async function walletLoss() {
  const page = await open(390, 844);
  await page.tap(start);
  for (let i = 0; i < 5; i++) {
    const args = await page.evaluate(() => ({observation: window.__GA__.env.observe(), legal: window.__GA__.legalActions()}));
    await page.tap(action(act(args)));
  }
  await page.tap(action('wallet-send'));
  assert.equal((await snapshot(page)).cash, 0);
  assert.equal(await page.textContent('.seal'), '止步');
  assert.ok(await page.isHidden('#letter-open'));
  assert.equal(await page.locator('.honours, .fanfare').count(), 0);
  assert.match(await page.textContent('#commission h2'), /钱袋空了/);
  assert.match(await page.textContent('[data-ga-cause]'), /网络 A.*全损/);
  assert.ok(await page.locator('#mission').evaluate(e => e.getBoundingClientRect().bottom <= innerHeight));
  await page.waitForTimeout(650);
  await page.screenshot({path: shots + '/390x844-wallet-loss.png'});
  await page.tap('.speech');
  assert.match(await page.textContent('#compare-title'), /第 6 站/);
  await page.tap('#compare-close');
  await page.tap('#retry-same');
  assert.equal((await snapshot(page)).cash, 1000000);
  assert.equal(await page.locator('.seal').count(), 0);
  await page.close();
  console.log('mobile wallet loss, risk line, last stop and retry');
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
  // A Web Audio buffer can outlive a fixed wall-clock sleep on a busy host.
  const silent = () => page.waitForFunction(() => window.readPeak() === 0, null, {timeout: 1800});
  await silent();
  await page.click(action('allocate-balanced'));
  await page.waitForFunction(() => window.readPeak() > 0.01);
  const level = await peak();
  assert.ok(level > 0 && level < 1);
  await page.click('#sound');
  await silent();
  await page.click(action('order-market'));
  // Check the full cue window, including the delayed second note.
  for (let i = 0; i < 5; i++) {
    await page.waitForTimeout(80);
    assert.equal(await peak(), 0);
  }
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
    if (!n) {
      assert.equal(await page.textContent('.seal'), '缺章');
      assert.equal(await page.locator('.seal').evaluate(el => el.getAnimations().length), 0);
      await page.click('.speech');
      assert.match(await page.textContent('#compare-title'), /第 1 站/);
      await press('Escape');
      await page.focus('#retry-same');
    }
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

async function tripRecovery() {
  const page = await open(390, 844, 'reduce');
  const key = 'kachi-investor:trip:v1';
  const ready = async () => {
    await page.reload();
    await page.waitForSelector(start + ':enabled');
  };
  const play = async () => {
    const args = await page.evaluate(() => ({observation: window.__GA__.env.observe(), legal: window.__GA__.legalActions()}));
    await page.tap(action(act(args)));
  };
  await page.tap(start);
  await play();
  await play();
  const original = await snapshot(page);
  const get = () => page.evaluate(k => JSON.parse(sessionStorage.getItem(k)), key);
  const put = data => page.evaluate(([k, value]) => sessionStorage.setItem(k, JSON.stringify(value)), [key, data]);
  const saved = await get();
  assert.deepEqual(Object.keys(saved).sort(), ['actions', 'seed', 'tier', 'version']);
  for (const invalid of [{seed: 7}, {tier:'strict'}, {actions:[saved.actions[0], 'bad-ticket']}, {version:'expired'}]) {
    await put({...saved, ...invalid});
    await ready();
    assert.ok(await page.isHidden('#continue-trip'));
    assert.equal((await snapshot(page)).turn, 0);
  }
  await put({...saved, cash:9999999, score:9000});
  await ready();
  assert.equal((await snapshot(page)).records.length, 0);
  assert.equal(await page.innerText('#continue-trip'), '继续第 3 站');
  await page.screenshot({path:shots + '/continue-trip.png'});
  await page.focus('#continue-trip');
  await page.keyboard.press('Enter');
  await page.waitForSelector('#ready', {state:'hidden'});
  assert.deepEqual(await snapshot(page), original);
  assert.ok(await page.isVisible('.receipt'));
  for (let n = 2; n < 6; n++) await play();
  assert.equal((await snapshot(page)).outcome, 'won');
  assert.equal(await get(), null);
  await put(saved);
  await ready();
  await page.tap(start);
  assert.equal((await snapshot(page)).turn, 0);
  assert.equal(await get(), null);
  await play();
  await page.keyboard.press('Escape');
  await page.click('#use-seed');
  assert.equal(await get(), null);
  await page.addInitScript(() => Object.defineProperty(window, 'sessionStorage', { get() { throw Error('blocked'); } }));
  await ready();
  await page.tap(start);
  await play();
  assert.equal((await snapshot(page)).turn, 1);
  await page.close();
  console.log('session recovery, exact replay, invalid choices, storage denial, reset and settlement');
}

try {
  await tripRecovery();
  for (const size of [[1280,800],[390,844],[320,568],[844,390],[1024,768],[1280,720],[1920,1080],[768,1024]]) await walk(...size);
  await streetReplay();
  await walletLoss();
  await keyboard();
  await audio();
  assert.deepEqual(issues, []);
} finally { await browser.close(); }
