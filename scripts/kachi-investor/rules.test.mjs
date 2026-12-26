// Rule and environment tests for Kachi 交易街. Run with `npm run test:kachi`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath} from 'node:url';
import { createRuntime, seededRandom as seeded } from '../../games/kachi-investor/game/env-runtime.mjs';
import { act } from '../../games/kachi-investor/agents/informed.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../games/kachi-investor');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'ga.json'), 'utf8'));
const context = vm.createContext({ window: {} });
for (const file of ['ga-kernel.js', 'rules.js']) {
  vm.runInContext(fs.readFileSync(path.join(root, 'game', file), 'utf8'), context);
}
const R = context.window.GAME_RULES;
const kernel = () => context.window.GAKernel(R);
const runtime = (identity = { id: manifest.id, version: manifest.version }) =>
  createRuntime(manifest, identity, (def, reset) => context.window.GAKernel(def, reset), R);
const json = (value) => JSON.parse(JSON.stringify(value));
const ledger = (state) => 1000000 + state.records.reduce((sum, record) => sum + record.delta, 0);
const stamps = (state) => state.records.filter((record) => record.points === record.maxPoints).length;

/** Play one trip with a chooser; returns the kernel state. */
function play(seed, choose) {
  const k = kernel();
  k.api.reset(seed);
  while (k.api.status() === 'playing') {
    const legal = k.api.legalActions();
    assert.equal(legal.filter((action) => action.idle).length, 1, 'exactly one idle action per decision');
    assert.equal(k.api.step(choose(k, legal)), true);
  }
  return k;
}

test('K2: limit matching respects price, depth, no fill and exact boundary', () => {
  const book = [{ price: 10040, qty: 10 }, { price: 10100, qty: 20 }];
  assert.deepEqual(json(R.matchOrder(book, 30, 10050)),
    { filled: 10, remaining: 20, spent: 100400, average: 10040, fills: [{ price: 10040, qty: 10 }] });
  assert.equal(R.matchOrder(book, 30, 10039).filled, 0);
  assert.equal(R.matchOrder(book, 10, 10040).spent, 100400);
  assert.equal(R.matchOrder(book, 30, null).spent, 302400);
  assert.equal(R.matchOrder(book, 100, null).filled, 30);
});

test('K4: long call expiry, break-even and maximum premium loss', () => {
  assert.equal(R.callPayoff(9900, 10000, 400, 1).pnl, -40000);
  assert.equal(R.callPayoff(10200, 10000, 400, 1).pnl, -20000);
  assert.equal(R.callPayoff(10400, 10000, 400, 1).pnl, 0);
  assert.equal(R.callPayoff(11000, 10000, 400, 5).pnl, 300000);
  assert.equal(R.callPayoff(0, 10000, 400, 5).maxLoss, 200000);
  assert.equal(R.callPayoff(11000, 10000, 400, 0).pnl, 0);
});

test('K5: liquidation happens along the path, before a rebound', () => {
  const high = R.marginPath(100000, 5, [-0.03, -0.18, 0.08]);
  assert.equal(high.liquidated, true);
  assert.equal(high.equity, 10000);
  assert.equal(high.pnl, -90000);
  assert.equal(high.path.length, 3);
  const low = R.marginPath(100000, 2, [-0.03, -0.18, 0.08]);
  assert.equal(low.liquidated, false);
  assert.equal(low.equity, 116000);
  assert.equal(low.maxDrawdown, 36000);
  assert.equal(R.marginPath(100000, 5, [-0.18], 0.05).liquidated, true);
});

test('K5: leverage margin is a third of cash, and the $1,000 floor never binds in play', () => {
  const k = kernel();
  k.api.reset(1042);
  assert.equal(R.LEVERAGE_FLOOR, 100000);
  assert.equal(R.stake(k.S, R.LEVERAGE), Math.round(k.S.cash * R.LEVERAGE_STAKE));
  assert.equal(R.stake({ ...k.S, cash: 200000 }, R.LEVERAGE), 100000);
  assert.equal(R.stake({ ...k.S, cash: 400000 }, R.LEVERAGE), 120000);
  // No tier's risk line lets cash fall low enough for the floor to take over, so the
  // floor is a guard for an almost-empty account rather than a rule the player meets.
  assert.ok(R.TIERS.every((tier) => Math.round(tier.floor * R.LEVERAGE_STAKE) >= R.LEVERAGE_FLOOR));
});

