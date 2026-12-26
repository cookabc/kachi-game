// Serve only the local static export. Deliberately delay or fail one resource.
// The standalone HTML has no module requests to intercept.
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
  console.log('Root entry: same first station with one document and two image requests');
  console.log('Slow load recovers, failed module and manifest can retry without losing scenario or difficulty');
} finally {
  await browser.close();
}
