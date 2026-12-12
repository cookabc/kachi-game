// Drive the public controls. Only the main episode uses the informed baseline.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { act } from '../../games/kachi-investor/agents/informed.mjs';

const url = new URL(process.env.KACHI_URL || new URL('../../exports/kachi-investor.html', import.meta.url));
url.searchParams.set('seed', 1042);
const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 390, height: 844 }, locale: 'zh-CN', hasTouch: true, reducedMotion: 'reduce',
});
page.setDefaultTimeout(5000);
const errors = [];
page.on('pageerror', error => errors.push(error.message));
page.on('response', r => { if (r.status() >= 400) errors.push(r.url()); });
if (url.protocol === 'file:') page.on('request', r => { if (/^https?:/.test(r.url())) errors.push(r.url()); });
const tap = selector => page.tap(selector);
async function shot(label) {
  // Let the native touch highlight fade before recording the settled state.
  await page.waitForTimeout(250);
  await page.screenshot({ path: 'exports/kachi-previews/night-' + label + '.png' });
}
const snapshot = () => page.evaluate(() => ({
  state: window.__GA__.snapshot(), actions: window.__GA__.legalActions(),
  history: document.getElementById('recent-runs').textContent,
  album: document.getElementById('album').textContent,
  route: document.getElementById('route').textContent,
  flow: document.documentElement.dataset.gaState,
}));
const tab = i => page.locator('#night-lamps button').nth(i).tap();
const send = () => tap('#night-send');
const broad = '[data-coin="broad+"]';
const stock = '[data-coin="stock+"]';
const gear = '.gear-stall input';
const tag = i => '[data-price-tag="' + i + '"]';
const shop = i => '[data-price-shop="' + i + '"]';
const lit = async n => {
  assert.equal(await page.locator('#night-lamps .lit').count(), n);
  assert.ok((await page.textContent('#night-number')).includes(n + '/3'));
};
async function responsive(label) {
  for (const [width, height] of [[320, 568], [375, 667], [640, 360], [1280, 720], [390, 844]]) {
    await page.setViewportSize({ width, height });
    const dims = await page.locator('#night-market').evaluate(d => ({
      width: d.scrollWidth - d.clientWidth, height: d.scrollHeight - d.clientHeight,
      focused: d.open && d.contains(document.activeElement),
      small: [...d.querySelectorAll('button,input')].filter(el =>
        el.getClientRects().length && (el.offsetWidth < 44 || el.offsetHeight < 44)).map(el => el.outerHTML.slice(0, 100)),
    }));
    const info = label + ' ' + width + ' ' + JSON.stringify(dims);
    assert.ok(dims.focused && dims.width <= 1 && !dims.small.length, info);
    if (height >= 667) assert.ok(dims.height <= 1, info);
  }
  await shot(label);
}
async function fill(tags) {
  for (const [i, value] of tags.entries()) {
    await tap(tag(value));
    await tap(shop(i));
  }
}
try {
  await page.goto(url.href);
  await page.waitForSelector('#night-open');
  assert.ok(await page.isHidden('#night-quick'));
  const ready = await snapshot();
  await page.focus('#night-open');
  await page.keyboard.press('Enter');
  await responsive('coins');
  await lit(0);
  assert.ok(await page.isDisabled('#night-send'));
  // The key cap depresses two pixels on touch. Its row must stay put.
  const keyY = () => page.locator(broad).evaluate(el => el.parentElement.getBoundingClientRect().y);
  const initialY = await keyY();
  await tap(broad);
  assert.equal(await keyY(), initialY, 'the coin key moved between taps');
  await send();
  assert.match(await page.textContent('#night-hint'), /多了 2 枚/);
  await shot('hint');
  await tab(1);
  await tab(0);
  assert.equal(await page.textContent('[data-count=broad]'), '1');
  await page.keyboard.press('Escape');
  await page.waitForSelector('#night-market', { state: 'hidden' });
  assert.equal(await page.evaluate(() => document.activeElement.id), 'night-open');
  assert.deepEqual(await snapshot(), ready);
  await tap('#night-open');
  assert.equal(await page.textContent('[data-count=cash]'), '5');
  await tap(stock);
  await tap(stock);
  assert.match(await page.textContent('#night-hint'), /零钱正好/);
  await send();
  assert.match(await page.textContent('#night-hint'), /宽基就得装 2 枚/);
  await tap('[data-coin="stock-"]');
  await tap(broad);
  assert.match(await page.textContent('#night-hint'), /交给阿知/);
  await shot('split');
  await send();
  await lit(1);
  assert.match(await page.textContent('.night-bill'), /3 枚.*2 枚.*1 枚/);
  await send();
  await responsive('prices');
  await fill([0, 2, 1]);
  await send();
  assert.match(await page.textContent('#night-hint'), /面包坊/);
  await lit(1);
  await tap(shop(0));
  await tap(shop(1));
  await shot('matched');
  await send();
  await lit(2);
  await send();
  await responsive('ride');
  await page.focus(gear);
  await page.keyboard.press('End');
  assert.equal(await page.locator('.gear-cart.halted').count(), 1);
  assert.match(await page.textContent('#night-hint'), /往左/);
  await send();
  assert.match(await page.textContent('#night-hint'), /降挡/);
  await shot('brake');
  await page.locator(gear).press('Home');
  await page.locator(gear).press('ArrowRight');
  await page.locator(gear).press('ArrowRight');
  assert.match(await page.textContent('.gear-result'), /低谷清算/);
  assert.deepEqual(await page.locator('.gear-stall dd').allTextContents(), ['$600', '$20', '$21']);
  await shot('edge');
  await tap('#night-reset');
  assert.equal(await page.inputValue(gear), '1');
  await tap('[data-gear-step="1"]');
  await shot('arrival');
  await send();
  await lit(3);
  await responsive('win');
  assert.match(await page.textContent('#night-win'), /夜市掌灯人.*下一晚/);
  assert.equal(await page.locator('#night-market').evaluate(d => d.getAnimations({ subtree: true }).length), 0);
  await tap('#night-close');
  assert.deepEqual(await snapshot(), ready);

  await page.reload();
  await tap('#night-open');
  await lit(3);
  await tab(2);
  assert.match(await page.textContent('.night-bill'), /2 倍.*400.*权益 \$80，清算线 \$14，还多 \$66/);
  await send();
  await lit(0);
  assert.match(await page.textContent('#night-number'), /第 2 晚/);
  assert.match(await page.textContent('.coin-task'), /茶铺/);
  await shot('next');
  await tap('#night-close');
  await tap('[data-ga-ui=start]');
  for (let stop = 0; stop < 6; stop++) {
    const before = await snapshot();
    await tap('#night-quick');
    const index = Math.floor(stop / 2);
    const chosen = page.locator('#night-lamps button').nth(index);
    assert.equal(await chosen.getAttribute('aria-pressed'), 'true');
    if (stop === 0) await tap(stock);
    if (stop === 1) {
      assert.equal(await page.textContent('[data-count=stock]'), '1');
      for (let i = 0; i < 3; i++) await tap(broad);
      await send();
    }
    if (stop === 2) {
      await fill([0, 2, 1]);
      await send();
      await lit(2);
    }
    if (stop === 4) {
      await tap('[data-gear-step="1"]');
      await tap('[data-gear-step="1"]');
      await send();
      await lit(3);
      assert.match(await page.textContent('#night-win'), /一把过！/);
    }
    await page.keyboard.press('Escape');
    await page.waitForSelector('#night-market', { state: 'hidden' });
    assert.deepEqual(await snapshot(), before);
    const args = await page.evaluate(() => ({ observation: window.__GA__.env.observe(), legal: window.__GA__.legalActions() }));
    await tap('[data-ga-action="' + act(args) + '"]');
  }
  assert.equal((await snapshot()).state.score, 100);
  assert.ok(await page.isHidden('#night-quick'));
  assert.ok(await page.isVisible('#letter-open'));

  // A full disk must not lose a stamp in the current tab or change the
  // previously saved night. The largest supported night wraps back to 1.
  await page.evaluate(() => localStorage.setItem('kachi:night:v1', JSON.stringify({
    seed: 0xffffffff, missed: true, bills: ['A', 'B', 'C'],
  })));
  await page.reload();
  await tap('#night-open');
  await lit(3);
  await send();
  await lit(0);
  assert.match(await page.textContent('#night-number'), /第 1 晚/);
  await page.evaluate(() => {
    Storage.prototype.setItem = () => { throw new DOMException('Full', 'QuotaExceededError'); };
  });
  await tab(2);
  await tap('[data-gear-step="1"]');
  await send();
  await lit(1);
  assert.match(await page.textContent('#night-note'), /只保留到关页/);
  await send();
  assert.ok(await page.isVisible('.coin-stall'));
  await page.reload();
  await tap('#night-open');
  await lit(0);

  await page.evaluate(() => localStorage.setItem('kachi:night:v1', '{"seed":-1,"bills":[]}'));
  await page.reload();
  await tap('#night-open');
  assert.match(await page.textContent('#night-number'), /第 1 晚/);
  await page.addInitScript(() => Object.defineProperty(window, 'localStorage', {
    get() { throw new DOMException('Unavailable', 'SecurityError'); },
  }));
  await page.reload();
  await tap('#night-open');
  await tap(stock);
  await tap(broad);
  await tap(broad);
  await send();
  await lit(1);
  assert.match(await page.textContent('#night-note'), /只保留到关页/);
  await tap('#night-close');
  await tap('#night-open');
  await lit(1);
  assert.deepEqual(errors, []);
  console.log('Three stalls, two nights, retry, storage fallback and six untouched commissions passed');
} finally { await browser.close(); }