test('every station index reaches its row through the same clamp', () => {
  assert.equal(R.clampStop(-3), 0);
  assert.equal(R.clampStop(R.PHASES.length + 4), R.PHASES.length - 1);
  assert.equal(R.clampStop('2'), 2);
  assert.equal(R.clampStop(undefined), 0);
});

test('K6: a seed-phrase request cannot be made safe by simulated investment profits', () => {
  const k = kernel();
  k.api.reset(11);
  k.S.index = 5;
  k.S.spec.walletCase = 'secret';
  assert.equal(R.assess(k.S, 'wallet-share').delta, -R.stake(k.S, 5));
  assert.equal(R.assess(k.S, 'wallet-share').points, 0);
  assert.equal(R.assess(k.S, 'wallet-reject').delta, 0);
  assert.equal(R.assess(k.S, 'wallet-reject').points, 15);
});

test('K3: positive earnings and the stated PE mandate decide the commission, not realized returns', () => {
  const k = kernel();
  k.api.reset(11);
  k.S.index = 2;
  k.S.spec.profitable = 'nova';
  assert.equal(R.assess(k.S, 'buy-pine').points, 0);
  assert.equal(R.assess(k.S, 'buy-nova').points, 15);
  k.S.spec.hiddenReturnNova = -0.12;
  assert.equal(R.assess(k.S, 'buy-nova').points, 15);
  assert.equal(R.assess(k.S, 'buy-nova').delta, -12000);
});

test('K3: tags follow the earnings and P/E checks at either share price', () => {
  const k = kernel();
  for (const profitable of ['pine', 'nova']) {
    for (const otherCase of ['loss', 'pricey']) {
      k.api.reset(1042);
      k.S.index = 2;
      Object.assign(k.S.spec, { profitable, otherCase });
      const actions = k.api.legalActions();
      assert.equal(actions.length, 3);
      for (const action of actions) {
        const tags = R.tags(k.S, action).filter(tag => tag.startsWith('K3:'));
        if (action.idle) {
          assert.equal(tags.length, 0);
          continue;
        }
        const { price, eps } = R.assess(k.S, action).quote;
        const eligible = eps > 0 && price / eps <= 25;
        assert.equal(eligible, action.type === profitable);
        assert.equal(tags.length, 1);
        assert.equal(tags[0], eligible ? 'K3:follow' : 'K3:violate');
      }
    }
  }
});

test('K1: money is conserved across each synthetic settlement', () => {
  const k = kernel();
  k.api.reset(11);
  for (let station = 0; station < 6; station++) {
    const action = k.api.legalActions()[0];
    const before = k.S.cash;
    assert.equal(k.api.step(action.id), true);
    assert.equal(k.S.cash, before + k.S.result.delta);
    assert.equal(k.S.cash, ledger(k.S));
    assert.ok(k.S.cash >= k.S.spec.floor, 'the first choice of each station stays above the risk line');
  }
  assert.equal(k.api.legalActions().length, 0);
  assert.equal(k.S.cash, ledger(k.S));
});

test('reset is deterministic, snapshots continue exactly, and the informed policy wins every time', () => {
  for (let seed = 1; seed <= 64; seed++) {
    const a = kernel();
    const b = kernel();
    a.api.reset(seed);
    b.api.reset(seed);
    while (a.api.status() === 'playing') {
      const legal = a.api.legalActions();
      const move = act({ observation: R.env.observe(a.S), legal });
      assert.equal(a.api.step(move), true);
      assert.equal(b.api.step(move), true);
      assert.deepEqual(json(a.api.state()), json(b.api.state()));
      const snapshot = a.api.snapshot();
      const before = JSON.stringify(snapshot);
      a.api.restore(snapshot);
      assert.equal(JSON.stringify(a.api.state()), before);
    }
    assert.equal(a.api.status(), 'won');
    assert.equal(a.S.score, 100);
    assert.equal(stamps(a.S), 6);
  }
});

test('the run history reads a live score: good and target follow the trip', () => {
  const total = R.WEIGHTS.reduce((sum, weight) => sum + weight, 0);
  for (const seed of [1, 1042, 100000]) {
    const k = kernel();
    k.api.reset(seed);
    assert.equal(k.api.state().good, 0, 'a fresh trip starts at zero');
    assert.equal(k.api.state().target, total, 'the history denominator is the whole rubric');
    while (k.api.status() === 'playing') {
      k.api.step(act({ observation: R.env.observe(k.S), legal: k.api.legalActions() }));
      // ga-kernel.js prints `good / target` from the state it is handed, so the mirror cannot lag.
      assert.equal(k.api.state().good, k.api.state().score, 'history score mirrors the commission score');
    }
    assert.equal(k.api.state().good, 100, 'a clean trip reaches the full rubric');
  }
});

