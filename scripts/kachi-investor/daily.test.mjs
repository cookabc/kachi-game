import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { act } from '../../games/kachi-investor/agents/informed.mjs';
import { dailyBook, dailyOffer, dailyVerdict, localDay, shiftDay } from '../../games/kachi-investor/game/daily.js';

const context = vm.createContext({ window: {} });
for (const name of ['ga-kernel', 'rules']) {
  vm.runInContext(readFileSync(new URL(`../../games/kachi-investor/game/${name}.js`, import.meta.url), 'utf8'), context);
}
const { GAME_RULES: rules, GAKernel: kernel } = context.window;
const version = '1';
const play = (day, miss = -1) => {
  const game = kernel({ ...rules, init: (seed, tools) => rules.init(seed, tools, rules.TIERS[0].difficulty) });
  game.api.reset(day.seed);
  while (!game.S.outcome) {
    const legal = game.api.legalActions();
    const best = act({ legal, observation: rules.env.observe(game.S) });
    const choice = game.S.index === miss ? legal.find(item => item.id !== best).id : best;
    assert.equal(game.api.step(choice), true);
  }
  return game.api.snapshot();
};
const store = () => {
  const data = new Map();
  return {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: key => data.delete(key),
    data,
  };
};
const storage = () => ({ localStorage: store(), sessionStorage: store() });
const book = (target, release = version) => dailyBook({ rules, kernel, storage:target, version:release });
const day = dailyOffer('2026-12-26', '2026-12-26');
const actions = run => Array.from(run.records, record => record.action);

test('dates use a local calendar, reject invalid links and stay stable across daylight savings', () => {
  assert.equal(localDay(new Date(2028, 1, 29, 23, 59)), '2028-02-29');
  assert.equal(shiftDay('2028-02-29', 1), '2028-03-01');
  assert.equal(shiftDay('2026-03-09', -1), '2026-03-08');
  assert.equal(shiftDay('2099-12-31', 1), '2100-01-01');
  for (const invalid of [undefined, null, {}, '2026-12-27', '9999-11-11', '2026-2-02', '2026-12-25x', '2025-02-29', '0000-00-00']) {
    assert.equal(dailyOffer(invalid, '2026-12-26'), null);
  }
  assert.deepEqual(dailyOffer('2026-12-26', '2126-12-26'), day);
});

test('a leap year has distinct reproducible scenarios and solvable, rotating goals', () => {
  const seeds = new Set(), pairs = new Set();
  const archive = book(storage());
  for (let i = 0; i < 366; i++) {
    const date = shiftDay('2028-01-01', i);
    const offer = dailyOffer(date, '2028-12-31');
    seeds.add(offer.seed);
    pairs.add(offer.stops.join('/'));
    assert.equal(new Set(offer.stops).size, 2);
    const run = play(offer);
    assert.equal(dailyVerdict(offer, run).complete, true, date);
    assert.equal(run.score, 100);
    const result = archive.finish(offer, actions(run));
    assert.ok(result.saved && result.improved);
    assert.deepEqual(archive.best(offer), run);
  }
  assert.equal(seeds.size, 366);
  assert.equal(pairs.size, 15);
  assert.equal(archive.best(dailyOffer('2028-01-01', '2028-12-31')), null);
});

test('a normal win can miss the double stamp, and a worse attempt never replaces a daily win', () => {
  const archive = book(storage());
  const win = play(day), miss = play(day, day.stops[0]);
  assert.equal(miss.outcome, 'won');
  assert.equal(dailyVerdict(day, miss).complete, false);
  assert.deepEqual(dailyVerdict(day, miss).missing, [day.stops[0]]);
  const poor = archive.finish(day, actions(miss));
  assert.equal(poor.previous, null);
  const high = archive.finish(day, actions(win));
  assert.deepEqual(high.previous, miss);
  assert.equal(archive.finish(day, actions(win)).improved, false);
  assert.equal(archive.finish(day, actions(miss)).improved, false);
  assert.deepEqual(archive.best(day), win);
});

