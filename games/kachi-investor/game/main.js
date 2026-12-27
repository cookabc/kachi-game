import { replayJourney } from './journey.js';
import { mountWeather, weatherButton } from './weather-station.js';
import { mountDaily } from './day-window.js';
import { mountAtlas } from './atlas.js';
import { createRuntime } from './env-runtime.mjs';
import { railway } from './railway.js';
import { createStreet } from './scene.js';
import { stops, notes, pockets } from './commissions.js';
import { senderFor, nextSeed } from './letters.js';
import { azhi, pose } from './azhi.js';
import { closingMark, reaction } from './reactions.js';
import { mountRide } from './coaster.js';
import { nightMarket } from './night-market.js';
import { postOffice } from './post-office.js';
import { setupSound, receiptSound } from './sound.js';

const $ = (id) => document.getElementById(id);
const R = window.GAME_RULES;
const { money, signed } = R;
const params = new URLSearchParams(location.search);
const validSeed = n => Number.isSafeInteger(n) && n > 0 && n <= 4294967295;
const askedSeed = Number(params.get('seed'));
let seed = validSeed(askedSeed) ? askedSeed : 1042;
let tier = R.TIERS.find(t => t.id === params.get('tier')) || R.TIERS[1];
if (params.get('fast') === '1') document.documentElement.dataset.fast = '1';
const levels = { practice: '新手', standard: '标准', strict: '严格' };
const esc = (value) => String(value).replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[c]));
const goal = s => `集齐 ${s.needStamps} 枚章，拿到至少 ${s.passScore}\u00a0分，守住 ${money(s.floor)} 风险线。`;
const success = r => r.points === r.maxPoints;
const ink = delta => delta < 0 ? 'down' : delta > 0 ? 'up' : '';
const change = delta => `<b class="${ink(delta)}">${signed(delta)}</b>`;
const state = () => document.documentElement.dataset.gaState;
let K, runtime, street, lines, route, signs, rideTo, focusBeforePause, office;
let daily, returnTrip;
let revision = 0, reactionEnd = 0;

function commission(s) {
  const stop = stops[s.next];
  const [label, path] = stop.source;
  return `<div class="brief-sheet">
    <div class="station-head"><p class="kicker">第 ${s.next + 1} 站<span> · ${stop.place}</span></p>
    <h2>${stop.title}</h2></div>
    <p class="requirement">${stop.ask(s.spec)}</p>
    <div class="evidence ${s.next === 0 ? 'pockets' : ''}">${stop.facts(s.spec, s.cash)}</div>
    <a class="reading" href="https://www.investopedia.com/terms/${path}.asp" target="_blank" rel="noopener noreferrer">Investopedia · ${label} ↗</a>
  </div>`;
}

function tickets(s) {
  const list = s.actions.slice();
  if (s.next >= 2) {
    const offset = (seed % list.length + s.next) % list.length;
    list.push(...list.splice(0, offset));
  }
  return list.map(a => {
    const guided = a.id === 'allocate-balanced' || a.id === 'order-limit';
    const note = stops[s.next].note(a, s.cash, s.spec).split(' · ')
      .map(part => `<span>${esc(part)}</span>`).join(' · ');
    return `<button class="ticket" type="button" data-ga-action="${a.id}"
      ${guided ? 'data-ga-prompt="' + a.id + '"' : ''}>
      <span class="ticket-head">${esc(a.label)}</span>
      <span class="ticket-note">${note}</span>
      ${s.next === 0 ? `<span class="distribution" aria-hidden="true">${[a.etf, a.stock, s.cash - a.etf - a.stock]
        .map(amount => `<i style="flex:${amount}"></i>`).join('')}</span>` : ''}
      <span class="ticket-go" aria-hidden="true">→</span></button>`;
  }).join('');
}

function verdict(r) {
  if (success(r)) return r.delta < 0 ? '亏了也盖章！' : '三项都过，盖章！';
  return r.delta > 0 ? '赚了钱，没拿到章' : '这站没盖章';
}