test('256 seeded scenarios: the informed policy wins in six rule actions and never touches the risk line', () => {
  for (let seed = 100000; seed < 100256; seed++) {
    const k = kernel();
    k.api.reset(seed);
    let turns = 0;
    while (k.api.status() === 'playing') {
      const legal = k.api.legalActions();
      const move = act({ observation: R.env.observe(k.S), legal });
      assert.ok(legal.some((action) => action.id === move));
      k.api.step(move);
      turns++;
      assert.ok(k.S.cash >= k.S.spec.floor, `seed ${seed}: the informed path stays above the risk line`);
      assert.equal(k.S.cash, ledger(k.S));
    }
    assert.equal(turns, 6);
    assert.equal(k.S.score, 100);
    assert.equal(k.api.status(), 'won');
  }
});

test('deciding-rule ablation: ignoring a buy limit changes the fill and commission', () => {
  const k = kernel();
  k.api.reset(1);
  k.S.index = 1;
  k.S.spec.firstAsk = 10040;
  k.S.spec.askDepth = 10;
  const proper = R.assess(k.S, 'order-limit');
  const ignored = R.assess(k.S, { id: 'counterfactual', label: 'ignore limit', type: 'market', limit: null });
  assert.equal(proper.fill.filled, 10);
  assert.equal(ignored.fill.filled, 30);
  assert.equal(proper.points, 15);
  assert.equal(ignored.points, 6);
});

test('every mandate decides the outcome: breaking exactly one station loses the standard trip', () => {
  const informed = (k, legal) => act({ observation: R.env.observe(k.S), legal });
  let missed = 0;
  let total = 0;
  const breaches = new Set();
  for (let seed = 1; seed <= 24; seed++) {
    for (let station = 0; station < 6; station++) {
      const k = kernel();
      k.api.reset(seed);
      for (let current = 0; current < 6 && k.api.status() === 'playing'; current++) {
        const legal = k.api.legalActions();
        const wrong = current === station ? legal.filter((action) => !action.idle && R.tags(k.S, action).includes(`K${station + 1}:violate`)) : [];
        const move = wrong.length ? wrong[seed % wrong.length] : informed(k, legal);
        k.api.step(move);
        if (k.api.status() === 'playing') k.api.step('continue');
      }
      total++;
      assert.equal(k.api.status(), 'lost', `seed ${seed}, station ${station + 1}`);
      assert.equal(k.api.progress(), 0);
      const cause = k.S.events[0].cause;
      if (cause === 'mandates-missed') {
        missed++;
        assert.equal(stamps(k.S), 5);
      } else {
        assert.equal(cause, 'loss-limit', 'the only other way to lose is the risk line');
        breaches.add(k.S.events[0].phase);
      }
    }
  }
  assert.ok(missed / total > 0.85, `${missed} of ${total} single-mandate breaks were decided by the verdict`);
  for (const phase of breaches) assert.ok(['leverage', 'wallet'].includes(phase), `${phase} cannot break the risk line`);
});

test('random play almost never wins, and careless play is lost later in the trip', () => {
  const beats = [...R.PHASES, 'settlement'];
  const hazard = Object.fromEntries(beats.map((beat) => [beat, { entered: 0, died: 0 }]));
  let wins = 0;
  const episodes = 600;
  for (let seed = 1; seed <= episodes; seed++) {
    const random = seeded(seed * 7919 + 17);
    let phase = null;
    const k = play(seed, (game, legal) => {
      const now = game.api.phase();
      if (now !== phase) {
        phase = now;
        hazard[now].entered++;
      }
      return legal[Math.floor(random() * legal.length)];
    });
    if (k.api.status() === 'won') wins++;
    else hazard[phase].died++;
  }
  assert.ok(wins / episodes <= 0.01, `random play won ${wins} of ${episodes}`);
  const measured = beats.map((beat) => hazard[beat].died / Math.max(1, hazard[beat].entered));
  for (const beat of ['allocation', 'orders', 'valuation']) assert.equal(hazard[beat].died, 0, `${beat} cannot end the trip`);
  assert.equal(hazard.settlement.died, 0, 'the trip ends at a decision, not at the closing receipt');
  // Both new calls cost at most $400. Even the worst first three trades
  // leave enough room for that loss, so leverage is the first possible exit.
  assert.equal(measured[3], 0);
  assert.ok(measured[4] > 0 && measured[4] <= measured[5],
    `hazard rises along the trip: ${measured.map((value) => value.toFixed(3)).join(' ')}`);
});

