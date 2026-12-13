// Run after npm run build, or set KACHI_URL to an HTTP game entry.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const entry = process.env.KACHI_URL || new URL('../../exports/kachi-investor.html', import.meta.url);
const browser = await chromium.launch();
const sizes = [[375, 667], [360, 740], [390, 844], [375, 812], [360, 800], [430, 932], [320, 568]];
try {
  const page = await browser.newPage({ hasTouch: true, reducedMotion: 'reduce', locale: 'zh-CN' });
  for (const tier of ['standard', 'practice', 'strict']) {
    const url = new URL(entry);
    url.searchParams.set('tier', tier);
    await page.goto(url.href);
    await page.tap('[data-ga-ui="start"]:enabled');
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      const { errors, seen, margin } = await page.evaluate(() => {
        const game = window.__GA__;
        const errors = [];
        const seen = new Set();
        let margin = innerHeight;
        // Include a cash-only opening (long receipt at the order desk), both
        // wallet variants, and missed stamps as well as successful choices.
        for (const seed of [1042, 1, 21, 42]) {
          for (const choice of [0, 1, 2]) {
            game.reset(seed);
            for (let i = 0; i < 6 && game.status() === 'playing'; i++) {
              seen.add(i);
              const fail = message => errors.push({ seed, choice, stop: i + 1, message });
              if (document.documentElement.scrollWidth > innerWidth) {
                fail(`horizontal overflow at ${innerWidth}px: page ${document.documentElement.scrollWidth}px, pause edge ${document.querySelector('#pause').getBoundingClientRect().right}px`);
              }
              const buttons = [...document.querySelectorAll('.ticket'), document.querySelector('#mission')];
              if (buttons.length !== 4) fail('missing choice');
              for (const button of buttons) {
                const rect = button.getBoundingClientRect();
                if (rect.width < 44 || rect.height < 44) fail('small hit target');
                // On the shortest screens every ticket must be reachable by scrolling.
                if (innerHeight < 660) button.scrollIntoView({ block: 'center' });
                const box = button.getBoundingClientRect();
                const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
                if (!button.contains(hit)) fail('obstructed choice');
                if (box.bottom > innerHeight || box.top < 0) fail('cut off by viewport');
                margin = Math.min(margin, innerHeight - box.bottom);
              }
              game.step(game.legalActions()[choice]);
            }
          }
        }
        return { errors, seen: seen.size, margin };
      });
      console.log(tier, width, height, 'minimum bottom margin', Math.round(margin), 'px');
      assert.equal(seen, 6);
      assert.deepEqual(errors, []);
    }
  }
  // Wide numeric glyphs can push pause offscreen when the balance includes cents.
  await page.addStyleTag({ content: '.hud .stats dd { font-family: monospace; letter-spacing: .04em }' });
  for (const width of [390, 430, 480, 481]) {
    await page.setViewportSize({ width, height: 844 });
    const edge = await page.evaluate(() => {
      const game = window.__GA__;
      game.reset(1042);
      for (let i = 0; i < 5; i++) game.step(game.legalActions()[0]);
      return document.querySelector('#pause').getBoundingClientRect().right;
    });
    assert.ok(edge <= width, `pause edge ${edge}px exceeds ${width}px with wide digits`);
  }
} finally {
  await browser.close();
}