function receipt(s) {
  const r = s.result;
  const i = s.records.length - 1;
  return `<div class="receipt ${success(r) ? 'sealed' : 'missed'}" data-ga-confirmed="${r.action}">
    <div><strong>第 ${i + 1} 站 · ${verdict(r)}</strong><span>${r.points}/${r.maxPoints} 分</span></div>
    <p>${stops[i].reason(r, s.spec)}</p>
    <div><span><span class="origin">资金</span>变动 ${change(r.delta)}</span>
    <button class="compare-link" data-compare="${i}" type="button">${i === R.LEVERAGE ? lines.ride.watch : '换张票看'} ↗</button></div>
  </div>`;
}

function cause(s) {
  if (s.cash === 0 && s.result.action === 'wallet-send') return '收款方不支持网络 A，余额全损。点第 6 站，换到 B 试试。';
  if (s.cause === 'loss-limit') return `第 ${s.records.length} 站跌破风险线，还差 ${money(s.floor - s.cash)}。点这站换票试算。`;
  const missing = s.records.flatMap((r, i) => success(r) ? [] : [i + 1]);
  if (!missing.length) return `点各站换票试算。换个情景，${senderFor(nextSeed(seed)).invite}！`;
  const gaps = [];
  if (s.stamps < s.needStamps) gaps.push(`少 ${s.needStamps - s.stamps} 枚章`);
  if (s.score < s.passScore) gaps.push(`差 ${s.passScore - s.score} 分`);
  return `${gaps.length ? gaps.join('，') + '。' : '新手委托完成！'}回看第 ${missing.join('、')} 站，试试别的票。`;
}

