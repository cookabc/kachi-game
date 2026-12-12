import { test } from 'node:test';
import assert from 'node:assert/strict';
import { priceFeedback, pricePuzzle, placeTag } from '../../games/kachi-investor/game/price-stall.js';

const arrangements = [
  [0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0],
];
const seeds = [...Array.from({ length: 840 }, (_, i) => i + 1), 0x7fffffff, 0x80000000, 0xffffffff];
const expected = ({ price, earning }) => earning < 0 ? null : price / earning;

test('each seed gives a shuffled set of distinct, mental-math price tags', () => {
  const losses = new Set();
  for (const seed of seeds) {
    const { shops, tags } = pricePuzzle(seed);
    assert.deepEqual(pricePuzzle(seed), { shops, tags });
    assert.notDeepEqual(pricePuzzle((seed + 1) >>> 0 || 1).shops, shops);
    assert.equal(shops.length, 3);
    assert.equal(new Set(shops.map(s => s.name)).size, 3);
    assert.equal(new Set(tags).size, 3);
    assert.ok(tags.every(value => value === null || (Number.isInteger(value) && value >= 5 && value <= 20)));
    assert.notDeepEqual(tags, shops.map(expected));
    const profitable = shops.filter(shop => shop.earning > 0);
    assert.ok(new Set(profitable.map(s => s.price)).size < profitable.length);
    losses.add(shops.findIndex(s => s.earning < 0));
  }
  assert.deepEqual(losses, new Set([-1, 0, 1, 2]));
});

test('only the right arrangement passes and the receipt handles losses in every position', () => {
  for (const seed of seeds) {
    const puzzle = pricePuzzle(seed);
    const solution = puzzle.shops.map(shop => puzzle.tags.indexOf(expected(shop)));
    assert.ok(!solution.includes(-1));
    for (const slots of arrangements) {
      const { ready, ok, hint, receipt } = priceFeedback(puzzle, slots);
      assert.ok(ready);
      const wrong = puzzle.shops.find((_, i) => slots[i] !== solution[i]);
      assert.equal(ok, !wrong);
      if (wrong) {
        assert.ok(hint.includes(wrong.name));
        assert.equal(receipt, '');
      } else {
        assert.equal(hint, '');
        assert.ok(receipt.length <= 50);
        assert.match(receipt, /\d+ 倍/);
        const loss = puzzle.shops.find(s => s.earning < 0);
        if (loss) {
          assert.ok(receipt.includes(loss.name + '亏损，市盈率不适用'));
        } else {
          const samePrice = puzzle.shops.filter(s => receipt.includes(s.name));
          assert.equal(samePrice.length, 2);
          assert.equal(samePrice[0].price, samePrice[1].price);
        }
      }
    }
  }
});

test('replace, move, swap and reselect a price tag without copying it', () => {
  const puzzle = pricePuzzle(1);
  const empty = [null, null, null];
  const first = placeTag(empty, 1, 2);
  assert.deepEqual(empty, [null, null, null]);
  assert.deepEqual(first, [null, 2, null]);
  const replaced = placeTag(first, 1, 0);
  assert.deepEqual(replaced, [null, 0, null]);
  const moved = placeTag(replaced, 0, 0);
  assert.deepEqual(moved, [0, null, null]);
  const two = placeTag(moved, 2, 1);
  for (const partial of [empty, first, replaced, moved, two]) {
    const result = priceFeedback(puzzle, partial);
    assert.ok(!result.ready && !result.ok && result.hint && !result.receipt);
  }
  const full = placeTag(two, 1, 2);
  assert.deepEqual(placeTag(full, 1, 2), full);
  assert.deepEqual(placeTag(full, 0, 2), [2, 0, 1]);
  assert.ok(priceFeedback(puzzle, placeTag(full, 0, 2)).ok);
});
