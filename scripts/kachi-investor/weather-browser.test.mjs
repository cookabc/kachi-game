import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { act } from '../../games/kachi-investor/agents/informed.mjs';

const browser = await chromium.launch();
const source = process.env.KACHI_URL || new URL('../../exports/kachi-investor.html', import.meta.url).href;
const errors = [];
const snapshot = page => page.evaluate(() => ({
  run:window.__GA__.snapshot(), local:Object.entries(localStorage), session:Object.entries(sessionStorage),
  state:document.documentElement.dataset.gaState, address:location.search
}));

async function open(width,height,query='?seed=1042') {
  const page = await browser.newPage({viewport:{width,height},hasTouch:true,reducedMotion:'reduce'});
  page.setDefaultTimeout(5000);
  page.on('pageerror', e => errors.push(e.message));
  if (source.startsWith('file:')) page.on('request', request=>{
    if (/^https?:/.test(request.url())) errors.push(request.url());
  });
  await page.goto(source+query);
  await page.waitForSelector('body.painted');
  return page;
}

async function fits(page, area) {
  const problems = await page.evaluate(() => {
    const list=[];
    for(const el of document.querySelectorAll('#weather, #weather-body, .weather-readout, .weather-task, .weather-skies button, #weather table, .weather-tickets button')){
      if (el.scrollWidth>el.clientWidth+1) list.push([el.className||el.nodeName,el.scrollWidth,el.clientWidth]);
    }
    for(const el of document.querySelectorAll('#weather button:enabled')){
      const rect=el.getBoundingClientRect();
      if(rect.width<43.9 || rect.height<43.9)list.push([el.textContent,rect.width,rect.height]);
    }
    return list;
  });
  assert.deepEqual(problems,[],area+' '+JSON.stringify(problems));
}

async function independent(page) {
  await page.tap('[data-practice]');
  const choices = ['allocate-balanced','order-limit','buy-pine','call-1','leverage-2','wallet-verify'];
  for (const [i,choice] of choices.entries()) {
    await fits(page,'practice station '+i);
    assert.equal(await page.locator('.weather-tickets button').count(),3);
    assert.equal(await page.locator('.weather-report,[data-ga-prompt]:visible').count(),0);
    assert.doesNotMatch(await page.innerText('#weather-body'),/undefined|NaN|本局到期|试跑回执|本次得分|答案/);
    const current = page.locator(`[data-pick="${choice}"]`);
    assert.equal(await current.getAttribute('data-index'),String(i));
    await current.tap();
    assert.equal(await page.locator('[data-pick]').count(),0);
    assert.match(await page.innerText('.weather-receipt'),/站后余额/);
    assert.doesNotMatch(await page.innerText('.weather-receipt'),/NaN|undefined/);
    await fits(page,'receipt '+i);
    await page.click('[data-advance]');
  }
  await page.waitForSelector('.weather-report');
  assert.match(await page.innerText('.weather-slogan'),/独立试跑/);
  await page.click('[data-home]');
}

async function preview() {
  for(const [width,height] of [[320,568],[390,844],[375,667],[640,375],[1024,700],[1280,800]]) {
    const page=await open(width,height);
    const before=await snapshot(page);
    await page.tap('#weather-sample');
    await page.waitForSelector('#weather[open]');
    await fits(page,'sample '+width);
    assert.match(await page.innerText('.weather-slogan'),/示范票.*6 张票/);
    assert.deepEqual(await page.locator('.weather-path polyline').evaluateAll(lines=>lines.map(el=>el.points.length).sort()),[6,7,7]);
    await page.click('[data-mode=drawdown]');
    assert.match(await page.innerText('.weather-axis'),/最大回撤/);
    await page.focus('.weather-scrub');
    await page.keyboard.press('End');
    assert.equal(await page.getAttribute('[data-at="6"]','aria-pressed'),'true');
    assert.match(await page.innerText('.weather-over'),/第 5 站.*未到本站/);
    await fits(page,'early stop '+width);
    await page.focus('[data-at="6"]');
    await page.keyboard.press('ArrowRight');
    assert.equal(await page.getAttribute('[data-at="0"]','aria-pressed'),'true');
    await page.locator('.weather-scrub').scrollIntoViewIfNeeded();
    const box = await page.locator('.weather-scrub').boundingBox();
    await page.touchscreen.tap(box.x+box.width/2,box.y+box.height/2);
    assert.equal(await page.inputValue('.weather-scrub'),'3');
    await page.tap('[data-at="5"]');
    const falling=await page.innerText('.weather-details h3');
    await page.tap('[data-sky="0"]');
    assert.notEqual(await page.innerText('.weather-details h3'),falling);
    for(const i of [0,1,2]) {
      await page.click(`[data-sky="${i}"]`);
      for(const at of [0,1,2,3,4,5,6]) {
        await page.click(`[data-at="${at}"]`);
        assert.doesNotMatch(await page.innerText('.weather-details'),/undefined|NaN/);
      }
    }
    if(width===320 || width===390 || width===1280) await independent(page);
    assert.match(await page.innerText('.weather-slogan'),/示范票/);
    await page.keyboard.press('Escape');
    await page.waitForSelector('#weather:not([open])',{state:'attached'});
    await page.waitForFunction(()=>document.activeElement.id==='weather-sample');
    assert.deepEqual(await snapshot(page),before);
    await page.close();
  }
}

async function finish(query,daily=false) {
  const page=await open(390,844,query);
  if(daily)await page.click('#daily-start');
  else await page.click('[data-ga-ui=start]');
  for(let i=0;i<6;i++){
    const args=await page.evaluate(()=>({observation:window.__GA__.env.observe(),legal:window.__GA__.legalActions()}));
    await page.tap(`[data-ga-action="${act(args)}"]`);
  }
  await page.waitForSelector('.finale');
  const saved=await snapshot(page);
  await page.tap('[data-weather=original]');
  assert.match(await page.innerText('.weather-origin'), /本局选票.*100 分/);
  assert.match(await page.innerText('.weather-slogan'),/6 张票/);
  if(!daily){
    assert.equal(await page.innerText('[data-kind=rise] strong'),'$12,412.56');
    assert.equal(await page.innerText('[data-kind=fall] strong'),'$8,279.28');
    assert.equal(await page.innerText('[data-kind=swing] strong'),'$10,007.58');
  }
  await independent(page);
  assert.match(await page.innerText('.weather-origin'), /本局选票.*100 分/);
  await page.tap('#weather-close');
  await page.waitForFunction(()=>document.activeElement.dataset.weather==='original');
  assert.deepEqual(await snapshot(page),saved);
  await page.tap('.balance-open');
  assert.equal(await page.locator('[data-ledger-stop]').count(),6);
  await page.close();
}

try {
  const link=await open(390,844,'?seed=1042#weather');
  await link.waitForSelector('#weather[open]');
  await link.click('#weather-close');
  await link.waitForFunction(()=>!location.hash);
  assert.equal((await snapshot(link)).state,'ready');
  await link.close();
  await preview();
  await finish('?seed=1042');
  await finish('?daily=2024-02-29#weather',true);
  assert.deepEqual(errors,[]);
  console.log('Weather station: six layouts, three paths, touch and keyboard, all practice stops, original and daily isolation');
}finally{await browser.close()}
