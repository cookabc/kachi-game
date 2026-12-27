import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { act } from '../../games/kachi-investor/agents/informed.mjs';
import {
  patterns, sampleReport, weatherReport, traceCash, practiceDesk, nextPractice
} from '../../games/kachi-investor/game/market-weather.js';

const context = vm.createContext({window:{}});
for (const name of ['ga-kernel', 'rules']) {
  vm.runInContext(readFileSync(new URL(`../../games/kachi-investor/game/${name}.js`, import.meta.url), 'utf8'), context);
}
const {GAME_RULES:rules, GAKernel:kernel} = context.window;
const settings = (seed=1042, tier=rules.TIERS[1]) => ({rules, kernel, seed, tier});
const fresh = ({seed,tier}) => {
  const run = kernel({...rules, init:(n, tools) => rules.init(n, tools, tier.difficulty)});
  run.api.reset(seed);
  return run;
};
const best = game => act({observation:rules.env.observe(game.S), legal:game.api.legalActions()});

test('drawdowns use the high water mark, include the starting balance, and stop at zero', () => {
  const cash = [100,150,120,160,130,0];
  const records = cash.slice(1).map((after,i) => ({before:cash[i],after,delta:after-cash[i]}));
  const {points,worst} = traceCash(cash[0], records);
  assert.deepEqual(points.map(p => p.peak), [100,150,150,160,160,160]);
  assert.deepEqual(points.map(p => p.drawdown), [0,0,.2,0,.1875,1]);
  assert.equal(worst, 5);
  assert.equal(traceCash(100, records.slice(0,-1)).worst, 2);
  for (const invalid of [0,-1,0.1,Infinity,NaN,null]) assert.throws(()=>traceCash(invalid,[]),RangeError);
  for (const row of [{before:1, after:90, delta:-10},{before:100, after:-1, delta:-101},{before:100, after:110, delta:5}]) {
    assert.throws(()=>traceCash(100,[row]),RangeError);
  }
});

test('one real set of choices is settled by the same rules across all three markets', () => {
  assert.deepEqual(patterns.map(p=>p.market), ['rally','pullback','rotation']);
  assert.equal(new Set(patterns.map(p=>p.id)).size,3);
  for (const tier of rules.TIERS) {
    for (const seed of [1,2,9,15,18,42,1042,0xffffffff]) {
      const options=settings(seed,tier);
      const original=fresh(options);
      while(!original.S.outcome) original.api.step(best(original));
      const frozen=original.api.snapshot();
      const ids=Object.freeze(original.S.records.map(r=>r.action));
      const report=weatherReport(options,ids);
      assert.equal(report.cash,original.S.cash);
      assert.equal(report.score,original.S.score);
      assert.deepEqual(report,weatherReport(options,ids));
      for (const [i,path] of report.paths.entries()){
        const model=fresh(options);
        const {id,title,...changes}=patterns[i];
        Object.assign(model.S.spec,changes);
        assert.equal(path.pattern.id,id);
        assert.equal(path.pattern.title,title);
        assert.deepEqual(path.spec,model.S.spec);
        for (const [n,action] of ids.entries()) {
          if (model.S.outcome) break;
          assert.ok(model.api.step(action));
          assert.deepEqual(path.settlements[n],model.S.result);
          assert.equal(path.points[n+1].cash,model.S.cash);
          assert.equal(path.points[n+1].delta,model.S.result.delta);
        }
        assert.equal(path.cash,model.S.cash);
        assert.equal(path.cause,model.S.cause);
        assert.equal(path.points.length,model.S.records.length+1);
        assert.equal(path.stamps,rules.stamps(model.S));
      }
      report.paths[1].spec.close=100;
      assert.deepEqual(original.api.snapshot(),frozen);
      assert.equal(patterns[1].close,-.06);
    }
  }
});