function balanceLine(s, compact = false) {
  const values = [s.startCash, ...s.records.map(r => r.after)];
  const low = Math.min(...values);
  const high = Math.max(...values);
  const y = n => high === low ? 41 : 72 - 62 * (n - low) / (high - low);
  const points = values.map((v, i) => [8 + 284 * i / s.records.length, y(v)]);
  const path = points.map(point => point.join(',')).join(' ');
  return `<svg aria-hidden="true" viewBox="0 0 300 82" class="balance-line">
    <polygon fill="currentColor" opacity=".15" points="8,81 ${path} 292,81"/>
    <path stroke="currentColor" stroke-dasharray="5 5" opacity=".6" d="M0 ${y(s.startCash)}H300"/>
    <polyline fill="none" stroke="currentColor" stroke-width="${compact ? 6 : 3}" stroke-linejoin="round" points="${path}"/>
    ${points.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${compact ? 6 : 4}" fill="var(--deep)" stroke="currentColor" stroke-width="2"/>`).join('')}
  </svg>`;
}

function balanceBook(s) {
  const rows = s.records.map((r, i) => `<button type="button" data-ledger-stop="${i}">
    <span>${i + 1} · ${route[i]}</span>${change(r.delta)}<strong>${money(r.after)} ›</strong>
  </button>`).join('');
  showNote('钱袋流水', `<div class="balance-book">
    <div class="balance-plot">
      <div>起点 ${money(s.startCash)}<strong>结余 ${money(s.cash)}</strong></div>
      ${balanceLine(s)}
    </div>
    <div class="balance-cols"><span>站点</span><span>本站变化</span><span>站后余额</span></div>
    ${rows}
    <p>虚线是出发时的余额。点任一站，看看换票后的结果。</p>
  </div>`);
}

function ending(s) {
  const won = s.outcome === 'won';
  const broke = s.cause === 'loss-limit';
  const title = won ? daily.day ? daily.title(s) : '收工，过关啦！' : s.cash === 0 ? '钱袋空了！' : broke ? '跌破风险线，收摊！' : '这趟没集齐';
  const seal = won ? '过关' : broke ? '止步' : '缺章';
  const recap = s.records.map((r, i) => `<li><button type="button" data-compare="${i}">
    <span class="${success(r) ? 'up' : 'down'}">${success(r) ? '✓' : '×'} ${route[i]}</span>
    <span>${r.points}/${r.maxPoints}</span>${change(r.delta)}<span aria-hidden="true">›</span></button></li>`).join('');
  return `<div class="finale ${won ? 'cleared' : 'closed'}">
      <div><p class="kicker">${daily.day ? daily.day.date + ' · 双章' : levels[s.tier] + '委托'} · 本局结算</p><h2>${title}</h2></div>
      ${closingMark(s, seal)}
    </div>
    <div class="weather-ledger"><button type="button" class="total balance-open" aria-haspopup="dialog">
      <span>盖章 ${s.stamps}/${s.of} 站 · 净变化 ${change(s.cash - s.startCash)}</span>
      ${balanceLine(s, true)}<span>看流水 ›</span>
    </button>${weatherButton()}</div>
    ${daily.receipt(s)}<p data-ga-cause>${cause(s)}</p>
    <ol class="recap" aria-label="选择一站对比三张票">${recap}</ol>
    <div class="ending-actions"><button class="go" type="button" id="retry-same">重玩本局 ↻</button>
    <button class="go ghost" type="button" id="retry-next">换个情景 →</button></div>`;
}

let disposeRide;
function clearRide() {
  disposeRide?.();
  disposeRide = null;
}

function showNote(title, body) {
  clearRide();
  $('compare-title').textContent = title;
  $('compare-body').innerHTML = body;
  $('compare').showModal();
  $('compare').scrollTop = 0;
}

function guide(index) {
  if (index < K.S.records.length) return compare(index);
  const stop = stops[index];
  showNote(`第 ${index + 1} 站 · ${stop.place}`,
    `<h3>${stop.title}</h3><p>${notes[index]}</p>`
    + `<p><a class="reading" href="https://www.investopedia.com/terms/${stop.source[1]}.asp" target="_blank" rel="noopener noreferrer">Investopedia · ${stop.source[0]} ↗</a></p>`);
}

function progress() {
  const s = R.describe(K.S);
  showNote(levels[s.tier] + (s.outcome === 'won' ? '委托 · 过关清单' : '委托 · 这趟还差多少？'),
    daily.progress(s) + `<p>已盖 ${s.stamps} 枚章，目标 ${s.needStamps} 枚。每站三项条件全过才能盖章。</p>`
    + `<p>已得 ${s.score} 分，目标 ${s.passScore} 分。分数看委托完成情况，盈亏单独算。</p>`
    + `<p>钱袋 ${money(s.cash)}，${s.cash < s.floor ? '低于' : '高于或等于'}风险线 ${money(s.floor)}。跌破风险线就得收摊。</p>`
    + '<p>点上方路牌，走过的站能换票试算，没走过的站能看阿知的小提示。</p>');
}

function replaySummary(run, index, original) {
  const count = run.records.length;
  const status = run.cause === 'loss-limit' ? '跌破风险线'
    : run.outcome === 'won' ? '过关' : run.outcome ? '未过关' : '尚可继续';
  const diff = run.cash - original.records[count - 1].after;
  const balance = diff === 0 ? '余额相同' : `余额比原局${diff > 0 ? '多' : '少'} ${money(Math.abs(diff))}`;
  const rows = run.records.slice(index).map((record, offset) =>
    `<li><span>${route[index + offset]}</span>${change(record.delta)}<b>${money(record.after)}</b></li>`).join('');
  return `<details class="replay">
    <summary>到第 ${count} 站 · ${status} · ${run.stamps} 枚章 · ${run.score} 分</summary>
    <ol aria-label="每站资金变动与剩余金额">${rows}</ol>
    <p>第 ${count} 站结束时，${balance}。</p>
  </details>`;
}

function ticketChart(runs, index, selected, last) {
  const rows = runs.map(({ ticket, records, score, cash, cause }) => ({
    label: ticket.label,
    chosen: selected === ticket.action,
    points: last ? score : ticket.points,
    ceiling: last ? records.reduce((sum, r) => sum + r.maxPoints, 0) : ticket.maxPoints,
    amount: last ? cash : ticket.after,
    change: last ? cash - ticket.before : ticket.delta,
    end: last ? records.length : index + 1,
    stopped: last && cause === 'loss-limit'
  }));
  return rows.map((row,i) => `<button type="button" data-receipt="${i}" class="chart-line${row.chosen ? ' chosen' : ''}">
    <span class="chart-label">${row.chosen ? '★ ' : ''}${esc(row.label)}
      ${row.stopped ? `<small>第 ${row.end} 站触线结束</small>` : ''}</span>
    <span class="chart-score">${row.points}/${row.ceiling} 分
      <i aria-hidden="true"><i style="width:${100 * row.points / row.ceiling}%"></i></i></span>
    <span class="chart-money">${money(row.amount)}<small>${signed(row.change)}</small></span>
  </button>`).join('');
}

function compare(index) {
  const runs = R.replayTickets(K.S, index);
  const results = runs.map(run => run.ticket);
  if (!results.length) return;
  const selected = K.S.records[index].action;
  const stop = stops[index];
  const explanation = stop.breakdown(results.find(r => r.action === selected), K.S.spec);
  const body = `<div class="ticket-chart">
    <div class="chart-controls" role="group" aria-label="试算范围">
      ${K.S.records.length > index + 1 ? '<button type="button" data-horizon="stop" aria-pressed="true">只看本站</button>' : '<strong>本站试算</strong>'}
      ${K.S.records.length > index + 1 ? `<button type="button" data-horizon="last" aria-pressed="false">算到第 ${K.S.records.length} 站</button>` : ''}
    </div>
    <div class="chart-head"><span>★ 你的票</span><span>委托得分</span><span>余额与变动</span></div>
    <div id="chart-results" aria-live="polite">${ticketChart(runs,index,selected,false)}</div>
    </div>
    <p class="chart-tip">从本站的 ${money(results[0].before)} 出发，点击票名查看账单。换票不改成绩。</p>
    ${K.S.records.length > index + 1 ? '<p class="chart-tip">后续沿用原选择，显示累计得分和从本站开始的资金变动。触线时提前结算。</p>' : ''}`
    + results.map((r, i) => `<section class="alternative ${selected === r.action ? 'picked' : ''}">
      <h3>${selected === r.action ? '你的票 · ' : ''}${esc(r.label)}</h3>
      <p>${selected === r.action && explanation && success(r) ? explanation : stop.reason(r, K.S.spec)}</p>
      ${selected === r.action && explanation && !success(r) ? `<p class="math">${explanation}</p>` : ''}
      <p><b>${success(r) ? '✓ 盖章' : '× 未盖章'} · ${r.points}/${r.maxPoints} 分</b>　${change(r.delta)}</p>
      ${r.after < K.S.spec.floor ? '<strong class="down">这张票会跌破风险线</strong>' : ''}
      ${replaySummary(runs[i], index, K.S)}
    </section>`).join('');
  showNote(index === R.LEVERAGE ? lines.ride.title : `第 ${index + 1} 站 · 换张票会怎样？`, body);
  const chart = $('compare-body').querySelector('.ticket-chart');
  chart.onclick = event => {
    const horizon = event.target.closest('[data-horizon]');
    if (horizon) {
      chart.querySelectorAll('[data-horizon]').forEach(button => {
        button.setAttribute('aria-pressed', String(button === horizon));
      });
      $('chart-results').innerHTML = ticketChart(runs, index, selected, horizon.dataset.horizon === 'last');
    }
    const receipt = event.target.closest('[data-receipt]');
    if (!receipt) return;
    const details = $('compare-body').querySelectorAll('.alternative .replay')[Number(receipt.dataset.receipt)];
    details.open = true;
    details.querySelector('summary').focus({preventScroll:true});
    details.closest('.alternative').scrollIntoView({block:'start'});
  };
  if (index === R.LEVERAGE) disposeRide = mountRide($('compare-body'), results, lines.ride);
}

function speech(s) {
  if (s.outcome === 'won') return (s.stamps === s.of ? lines.won : lines.partial)
    .replace('{shop}', senderFor(seed).name);
  if (s.outcome && s.cash === 0) return lines.empty;
  if (s.outcome) return s.cause === 'loss-limit' ? lines.lostLimit : lines.lostMissed;
  if (s.next === R.WALLET && s.spec.walletCase === 'network') return lines.network;
  return lines.stations[s.next];
}

function expression(mood) {
  $('guide').dataset.mood = mood;
  pose($('owl'), mood);
}

function answer(s) {
  revision++;
  const mood = reaction(s);
  reactionEnd = performance.now() + (s.outcome ? 1350 : 720);
  expression(mood);
  $('route').querySelectorAll('.stop')[s.records.length - 1].classList.add('just-marked');
  street.stamp();
}

function publishLife() {
  window.__GA_LIFE__ = () => {
    const frame = $('world').getBoundingClientRect();
    const body = $('owl').getBoundingClientRect();
    if (body.width < 8 || body.height < 8) return { actors: [] };
    return { actors: [{
      id: 'azhi', role: 'npc', x: body.left - frame.left + body.width / 2,
      y: body.top - frame.top, height: body.height,
      state: performance.now() < reactionEnd ? 'react' : 'idle',
      action: K.S.result?.action || null, revision,
    }] };
  };
}

function render(event) {
  if ($('night-market').open) $('night-market').close();
  const s = R.describe(K.S);
  if ($('compare').open) {
    clearRide();
    $('compare').close();
  }
  seed = K.S.seed;
  if (event !== 'step') $('next-seed').value = String(seed);
  const ended = Boolean(s.outcome);
  if (event === 'step') daily.record(K.S);
  const board = $('commission');
  const back = document.querySelector('.end-back') || document.querySelector('body > [data-ga-flow-controls] > button');
  if (back) {
    back.classList.add('end-back');
    document.querySelector('body > [data-ga-flow-controls]').append(back);
  }
  $('capital').textContent = money(s.cash);
  $('points').textContent = s.score;
  $('score').setAttribute('aria-label', `得分 ${s.score}，满分 100`);
  $('floor').textContent = money(s.floor);
  const nearFloor = s.cash - s.floor < 100000;
  $('capital').classList.toggle('down', nearFloor);
  $('warning').textContent = s.cash < s.floor ? '已破' : nearFloor ? '接近' : '钱袋';
  $('floor').parentElement.classList.toggle('down', nearFloor);
  $('scenario-label').textContent = daily.day ? `双章 · ${daily.day.date}` : `${levels[s.tier]} · 情景 ${seed}`;
  $('tier-title').textContent = levels[s.tier] + '委托';
  document.querySelectorAll('[data-tier]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tier === s.tier)));
  document.querySelector('.ready-goal [data-ga-goal]').textContent = goal(s);
  $('pass-stamps').textContent = s.needStamps + ' 枚';
  $('pass-points').textContent = s.passScore + ' 分';
  $('pass-floor').textContent = money(s.floor);
  $('mission').querySelector('[data-ga-goal]').textContent = daily.day ? daily.objective(s) : ended ? '查看目标'
    : `${s.needStamps} 枚章 · 至少 ${s.passScore} 分 · 守住 ${money(s.floor)}`;
  $('mission').setAttribute('aria-label', daily.day ? daily.objective(s) + ' 查看进度' : ended ? '查看目标' : goal(s) + ' 查看进度');
  if (ended || event !== 'step') office.render(seed, s.outcome, event);
  $('route').innerHTML = route.map((name, i) => {
    const r = s.records[i];
    const target = daily.day?.stops.includes(i);
    const here = !ended && i === s.next;
    const mark = r ? success(r) ? '✓' : '×' : i + 1;
    return `<li><button type="button" data-stop="${i}" aria-haspopup="dialog" class="stop ${target ? 'daily-stop ' : ''}${r ? success(r) ? 'done' : 'missed' : ''}" ${here ? 'aria-current="step"' : ''}
      aria-label="第${i + 1}站 ${name}${r ? success(r) ? ' 已盖章' : ' 未盖章' : ''}">
      <span>${mark}</span><b>${name}</b><b class="sign">${signs[i]}</b></button></li>`;
  }).join('');
  document.body.classList.toggle('ended', ended);
  board.innerHTML = ended ? ending(s) : (s.result ? receipt(s) : '') + commission(s);
  if (ended && back) board.querySelector('.ending-actions').append(back);
  board.scrollTop = 0;
  $('tickets').hidden = !s.actions.length;
  $('tickets').innerHTML = ended ? '' : tickets(s);
  $('recent-runs').hidden = !ended;
  if (ended) {
    const index = s.records.length - 1;
    $('last-receipt').textContent = `第 ${index + 1} 站 · ${stops[index].reason(s.result, s.spec)}`;
  }
  $('speech').textContent = speech(s);
  const station = R.clampStop(ended ? s.records.length - 1 : s.next);
  street.setStation(station);
  rideTo(station, event === 'step');
  if (event === 'step') {
    answer(s);
    $('announce').textContent = `${verdict(s.result)}，资金变动 ${signed(s.result.delta)}。`
      + (ended ? (s.outcome === 'won' ? '过关！' : '本局收摊。') + cause(s) : `${stops[s.next].title}。${stops[s.next].ask(s.spec)}`);
  }
  if (event !== 'step') {
    street?.reset();
    reactionEnd = 0;
    expression('idle');
    $('announce').textContent = '';
  }
  if (state() === 'playing' || ended) focusPlay();
}

function focusPlay() {
  const target = document.querySelector('#retry-same, .ticket');
  target?.focus({ preventScroll: true });
  if (scrollY > 0) scrollTo(0, 0);
  if (innerWidth < 640 && !K.S.outcome) {
    const bottom = $('tickets').getBoundingClientRect().bottom;
    const top = $('commission').getBoundingClientRect().top;
    if (bottom > innerHeight) scrollTo(0, Math.min(top, bottom - innerHeight + 4));
  }
  if (document.documentElement.dataset.input === 'keyboard' && target?.getBoundingClientRect().bottom > innerHeight) {
    target.scrollIntoView({ block: 'nearest' });
  }
}

const tripKey = 'kachi-investor:trip:v1';
let pendingTrip, showItinerary;
let tripVersion;

function saveTrip(clear = false) {
  try {
    if (clear || K.S.outcome) sessionStorage.removeItem(tripKey);
    else sessionStorage.setItem(tripKey, JSON.stringify({
      version: tripVersion, seed, tier: tier.id, actions: K.S.records.map(r => r.action)
    }));
  } catch {  }
}

function readTrip() {
  let data;
  try {
    const raw = sessionStorage.getItem(tripKey);
    if (!raw || raw.length > 2048) return;
    data = JSON.parse(raw);
  } catch { return; }
  if (data?.version !== tripVersion || data.seed !== seed || data.tier !== tier.id) return;
  return replayJourney({ rules: R, kernel: window.GAKernel, seed, tier, actions: data.actions });
}

function offerTrip() {
  pendingTrip = readTrip();
  const focus = params.get('focus') === 'orders' && seed === askedSeed
    ? { station:R.ORDERS, prompt:'先选「三口袋分开」，接着到第二站，试试限价、市价和等待会有什么不同。' } : null;
  showItinerary(pendingTrip?.records ?? [], K.S.spec, focus);
  const button = $('continue-trip');
  button.hidden = !pendingTrip;
  if (pendingTrip) {
    button.textContent = `继续第 ${pendingTrip.index + 1} 站`;
    button.focus({ preventScroll: true });
  }
}

function enterDaily(day, level, resume) {
  returnTrip = { seed, tier };
  resetEpisode(day.seed, level, day);
  if (resume) K.api.restore(resume);
  document.querySelector('[data-ga-ui="start"]').click();
}

function leaveDaily() {
  if (!returnTrip) return;
  resetEpisode(returnTrip.seed, returnTrip.tier);
}

function resetEpisode(newSeed, nextTier = tier, day = null) {
  const changingTrip = state() === 'ended' && seed !== newSeed;
  daily.reset(day);
  if (!day) returnTrip = null;
  seed = newSeed;
  tier = nextTier;
  const url = new URL(location.href);
  if (day) {
    url.searchParams.set('daily', day.date);
    pendingTrip = undefined;
    $('continue-trip').hidden = true;
  } else {
    url.searchParams.delete('daily');
    url.searchParams.set('seed', String(seed));
    url.searchParams.set('tier', tier.id);
  }
  history.replaceState(null, '', url);
  runtime.reset({ seed });
  if (state() === 'ready' && !day) offerTrip();
  if (changingTrip) {
    const message = lines.newTrip.replace('{seed}', seed).replace('{shop}', senderFor(seed).name);
    $('speech').textContent = message;
    $('announce').textContent = message;
  }
}

function bindControls() {
  setupSound($('sound'));
  $('continue-trip').addEventListener('click', () => {
    if (state() !== 'ready' || !pendingTrip) return;
    K.api.restore(pendingTrip);
    document.querySelector('[data-ga-ui="start"]').click();
  });
  $('compare').addEventListener('close', () => {
    if (!$('compare').open) clearRide();
  });
  window.addEventListener('ga:run-state', () => {
    if (state() === 'playing') {
      if (pendingTrip) {
        if (!K.S.records.length) saveTrip(true);
        pendingTrip = undefined;
        $('continue-trip').hidden = true;
      }
      if (focusBeforePause?.isConnected && focusBeforePause.getClientRects().length) {
        focusBeforePause.focus({ preventScroll: true });
        focusBeforePause.scrollIntoView({ block: 'nearest' });
      } else focusPlay();
    }
    if (state() === 'ready') {
      focusBeforePause = null;
      if (daily.day) queueMicrotask(leaveDaily);
    }
    if (state() === 'paused') $('next-seed').value = String(seed);
  });
  document.addEventListener('focusin', e => {
    if (state() === 'playing' && e.target.matches('#game :is(button,a):not(#pause)')) {
      focusBeforePause = e.target;
    }
  });
  document.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.tier) resetEpisode(seed, R.TIERS.find(t => t.id === button.dataset.tier));
    if (button.dataset.gaAction && state() === 'playing' && !document.querySelector('dialog[open]')) {
      if (K.api.step(button.dataset.gaAction)) {
        if (!daily.day) saveTrip();
        receiptSound(K.S.result, K.S.outcome, $('guide').dataset.mood);
      }
    }
    if (button.hasAttribute('data-stop')) guide(Number(button.dataset.stop));
    if (button.hasAttribute('data-pocket')) {
      const [title, subtitle, body] = pockets[Number(button.dataset.pocket)];
      showNote(title + ' · ' + subtitle, `<p>${body}</p>`);
    }
    if (button.id === 'mission') progress();
    if (button.matches('.speech')) {
      if (K.S.outcome === 'won') $('letter-open').click();
      else if (!K.S.outcome) guide(K.S.index);
      else {
        const missed = K.S.records.findIndex(r => !success(r));
        const last = K.S.records.length - 1;
        compare(K.S.cause === 'loss-limit' || missed < 0 ? last : missed);
      }
    }
    if (button.matches('.balance-open')) balanceBook(R.describe(K.S));
    if (button.hasAttribute('data-ledger-stop')) {
      compare(Number(button.dataset.ledgerStop));
      $('compare-close').focus({ preventScroll: true });
    }
    if (button.hasAttribute('data-compare')) compare(Number(button.dataset.compare));
    if (button.id === 'retry-same') resetEpisode(seed, tier, daily.day);
    if (button.id === 'retry-next') resetEpisode(nextSeed(seed));
  });
  $('use-seed').addEventListener('click', e => {
    e.stopImmediatePropagation();
    if ($('next-seed').reportValidity()) {
      if (!daily.day) saveTrip(true);
      resetEpisode($('next-seed').valueAsNumber);
    }
  }, true);
  $('recent-runs').addEventListener('click', e => {
    const row = e.target.closest('[data-replay]');
    if (row) resetEpisode(Number(row.dataset.replay), R.TIERS.find(t => t.id === row.dataset.tierId));
  });
  $('source-open').addEventListener('click', () => $('sources').showModal());
  for (const [id, close] of [['sources','source-close'], ['compare','compare-close']]) {
    $(close).addEventListener('click', () => $(id).close());
    $(id).addEventListener('click', e => { if (e.target === $(id)) $(id).close(); });
  }
}

try {
  const load = async path => {
    const response = await fetch(path);
    if (!response.ok) throw new Error('资源加载失败');
    return response.json();
  };
  const [manifest, locale, character] = await Promise.all([
    load('../ga.json'), load('./i18n/zh-CN.json'), load('./i18n/character.zh-CN.json')
  ]);
  route = locale.route;
  signs = locale.signs;
  lines = character;
  if (stops.length !== R.PHASES.length || route.length !== stops.length || signs.length !== route.length) throw new Error('站点不匹配');
  daily = mountDaily({ version:manifest.version, rules:R, kernel:window.GAKernel, route, signs,
    launch:enterDaily, leave:leaveDaily });
  mountWeather({dialog:$('weather'), rules:R, kernel:window.GAKernel, route, signs, levels, stops,
    read:() => ({seed, tier, actions:K.S.records.map(record => record.action)})});
  showItinerary = mountAtlas($('atlas'), { stops, route, signs, success });
  runtime = createRuntime(manifest, { id: manifest.id, version: manifest.version },
    def => {
      K = window.GAKernel({ ...def, init: (n, tools) => R.init(n, tools, tier.difficulty) });
      return K;
    }, R);
  runtime.reset({ seed });
  street = createStreet($('plate'), { onFirstPaint: () => document.body.classList.add('painted') });
  rideTo = railway($('track'));
  $('owl').innerHTML = azhi();
  nightMarket(() => {
    const missed = K.S.records.findIndex(r => !success(r));
    return K.S.outcome ? missed : K.S.index;
  });
  office = postOffice({
    onNext: () => resetEpisode(nextSeed(seed)),
    onCollect(prize, complete) {
      expression('gift');
      $('speech').textContent = complete ? lines.gold : lines.collected.replace('{prize}', prize);
    },
  });
  render('reset');
  bindControls();
  window.__GA__ = runtime.api;
  window.__GA__.env = runtime;
  window.__KACHI__ = { runtime, rules: R };
  publishLife();
  K.on(render);
  const resetTask = runtime.reset;
  runtime.reset = options => {
    const view = resetTask(options);
    if (options?.split !== undefined) render('reset');
    return view;
  };
  document.querySelector('[data-ga-ui="start"]').disabled = false;
  $('ready').removeAttribute('aria-busy');
  $('opening').hidden = true;
  tripVersion = manifest.version;
  offerTrip();
  daily.followLink();
  if (location.hash === '#weather' && !params.has('daily')) $('weather-sample').click();
  window.dispatchEvent(new Event('kachi-ready'));
} catch (error) {
  window.dispatchEvent(new Event('kachi-boot-error'));
  console.error(error);
}
