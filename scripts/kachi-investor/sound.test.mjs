// Render the production synthesizer with Chromium's Web Audio engine. The
// offline destination measures PCM, independent of speaker volume or load.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { chromium } from 'playwright';

const source = readFileSync(new URL('../../games/kachi-investor/game/sound.js', import.meta.url));
const moduleURL = 'data:text/javascript;base64,' + source.toString('base64');

async function render(page, sampleRate, cue) {
  return page.evaluate(async ({ moduleURL, sampleRate, cue }) => {
    const ctx = new OfflineAudioContext(1, sampleRate * 1.5, sampleRate);
    let created = 0;
    window.AudioContext = class {
      constructor() { created++; return ctx; }
    };
    const button = document.createElement('button');
    const { setupSound, receiptSound } = await import(moduleURL + '#' + sampleRate + cue);
    setupSound(button);
    const hit = outcome => receiptSound({points: 20, maxPoints: 20}, outcome);
    hit('won');
    if (created || button.getAttribute('aria-pressed') !== 'false') throw Error('not muted by default');
    button.click();
    if (cue === 'sealed') hit(null);
    else if (cue === 'missed') receiptSound({ points: 0, maxPoints: 20 }, null);
    else if (cue === 'rapid') {
      for (let i = 0; i < 16; i++) hit('won');
      hit('lost');
    } else hit(cue === 'lost' ? 'lost' : 'won');

    // Interrupt between paper pickup and stamp, with delayed notes pending.
    const interrupt = ['mute', 'unmute', 'replay'].includes(cue);
    const pause = interrupt && ctx.suspend(0.10);
    const output = ctx.startRendering();
    if (interrupt) {
      await pause;
      if (cue === 'replay') window.dispatchEvent(new Event('ga:run-state'));
      else {
        button.click();
        hit('lost');
        if (cue === 'unmute') button.click();
      }
      await ctx.resume();
    }

    const pcm = (await output).getChannelData(0);
    function peak(from, to = 1.5) {
      let max = 0;
      for (let i = Math.round(from * sampleRate); i < Math.round(to * sampleRate); i++) {
        max = Math.max(max, Math.abs(pcm[i]));
      }
      return max;
    }
    return { created, peak: peak(0), early: peak(0, 0.08), hush: peak(0.12),
      before: peak(0.20, 0.28), stamp: peak(0.28, 0.32),
      melody: peak(0.36, 0.41), late: peak(0.76), end: peak(1.35) };
  }, { moduleURL, sampleRate, cue });
}

test('Kachi receipt and ending signals, interruption and silence', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    for (const rate of [44100, 48000]) {
      const results = {};
      for (const cue of ['sealed', 'missed', 'won', 'lost', 'rapid', 'mute', 'unmute', 'replay']) {
        const r = results[cue] = await render(page, rate, cue);
        assert.equal(r.created, 1, cue);
        assert.ok(r.peak > 0.01 && r.peak < 1, cue);
        assert.equal(r.end, 0, cue);
      }
      const { sealed, missed, won, lost, rapid, mute, unmute, replay } = results;
      assert.ok(sealed.early > missed.early && missed.early > 0.01);
      assert.equal(won.before, 0);
      assert.ok(won.stamp > 0.05 && won.melody > 0.03 && won.late > 0.03);
      assert.equal(lost.late, 0);
      assert.equal(rapid.late, 0);
      assert.equal(mute.hush, 0);
      assert.equal(replay.hush, 0);
      assert.equal(unmute.late, 0);
      console.log(rate, 'Hz, peak', won.peak.toFixed(4), 'stamp', won.stamp.toFixed(4),
        'win tail', won.late.toFixed(4), 'loss tail', lost.late, 'mute', mute.hush, 'replay', replay.hush);
    }
  } finally { await browser.close(); }
});