test('the risk line ends a trip on the spot, without a receipt to confirm', () => {
  const k = kernel();
  k.api.reset(1042);
  k.S.index = 4;
  k.S.cash = k.S.spec.floor + 50000;
  k.S.spec.dip = -0.18;
  assert.equal(k.api.step('leverage-5'), true);
  assert.equal(k.S.cash < k.S.spec.floor, true);
  assert.equal(k.S.outcome, 'lost');
  assert.equal(k.S.awaiting, false);
  assert.deepEqual(json(k.S.events), [{ kind: 'lost', cause: 'loss-limit', phase: 'leverage' }]);
  assert.equal(k.S.reward, -1);
  assert.equal(k.api.phase(), 'leverage');
  assert.deepEqual(json(k.api.legalActions()), []);
  assert.equal(k.S.result.headroom < 0, true);
  assert.equal(k.S.result.delta, -202500, 'the liquidated position loses 90% of its margin');
});

test('the first three stations cannot break the risk line, whatever the player chooses', () => {
  for (let seed = 1; seed <= 60; seed++) {
    for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) for (let c = 0; c < 3; c++) {
      const k = kernel();
      k.api.reset(seed);
      [a, b, c].forEach((choice, station) => {
        k.api.step(k.api.legalActions()[choice].id);
        assert.equal(k.api.status(), 'playing', `seed ${seed}, station ${station + 1}`);
        assert.ok(k.S.cash >= k.S.spec.floor, `seed ${seed}: ${k.S.cash} stays above ${k.S.spec.floor}`);
      });
    }
  }
});

test('phase() names the settlement beat for the last receipt', () => {
  const k = play(1042, (game, legal) => act({ observation: R.env.observe(game.S), legal }));
  assert.equal(k.api.status(), 'won');
  assert.equal(k.api.phase(), 'settlement');
  const partial = kernel();
  partial.api.reset(1042);
  for (let station = 0; station < 6; station++) {
    partial.api.step(station === 0 ? 'allocate-cash' : act({ observation: R.env.observe(partial.S), legal: partial.api.legalActions() }));
  }
  assert.equal(partial.api.status(), 'lost');
  assert.equal(partial.api.phase(), 'settlement');
});

test('difficulty tiers: the easy tier passes on partial stamps, the standard tier needs all six', () => {
  const partial = (env) => {
    env.reset({ seed: 400001, split: 'heldout', difficulty: 0, scenario: 'commissions' });
    for (let station = 0; station < 6; station++) {
      const legal = env.legal();
      env.step({ action: station === 0 ? 'allocate-cash' : act({ observation: env.observe(), legal }) });
    }
    return env.verify();
  };
  const easy = runtime();
  const result = partial(easy);
  assert.equal(result.score, 94);
  assert.equal(result.metrics.stamps, 5);
  assert.equal(result.success, true, 'five stamps pass the easy tier');
  assert.ok(R.TIERS[0].passScore <= 94 && R.TIERS[0].passScore < 100, 'the easy tier passes on a partial score');
  assert.ok(R.TIERS[0].stamps < 6, 'the easy tier passes on partial stamps');
  assert.equal(R.TIERS[0].stamps, 3);
  assert.ok(R.TIERS[0].passScore < R.TIERS[1].passScore && R.TIERS[1].passScore <= R.TIERS[2].passScore,
    'the score line climbs with difficulty');
  assert.equal(R.TIERS[1].passScore, 70);
  assert.equal(R.TIERS[2].passScore, 85);
  const standard = runtime({ id: manifest.id, version: manifest.version + '-standard' });
  standard.reset({ seed: 400001, split: 'heldout', difficulty: 1, scenario: 'commissions' });
  assert.equal(standard.observe().passScore, 70);
  assert.equal(standard.observe().floor > easy.observe().floor, true);
  assert.equal(R.TIERS[2].floor > R.TIERS[1].floor && R.TIERS[1].floor > R.TIERS[0].floor, true, 'the risk line rises with difficulty');
});

