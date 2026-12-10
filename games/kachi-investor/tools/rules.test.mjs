import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {act} from '../agents/informed.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const context=vm.createContext({window:{}});
for(const f of ['ga-kernel.js','rules.js'])vm.runInContext(fs.readFileSync(path.join(root,'game',f),'utf8'),context);
const R=context.window.GAME_RULES;
const kernel=()=>context.window.GAKernel(R);
const json=x=>JSON.parse(JSON.stringify(x));
test('K2: limit matching respects price, depth, no fill and exact boundary',()=>{
 const book=[{price:10040,qty:10},{price:10100,qty:20}];
 assert.deepEqual(json(R.matchOrder(book,30,10050)),{filled:10,remaining:20,spent:100400,average:10040,fills:[{price:10040,qty:10}]});
 assert.equal(R.matchOrder(book,30,10039).filled,0);
 assert.equal(R.matchOrder(book,10,10040).spent,100400);
 assert.equal(R.matchOrder(book,30,null).spent,302400);
 assert.equal(R.matchOrder(book,100,null).filled,30);
});
test('K4: long call expiry, break-even and maximum premium loss',()=>{
 assert.equal(R.callPayoff(9900,10000,400,1).pnl,-40000);
 assert.equal(R.callPayoff(10200,10000,400,1).pnl,-20000);
 assert.equal(R.callPayoff(10400,10000,400,1).pnl,0);
 assert.equal(R.callPayoff(11000,10000,400,5).pnl,300000);
 assert.equal(R.callPayoff(0,10000,400,5).maxLoss,200000);
 assert.equal(R.callPayoff(11000,10000,400,0).pnl,0);
});
test('K5: liquidation happens along the path, before a rebound',()=>{
 const high=R.marginPath(100000,5,[-.03,-.18,.08]);
 assert.equal(high.liquidated,true);assert.equal(high.equity,10000);assert.equal(high.pnl,-90000);assert.equal(high.path.length,3);
 const low=R.marginPath(100000,2,[-.03,-.18,.08]);
 assert.equal(low.liquidated,false);assert.equal(low.equity,116000);assert.equal(low.maxDrawdown,36000);
 const boundary=R.marginPath(100000,5,[-.18],.05);
 assert.equal(boundary.liquidated,true);
});
test('K6: a seed-phrase request cannot be made safe by simulated investment profits',()=>{
 const k=kernel();k.api.reset(11);k.S.index=5;k.S.spec.walletCase='secret';
 assert.equal(R.assess(k.S,'wallet-share').delta,-100000);
 assert.equal(R.assess(k.S,'wallet-share').points,0);
 assert.equal(R.assess(k.S,'wallet-reject').delta,0);
 assert.equal(R.assess(k.S,'wallet-reject').points,15);
});
test('K3: positive earnings and the stated PE mandate decide the commission, not realized returns',()=>{
 const k=kernel();k.api.reset(11);k.S.index=2;k.S.spec.profitable='nova';
 assert.equal(R.assess(k.S,'buy-pine').points,0);
 assert.equal(R.assess(k.S,'buy-nova').points,15);
 k.S.spec.hiddenReturnNova=-.12;
 assert.equal(R.assess(k.S,'buy-nova').points,15);
 assert.equal(R.assess(k.S,'buy-nova').delta,-12000);
});
test('K1: money is conserved across each synthetic settlement',()=>{
 const k=kernel();k.api.reset(11);
 for(let i=0;i<6;i++){
  const a=k.api.legalActions()[0];const before=k.S.cash;
  assert.equal(k.api.step(a.id),true);
  assert.equal(k.S.cash,before+k.S.result.delta);
  assert.equal(k.S.cash,1000000+k.S.records.reduce((n,r)=>n+r.delta,0));
  k.api.step('continue');
 }
 assert.equal(k.api.legalActions().length,0);
});
test('all actions are legal, one idle exists at each decision, deterministic reset and snapshot continuation',()=>{
 for(let seed=1;seed<=64;seed++){
  const a=kernel(),b=kernel();a.api.reset(seed);b.api.reset(seed);
  while(a.api.status()==='playing'){
   const legal=a.api.legalActions();assert.equal(legal.filter(x=>x.idle).length,1);
   const move=act({observation:R.env.observe(a.S),legal});
   assert.equal(a.api.step(move),true);assert.equal(b.api.step(move),true);
   assert.deepEqual(json(a.api.state()),json(b.api.state()));
   const snap=a.api.snapshot();const before=JSON.stringify(snap);a.api.restore(snap);assert.equal(JSON.stringify(a.api.state()),before);
  }
  assert.equal(a.api.status(),'won');assert.equal(a.S.score,100);
 }
});
test('256 seeded scenarios: informed decisions remain solvable; bad decisions remain recoverable without free money',()=>{
 for(let seed=100000;seed<100256;seed++){
  const k=kernel();k.api.reset(seed);let turns=0;
  while(k.api.status()==='playing'){
   const legal=k.api.legalActions(),o=R.env.observe(k.S);
   const move=act({observation:o,legal});assert.ok(legal.some(a=>a.id===move));k.api.step(move);turns++;
   assert.ok(k.S.cash>=0);assert.equal(k.S.cash,1000000+k.S.records.reduce((n,r)=>n+r.delta,0));
  }
  assert.equal(turns,12);assert.equal(k.S.score,100);
 }
});
test('deciding-rule ablation: ignoring a buy limit changes the fill and commission',()=>{
 const k=kernel();k.api.reset(1);k.S.index=1;k.S.spec.firstAsk=10040;k.S.spec.askDepth=10;
 const proper=R.assess(k.S,'order-limit');
 const ignored=R.assess(k.S,{id:'counterfactual',label:'ignore limit',type:'market',limit:null});
 assert.equal(proper.fill.filled,10);assert.equal(ignored.fill.filled,30);
 assert.equal(proper.points,15);assert.equal(ignored.points,6);
});
