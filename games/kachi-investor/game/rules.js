/* Original teaching simulation. All monetary ledgers use integer US cents.
 *
 * Six commissions, one decision each, then a stamped receipt. Every station carries three
 * visible checks; a stamp needs all three. The trip is won when the tier's stamps are all
 * sealed and the money bag is still above its risk line. Nothing here reads a real market,
 * and the score never depends on realised returns.
 */
(function () {
  'use strict';

  /* Six stops, one row each: what the stop offers, how much it puts at risk, and how its
   * decision settles. The view renders the same six rows, so a new stop is one row plus its copy instead of six
   * switches spread over two files. The decision functions are hoisted, so this table can
   * be read before their definitions below. */
  var STATIONS = [
    { name: 'allocation', weight: 20, actions: allocationActions, settle: allocationResult,
      stake: function () { return 0; } },
    { name: 'orders', weight: 15, actions: orderActions, settle: orderResult,
      stake: function () { return 0; } },
    { name: 'valuation', weight: 15, actions: valuationActions, settle: valuationResult,
      stake: function () { return 0; } },
    { name: 'options', weight: 20, actions: optionActions, settle: optionResult,
      stake: function () { return 0; } },
    { name: 'leverage', weight: 15, actions: leverageActions, settle: leverageResult,
      stake: function (state) { return Math.max(LEVERAGE_FLOOR, Math.round(state.cash * LEVERAGE_STAKE)); } },
    { name: 'wallet', weight: 15, actions: walletActions, settle: walletResult,
      stake: function (state) { return state.spec.walletCase === 'secret' ? HOT_WALLET : state.cash; } }
  ];
  var PHASES = STATIONS.map(function (row) { return row.name; });
  var WEIGHTS = STATIONS.map(function (row) { return row.weight; });
  /* The run-history row in ga-kernel.js prints `good / target`, so the game keeps both current. */
  var TOTAL_POINTS = WEIGHTS.reduce(function (sum, weight) { return sum + weight; }, 0);
  var SETTLEMENT = 'settlement';
  var START_CASH = 1000000;

  // Station positions and the few numbers both the rules and the view need to name.
  var ALLOCATION = 0, ORDERS = 1, VALUATION = 2, OPTIONS = 3, LEVERAGE = 4, WALLET = 5;

  var SHARES = 30;          // shares the order commission asks for
  var LIMIT = 10050;        // cents per share of the published buy limit
  var CLOSE = 10060;        // synthetic close used to settle the filled shares
  var STRIKE = 10000;       // option strike, cents per share
  var CONTRACTS = 100;      // shares behind one option contract
  var INVEST = 100000;      // valuation commission stake, cents
  var NETWORK_FEE = 100;    // one dollar test transfer
  var LEVERAGE_STAKE = 0.30;      // margin is this share of cash at the leverage stop
  var LEVERAGE_FLOOR = 100000;    // ... but never below a thousand dollars
  var MAX_LEVERAGE = 2;           // the leverage the commission allows
  var MAINTENANCE = 0.05;         // maintenance margin, fraction of the running notional
  var HOT_WALLET = 60000;   // the small hot-wallet float used at the last station

  // A stamp needs every check on its station, so a clean run always scores 100. The score
  // line below is the bar the run must reach when it misses points rather than stamps.
  var TIERS = [
    { id: 'practice', difficulty: 0, floor: 600000, passScore: 45, stamps: 3, reserve: 300000, stockCap: 300000, optionLimit: 60000 },
    { id: 'standard', difficulty: 1, floor: 700000, passScore: 70, stamps: 6, reserve: 300000, stockCap: 250000, optionLimit: 50000 },
    { id: 'strict', difficulty: 2, floor: 750000, passScore: 85, stamps: 6, reserve: 350000, stockCap: 200000, optionLimit: 40000 }
  ];

  // The one place an index becomes a station row. The rules, the commission sheet, the
  // route strip and the street all read their row through this clamp.
  function rowIndex(index) {
    return Math.max(0, Math.min(STATIONS.length - 1, Number(index) || 0));
  }

  // Whole dollars read faster in a ticket than cents the tutorial never uses.
  var money = function (n) {
    var cents = Math.abs(n) % 100;
    return '$' + (n / 100).toLocaleString('en-US', cents
      ? { minimumFractionDigits: 2, maximumFractionDigits: 2 }
      : { maximumFractionDigits: 0 });
  };
  var signed = function (n) { return (n > 0 ? '+' : n < 0 ? '−' : '') + money(Math.abs(n)); };
  var clamp = function (n, lo, hi) { return Math.max(lo, Math.min(hi, n)); };

  function tierFor(difficulty) {
    var tier = TIERS[clamp(Number(difficulty) || 0, 0, TIERS.length - 1)];
    return tier || TIERS[1];
  }

  /* ---------- scenarios ---------- */

  function makeSpec(rand, difficulty) {
    var pick = function (list) { return list[Math.floor(rand() * list.length)]; };
    var tier = tierFor(difficulty);
    var profitable = pick(['pine', 'nova']);
    var other = profitable === 'pine' ? 'nova' : 'pine';
    var otherCase = pick(['loss', 'pricey']);
    var spec = {
      difficulty: tier.difficulty,
      tier: tier.id,
      floor: tier.floor,
      passScore: tier.passScore,
      reserve: tier.reserve,
      stockCap: tier.stockCap,
      optionLimit: tier.optionLimit,
      market: pick(['pullback', 'rally', 'rotation']),
      firstAsk: pick([10020, 10040, 10080]),
      askDepth: pick([10, 15, 20]),
      limitBudget: LIMIT,
      profitable: profitable,
      otherCase: otherCase,
      optionPremium: pick([300, 350]),
      expiry: pick([9600, 10200, 10800, 11400]),
      dip: pick([-0.12, -0.15, -0.18]),
      close: pick([-0.06, 0.04, 0.08]),
      walletCase: pick(['secret', 'network']),
      hiddenReturnPine: pick([-0.10, 0.05, 0.09]),
      hiddenReturnNova: pick([-0.12, 0.04, 0.12]),
      other: other
    };
    // Two fictional stocks share the exercise scenario. Both calls have positive
    // intrinsic value at the trial price, but only one recovers its premium.
    // Draw after the original quotes to preserve the other five stations.
    var second = pick([[9900, 350], [10150, 250], [10100, 150], [10050, 350]]);
    // In practice, vary only one term and keep the arithmetic in whole
    // dollars. Other tiers require comparing both terms of each offer.
    if (tier.id === 'practice') {
      spec.optionPremium = 300;
      second = [10200, 300];
    }
    spec.secondStrike = second[0];
    spec.secondPremium = second[1];
    spec.trialPrice = (STRIKE + spec.optionPremium + spec.secondStrike + spec.secondPremium) / 2;
    return spec;
  }

  var prices = { pine: 4000, nova: 6000 };

  // The sound company always trades at 20× its trailing earnings; the other one either loses
  // money or trades at 60×, which the commission forbids.
  function earnings(spec, id) {
    if (id === spec.profitable) return Math.round(prices[id] / 20);
    return spec.otherCase === 'loss' ? -Math.round(prices[id] / 80) : Math.round(prices[id] / 60);
  }
  function pe(spec, id) {
    var eps = earnings(spec, id);
    return eps > 0 ? Math.round(prices[id] / eps) : null;
  }
  function quote(spec, id) {
    return { id: id, price: prices[id], eps: earnings(spec, id), pe: pe(spec, id), sound: id === spec.profitable };
  }

  function orderBook(spec) {
    return [{ price: spec.firstAsk, qty: spec.askDepth }, { price: 10100, qty: 20 }, { price: 10250, qty: 50 }];
  }

  // Buy orders only consume asks at or below the limit. No future liquidity is invented.
  function matchOrder(book, quantity, limit) {
    var remaining = quantity;
    var spent = 0;
    var fills = [];
    var sorted = book.slice().sort(function (a, b) { return a.price - b.price; });
    for (var i = 0; i < sorted.length; i += 1) {
      if (limit !== null && limit !== undefined && sorted[i].price > limit) break;
      var qty = Math.min(remaining, sorted[i].qty);
      if (qty > 0) {
        fills.push({ price: sorted[i].price, qty: qty });
        spent += sorted[i].price * qty;
        remaining -= qty;
      }
      if (!remaining) break;
    }
    var filled = quantity - remaining;
    return { filled: filled, remaining: remaining, spent: spent, average: filled ? spent / filled : 0, fills: fills };
  }

  function callPayoff(spot, strike, premium, contracts) {
    var count = contracts || 0;
    var cost = premium * CONTRACTS * count;
    var value = Math.max(spot - strike, 0) * CONTRACTS * count;
    return { cost: cost, value: value, pnl: value - cost, maxLoss: cost, breakEven: strike + premium };
  }

  // Isolated margin: equity is measured against the maintenance requirement of the position
  // that is still open. A breach stops the path where it happens.
  function marginPath(margin, leverage, returns, maintenance) {
    var keep = maintenance === undefined ? MAINTENANCE : maintenance;
    var notional = margin * leverage;
    var equity = margin;
    var maxDrawdown = 0;
    var liquidated = false;
    var path = [{ change: 0, equity: margin, required: Math.round(notional * keep) }];
    for (var i = 0; i < returns.length; i += 1) {
      var r = returns[i];
      equity = Math.max(0, Math.round(margin + notional * r));
      var required = Math.round(notional * (1 + r) * keep);
      path.push({ change: r, equity: equity, required: required });
      maxDrawdown = Math.max(maxDrawdown, margin - equity);
      if (equity <= required) { liquidated = true; break; }
    }
    return { margin: margin, notional: notional, equity: equity, pnl: equity - margin,
      maxDrawdown: maxDrawdown, liquidated: liquidated, path: path };
  }

  /* ---------- state ---------- */

  function init(seed, tools, difficulty) {
    var spec = makeSpec(tools.rand, difficulty === undefined ? 1 : difficulty);
    return {
      seed: seed,
      spec: spec,
      tier: tierFor(spec.difficulty),
      index: 0,
      beat: PHASES[0],
      awaiting: false,
      cash: START_CASH,
      startCash: START_CASH,
      score: 0,
      good: 0,
      target: TOTAL_POINTS,
      result: null,
      records: [],
      events: [],
      reward: 0,
      outcome: null,
      cause: null
    };
  }

  function stake(state, index) {
    return STATIONS[rowIndex(index)].stake(state);
  }

  /* ---------- decisions ---------- */

  function allocationActions(state) {
    var spec = state.spec;
    var investable = Math.max(0, state.cash - spec.reserve);
    var stockHeavy = Math.min(investable + spec.stockCap, spec.stockCap * 2);
    return [
      { id: 'allocate-balanced', type: 'balanced', label: '三口袋分开',
        investable: investable, stock: Math.min(Math.round(investable * 0.25), spec.stockCap), etf: Math.round(investable * 0.6) },
      { id: 'allocate-concentrated', type: 'concentrated', label: '押一只股票，剩下留现金',
        investable: investable, stock: stockHeavy, etf: 0 },
      { id: 'allocate-cash', type: 'cash', idle: true, label: '先全部留在现金口袋', investable: 0, stock: 0, etf: 0 }
    ];
  }

  function orderActions(state) {
    var spec = state.spec;
    return [
      { id: 'order-limit', type: 'limit', limit: spec.limitBudget, label: '限价 ' + money(spec.limitBudget) + ' 买 ' + SHARES + ' 股' },
      { id: 'order-market', type: 'market', limit: null, label: '按市价买 ' + SHARES + ' 股' },
      { id: 'order-wait', type: 'wait', idle: true, label: '今天先不下单' }
    ];
  }

  function valuationActions(state) {
    var spec = state.spec;
    var pine = quote(spec, 'pine');
    var nova = quote(spec, 'nova');
    return [
      { id: 'buy-pine', type: 'pine', label: '买青松工业 $1,000', quote: pine },
      { id: 'buy-nova', type: 'nova', label: '买星河科技 $1,000', quote: nova },
      { id: 'valuation-wait', type: 'wait', idle: true, label: '两家都先放一放' }
    ];
  }

  function optionActions(state) {
    var spec = state.spec;
    function ticket(id, name, strike, premium) {
      return { id: id, type: 'call', contracts: 1, strike: strike, premium: premium,
        label: name + '看涨 · 行权价 ' + money(strike) };
    }
    return [
      ticket('call-1', '海湾', STRIKE, spec.optionPremium),
      ticket('call-2', '山丘', spec.secondStrike, spec.secondPremium),
      { id: 'options-wait', type: 'wait', idle: true, label: '这一站先不碰期权' }
    ];
  }

  function leverageActions(state) {
    var margin = stake(state, 4);
    return [
      { id: 'leverage-2', type: 'leverage', leverage: 2, margin: margin, label: '2 倍：保证金 ' + money(margin) },
      { id: 'leverage-5', type: 'leverage', leverage: 5, margin: margin, label: '5 倍：保证金 ' + money(margin) },
      { id: 'leverage-wait', type: 'wait', idle: true, label: '不开杠杆，站边看' }
    ];
  }

  function walletActions(state) {
    var secret = state.spec.walletCase === 'secret';
    if (secret) {
      return [
        { id: 'wallet-reject', type: 'reject', label: '拒绝，不交助记词' },
        { id: 'wallet-share', type: 'share', label: '把 12 个单词贴过去' },
        { id: 'wallet-verify', type: 'check', idle: true, label: '暂不处理，再查一查' }
      ];
    }
    return [
      { id: 'wallet-test', type: 'test', label: '换到网络 B，小额试转' },
      { id: 'wallet-send', type: 'send', label: '沿用网络 A，全部转走' },
      { id: 'wallet-verify', type: 'check', idle: true, label: '暂不处理，再查一查' }
    ];
  }

  function stationActions(state) {
    return STATIONS[rowIndex(state.index)].actions(state);
  }

  /* One decision per station. The stamped receipt is a display of the previous decision,
   * shown beside the next station's three tickets, so the walk never spends a turn on a
   * confirmation click. */
  function actions(state) {
    if (state.outcome) return [];
    if (state.index >= PHASES.length) return [];
    return stationActions(state);
  }

  function allocationResult(state, action) {
    var spec = state.spec;
    var impacts = {
      pullback: { etf: -0.08, stock: -0.35 },
      rally: { etf: 0.06, stock: 0.18 },
      rotation: { etf: 0.03, stock: -0.20 }
    }[spec.market];
    var etf = action.etf || 0;
    var stock = action.stock || 0;
    var held = Math.max(0, state.cash - etf - stock);
    var delta = Math.round(etf * impacts.etf + stock * impacts.stock);
    var balanced = etf > 0 && stock > 0 && held > 0;
    var concentrated = action.type === 'concentrated';
    var points = balanced ? WEIGHTS[ALLOCATION] : concentrated ? 6 : 14;
    return {
      delta: delta, points: points, maxPoints: WEIGHTS[ALLOCATION],
      checks: [
        { key: 'pockets', met: balanced, values: { etf: etf, stock: stock, cash: held } },
        { key: 'reserve', met: held >= spec.reserve, values: { held: held, reserve: spec.reserve } },
        { key: 'cap', met: stock <= spec.stockCap, values: { stock: stock, cap: spec.stockCap } }
      ],
      detail: { etf: etf, stock: stock, cash: held, impacts: impacts }
    };
  }

  function orderResult(state, action) {
    var spec = state.spec;
    var type = action.type;
    var fill = type === 'wait' ? { filled: 0, remaining: SHARES, spent: 0, average: 0, fills: [] }
      : matchOrder(orderBook(spec), SHARES, type === 'limit' ? (action.limit === undefined ? spec.limitBudget : action.limit) : null);
    var delta = CLOSE * fill.filled - fill.spent;
    var overBudget = type === 'market';
    var missed = type === 'wait' && spec.firstAsk <= spec.limitBudget;
    var points = overBudget ? 6 : missed ? 6 : WEIGHTS[ORDERS];
    // No fill is valid if there is nothing affordable. A favourable average
    // cannot excuse even one share above the per-share cap.
    var priceOK = fill.fills.every(function (part) { return part.price <= spec.limitBudget; });
    var honoured = !overBudget && priceOK;
    return {
      delta: delta, points: points, maxPoints: WEIGHTS[ORDERS],
      checks: [
        { key: 'budget', met: honoured, values: { limit: spec.limitBudget, spent: fill.spent, filled: fill.filled } },
        { key: 'price', met: priceOK, values: { fills: fill.fills, limit: spec.limitBudget } },
        { key: 'discipline', met: !missed, values: { firstAsk: spec.firstAsk, limit: spec.limitBudget } }
      ],
      fill: fill
    };
  }

  function valuationResult(state, action) {
    var spec = state.spec;
    var pine = quote(spec, 'pine');
    var nova = quote(spec, 'nova');
    var type = action.type;
    if (type === 'wait') {
      return {
        delta: 0, points: 5, maxPoints: WEIGHTS[VALUATION],
        checks: [
          { key: 'earnings', met: true, values: { pine: pine, nova: nova } },
          { key: 'pe', met: true, values: { limit: 25, pine: pine.pe, nova: nova.pe } },
          { key: 'bought', met: false, values: {} }
        ]
      };
    }
    var picked = type === 'pine' ? pine : nova;
    var sound = picked.sound && picked.pe !== null && picked.pe <= 25;
    var ret = type === 'pine' ? spec.hiddenReturnPine : spec.hiddenReturnNova;
    return {
      delta: Math.round(INVEST * ret), points: sound ? WEIGHTS[VALUATION] : 0, maxPoints: WEIGHTS[VALUATION],
      checks: [
        { key: 'earnings', met: picked.eps > 0, values: { eps: picked.eps } },
        { key: 'pe', met: picked.pe !== null && picked.pe <= 25, values: { pe: picked.pe, limit: 25 } },
        { key: 'sound', met: sound, values: { pick: type, sound: spec.profitable } }
      ],
      quote: picked, return: ret
    };
  }

  function optionResult(state, action) {
    var spec = state.spec;
    var contracts = action.contracts || 0;
    var strike = action.strike || 0;
    var premium = action.premium || 0;
    var trial = callPayoff(spec.trialPrice, strike, premium, contracts);
    var payoff = callPayoff(spec.expiry, strike, premium, contracts);
    var checks = [
      { key: 'budget', met: payoff.cost <= spec.optionLimit, values: { cost: payoff.cost, limit: spec.optionLimit } },
      { key: 'call', met: contracts === 1, values: { contracts: contracts } },
      { key: 'net', met: trial.pnl > 0, values: { price: spec.trialPrice, pnl: trial.pnl } }
    ];
    return {
      delta: payoff.pnl, points: checks.every(function (c) { return c.met; }) ? WEIGHTS[OPTIONS] : 0,
      maxPoints: WEIGHTS[OPTIONS], checks: checks, trial: trial, payoff: payoff
    };
  }

  function leverageResult(state, action) {
    var spec = state.spec;
    var margin = action.margin === undefined ? stake(state, LEVERAGE) : action.margin;
    var leverage = action.leverage || 0;
    if (!leverage) {
      return {
        delta: 0, points: 5, maxPoints: WEIGHTS[LEVERAGE],
        checks: [
          { key: 'budget', met: true, values: { leverage: 0, cap: MAX_LEVERAGE } },
          { key: 'opened', met: false, values: {} },
          { key: 'liquidated', met: true, values: {} }
        ]
      };
    }
    var walk = marginPath(margin, leverage, [-0.03, spec.dip, spec.close]);
    var withinBudget = leverage <= MAX_LEVERAGE;
    return {
      delta: walk.pnl, points: withinBudget && !walk.liquidated ? WEIGHTS[LEVERAGE] : 0, maxPoints: WEIGHTS[LEVERAGE],
      checks: [
        { key: 'budget', met: withinBudget, values: { leverage: leverage, cap: MAX_LEVERAGE } },
        { key: 'opened', met: true, values: { leverage: leverage } },
        { key: 'liquidated', met: !walk.liquidated, values: { liquidated: walk.liquidated, close: spec.close } }
      ],
      walk: walk
    };
  }

  function walletResult(state, action) {
    var spec = state.spec;
    var stakeAmount = stake(state, WALLET);
    var secret = spec.walletCase === 'secret';
    var type = action.type;
    var delta = 0;
    var points = 0;
    var kept = true;
    // The seed-phrase trap drains the small hot wallet; a bridged transfer drags the whole
    // balance to a chain that does not exist.
    if (type === 'share' || type === 'send') {
      delta = -stakeAmount;
      points = 0;
      kept = false;
    } else if (type === 'reject' || type === 'test') {
      delta = type === 'test' ? -NETWORK_FEE : 0;
      points = WEIGHTS[WALLET];
    } else {
      delta = 0;
      points = 6;
    }
    return {
      delta: delta, points: points, maxPoints: WEIGHTS[WALLET],
      checks: [
        { key: 'secret', met: !secret || kept, values: { case: spec.walletCase } },
        { key: 'network', met: secret ? true : type === 'test', values: { case: spec.walletCase } },
        { key: 'settled', met: points === WEIGHTS[WALLET], values: { stake: stakeAmount } }
      ],
      stake: stakeAmount
    };
  }

  // Pure: returns what the choice would do, without touching the state.
  function assess(state, action) {
    var id = typeof action === 'string' ? action : action && action.id;
    var found = stationActions(state).filter(function (item) { return item.id === id; })[0];
    var chosen = found || action || {};
    var outcome = STATIONS[rowIndex(state.index)].settle(state, chosen);
    outcome.phase = PHASES[state.index];
    outcome.action = id;
    outcome.label = chosen.label || id;
    outcome.before = state.cash;
    outcome.after = state.cash + outcome.delta;
    outcome.headroom = outcome.after - state.spec.floor;
    return outcome;
  }

  // Reprice only a completed stop, using its original bankroll. The other
  // choices never advance the episode, draw a random number or rewrite history.
  function compareTickets(state, index) {
    if (!Number.isInteger(index) || index < 0 || index >= state.records.length) return [];
    var atStop = { spec: state.spec, cash: state.records[index].before, index: index };
    return stationActions(atStop).map(function (ticket) { return assess(atStop, ticket); });
  }

  // Change one choice and replay only decisions the player has actually made.
  // Use the real settlement path: a change in cash also changes later stakes,
  // and an early close must stop the replay before the next recorded choice.
  function replayTickets(state, index) {
    return compareTickets(state, index).map(function (ticket) {
      var run = {
        spec: state.spec, tier: state.tier, cash: state.startCash, index: 0,
        records: [], events: [], score: 0, outcome: null, cause: null
      };
      for (var i = 0; i < state.records.length && !run.outcome; i++) {
        apply(run, i === index ? ticket.action : state.records[i].action);
      }
      return {
        ticket: ticket, cash: run.cash, score: run.score, stamps: stamps(run),
        outcome: run.outcome, cause: run.cause, records: run.records
      };
    });
  }

  // Abstaining is not evidence of mastery or a misconception. This also
  // applies to an empty order book where waiting legitimately earns a stamp.
  function tags(state, action) {
    var id = typeof action === 'string' ? action : action && action.id;
    var ticket = actions(state).find(function (item) { return item.id === id; });
    if (!ticket) return [];
    var content = 'content:' + PHASES[state.index];
    if (ticket.idle) return [content];
    var result = assess(state, ticket);
    var verdict = result.points === result.maxPoints ? ':follow' : ':violate';
    return ['K' + (state.index + 1) + verdict, content];
  }

  /* ---------- flow ---------- */

  function stamps(state) {
    return state.records.filter(function (record) { return record.points === record.maxPoints; }).length;
  }

  function lose(state, cause, phase) {
    if (phase) state.beat = phase;
    state.outcome = 'lost';
    state.cause = cause;
    state.awaiting = false;
    state.reward = -1;
    state.events.push({ kind: 'lost', cause: cause, phase: phase });
  }

  function verdict(state) {
    var tier = state.tier;
    var sealed = stamps(state);
    if (sealed >= tier.stamps && state.score >= tier.passScore && state.cash >= tier.floor) {
      state.outcome = 'won';
      state.cause = 'all-stamped';
      state.reward = 1;
      state.events.push({ kind: 'won', cause: 'all-stamped', phase: SETTLEMENT });
      return;
    }
    lose(state, state.cash < tier.floor ? 'loss-limit' : 'mandates-missed', SETTLEMENT);
  }

  function apply(state, action) {
    var id = typeof action === 'string' ? action : action && action.id;
    var outcome = assess(state, action);
    if (outcome.checks.every(function (check) { return check.met; }) !== (outcome.points === outcome.maxPoints)) {
      throw new Error('Stamp and commission checks disagree at ' + outcome.phase);
    }
    state.cash += outcome.delta;
    state.score += outcome.points;
    state.good = state.score;
    state.result = outcome;
    state.awaiting = true;
    state.records.push({
      phase: outcome.phase, action: id, label: outcome.label,
      points: outcome.points, maxPoints: outcome.maxPoints,
      before: outcome.before, after: outcome.after, delta: outcome.delta,
      checks: outcome.checks
    });
    state.index = Math.min(PHASES.length, state.index + 1);
    state.beat = state.index >= PHASES.length ? SETTLEMENT : PHASES[state.index];
    if (state.cash < state.spec.floor) { lose(state, 'loss-limit', outcome.phase); return state; }
    if (state.index >= PHASES.length) verdict(state);
    return state;
  }

  function status(state) {
    return state.outcome || 'playing';
  }

  function progress(state) {
    if (state.outcome === 'lost') return 0;
    if (state.outcome === 'won') return 1;
    return Math.min(0.99, Math.round((state.index / PHASES.length) * 1000) / 1000);
  }

  function phase(state) {
    return state.beat || PHASES[state.index] || SETTLEMENT;
  }

  /* ---------- views ---------- */

  function describe(state) {
    var spec = state.spec;
    var list = actions(state);
    return {
      phase: phase(state),
      index: state.awaiting ? Math.max(0, state.index - 1) : Math.min(state.index, PHASES.length - 1),
      next: state.index,
      of: PHASES.length,
      awaiting: state.awaiting,
      cash: state.cash,
      startCash: state.startCash,
      score: state.score,
      floor: spec.floor,
      passScore: spec.passScore,
      stamps: stamps(state),
      needStamps: state.tier.stamps,
      needScore: state.tier.passScore,
      tier: state.tier.id,
      actions: list,
      spec: spec,
      records: state.records,
      result: state.result,
      outcome: state.outcome,
      cause: state.cause,
      events: state.events,
      active: status(state) === 'playing'
    };
  }

  /* ---------- environment ---------- */

  var env = {
    task: function (descriptor, rand) {
      return makeSpec(rand, descriptor && descriptor.difficulty);
    },
    setup: function (state, task) {
      var spec = task && task.spec ? task.spec : makeSpec(function () { return 0.5; }, 1);
      state.spec = spec;
      state.tier = tierFor(spec.difficulty);
      state.index = 0;
      state.beat = PHASES[0];
      state.awaiting = false;
      state.cash = START_CASH;
      state.score = 0;
      state.good = 0;
      state.target = TOTAL_POINTS;
      state.result = null;
      state.records = [];
      state.events = [];
      state.reward = 0;
      state.outcome = null;
      state.cause = null;
    },
    observe: function (state) {
      var spec = state.spec;
      return {
        index: state.index,
        phase: phase(state),
        awaiting: state.awaiting,
        cash: state.cash,
        score: state.score,
        difficulty: spec.difficulty,
        reserve: spec.reserve,
        stockCap: spec.stockCap,
        firstAsk: spec.firstAsk,
        askDepth: spec.askDepth,
        limitBudget: spec.limitBudget,
        profitable: spec.profitable,
        optionLimit: spec.optionLimit,
        optionPremium: spec.optionPremium,
        optionStrike: STRIKE,
        secondStrike: spec.secondStrike,
        secondPremium: spec.secondPremium,
        trialPrice: spec.trialPrice,
        dip: spec.dip,
        walletCase: spec.walletCase,
        floor: spec.floor,
        passScore: spec.passScore,
        lastPoints: state.result ? state.result.points : 0,
        outcome: state.outcome || ''
      };
    },
    toText: function (observation) {
      return 'Station ' + (observation.index + 1) + ' of 6 (' + observation.phase + '), tier ' + observation.difficulty + '. ' +
        'Cash ' + money(observation.cash) + ', risk line ' + money(observation.floor) +
        ', score ' + observation.score + '/' + observation.passScore + '.';
    },
    verify: function (state) {
      var outcome = state.outcome === 'won' ? 'won' : state.outcome === 'lost' ? 'lost' : 'playing';
      return {
        success: outcome === 'won', outcome: outcome, score: state.score,
        metrics: { stamps: stamps(state), decisions: state.records.length }
      };
    },
    // Two worlds that differ only in what the player cannot see: same visible observation.
    counterfactual: function (state) {
      var copy = function () { return JSON.parse(JSON.stringify(state)); };
      var calm = copy();
      var wild = copy();
      calm.spec.expiry = 9600; calm.spec.close = -0.06;
      wild.spec.expiry = 11400; wild.spec.close = 0.08;
      calm.spec.hiddenReturnPine = -0.1; calm.spec.hiddenReturnNova = -0.12;
      wild.spec.hiddenReturnPine = 0.09; wild.spec.hiddenReturnNova = 0.12;
      return [{ state: calm }, { state: wild }];
    }
  };

  var GAME_RULES = {
    PHASES: PHASES,
    SETTLEMENT: SETTLEMENT,
    WEIGHTS: WEIGHTS,
    TIERS: TIERS,
    clampStop: rowIndex,
    START_CASH: START_CASH,
    // Station positions and the published numbers. The view reads these instead of
    // repeating them in copy, so a rules change cannot leave the page saying the old thing.
    ALLOCATION: ALLOCATION,
    ORDERS: ORDERS,
    VALUATION: VALUATION,
    OPTIONS: OPTIONS,
    LEVERAGE: LEVERAGE,
    WALLET: WALLET,
    SHARES: SHARES,
    LIMIT: LIMIT,
    CLOSE: CLOSE,
    STRIKE: STRIKE,
    CONTRACTS: CONTRACTS,
    INVEST: INVEST,
    NETWORK_FEE: NETWORK_FEE,
    LEVERAGE_STAKE: LEVERAGE_STAKE,
    LEVERAGE_FLOOR: LEVERAGE_FLOOR,
    MAX_LEVERAGE: MAX_LEVERAGE,
    MAINTENANCE: MAINTENANCE,
    HOT_WALLET: HOT_WALLET,
    prices: prices,
    money: money,
    signed: signed,
    tierFor: tierFor,
    makeSpec: makeSpec,
    earnings: earnings,
    pe: pe,
    quote: quote,
    orderBook: orderBook,
    matchOrder: matchOrder,
    callPayoff: callPayoff,
    marginPath: marginPath,
    init: init,
    stake: stake,
    actions: actions,
    stationActions: stationActions,
    assess: assess,
    compareTickets: compareTickets,
    replayTickets: replayTickets,
    tags: tags,
    apply: apply,
    status: status,
    progress: progress,
    phase: phase,
    stamps: stamps,
    describe: describe,
    env: env
  };

  if (typeof window !== 'undefined') window.GAME_RULES = GAME_RULES;
  if (typeof globalThis !== 'undefined' && !globalThis.GAME_RULES) globalThis.GAME_RULES = GAME_RULES;
})();
