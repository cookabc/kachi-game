import test from 'node:test';
import assert from 'node:assert/strict';
import '../../games/kachi-investor/game/rules.js';
import { createAlbum, deliver, letterFor, nextSeed, senderFor } from '../../games/kachi-investor/game/letters.js';

const rules = globalThis.GAME_RULES;
const answer = (letter, choice) => deliver(letter, choice, rules);

test('letters rotate at both ends of the scenario range and repeat deterministically', () => {
  for (const start of [1, 1042, 0xffffffff - 2]) {
    let seed = start;
    for (const id of ['bread', 'light', 'post']) {
      assert.equal(senderFor(seed).id, id);
      const original = letterFor(seed);
      assert.equal(original.id, id);
      assert.deepEqual(letterFor(seed), original);
      seed = nextSeed(seed);
    }
    assert.equal(seed, start === 0xffffffff - 2 ? 1 : start + 3);
  }
});

test('bakery: exactly the lowest sufficient ask wins, with partial fills charged at each ask', () => {
  // Cover the complete cycle of price, available shares and target size.
  const winners = new Set();
  for (let n = 0; n < 126; n++) {
    const letter = letterFor(3 * n + 1);
    let shares = 0, cost = 0, wins = 0;
    for (const [level, ask] of letter.book.entries()) {
      const needed = letter.quantity - shares;
      const take = Math.min(needed, ask.qty);
      shares += take;
      cost += take * ask.price;
      const result = answer(letter, { level });
      assert.equal(result.ok, needed > 0 && shares === letter.quantity);
      if (result.ok) {
        wins++;
        winners.add(level);
        assert.ok(result.text.includes('共花 ' + rules.money(cost)));
      } else if (needed === 0) {
        assert.match(result.text, /压低/);
      } else {
        assert.ok(result.text.includes('还差 ' + (letter.quantity - shares) + ' 股'));
      }
    }
    assert.equal(wins, 1);
  }
  assert.deepEqual(winners, new Set([1, 2]));
});

test('lighthouse: one break-even tick, with signed feedback for the whole 100-share contract', () => {
  for (let n = 0; n < 30; n++) {
    const letter = letterFor(3 * n + 2);
    const winners = [];
    for (let step = 0; step <= 10; step++) {
      const { ok, text } = answer(letter, { step });
      const net = (50 * step - letter.premium) * 100;
      assert.equal(ok, net === 0);
      if (ok) {
        winners.push(step);
        assert.ok(text.includes(rules.money(letter.strike + letter.premium)));
        assert.ok(text.includes(rules.money(letter.premium * 100)));
      } else {
        assert.ok(text.includes(rules.signed(net)));
        assert.ok(text.includes(net < 0 ? '往上' : '往下'));
      }
    }
    assert.deepEqual(winners, [letter.premium / 50]);
  }
});

test('post office: only one coin on the stated network counts and retries cost nothing', () => {
  for (let n = 0; n < 8; n++) {
    const letter = letterFor(3 * n + 3);
    const { balance } = letter;
    const winners = [];
    for (const network of ['云港', '帆岛']) {
      for (const amount of [balance, 1]) {
        const { ok, text } = answer(letter, { network, amount });
        if (ok) {
          winners.push({ network, amount });
          assert.ok(text.includes('剩下 ' + (balance - 1) + ' 枚'));
        } else if (network !== letter.network) {
          assert.ok(text.includes(letter.network + '网'));
        } else {
          assert.match(text, /一枚/);
        }
      }
    }
    assert.deepEqual(winners, [{ network: letter.network, amount: 1 }]);
    assert.equal(letter.balance, balance);
  }
});

function storage() {
  const data = new Map();
  return {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
  };
}

test('the album restores unopened letters and keeps each stamp once across visits and reloads', () => {
  const store = storage();
  const first = createAlbum(store);
  first.save(1042);
  assert.equal(first.count(), 0);
  const second = createAlbum(store);
  assert.deepEqual(second.read('bread'), { seed: 1042, stamped: false });
  for (const seed of [1042, 1042, 1043, 1044]) second.save(seed, true);
  assert.equal(second.count(), 3);
  first.save(1045); // An older tab revisits the shop after another tab earned the stamp.
  const restored = createAlbum(store);
  assert.equal(restored.count(), 3);
  assert.deepEqual(restored.read('bread'), { seed: 1045, stamped: true });
});

test('invalid or mismatched saved entries cannot unlock a shop or hide other stamps', () => {
  const store = storage();
  createAlbum(store).save(2, true);
  for (const bad of ['{', 'null', ...[0, -2, 1.5, 2, '1', 0x100000000].map(seed =>
    JSON.stringify({ seed, stamped: true })), '{"seed":1,"stamped":"false"}']) {
    store.setItem('kachi:letter:v1:bread', bad);
    const album = createAlbum(store);
    assert.equal(album.count(), 1);
    assert.equal(album.read('bread'), undefined);
  }
});

test('blocked storage and exhausted quota still allow collecting and replaying in this tab', () => {
  const fail = () => { throw new Error('storage unavailable'); };
  for (const store of [undefined, { getItem: fail, setItem: fail }, { ...storage(), setItem: fail }]) {
    const album = createAlbum(store);
    album.save(1, true);
    album.save(4);
    assert.equal(album.count(), 1);
    assert.deepEqual(album.read('bread'), { seed: 4, stamped: true });
  }
});
