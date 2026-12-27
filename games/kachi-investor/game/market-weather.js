import { replayJourney } from './journey.js';

export const patterns = Object.freeze([
  { id:'rise', title:'上涨', market:'rally', hiddenReturnPine:0.09, hiddenReturnNova:0.12, expiry:11400, dip:-0.12, close:0.08 },
  { id:'fall', title:'急跌', market:'pullback', hiddenReturnPine:-0.10, hiddenReturnNova:-0.12, expiry:9600, dip:-0.18, close:-0.06 },
  { id:'swing', title:'震荡', market:'rotation', hiddenReturnPine:0.05, hiddenReturnNova:0.04, expiry:10200, dip:-0.15, close:0.04 },
].map(Object.freeze));

function validStart({rules, tier, seed}) {
  return rules.TIERS.includes(tier) && Number.isSafeInteger(seed) && seed > 0 && seed <= 0xffffffff;
}

function openRun({rules, kernel, tier, seed}, pattern) {
  const game = kernel({...rules, init: (initial, tools) => rules.init(initial, tools, tier.difficulty)});
  game.api.reset(seed);
  if (pattern) {
    const {market, hiddenReturnPine, hiddenReturnNova, expiry, dip, close} = pattern;
    Object.assign(game.S.spec, {market, hiddenReturnPine, hiddenReturnNova, expiry, dip, close});
  }
  return game;
}

export function traceCash(start, records) {
  if (!Number.isSafeInteger(start) || start <= 0 || !Array.isArray(records)) throw new RangeError('Invalid cash path');
  let peak = start;
  const points = [{cash:start, peak, delta:0, loss:0, drawdown:0}];
  let worst = 0;
  for (const {before,after,delta} of records) {
    if (before !== points.at(-1).cash || !Number.isSafeInteger(after) || after < 0 || after - before !== delta) {
      throw new RangeError('Inconsistent station balance');
    }
    peak = Math.max(peak, after);
    const loss = peak - after;
    const drawdown = loss / peak;
    if (drawdown > points[worst].drawdown) worst = points.length;
    points.push({cash:after, peak, delta, loss, drawdown});
  }
  return {points, worst};
}

function runPath(settings, actions, pattern) {
  const game = openRun(settings, pattern);
  const settlements = [];
  for (const id of actions) {
    if (game.S.outcome) break;
    if (!game.api.step(id)) return null;
    settlements.push(game.S.result);
  }
  const {cash, startCash, score, records, cause, outcome, spec} = game.S;
  return {
    pattern, cash, score, cause, outcome, spec, settlements, stamps:settings.rules.stamps(game.S),
    ...traceCash(startCash, records)
  };
}

function widestGap(paths) {
  let best = {index:0, gap:0};
  const length = Math.min(...paths.map(path => path.points.length));
  for (let i = 1; i < length; i++) {
    const deltas = paths.map(path => path.points[i].delta);
    const gap = Math.max(...deltas) - Math.min(...deltas);
    if (gap > best.gap) best = {index:i, gap};
  }
  return best;
}

export function weatherReport(settings, actions) {
  if (!validStart(settings)) return null;
  const original = replayJourney({...settings, actions, finished:true});
  if (!original) return null;
  const paths = patterns.map(pattern => runPath(settings, actions, pattern));
  if (paths.some(path => !path)) return null;
  return {
    seed:settings.seed, tier:settings.tier.id, floor:original.spec.floor, start:original.startCash,
    cash:original.cash, score:original.score, stamps:settings.rules.stamps(original),
    labels:original.records.map(record => record.label), paths, widest:widestGap(paths)
  };
}

export function sampleReport(settings) {
  if (!validStart(settings)) return null;
  const game = openRun(settings);
  const sample = ['allocate-concentrated','order-market','buy-nova','call-1','leverage-5','wallet-verify'];
  for (const id of sample) {
    if (game.S.outcome) break;
    if (!game.api.step(id)) return null;
  }
  return weatherReport(settings, game.S.records.map(record => record.action));
}

export function nextPractice(settings, exclude = []) {
  if (!validStart(settings)) return null;
  const current = openRun(settings).S.spec.market;
  let seed = settings.seed;
  for (let i = 0; i < 64; i++) {
    seed = (seed + 1) >>> 0 || 1;
    if (exclude.includes(seed)) continue;
    const game = openRun({...settings, seed});
    if (game.S.spec.market !== current) return seed;
  }
  return null;
}

function publicTerms(rules, index, spec, tickets) {
  if (index === rules.ALLOCATION) return {reserve:spec.reserve, stockCap:spec.stockCap};
  if (index === rules.ORDERS) return {firstAsk:spec.firstAsk, askDepth:spec.askDepth, limitBudget:spec.limitBudget};
  if (index === rules.VALUATION) {
    const quotes = {};
    for (const item of tickets) {
      if (!item.quote) continue;
      const {id, price, eps, pe} = item.quote;
      item.quote = {id, price, eps, pe};
      quotes[id] = item.quote;
    }
    return {quotes};
  }
  if (index === rules.OPTIONS) return {trialPrice:spec.trialPrice, optionLimit:spec.optionLimit};
  if (index === rules.LEVERAGE) return {dip:spec.dip};
  return {walletCase:spec.walletCase};
}

export function practiceDesk(options) {
  const settings = {...options};
  if (!validStart(settings)) return null;
  const game = openRun(settings);
  const rules = settings.rules;
  function offer() {
    if (game.S.outcome) return null;
    const {cash, spec, index} = game.S;
    const available = game.api.legalActions();
    const offset = (settings.seed + index) % available.length;
    return {
      index, cash, floor:spec.floor,
      spec:publicTerms(rules, index, spec, available),
      tickets:[...available.slice(offset), ...available.slice(0, offset)]
    };
  }
  function take(index, id) {
    if (typeof id !== 'string' || game.S.outcome || index !== game.S.index || !game.api.step(id)) return null;
    const {records, cash, startCash, outcome, score, spec} = game.S;
    const peak = Math.max(startCash, ...records.map(r => r.after));
    return {
      result:game.api.snapshot().result, cash, score, peak, stamps:rules.stamps(game.S),
      reveal:[{}, {firstAsk:spec.firstAsk, askDepth:spec.askDepth, limitBudget:spec.limitBudget},
        {profitable:spec.profitable}, {trialPrice:spec.trialPrice, expiry:spec.expiry},
        {dip:spec.dip, close:spec.close}, {walletCase:spec.walletCase}][index],
      report:outcome ? weatherReport(settings, records.map(record => record.action)) : null
    };
  }
  return { offer, take };
}
