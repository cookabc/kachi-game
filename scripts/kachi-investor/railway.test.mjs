// Exercise the six stops with actual pointer hits, including the area painted
// with SVG. A click on a shop must never submit the ticket underneath.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const entry = new URL(process.env.KACHI_URL || new URL('../../exports/kachi-investor.html', import.meta.url));
entry.searchParams.set('seed', 1042);
entry.searchParams.delete('fast');
const browser = await chromium.launch();

async function trip(viewport, reducedMotion) {
  const phone = viewport.width < 600;
  const page = await browser.newPage({ viewport, hasTouch: phone, reducedMotion, locale: 'zh-CN' });
  page.setDefaultTimeout(5000);
  const press = selector => phone ? page.tap(selector) : page.click(selector);
  const position = () => page.evaluate(() => {
    const track = document.querySelector('#track').getBoundingClientRect();
    const car = document.querySelector('.platform').getBoundingClientRect();
    return (car.left - track.left) / car.width;
  });
  const parked = async stop => {
    assert.ok(Math.abs(await position() - stop) < .002, 'car should be at stop ' + stop);
    const sign = page.locator('[aria-current=step]');
    assert.equal(await sign.getAttribute('data-stop'), String(stop));
    const slot = await sign.boundingBox();
    const train = await page.locator('.kachi-tram').boundingBox();
    assert.ok(train.x >= slot.x - 1 && train.x + train.width <= slot.x + slot.width + 1);
    if (phone) {
      const scene = await page.locator('.kachi-skyline').boundingBox();
      const contact = train.y + train.height * 82 / 84;
      const rail = scene.y + scene.height * 105 / 112;
      assert.ok(Math.abs(contact - rail) < 1, 'wheels must rest on the rail');
    }
  };
  try {
    await page.goto(entry.href);
    await press('[data-ga-ui=start]');
    await parked(0);
    if (phone) {
      const snapshot = () => page.evaluate(() => window.__GA__.snapshot());
      const before = await snapshot();
      const row = await page.locator('#track').boundingBox();
      for (let i = 0; i < 6; i++) {
        await page.touchscreen.tap(row.x + (i + .5) * row.width / 6, row.y + row.height / 2);
        assert.ok(await page.isVisible('#compare[open]'));
        assert.match(await page.textContent('#compare-title'), new RegExp('第 ' + (i + 1) + ' 站'));
        await press('#compare-close');
      }
      assert.deepEqual(await snapshot(), before);
    }
    await press('[data-ga-action=allocate-balanced]');
    if (reducedMotion === 'reduce') {
      await parked(1);
      assert.equal(await page.evaluate(() => document.querySelector('#track').getAnimations({subtree:true}).length), 0);
    } else {
      // Freeze between stops, then take the next ticket without waiting for
      // the carriage. Its starting position must still be between stops.
      const mid = await page.evaluate(() => {
        const car = document.querySelector('.platform');
        const trip = car.getAnimations().find(a => a.animationName === 'tram-trip');
        trip.currentTime = 180;
        document.querySelector('#pause').click();
        return trip.playState;
      });
      assert.equal(mid, 'paused');
      const held = await position();
      assert.ok(held > 0 && held < 1);
      await page.waitForTimeout(100);
      assert.equal(await position(), held);
      const from = await page.evaluate(() => {
        document.querySelector('[data-ga-ui=resume]').click();
        document.querySelector('[data-ga-action=order-limit]').click();
        return parseFloat(document.querySelector('.platform').style.getPropertyValue('--from')) / 100;
      });
      assert.ok(Math.abs(from - held) < .025, 'second ticket teleported the carriage');
      await page.waitForFunction(() => !document.querySelector('.platform').getAnimations().length);
      await parked(2);
    }
    await press('[data-stop="0"]');
    assert.equal(await page.locator('.alternative').count(), 3);
    await press('#compare-close');
    await page.evaluate(() => window.__GA__.reset(1042));
    await parked(0);
    assert.equal(await page.locator('.platform.travel').count(), 0);
    console.log(viewport.width, reducedMotion, 'shops, travel, compare and replay passed');
  } finally {
    await page.close();
  }
}

try {
  for (const viewport of [{width:390,height:844}, {width:1280,height:800}]) {
    for (const mode of ['no-preference', 'reduce']) await trip(viewport, mode);
  }
} finally {
  await browser.close();
}
