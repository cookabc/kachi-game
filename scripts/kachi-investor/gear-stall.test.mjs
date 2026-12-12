import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { gearChallenge, gearTrial } from '../../games/kachi-investor/game/gear-stall.js';

const context = vm.createContext({ window: {} });
vm.runInContext(readFileSync(new URL('../../games/kachi-investor/game/rules.js', import.meta.url), 'utf8'), context);
const rules = context.window.GAME_RULES;

// All 5 margins × 3 load offsets × 3 dip bands × 3 dips in a band.
const cycle = Array.from({ length: 135 }, (_, i) => i + 1);

test('night numbers are repeatable and adjacent orders differ, including rollover', () => {
  const orders = new Set();
  for (const seed of [...cycle, 0xffffffff]) {
    const order = gearChallenge(seed);
    assert.deepEqual(order, gearChallenge(seed));
    assert.notDeepEqual(order, gearChallenge(seed === 0xffffffff ? 1 : seed + 1));
    if (seed <= cycle.length) orders.add(JSON.stringify(order));
  }
  assert.equal(orders.size, cycle.length);
});

test('one gear fits each night order, with lighter and heavier mistakes to explore', () => {
  for (const seed of cycle) {
    const order = gearChallenge(seed);
    const runs = Array.from({ length: 6 }, (_, i) => gearTrial(order, i + 1, rules));
    const matches = runs.filter(run => run.ok);
    assert.equal(matches.length, 1, 'night ' + seed);
    const pass = matches[0];
    assert.ok(pass.walk.notional >= order.minimum);
    assert.ok(pass.low.equity > pass.low.required);
    assert.ok(pass.receipt.length <= 70);
    assert.ok(pass.receipt.includes('清算线 ' + rules.money(pass.low.required) + '，还多 ' +
      rules.money(pass.low.equity - pass.low.required)));
    for (const amount of [pass.walk.notional, pass.low.equity, pass.low.required]) {
      assert.ok(pass.receipt.includes(rules.money(amount)));
    }
    const i = runs.indexOf(pass);
    assert.ok(i > 0 && i < runs.length - 1);
    assert.ok(runs[i - 1].walk.notional < order.minimum);
    assert.ok(!runs[i - 1].walk.liquidated);
    assert.ok(runs[i + 1].walk.liquidated);
    assert.ok(runs[i + 1].low.equity > 0, 'the first failure still has some equity');
  }
});

test('every preview and receipt uses the real low, even when the last quote rebounds', () => {
  for (const seed of cycle) {
    const order = gearChallenge(seed);
    for (let level = 1; level <= 6; level++) {
      const run = gearTrial(order, level, rules);
      const expected = rules.marginPath(order.margin, level, [-order.dip / 100, 0]);
      assert.deepEqual(run.walk, expected);
      assert.deepEqual(run.low, expected.path[1]);
      assert.equal(run.walk.path.length, expected.liquidated ? 2 : 3);
      if (expected.liquidated) {
        assert.match(run.result, /低谷清算/);
        assert.equal(run.walk.equity, run.low.equity);
      } else {
        assert.equal(run.walk.equity, order.margin);
      }
      if (!run.ok) {
        assert.ok(run.hint);
        assert.equal(run.receipt, '');
      }
    }
  }
});