test('only replayable records for this version and date are trusted, with separate interrupted runs', () => {
  const target = storage(), archive = book(target);
  const run = play(day), list = actions(run), first = list.slice(0, 2);
  assert.equal(archive.save(day, first), true);
  assert.equal(archive.resume(day).index, 2);
  assert.equal(archive.resume(dailyOffer('2026-12-25','2026-12-26')), null);
  assert.equal(book(target, '2').resume(day), null);
  assert.equal(archive.finish(day, first), null);
  assert.equal(archive.finish(day, [...list, list[0]]), null);
  assert.equal(archive.finish(day, [list[0], list[0]]), null);
  assert.equal(archive.finish(day, [{id:list[0]}, ...list.slice(1)]), null);
  assert.equal(archive.resume(day).index, 2);
  archive.finish(day, list);
  assert.equal(archive.resume(day), null);
  const key = [...target.localStorage.data.keys()][0];
  const raw = target.localStorage.getItem(key);
  for (const broken of ['{', '{}', '[]', '0'.repeat(80000), raw.replace(list[0], 'no-such-action')]) {
    target.localStorage.setItem(key, broken);
    assert.equal(archive.best(day), null);
  }
  target.localStorage.setItem(key, raw.replace(/"actions":/, '"score":88888,"actions":'));
  assert.equal(archive.best(day).score, run.score);
  assert.equal(book(target, '2').best(day), null);
});

test('an inaccessible store cannot block or misrepresent a completed challenge', () => {
  const archive = book({ get localStorage() { throw Error(); }, get sessionStorage() { throw Error(); } });
  const list = actions(play(day));
  assert.equal(archive.save(day, list.slice(0, 3)), false);
  assert.equal(archive.resume(day), null);
  assert.equal(archive.best(day), null);
  const result = archive.finish(day, list);
  assert.equal(result.saved, false);
  assert.equal(result.run.score, 100);
});

test('an unreadable book never replaces its high score with a weaker game', () => {
  const target = storage(), archive = book(target);
  const perfect = play(day);
  archive.finish(day, actions(perfect));
  const read = target.localStorage.getItem;
  let attempts = 0;
  target.localStorage.getItem = key => {
    if (++attempts === 1) throw new Error('temporarily locked');
    return read(key);
  };
  const result = archive.finish(day, actions(play(day, day.stops[0])));
  assert.equal(result.saved, false);
  assert.equal(attempts, 1);
  assert.deepEqual(archive.best(day), perfect);
});

test('invalid partial routes never destroy a replayable trip', () => {
  const archive = book(storage());
  const legal = actions(play(day));
  assert.equal(archive.save(day, legal.slice(0, 2)), true);
  const previous = archive.resume(day);
  for (const bad of [null, [legal[0], legal[0]], [false], legal, [legal[0].repeat(500)]]) {
    assert.equal(archive.save(day, bad), false);
    assert.deepEqual(archive.resume(day), previous);
  }
});

test('replaying a trip uses a private kernel and enforces the original tier and terminal state', async () => {
  const {replayJourney} = await import('../../games/kachi-investor/game/journey.js');
  for (const tier of rules.TIERS) {
    const current = kernel({...rules, init:(seed,tools)=>rules.init(seed,tools,tier.difficulty)});
    current.api.reset(72);
    const route = {rules,kernel,tier,seed:72,actions:[]};
    const opening = current.api.snapshot();
    assert.equal(replayJourney(route), null);
    while (!current.S.outcome) {
      const choice = act({ legal:current.api.legalActions(), observation:rules.env.observe(current.S) });
      route.actions.push(choice);
      assert.equal(current.api.step(choice),true);
      const before = current.api.snapshot();
      const result = replayJourney({...route,finished:Boolean(before.outcome)});
      assert.deepEqual(result,before);
      assert.notEqual(result.records,current.S.records);
      assert.equal(replayJourney({...route,finished:!before.outcome}),null);
      assert.deepEqual(current.api.snapshot(),before);
    }
    assert.equal(opening.records.length,0);
    for (const seed of [0, -1, null, 0xffffffff+1, NaN, 0.5]) {
      assert.equal(replayJourney({...route,seed,finished:true}),null);
    }
    assert.equal(replayJourney({...route,tier:{...tier},finished:true}),null);
  }
});
