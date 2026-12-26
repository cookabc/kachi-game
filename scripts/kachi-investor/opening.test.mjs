import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = new URL('../../exports/kachi-investor/', import.meta.url);
const entry = 'http://kachi.test/game/index.html?seed=1043&tier=strict';
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, locale: 'zh-CN' });
  page.setDefaultTimeout(10000);
  const requests = [];
  let fault = 'slow';
  let resume;
  const delay = new Promise(resolve => { resume = resolve; });
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    requests.push(url.pathname);
    if (url.origin !== 'http://kachi.test') return route.abort();
    if (fault === 'module' && url.pathname === '/game/letters.js') return route.abort();
    if (url.pathname === '/ga.json') {
      if (fault === 'json') return route.fulfill({ status: 503, body: 'offline' });
      if (fault === 'slow') await delay;
    }
    const file = new URL(url.pathname.slice(1), root);
    assert.ok(file.href.startsWith(root.href));
    await route.fulfill({ path: fileURLToPath(file) });
  });
  await page.goto(entry, { waitUntil: 'commit' });
  const retry = page.locator('#opening a');
  await retry.waitFor();
  assert.match(await page.textContent('#opening-note'), /再等/);
  assert.ok(await page.isHidden('[data-ga-ui=start]'));
  assert.ok(await page.isHidden('#album'));
  resume();
  await page.waitForSelector('[data-ga-ui=start]:enabled');
  assert.ok(await page.isHidden('#opening'));
  for (const error of ['module', 'json']) {
    fault = error;
    await page.reload();
    await retry.waitFor();
    assert.match(await page.textContent('#opening-note'), /没送到/);
    assert.ok(await page.isHidden('#album'));
    assert.ok(await page.isHidden('[data-tier]'));
    fault = null;
    await retry.click();
    await page.waitForSelector('[data-ga-ui=start]:enabled');
    assert.equal(page.url(), entry);
    assert.equal(await page.textContent('#tier-title'), '严格委托');
    assert.match(await page.textContent('#album'), /灯塔/);
    assert.equal(await page.textContent('#pass-floor'), '$7,500');
    await page.click('[data-tier="practice"]');
    assert.equal(await page.textContent('#pass-stamps'), '3 枚');
    assert.equal(await page.textContent('#pass-points'), '45 分');
    await page.click('[data-tier="strict"]');
  }
  await page.click('[data-ga-ui=start]');
  await page.waitForSelector('.ticket');
  assert.equal(await page.locator('.ticket').count(), 3);
  const initial = await page.evaluate(() => window.__GA__.snapshot());
  requests.length = 0;
  await page.goto(entry.replace('/game/', '/'));
  await page.waitForSelector('body.painted');
  await page.click('[data-ga-ui=start]');
  assert.deepEqual(await page.evaluate(() => window.__GA__.snapshot()), initial);
  assert.deepEqual(requests.sort(), ['/game/assets/market-town.png', '/game/assets/owl-broker.png', '/index.html']);
  assert.ok(await page.locator('.invitation img').evaluate(img => img.naturalWidth > 0));
  await page.goto(entry.replace('/game/', '/') + '&private=do-not-copy&daily=2024-02-29#mine');
  await page.waitForSelector('#daily[open]');
  assert.equal(await page.inputValue('#daily-link'), 'http://kachi.test/index.html?daily=2024-02-29');
  assert.ok(await page.isVisible('#daily-share'));
  await page.click('#daily-start');
  assert.equal(await page.evaluate(() => window.__GA__.snapshot().seed), 20240229);
  console.log('Root entry: same first station with one document and two image requests');
  console.log('Slow load recovers, failed module and manifest can retry without losing scenario or difficulty');
} finally {
  await browser.close();
}

