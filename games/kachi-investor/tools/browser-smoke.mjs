import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {act} from '../agents/informed.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const out=path.join(root,'qa/browser-smoke');fs.mkdirSync(out,{recursive:true});
const base=process.env.KACHI_URL||'http://127.0.0.1:28409/game/index.html';
const browser=await chromium.launch({headless:true});const reports=[];
try{
 for(const [name,width,height] of [['desktop',1280,800],['tablet',768,1024],['phone',390,844],['small-phone',320,568]]){
  const context=await browser.newContext({viewport:{width,height},isMobile:width<601,hasTouch:width<601,reducedMotion:'reduce'});
  const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'?seed=1042');await page.waitForFunction(()=>window.__GA__);
  assert.equal(await page.evaluate(()=>document.documentElement.dataset.gaState),'ready');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,name+' horizontal overflow');
  await page.screenshot({path:path.join(out,name+'-opening.png'),fullPage:true});
  await page.locator('[data-ga-ui="start"]').click();
  assert.equal(await page.evaluate(()=>document.documentElement.dataset.gaState),'playing');
  const before=await page.evaluate(()=>JSON.stringify(__GA__.state()));
  await page.locator('#pause').click();
  assert.equal(await page.evaluate(()=>document.documentElement.dataset.gaState),'paused');
  assert.equal(await page.evaluate(()=>__GA__.step('allocate-balanced')),false);
  await page.locator('[data-ga-ui="resume"]').click();
  assert.equal(await page.evaluate(()=>JSON.stringify(__GA__.state())),before);
  await page.locator('#source-open').click();assert.equal(await page.locator('#sources').evaluate(d=>d.open),true);
  await page.keyboard.press('Escape');assert.equal(await page.locator('#sources').evaluate(d=>d.open),false);
  assert.equal(await page.evaluate(()=>document.documentElement.dataset.gaState),'paused');
  await page.locator('[data-ga-ui="resume"]').click();
  let turns=0;
  while(await page.evaluate(()=>__GA__.status()==='playing')){
   const view=await page.evaluate(()=>({observation:__KACHI__.rules.env.observe(__GA__.state()),legal:__GA__.legalActions()}));
   if(!view.observation.awaiting&&[0,3].includes(view.observation.index))await page.screenshot({path:path.join(out,name+'-'+view.observation.phase+'.png'),fullPage:true});
   const action=act(view),target=page.locator(`[data-ga-action="${action}"]`);
   if(width<601)await target.tap();else await target.click();turns++;
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,name+' horizontal overflow during run');
  }
  assert.equal(await page.evaluate(()=>__GA__.status()),'won');assert.equal(turns,12);
  await page.screenshot({path:path.join(out,name+'-ending.png'),fullPage:true});
  const capital=await page.evaluate(()=>__GA__.state().cash);
  await page.locator('#retry-same').click();
  assert.equal(await page.evaluate(()=>__GA__.state().cash),1000000);assert.equal(await page.evaluate(()=>__GA__.state().seed),1042);
  await page.locator('#pause').click();await page.locator('#next-seed').fill('1043');await page.locator('#use-seed').click();
  assert.equal(await page.evaluate(()=>__GA__.state().seed),1043);assert.equal(await page.evaluate(()=>document.documentElement.dataset.gaState),'ready');
  assert.deepEqual(errors,[],name+' uncaught browser errors');
  reports.push({name,width,height,turns,capital,success:true,errors});await context.close();
 }
 // A losing route, followed by retry, exercises the other ending.
 const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
 await p.goto(base+'?seed=1042');await p.waitForFunction(()=>window.__GA__);await p.locator('[data-ga-ui="start"]').click();
 while(await p.evaluate(()=>__GA__.status()==='playing')){
  const id=await p.evaluate(()=>{const s=__GA__.state(),a=__GA__.legalActions();return s.awaiting?'continue':a.find(x=>x.idle).id;});
  await p.locator(`[data-ga-action="${id}"]`).tap();
 }
 assert.equal(await p.evaluate(()=>__GA__.status()),'lost');await p.screenshot({path:path.join(out,'phone-losing.png'),fullPage:true});
 await p.locator('#retry-new').tap();assert.equal(await p.evaluate(()=>__GA__.state().seed),1043);await p.close();
 fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({at:new Date().toISOString(),reports,lossAndRetry:true},null,2));
 console.log(JSON.stringify({viewports:reports.length,normalInputRuns:reports,lossAndRetry:true},null,2));
}finally{await browser.close();}