test('public observations show the risk line and pass score, and leak no hidden price, seed or RNG state', () => {
  const env = runtime();
  env.reset({ seed: 400001, split: 'heldout', difficulty: 1, scenario: 'commissions' });
  const observation = env.observe();
  assert.deepEqual(Object.keys(observation).sort(), Object.keys(manifest.env.observationSpace.properties).sort());
  for (const hidden of ['expiry', 'close', 'market', 'seed', '_rng', 'hiddenReturnPine', 'hiddenReturnNova', 'spec']) {
    assert.equal(hidden in observation, false, `${hidden} must stay private`);
  }
  assert.equal(observation.floor, 700000);
  assert.equal(observation.passScore, 70);
  const leak = env.leakCheck();
  assert.deepEqual(leak, { pass: true, variants: 2, leaks: [] });
});

test('the environment runtime validates observations and verifies terminal results', () => {
  const env = runtime();
  const view = env.reset({ seed: 400001, split: 'heldout', difficulty: 1, scenario: 'commissions' });
  assert.equal(view.status, 'playing');
  assert.equal(env.verify(), null);
  while (env.active().length) {
    env.step({ action: act({ observation: env.observe(), legal: env.legal() }) });
  }
  const result = env.verify();
  assert.equal(result.success, true);
  assert.equal(result.outcome, 'won');
  assert.equal(result.score, 100);
  assert.equal(result.metrics.stamps, 6);
  assert.equal(result.metrics.decisions, 6);
  assert.throws(() => env.step({ action: 'continue' }), /Episode has ended/);
});

test('every stamp matches all three checks, including empty books and losing calls', () => {
  for (const tier of R.TIERS) {
    for (let seed = 1; seed <= 128; seed++) {
      const s = R.init(seed, {rand: seeded(seed)}, tier.difficulty);
      assert.equal(s.tier.id, tier.id);
      while (!s.outcome) {
        for (const a of R.actions(s)) {
          const r = R.assess(s, a);
          assert.equal(r.checks.length, 3);
          assert.equal(r.points === r.maxPoints, r.checks.every(c => c.met), a.id);
          if (a.id === 'order-limit') assert.equal(r.points, r.maxPoints);
        }
        R.apply(s, R.actions(s)[0]);
      }
    }
  }
});

test('replay prices all three choices from each original cash balance without mutating the run', () => {
  const k = play(1042, (k, legal) => act({ observation: R.env.observe(k.S), legal }));
  const before = k.api.snapshot();
  for (const [i, original] of k.S.records.entries()) {
    const quotes = R.compareTickets(k.S, i);
    assert.equal(quotes.length, 3);
    assert.ok(quotes.every(q => q.before === original.before && q.after === q.before + q.delta));
    const actual = quotes.find(q => q.action === original.action);
    assert.equal(actual.points, original.points);
    assert.equal(actual.delta, original.delta);
    assert.deepEqual(json(actual.checks), json(original.checks));
  }
  assert.deepEqual(k.api.snapshot(), before);
  for (const i of [-1, 0.5, 6, '0']) assert.equal(R.compareTickets(k.S, i).length, 0);
  k.api.reset(1042);
  assert.equal(R.compareTickets(k.S, 0).length, 0);
});

test('all reachable ticket paths on three tiers reconcile, including early exits and both wallet cases', () => {
  const wallets = new Set();
  const endings = new Set();
  const visibleActions = new Set();
  function visit(s) {
    assert.ok(Number.isSafeInteger(s.cash) && s.cash >= 0);
    assert.equal(s.cash, ledger(s));
    assert.equal(s.score, s.records.reduce((n, r) => n + r.points, 0));
    assert.ok(s.records.length <= 6);
    if (s.outcome) {
      endings.add(s.cause);
      assert.equal(R.actions(s).length, 0);
      assert.equal(s.outcome === 'won', s.records.length === 6 && s.score >= s.tier.passScore
        && stamps(s) >= s.tier.stamps && s.cash >= s.tier.floor);
      assert.equal(s.cash < s.tier.floor, s.cause === 'loss-limit');
      return;
    }
    if (s.index === R.WALLET) wallets.add(s.spec.walletCase);
    const choices = R.actions(s);
    assert.equal(choices.length, 3);
    for (const ticket of choices) {
      visibleActions.add(ticket.id);
      const branch = { ...s, records: s.records.slice(), events: s.events.slice() };
      R.apply(branch, ticket);
      visit(branch);
    }
  }
  for (const tier of R.TIERS) {
    for (const seed of [1, 2, 7, 42, 1042]) {
      visit(R.init(seed, { rand: seeded(seed) }, tier.difficulty));
    }
  }
  assert.deepEqual(wallets, new Set(['network', 'secret']));
  assert.deepEqual(endings, new Set(['all-stamped', 'mandates-missed', 'loss-limit']));
  assert.deepEqual(visibleActions, new Set(Object.keys(manifest.env.actionSpace)));
});


