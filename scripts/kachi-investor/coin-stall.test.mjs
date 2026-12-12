import assert from 'node:assert/strict';
import test from 'node:test';
import { coinOrder, coinResult } from '../../games/kachi-investor/game/coin-stall.js';

test('订单可重现，相邻的摊主和要求不同', () => {
  const kinds = new Set();
  for (const seed of [1, 17, 1337, 2147483647, 4294967294]) {
    const order = coinOrder(seed);
    const next = coinOrder(seed + 1);
    assert.deepEqual(coinOrder(seed), order);
    assert.notEqual(next.kind, order.kind);
    assert.notEqual(next.shop, order.shop);
    assert.notEqual(next.rule, order.rule);
    kinds.add(order.kind);
    kinds.add(next.kind);
  }
  assert.equal(kinds.size, 4);
});

test('逐一核对所有分法，确保每张单子都能完成，且能接受多种合规的分法', () => {
  // The counter rotates every four seeds. Exercise all cash amounts, pile
  // sizes, gaps, multipliers and caps, including the largest supported seed.
  let several = false;
  for (const seed of [...Array.from({ length: 96 }, (_, i) => i + 1), 4294967295]) {
    const order = coinOrder(seed);
    const { total, cash } = order;
    const pool = total - cash;
    assert.ok(total <= 12 && cash > 0);
    let solutions = 0;
    for (let broad = 0; broad <= total; broad++) {
      for (let stock = 0; stock <= total - broad; stock++) {
        const result = coinResult(order, broad, stock);
        const expected = {
          gap: stock === (pool - order.gap) / 2,
          times: stock === pool / (1 + order.times),
          equal: stock === pool / 2,
          limit: stock >= 1 && stock <= order.limit,
        }[order.kind];
        assert.equal(result.ok, broad + stock === pool && expected, JSON.stringify({ order, broad, stock }));
        assert.equal(result.ready, broad + stock > 0);
        if (result.ok) {
          assert.equal(result.hint, '');
          assert.ok(result.receipt.length <= 50);
          assert.deepEqual(result.receipt.match(/\d+/g).map(Number), [cash, broad, stock]);
          solutions++;
        } else {
          assert.ok(result.hint.length > 0 && result.hint.length < 50);
          assert.equal(result.receipt, '');
        }
      }
    }
    assert.ok(solutions > 0);
    if (solutions > 1) several = true;
  }
  assert.ok(several);
});

test('现金优先，空袋和分配规则出错时分别给出提示', () => {
  const order = coinOrder(10);
  const pool = order.total - order.cash;
  assert.match(coinResult(order, pool - 1, 0).hint, /现金多了 1 枚/);
  assert.match(coinResult(order, pool + 1, 0).hint, /现金还差 1 枚/);
  assert.match(coinResult(order, pool, 0).hint, /空/);
  assert.match(coinResult(order, pool - 3, 3).hint, /单股多了 1 枚/);
  assert.equal(coinResult(order, pool - 2, 2).ok, true);
  assert.equal(coinResult(order, pool - 1, 1).ok, true);
});