test('the risky sample can hit the floor early and the comparison never invents another choice', () => {
  const example=sampleReport(settings());
  assert.deepEqual(example.paths.map(p=>p.cash), [1357888,571882,948064]);
  assert.deepEqual(example.widest,{index:5,gap:357006});
  const decline=example.paths[1];
  assert.equal(decline.cause,'loss-limit');
  assert.ok(decline.settlements.at(-1).walk.liquidated);
  assert.equal(decline.settlements.length,5);
  assert.equal(decline.worst,5);
  assert.equal(decline.points[6],undefined);
  const safe=['allocate-cash','order-wait','valuation-wait','options-wait','leverage-wait','wallet-verify'];
  const parked=weatherReport(settings(),safe);
  assert.deepEqual(parked.widest,{index:0,gap:0});
  assert.ok(parked.paths.every(p=>p.points.every(q=>q.drawdown===0 && q.cash===1000000)));
  const risk=['allocate-concentrated','order-market','buy-nova','call-1','leverage-5'];
  const early=Array.from({length:100},(_,i)=>weatherReport(settings(i+1),risk)).find(Boolean);
  assert.ok(early);
  assert.equal(early.labels.length,5);
  assert.ok(early.paths.every(p=>p.settlements.length<=5));
  assert.ok(early.paths.some(p=>p.outcome===null));
});

test('malformed or incomplete runs are not accepted as a finished set of choices',()=>{
  for(const ids of [[],null,{},['allocate-cash'],['order-limit'],['allocate-cash',1],Array(7).fill('x'),['__proto__']]) {
    assert.equal(weatherReport(settings(),ids),null);
  }
  for (const input of [settings(0),settings(1.2),settings(-1),settings(2**32),settings('1042'),settings(2,{...rules.TIERS[1]})]) {
    assert.equal(sampleReport(input),null);
    assert.equal(practiceDesk(input),null);
    assert.equal(nextPractice(input),null);
  }
});

test('both opening examples run all six stops and never reuse an excluded seed', () => {
  for (const tier of rules.TIERS) {
    for (const seed of [1041,1042]) {
      const options = settings(seed,tier);
      const next = nextPractice(options);
      assert.equal(sampleReport(options).labels.length,6);
      const another = nextPractice(options,[next, seed+1]);
      assert.ok(another && another !== next && another !== seed+1);
      assert.notEqual(fresh(settings(another,tier)).S.spec.market,fresh(options).S.spec.market);
    }
  }
});

test('fresh practice uses a different market, no hidden result or correct ticket, and ignores stale taps',()=>{
  for (const tier of rules.TIERS) for (const seed of [1,42,1042,20261227,0xffffffff]) {
    const previous=settings(seed,tier);
    const options=settings(nextPractice(previous),tier);
    assert.notEqual(options.seed,seed);
    assert.equal(options.seed,nextPractice(previous));
    const reference=fresh(options);
    assert.notEqual(reference.S.spec.market,fresh(previous).S.spec.market);
    const desk=practiceDesk(options);
    options.seed=0;
    while (!reference.S.outcome){
      const before=desk.offer();
      const {index}=before;
      assert.equal(index,reference.S.index);
      assert.equal(before.cash,reference.S.cash);
      assert.doesNotMatch(JSON.stringify(before),/"(sound|profitable|correct|result|market|hiddenReturnPine|hiddenReturnNova|expiry|close|score|points|outcome|hint)":/);
      assert.deepEqual(before.tickets.map(t=>t.id).sort(),Array.from(reference.api.legalActions(),t=>t.id).sort());
      assert.equal(desk.take(index,'never-a-ticket'),null);
      assert.equal(desk.take(index+1,best(reference)),null);
      assert.deepEqual(desk.offer(),before);
      const choice=best(reference);
      before.tickets.length=0;
      const receipt=desk.take(index,choice);
      assert.equal(desk.take(index,choice),null);
      reference.api.step(choice);
      assert.equal(receipt.cash,reference.S.cash);
      assert.deepEqual(receipt.result,reference.S.result);
      if (!reference.S.outcome) assert.equal(receipt.report,null);
      else {
        assert.equal(receipt.report.cash,reference.S.cash);
        assert.equal(receipt.report.score,reference.S.score);
        assert.equal(receipt.report.stamps,rules.stamps(reference.S));
      }
    }
    assert.equal(desk.offer(),null);
    assert.equal(desk.take(6,'wallet-verify'),null);
  }
});
