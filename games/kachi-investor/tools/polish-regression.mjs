import{chromium}from'playwright';
import assert from'node:assert/strict';
import fs from'node:fs';
import path from'node:path';
import{fileURLToPath}from'node:url';
import{act}from'../agents/informed.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const out=path.join(root,'qa/polish-01');fs.mkdirSync(out,{recursive:true});
const url=process.env.KACHI_URL||'http://127.0.0.1:28409/game/index.html?seed=1042';
const browser=await chromium.launch();
try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url);await page.waitForFunction(()=>window.__GA__);
 await page.keyboard.press('Enter');
 assert.equal(await page.evaluate(()=>document.activeElement.dataset.gaAction),'allocate-balanced');
 await page.keyboard.press('Enter');
 assert.equal(await page.evaluate(()=>__GA__.state().awaiting),true);
 assert.equal(await page.evaluate(()=>document.activeElement.dataset.gaAction),'continue');
 assert.ok(await page.locator('.receipt-insight').textContent());
 await page.keyboard.press('Enter');
 assert.equal(await page.evaluate(()=>__GA__.state().index),1);
 assert.equal(await page.evaluate(()=>document.activeElement.dataset.gaAction),'order-limit');
 await page.keyboard.press('Escape');assert.equal(await page.evaluate(()=>document.documentElement.dataset.gaState),'paused');
 await page.keyboard.press('Escape');assert.equal(await page.evaluate(()=>document.activeElement.dataset.gaAction),'order-limit');
 // Finish the first run with ordinary UI events; continue five more using the public agent API.
 const terminalScores=[];
 for(let run=0;run<6;run++){
  if(run)await page.locator('#retry-same').click();
  while(await page.evaluate(()=>__GA__.status()==='playing')){
   const view=await page.evaluate(()=>({observation:__KACHI__.runtime.observe(),legal:__GA__.legalActions()}));
   const id=run%2?view.legal.find(a=>a.idle).id:act(view);
   if(run===0)await page.locator(`[data-ga-action="${id}"]`).click();
   else await page.evaluate(id=>__GA__.step(id),id);
  }
  const score=await page.evaluate(()=>__GA__.state().score);terminalScores.push(score);
  assert.equal(await page.locator('#route .done').count(),6,'all six completed stations are marked');
  await page.evaluate(()=>document.getElementById('recent-runs').open=true);
  const count=await page.locator('[data-ga-history] li').count();assert.equal(count,Math.min(run+1,5));
  const newest=await page.locator('[data-ga-history] li .rh-score').first().textContent();assert.equal(newest,score+' / 100');
  assert.equal(await page.locator('[data-ga-history]').evaluate(el=>el.getClientRects().length>0),true);
 }
 const before=await page.locator('[data-ga-history]').textContent();
 const snapshot=await page.evaluate(()=>__GA__.snapshot());
 await page.screenshot({path:path.join(out,'history-five-runs.png'),fullPage:true});
 await page.goto(url);await page.waitForFunction(()=>window.__GA__);
 await page.evaluate(s=>__GA__.restore(s),snapshot);
 await page.locator('#recent-runs>summary').click();
 assert.equal(await page.locator('[data-ga-history] li').count(),5,'restoring a result must not record another completion');
 assert.equal(await page.locator('[data-ga-history]').textContent(),before,'history survives page reload');
 await page.goto(url);await page.waitForFunction(()=>window.__GA__);await page.locator('[data-ga-ui=start]').click();
 await page.locator('[data-ga-action=allocate-concentrated]').click();
 const riskyReaction=await page.locator('#guide-speech').textContent();
 assert.ok(riskyReaction.includes('边界')&&!riskyReaction.includes('盖章'),'risky profits must not be praised as disciplined decisions');
 while(await page.evaluate(()=>__GA__.status()==='playing')){
  const view=await page.evaluate(()=>({observation:__KACHI__.runtime.observe(),legal:__GA__.legalActions()}));
  await page.locator(`[data-ga-action="${act(view)}"]`).click();
 }
 const partial=await page.evaluate(()=>({score:__GA__.state().score,title:document.querySelector('#commission h2').textContent}));
 assert.equal(partial.score,86);assert.ok(!partial.title.includes('盖满'),'partial success must not read as every condition met');
 assert.deepEqual(errors,[]);
 const report={keyboardHandoff:true,pauseFocus:true,receiptCauseVisible:true,historyAcrossReplays:terminalScores,historyLimit:5,reloadPreservesHistory:true,restoreDoesNotDuplicate:true,allSixStationsComplete:true,riskyProfitReaction:riskyReaction,partialSuccess:partial,errors};
 fs.writeFileSync(path.join(out,'regression.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
}finally{await browser.close();}
