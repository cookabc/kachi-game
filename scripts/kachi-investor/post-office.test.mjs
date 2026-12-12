// Play three complete trips. Only the six commission decisions use the
// informed baseline. All letter choices are made via the visible controls.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { act } from '../../games/kachi-investor/agents/informed.mjs';

const url = new URL(process.env.KACHI_URL || new URL('../../exports/kachi-investor.html', import.meta.url));
url.searchParams.set('seed', 1042);
const browser = await chromium.launch();
const errors = [];
const phone = { width: 390, height: 844 };
const page = await browser.newPage({ viewport: phone, hasTouch: true, reducedMotion: 'reduce', locale: 'zh-CN' });
page.setDefaultTimeout(5000);
page.on('pageerror', error => errors.push(error.message));
page.on('response', r => { if (r.status() >= 400) errors.push(r.url()); });
if (url.protocol === 'file:') page.on('request', r => { if (/^https?:/.test(r.url())) errors.push(r.url()); });
const press = selector => page.tap(selector);
const pick = (name, value) => press(`[data-pick="${name}"][data-value="${value}"]`);
const snapshot = () => page.evaluate(() => ({
  state: window.__GA__.snapshot(),
  history: document.getElementById('recent-runs').textContent,
}));
const shot = label => page.screenshot({ path: 'exports/kachi-previews/letter-' + label + '.png' });

async function checkDialog(tag) {
  for (const [width, height] of [[320,568], [360,800], [844,390], [1280,720], [390,844]]) {
    await page.setViewportSize({ width, height });
    const dims = await page.locator('#post-office').evaluate(d => ({
      open: d.open,
      width: d.scrollWidth - d.clientWidth,
      height: d.scrollHeight - d.clientHeight,
      focus: d.contains(document.activeElement),
    }));
    assert.ok(dims.open && dims.focus && dims.width <= 1, tag + ' ' + width + ' ' + JSON.stringify(dims));
    if (height >= 720) assert.ok(dims.height <= 1, tag + ' ' + width + ' ' + JSON.stringify(dims));
  }
  await shot(tag);
}
async function win(seed) {
  for (let i = 0; i < 6; i++) {
    const args = await page.evaluate(() => ({ observation: window.__GA__.env.observe(), legal: window.__GA__.legalActions() }));
    await press(`[data-ga-action="${act(args)}"]`);
  }
  const { state } = await snapshot();
  assert.equal(state.score, 100);
  assert.equal(state.seed, seed);
  assert.equal(await page.locator('.fanfare i, .honours .postage').evaluateAll(nodes =>
    nodes.flatMap(n => n.getAnimations()).length), 0);
  assert.ok(await page.isVisible('#letter-open'));
}
async function wrong(pattern) {
  await press('#deliver');
  assert.match(await page.textContent('#post-hint'), pattern);
  assert.equal(await page.locator('.mail-reward').count(), 0);
}
async function solve(prize, count, before) {
  await press('#deliver');
  assert.match(await page.textContent('.mail-reward strong'), prize);
  assert.match(await page.textContent('.mail-reward p'), new RegExp(count + '/3'));
  assert.deepEqual(await snapshot(), before);
}
try {
  await page.goto(url.href);
  await press('#album');
  assert.equal(await page.locator('.collect:disabled').count(), 3);
  await page.keyboard.press('Escape');
  await press('[data-ga-ui="start"]');
  await win(1042);
  const first = await snapshot();
  await press('#letter-open');
  await checkDialog('bread');
  assert.ok(await page.isDisabled('#deliver'));
  await pick('level', 0);
  await wrong(/还差/);
  await pick('level', 2);
  await wrong(/再压低/);
  await pick('level', 1);
  await solve(/麦香小屋/, 1, first);
  await checkDialog('bread-won');
  assert.match(await page.textContent('#speech'), /麦香小屋.*再玩/);
  await press('#post-close');
  await press('.speech');
  await pick('level', 1);
  await solve(/麦香小屋/, 1, first);
  await press('[data-post-next]');
  assert.match(await page.textContent('#speech'), /情景 1043.*灯塔/);
  await win(1043);
  const second = await snapshot();
  await press('.speech');
  assert.ok(await page.isDisabled('[data-nudge="-1"]'));
  await wrong(/往上/);
  for (let i = 0; i < 10; i++) await press('[data-nudge="1"]');
  assert.ok(await page.isDisabled('[data-nudge="1"]'));
  await wrong(/往下/);
  await checkDialog('light');
  await press('[data-nudge="-1"]');
  await press('[data-nudge="-1"]');
  await solve(/海湾灯火/, 2, second);
  await press('[data-post-next]');
  assert.match(await page.textContent('#speech'), /情景 1044.*邮局/);
  await win(1044);
  const third = await snapshot();
  await press('#letter-open');
  await pick('network', '帆岛');
  assert.ok(await page.isDisabled('#deliver'));
  await pick('amount', 50);
  await wrong(/换条路/);
  await pick('network', '云港');
  await wrong(/先送一枚/);
  await checkDialog('post');
  await pick('amount', 1);
  await solve(/飞翼信封/, 3, third);
  assert.match(await page.textContent('#post-title'), /金牌邮差/);
  await checkDialog('gold');
  assert.match(await page.textContent('#speech'), /金牌邮差/);
  await press('[data-album]');
  await checkDialog('album');
  await press('#post-close');
  assert.deepEqual(await snapshot(), third);
  await page.reload();
  await page.focus('#album');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.collect.earned');
  assert.equal(await page.locator('.collect.earned').count(), 3);
  const ready = await snapshot();
  await press('[data-letter="1042"]');
  await pick('level', 1);
  await solve(/麦香小屋/, 3, ready);
  assert.match(await page.textContent('#post-title'), /又帮上忙/);
  assert.equal(await page.locator('[data-post-next]').count(), 0);
  await page.keyboard.press('Escape');
  assert.ok(await page.isVisible('#ready'));
  assert.deepEqual(errors, []);
  console.log('Three trips, wrong answers, all stamps, ledger isolation, reload, keyboard, replay and five dialog sizes passed');
} finally {
  await browser.close();
}
