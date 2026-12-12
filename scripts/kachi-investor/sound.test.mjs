// Render the production synthesizer with Chromium's Web Audio engine. The
// offline destination measures PCM, independent of speaker volume or load.
// Set KACHI_AUDIO_DIR for a 48 kHz cue reel and its measured cue sheet.
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { chromium } from 'playwright';

const source = readFileSync(new URL('../../games/kachi-investor/game/sound.js', import.meta.url));
const moduleURL = 'data:text/javascript;base64,' + source.toString('base64');
const cues = ['sealed', 'missed', 'brake', 'lost', 'empty', 'won', 'gift'];
const directory = process.env.KACHI_AUDIO_DIR;

async function render(page, sampleRate, cue) {
  const record = !!directory && sampleRate === 48000 && cues.includes(cue);
  return page.evaluate(async ({ moduleURL, sampleRate, cue, record }) => {
    const ctx = new OfflineAudioContext(1, sampleRate * 1.5, sampleRate);
    let created = 0;
    window.AudioContext = class {
      constructor() { created++; return ctx; }
    };
    const button = document.createElement('button');
    const { setupSound, receiptSound } = await import(moduleURL + '#' + sampleRate + cue);
    setupSound(button);
    const hit = (outcome, mood) => receiptSound({ points: 20, maxPoints: 20 }, outcome, mood);
    hit('won');
    if (created || button.getAttribute('aria-pressed') !== 'false') throw Error('not muted by default');
    button.click();
    if (cue === 'sealed') hit(null);
    else if (cue === 'missed') receiptSound({ points: 0, maxPoints: 20 }, null);
    else if (cue === 'brake') hit(null, 'brake');
    else if (cue === 'empty' || cue === 'hide') hit('lost', 'empty');
    else if (cue === 'gift') hit(null, 'gift');
    else if (cue === 'rapid') {
      for (let i = 0; i < 16; i++) {
        hit('won', 'win');
        hit('lost', 'empty');
        hit(null, 'gift');
      }
      hit('lost');
    } else if (cue === 'lost') hit('lost');
    else if (cue === 'won') hit(null, 'win');
    else hit('won');

    // Interrupt pending notes and attacks at different points in the sequence.
    const at = { mute: 0.10, unmute: 0.10, replay: 0.62, hide: 0.31 }[cue];
    const pause = at && ctx.suspend(at);
    const output = ctx.startRendering();
    if (at) {
      await pause;
      if (cue === 'replay') window.dispatchEvent(new Event('ga:run-state'));
      else if (cue === 'hide') window.dispatchEvent(new Event('pagehide'));
      else {
        button.click();
        hit('lost', 'empty');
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
    const levels = {
      peak: peak(0), early: peak(0, 0.08), end: peak(1.35),
      beforeStamp: peak(0.20, 0.28), stamp: peak(0.28, 0.32), melody: peak(0.36, 0.41),
      catch: peak(0.35, 0.38), beforeCatch: peak(0.335, 0.35),
      coin: peak(0.42, 0.45), stop: peak(0.64, 0.68),
      fold: peak(0.72, 0.81), late: peak(0.81),
    };
    if (at) levels.afterCut = peak(at + 0.02);
    if (cue === 'gift') levels.notes = [0.02, 0.115, 0.21].map(t => peak(t, t + 0.025));
    if (record) {
      const data = new DataView(new ArrayBuffer(pcm.length * 2));
      for (let i = 0; i < pcm.length; i++) data.setInt16(i * 2, Math.round(pcm[i] * 32767), true);
      const bytes = new Uint8Array(data.buffer);
      let raw = '';
      for (let i = 0; i < bytes.length; i += 16384) raw += String.fromCharCode(...bytes.subarray(i, i + 16384));
      return { created, levels, audio: btoa(raw) };
    }
    return { created, levels };
  }, { moduleURL, sampleRate, cue, record });
}

function writeReel(frames, measurements) {
  const pcm = Buffer.concat(frames);
  const header = Buffer.alloc(44);
  header.write('RIFF');
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVEfmt ', 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(48000, 24);
  header.writeUInt32LE(96000, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcm.length, 40);
  mkdirSync(directory, { recursive: true });
  writeFileSync(join(directory, 'cues.wav'), Buffer.concat([header, pcm]));
  const clips = cues.map((cue, i) => ({ cue, startSeconds: i * 1.5 }));
  const report = { source: 'Chromium OfflineAudioContext', sampleRate: 48000, clips, measurements };
  writeFileSync(join(directory, 'cues.json'), JSON.stringify(report, null, 2) + '\n');
}

test('Kachi receipt and ending signals, interruption and silence', async () => {
  const browser = await chromium.launch();
  const measurements = {}, frames = [];
  try {
    const page = await browser.newPage();
    for (const rate of [44100, 48000]) {
      const results = measurements[rate] = {};
      for (const cue of [...cues, 'rapid', 'mute', 'unmute', 'replay', 'hide']) {
        const { created, levels, audio } = await render(page, rate, cue);
        results[cue] = levels;
        if (audio) frames.push(Buffer.from(audio, 'base64'));
        assert.equal(created, 1, cue);
        assert.ok(levels.peak > 0.01 && levels.peak < 0.15, cue + ' peak ' + levels.peak);
        assert.ok(levels.early > 0.005, cue + ' prompt feedback');
        assert.equal(levels.end, 0, cue);
      }
      const { sealed, missed, brake, won, lost, empty, gift, rapid, mute, unmute, replay, hide } = results;
      assert.ok(sealed.early > missed.early && missed.early > 0.01);
      assert.equal(won.beforeStamp, 0);
      assert.ok(won.stamp > 0.05 && won.melody > 0.03 && won.fold > 0.01 && won.late > 0.03);
      assert.ok(brake.catch > 0.05 && brake.catch > brake.beforeCatch * 2);
      assert.ok(empty.coin > 0.035 && empty.stop > 0.05 && empty.late > 0);
      assert.ok(gift.notes.every(peak => peak > 0.03));
      for (const cue of [lost, gift, brake]) assert.equal(cue.late, 0);
      // Web Audio mixes Float32 samples. Different graph sizes can shift
      // individual peaks by a few units in the last place.
      for (const key of Object.keys(lost)) {
        assert.ok(Math.abs(rapid[key] - lost[key]) < 1e-6, 'rapid inputs changed ' + key);
      }
      for (const cue of [mute, replay, hide]) assert.equal(cue.afterCut, 0);
      assert.ok(unmute.afterCut > 0.01 && unmute.late === 0);
      console.log(rate, 'Hz, peak', Math.max(...Object.values(results).map(r => r.peak)).toFixed(4),
        'brake', brake.catch.toFixed(4), 'coin', empty.coin.toFixed(4), 'stamp', won.stamp.toFixed(4),
        'fold', won.fold.toFixed(4), 'mute', mute.afterCut, 'replay', replay.afterCut);
    }
    if (directory) writeReel(frames, measurements);
  } finally { await browser.close(); }
});