const mapBrowser = await chromium.launch();
try {
  const offline = new URL('../../exports/kachi-investor.html?seed=1042', import.meta.url).href;
  const page = await mapBrowser.newPage({ locale:'zh-CN', hasTouch:true, reducedMotion:'reduce' });
  page.setDefaultTimeout(3000);
  for (const [width, height] of [[1360,860],[1024,700],[940,680],[390,844],[320,568],[844,390],[640,375]]) {
    await page.setViewportSize({width,height});
    await page.goto(offline);
    await page.waitForSelector('[data-ga-ui=start]:enabled');
    assert.ok(await page.locator('#ready').evaluate(el => el.scrollHeight <= el.clientHeight + 1), width+'px start panel clips');
    const markers = page.locator('#atlas [data-preview]');
    assert.equal(await markers.count(), 6);
    const snapshot = () => page.evaluate(() => window.__GA__.snapshot());
    const before = await snapshot();
    for (let i=0;i<6;i++) {
      const mark = markers.nth(i);
      await mark.tap();
      assert.equal(await mark.getAttribute('aria-pressed'), 'true');
      const box = await mark.boundingBox();
      assert.ok(box.width >= 44 && box.height >= 44);
      assert.ok(box.x >= 0 && box.x + box.width <= width+0.1);
      assert.match(await page.innerText('#atlas-detail'), new RegExp('第 *'+(i+1)+' *站'));
      assert.ok(await page.isVisible('#atlas-detail'));
      assert.equal(await page.locator('#atlas [aria-pressed=true]').count(),1);
    }
    assert.match(await page.innerText('#atlas-detail'), /数字金库/);
    assert.ok(await page.locator('#ready').evaluate(el => el.scrollHeight <= el.clientHeight + 1), width+'px preview clips');
    await markers.last().press('ArrowRight');
    assert.equal(await markers.first().getAttribute('aria-pressed'),'true');
    assert.ok(await markers.first().evaluate(el => el === document.activeElement));
    assert.match(await page.innerText('#atlas-detail'), /经纪小屋/);
    assert.deepEqual(await snapshot(), before);
    assert.ok(await page.evaluate(() => ['ready','atlas','atlas-detail'].every(id => {
      const el=document.getElementById(id);
      return el.scrollWidth <= el.clientWidth + 1;
    })), width+'px atlas overflow');
    await page.tap('[data-ga-ui=start]');
    await page.tap('[data-ga-action="allocate-balanced"]');
    const atSecond = await snapshot();
    await page.reload();
    await page.waitForSelector('#continue-trip');
    assert.equal(await markers.nth(1).getAttribute('aria-current'),'location');
    assert.match(await markers.first().getAttribute('aria-label'), /已盖章/);
    await markers.last().tap();
    await page.tap('#continue-trip');
    assert.deepEqual(await snapshot(), atSecond);
    await page.evaluate(() => sessionStorage.clear());
  }
  console.log('Six-stop previews are reachable without changing the trip on portrait, landscape and desktop screens');
} finally {
  await mapBrowser.close();
}

const idleBrowser = await chromium.launch();
try {
  const page = await idleBrowser.newPage({viewport: {width: 390, height: 844}, locale: 'zh-CN'});
  await page.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window);
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    window.frameCount = window.streetCount = 0;
    window.requestAnimationFrame = f => raf(time => {
      window.frameCount++;
      f(time);
    });
    CanvasRenderingContext2D.prototype.drawImage = function(...args) {
      if (this.canvas.id === 'plate') window.streetCount++;
      return draw.apply(this, args);
    };
  });
  const idle = async label => {
    await page.waitForTimeout(320);
    await page.evaluate(() => { window.frameCount = 0; });
    await page.waitForTimeout(250);
    assert.equal(await page.evaluate(() => window.frameCount), 0, label);
  };
  const advancing = async () => {
    const prior = await page.evaluate(() => window.streetCount);
    await page.waitForFunction(n => window.streetCount >= n + 3, prior, {timeout: 2500});
  };
  await page.goto(new URL('../../exports/kachi-investor.html?seed=72', import.meta.url).href);
  await page.waitForSelector('body.painted');
  await idle('the atlas does not request frames while waiting for input');
  await page.click('[data-ga-ui=start]');
  await advancing();
  await page.click('#pause');
  await idle('a paused trip consumes no animation frames');
  await page.click('[data-ga-ui=resume]');
  await advancing();
  await page.emulateMedia({reducedMotion:'reduce'});
  await idle('reduced motion stops the street loop');
  const snap = await page.evaluate(() => window.__GA__.snapshot());
  const before = await page.evaluate(() => window.streetCount);
  await page.setViewportSize({width:640, height:480});
  await page.waitForFunction(n => window.streetCount > n, before, {timeout:2500});
  await idle('resize wakes one static paint and then settles');
  await page.emulateMedia({reducedMotion:'no-preference'});
  await advancing();
  assert.deepEqual(await page.evaluate(() => window.__GA__.snapshot()),snap);
  console.log('Street frames stop and restart on readiness, pause, preferences and viewport changes');
} finally {
  await idleBrowser.close();
}