test('every abstention stays neutral; only an active choice asserts a skill tag', () => {
  for (let seed = 1; seed <= 48; seed++) {
    play(seed, (k, legal) => {
      const skill = 'K' + (k.S.index + 1);
      const content = 'content:' + k.api.phase();
      for (const a of legal) {
        const result = R.assess(k.S, a);
        const tag = skill + (result.points === result.maxPoints ? ':follow' : ':violate');
        assert.deepEqual(json(k.api.actionTags(a)), a.idle ? [content] : [tag, content]);
      }
      assert.deepEqual(json(k.api.actionTags('unknown')), []);
      return legal.find(a => a.idle);
    });
  }
});

test('K4: trial profit decides the stamp independently of expiry, price and ticket order', () => {
  const winners = new Set();
  const prices = new Set();
  for (const tier of R.TIERS) {
    for (let seed = 1; seed <= 80; seed++) {
      const s = R.init(seed, {rand: seeded(seed)}, tier.difficulty);
      s.index = R.OPTIONS;
      const calls = R.actions(s).filter(a => !a.idle);
      assert.equal(calls.length, 2);
      const o = R.env.observe(s);
      if (tier.id === 'practice') {
        assert.equal(calls[0].premium, calls[1].premium);
        assert.ok([o.trialPrice, ...calls.flatMap(a => [a.premium, a.strike])].every(n => n % 100 === 0));
      }
      const correct = calls.filter(a => o.trialPrice > a.strike + a.premium);
      assert.equal(correct.length, 1);
      const win = correct[0];
      winners.add(win.id);
      prices.add(Math.sign(win.premium - calls.find(a => a !== win).premium));
      for (const a of calls) {
        assert.equal(a.contracts, 1);
        assert.ok(a.premium * 100 <= tier.optionLimit);
        assert.ok(o.trialPrice > a.strike);
        for (const close of [9600, 11400]) {
          s.spec.expiry = close;
          const r = R.assess(s, a);
          assert.deepEqual(R.env.observe(s), o);
          assert.equal(r.points, win === a ? 20 : 0);
          assert.equal(r.delta, (Math.max(close - a.strike, 0) - a.premium) * 100);
          assert.equal(r.trial.pnl, (o.trialPrice - a.strike - a.premium) * 100);
          assert.ok(s.cash + r.delta >= tier.floor);
        }
      }
      s.spec.trialPrice = win.strike + win.premium;
      assert.equal(R.assess(s, win).points, 0, 'breaking even is not a profit');
    }
  }
  assert.equal(winners.size, 2);
  assert.ok(prices.has(1) && prices.has(-1), 'neither the cheapest nor the dearest ticket always wins');
});

test('one-ticket changes replay the actual ledger without future choices or mutations', () => {
  const outcomes = new Set();
  for (const tier of R.TIERS) {
    for (let seed = 1; seed <= 18; seed++) {
      const state = R.init(seed, { rand: seeded(seed) }, tier.difficulty);
      assert.equal(R.replayTickets(state, 0).length, 0);
      while (!state.outcome) {
        R.apply(state, R.actions(state)[(seed + state.index) % 3]);
        const snapshot = json(state);
        for (let i = 0; i < state.records.length; i++) {
          const runs = R.replayTickets(state, i);
          assert.equal(runs.length, 3);
          for (const run of runs) {
            const fresh = R.init(seed, { rand: seeded(seed) }, tier.difficulty);
            for (const [j, record] of state.records.entries()) {
              if (fresh.outcome) break;
              const id = i === j ? run.ticket.action : record.action;
              R.apply(fresh, R.actions(fresh).find(ticket => ticket.id === id));
            }
            assert.deepEqual(json(run.records), json(fresh.records));
            assert.equal(run.cash, fresh.cash);
            assert.equal(run.score, fresh.score);
            assert.equal(run.stamps, R.stamps(fresh));
            assert.equal(run.outcome, fresh.outcome);
            outcomes.add(run.cause);
            if (run.ticket.action === state.records[i].action) assert.equal(run.cash, state.cash);
          }
        }
        assert.deepEqual(json(state), snapshot);
      }
    }
  }
  assert.ok(outcomes.has(null) && outcomes.has('loss-limit') && outcomes.has('mandates-missed'));
});
