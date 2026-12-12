// Run after npm run build, or point KACHI_URL at the HTTP package.
// Inspect the frame in which input commits, so CI load can't hide a short
// reaction or make an intentional rapid restart wait for the last frame.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { act } from '../../games/kachi-investor/agents/informed.mjs';

const url = new URL(process.env.KACHI_URL || new URL('../../exports/kachi-investor.html', import.meta.url));
url.searchParams.set('seed', 1042);
url.searchParams.set('tier', 'standard');
url.searchParams.delete('fast');

function observeReactions() {
  const owl = document.getElementById('owl');
  const guide = document.getElementById('guide');
  const moves = clip => clip.effect.getKeyframes().some(key =>
    ['transform', 'scale', 'translate', 'rotate', 'offsetDistance'].some(k => k in key));
  const inspect = () => {
    const clips = owl.getAnimations({ subtree: true }).filter(moves);
    return {
      mood: guide.dataset.mood,
      pose: owl.dataset.mood,
      motion: clips.length,
      running: clips.filter(clip => clip.playState === 'running').length,
      transient: clips.filter(clip => clip.effect.getTiming().iterations !== Infinity)
        .map(clip => clip.animationName || clip.constructor.name).sort(),
    };
  };
  window.inspectOwl = inspect;
  window.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (button?.hasAttribute('data-ga-action') || ['retry-same', 'deliver'].includes(button?.id)) {
      window.inputFrame = inspect();
    }
  });
}

// Check the whole clipping boundary against the actual lines of text.
// A screenshot at one instant can miss a star crossing the final balance.
function safeFanfare() {
  const box = document.querySelector('.honours .fanfare');
  if (!box || !box.children.length) return false;
  const css = getComputedStyle(box);
  if (![css.overflowX, css.overflowY].every(mode => ['hidden', 'clip'].includes(mode))) return false;
  const area = box.getBoundingClientRect();
  if (!area.width || !area.height) return false;
  const clear = rect => rect.top >= area.bottom || rect.bottom <= area.top ||
    rect.right <= area.left || rect.left >= area.right;
  return ['.total', '[data-ga-cause]'].every(selector => {
    const range = document.createRange();
    range.selectNodeContents(document.querySelector(selector));
    return Array.from(range.getClientRects()).every(clear);
  });
}

async function trips(browser, viewport, reducedMotion) {
  const touch = viewport.width < 600;
  const page = await browser.newPage({ viewport, reducedMotion, hasTouch: touch, locale: 'zh-CN' });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const press = selector => touch ? page.tap(selector) : page.click(selector);
  const snapshot = () => page.evaluate(() => window.__GA__.snapshot());
  const frames = new Map();
  async function play(selector, expected) {
    await press(selector);
    const { mood, pose, motion, transient } = await page.evaluate(() => {
      const frame = window.inputFrame;
      delete window.inputFrame;
      return frame;
    });
    assert.equal(mood, expected, selector);
    assert.equal(pose, mood, 'owl pose disagrees with guide state');
    if (reducedMotion === 'reduce') assert.equal(motion, 0, mood);
    else if (expected === 'idle') assert.deepEqual(transient, [], 'replay retained the last reaction');
    else assert.ok(transient.length > 0, 'no movement at ' + mood);
    if (frames.has(mood)) assert.deepEqual(transient, frames.get(mood), 'stacked or missing ' + mood);
    frames.set(mood, transient);
  }
  try {
    await page.goto(url.href);
    await page.evaluate(observeReactions);
    await press('[data-ga-ui="start"]');
    assert.ok(await page.isVisible('#owl svg'));
    const initial = await snapshot();
    const choose = (id, mood) => play(`[data-ga-action="${id}"]`, mood);
    const results = [];
    let walletSlot;
    for (const loss of [false, true]) {
      for (let index = 0; index < 6; index++) {
        const args = await page.evaluate(() => ({
          observation: window.__GA__.env.observe(), legal: window.__GA__.legalActions(),
        }));
        assert.equal(args.observation.index, index);
        if (!loss && index === 5) walletSlot = await snapshot();
        if (loss && index === 4) {
          await choose('leverage-5', 'brake');
          assert.ok((await snapshot()).result.walk.liquidated);
        } else if (loss && index === 5) {
          await choose('wallet-send', 'empty');
        } else {
          await choose(act(args), index === 5 ? 'win' : 'stamp');
        }
        if (!loss && index === 0) {
          const slot = await snapshot();
          await page.keyboard.press('Escape');
          assert.ok(await page.isVisible('#menu'));
          assert.equal(await page.evaluate(() => window.inspectOwl().running), 0, 'owl kept moving while paused');
          await page.keyboard.press('Escape');
          assert.deepEqual(await snapshot(), slot);
        }
      }
      const result = await snapshot();
      assert.equal(result.outcome, loss ? 'lost' : 'won');
      if (loss) assert.equal(result.cash, 0);
      else if (reducedMotion !== 'reduce') assert.ok(await page.evaluate(safeFanfare), 'confetti reaches the ledger');
      results.push(result);
      await play('#retry-same', 'idle');
      assert.deepEqual(await snapshot(), initial);
      assert.equal(await page.locator('.fanfare, .seal').count(), 0);
    }
    // Restore partway through a reaction without waiting for it to settle.
    await choose('allocate-cash', 'miss');
    async function restoreWallet() {
      const restored = await page.evaluate(saved => {
        window.__GA__.restore(saved);
        return window.inspectOwl();
      }, walletSlot);
      assert.equal(restored.mood, 'idle');
      assert.deepEqual(restored.transient, []);
      assert.deepEqual(await snapshot(), walletSlot);
    }
    await restoreWallet();
    await choose('wallet-verify', 'loss');
    const missed = await snapshot();
    assert.equal(missed.cause, 'mandates-missed');
    results.push(missed);
    await restoreWallet();
    await choose('wallet-test', 'win');
    await press('#letter-open');
    await press('[data-pick="level"][data-value="1"]');
    await play('#deliver', 'gift');
    await press('#post-close');
    assert.deepEqual(await snapshot(), results[0], 'collecting a stamp changed the win');
    assert.deepEqual(errors, []);
    console.log(viewport.width, reducedMotion, 'win, liquidation, loss, immediate replay and restore');
    return results;
  } finally {
    await page.close();
  }
}

const browser = await chromium.launch();
try {
  for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
    const normal = await trips(browser, viewport, 'no-preference');
    const reduced = await trips(browser, viewport, 'reduce');
    assert.deepEqual(reduced, normal, 'motion preference changed a committed result');
  }
} finally {
  await browser.close();
}
