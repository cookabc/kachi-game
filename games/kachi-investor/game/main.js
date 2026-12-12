/* Kachi 交易街 · presentation layer.
 *
 * The rules own every number; this file only paints what the rules expose and forwards
 * clicks to the kernel. Nothing here reads hidden fields: the commission text is built
 * from the public observation, and the receipts come from the last decision.
 */
import { createRuntime } from './env-runtime.mjs';
import { createStreet } from './scene.js';

const $ = (id) => document.getElementById(id);
const R = window.GAME_RULES;
const esc = (value) => String(value).replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[c]));

const CHECK_TEXT = {
  pockets: '三个口袋都放了钱',
  reserve: '现金口袋不低于风险线备用金',
  cap: '单只股票没超过上限',
  budget: '花费没有越过预算',
  price: '成交价不高于限价',
  discipline: '没有放过预算内的机会',
  earnings: '公司是赚钱的',
  pe: '市盈率在 25 倍以内',
  bought: '真的买了一家',
  sound: '买的是赚钱的那家',
  expiry: '到期价与行权价算清了',
  net: '扣掉票钱还有赚',
  margin: '途中没有被清算',
  liquidated: '仓位活到了收盘',
  secret: '助记词没有交出去',
  network: '网络核对过再转账',
  settled: '只动了允许的金额'
};

let K = null;
let runtime = null;
let street = null;
let lastKey = '';

const params = new URLSearchParams(location.search);
const askedSeed = Number(params.get('seed'));
let seed = Number.isSafeInteger(askedSeed) && askedSeed > 0 && askedSeed <= 4294967295 ? askedSeed : 1042;
if (params.get('fast') === '1') document.documentElement.dataset.fast = '1';

const money = (cents) => R.money(cents);
const sign = (cents) => R.signed(cents);

/* zh-CN is the only language this build ships, so the copy books under game/i18n stay
 * small: one chip label per stop and the owl's lines. They are loaded at boot so those
 * strings have a single home instead of a second copy inline in this file. */
const COPY = { route: [], character: { ready: '', stations: [], receipt: '', receiptMissed: '', won: '', lostLimit: '', lostMissed: '' } };

/* The goal in one line, built from the observation so the tier's own numbers show. */
/* The pass test has three legs in game/rules.js, so the line names all three: a newcomer who
   only reads "stamps + score" misses that the money bag can still sink the run. */
const goalLine = (S) => `盖章 ${S.needStamps} 站，得分过 ${S.passScore} 分线，钱袋不跌破 ${money(S.floor)} 风险线。`;

/* ---------- commission copy ---------- */

/* One row per stop, matching the rows in game/rules.js. Each row owns the copy for where
   the commission is handed over, what the stop asks for, the evidence on the shelf, the
   note under each ticket and the further reading. Every number printed here comes from
   the public observation or from GAME_RULES, so a rules change cannot leave the page
   saying the old thing. */
const TOTAL_POINTS = R.WEIGHTS.reduce((sum, weight) => sum + weight, 0);

const STOPS = [
  {
    kicker: '第 1 站 · 经纪小屋',
    title: '先给钱找几个口袋',
    source: { label: 'Investopedia：分散投资', href: 'https://www.investopedia.com/terms/d/diversification.asp' },
    requirement: (S) => `现金留够 ${money(S.spec.reserve)}。单股最多 ${money(S.spec.stockCap)}。三个口袋都要有钱。`,
    evidence: (S) => `<div class="row"><span>手上的钱</span><b>${money(S.cash)}</b></div>`
      + `<div class="row"><span>风险线</span><b>${money(S.spec.floor)}</b></div>`
      + '<p class="fine">宽基是一篮子公司，单股只有一家。现金不涨也不跌。</p>',
    note: (S, action) => {
      if (action.type === 'balanced') {
        return `宽基 ${money(action.etf)} · 单股 ${money(action.stock)} · 现金 ${money(S.cash - action.etf - action.stock)}`;
      }
      return action.type === 'concentrated'
        ? `单股 ${money(action.stock)} · 现金 ${money(S.cash - action.stock)}`
        : `现金 ${money(S.cash)} · 这次不参与涨跌`;
    },
  },
  {
    kicker: '第 2 站 · 交易柜台',
    title: '别被报价晃了眼',
    source: { label: 'Investopedia：限价单', href: 'https://www.investopedia.com/terms/l/limitorder.asp' },
    requirement: (S) => `买单要 ${R.SHARES} 股，每股不超过 ${money(S.spec.limitBudget)}。只用看得见的卖盘成交。`,
    evidence: (S) => {
      const book = R.orderBook(S.spec);
      return '<table class="book"><caption>柜台上挂着的卖盘</caption><thead><tr><th>卖价</th><th>可卖</th></tr></thead><tbody>'
        + book.map((row) => `<tr><td>${money(row.price)}</td><td>${row.qty} 股</td></tr>`).join('')
        + `</tbody></table><p class="fine">收盘价 ${money(R.CLOSE)}，只用来结算这次买入。</p>`;
    },
    note: (S, action) => {
      const levels = R.orderBook(S.spec).map((row) => money(row.price)).join(' / ');
      if (action.type === 'limit') return `${R.SHARES} 股 · 上限 ${money(S.spec.limitBudget)} · 卖盘 ${levels}`;
      if (action.type === 'market') {
        let left = R.SHARES;
        const eaten = [];
        for (const row of R.orderBook(S.spec)) {
          if (left <= 0) break;
          const take = Math.min(left, row.qty);
          eaten.push(`${money(row.price)} 吃 ${take} 股`);
          left -= take;
        }
        return `${R.SHARES} 股 · 逐档吃 ${eaten.join('、')}`;
      }
      return `不挂单 · 卖盘 ${levels}`;
    },
  },
  {
    kicker: '第 3 站 · 公司信箱',
    title: '这家公司真赚钱吗',
    source: { label: 'Investopedia：市盈率', href: 'https://www.investopedia.com/terms/p/price-earningsratio.asp' },
    requirement: () => `只买赚钱、市盈率 25 倍以内的公司。最多投 ${money(R.INVEST)}。`,
    evidence: (S) => ['pine', 'nova'].map((id) => {
      const q = R.quote(S.spec, id);
      return `<div class="row"><span>${id === 'pine' ? '青松工业' : '星河科技'}</span>`
        + `<b>股价 ${money(q.price)}</b><span>每股盈利（EPS）${money(q.eps)}</span>`
        + `<span>${q.pe ? q.pe + ' 倍' : '亏损'}</span></div>`;
    }).join('') + '<p class="fine">市盈率 = 股价 ÷ 每股盈利（EPS）。亏损的公司算不出倍数。</p>',
    note: (S, action) => (action.quote
      ? `股价 ${money(action.quote.price)} · 每股盈利（EPS）${money(action.quote.eps)}`
      : '两家都先不买 · 钱留在账户里'),
  },
  {
    kicker: '第 4 站 · 期权工坊',
    title: '涨了，为什么没赚',
    source: { label: 'Investopedia：看涨期权', href: 'https://www.investopedia.com/terms/c/calloption.asp' },
    requirement: (S) => `买 1 张看涨，每张 ${R.CONTRACTS} 股，行权价 ${money(R.STRIKE)}。票钱别超过 ${money(S.spec.optionLimit)}。`,
    evidence: (S) => `<div class="row"><span>行权价</span><b>${money(R.STRIKE)}</b></div>`
      + `<div class="row"><span>到期价</span><b>${money(S.spec.expiry)}</b></div>`
      + `<div class="row"><span>每股票钱</span><b>${money(S.spec.optionPremium)}</b></div>`
      + `<div class="row"><span>票钱预算</span><b>${money(S.spec.optionLimit)}</b></div>`
      + '<p class="fine">到期低于行权价，这张票就作废；票钱就是最大损失。</p>',
    note: (S, action) => (action.contracts
      ? `${action.contracts} 张 · 行权 ${money(R.STRIKE)} · 到期 ${money(S.spec.expiry)} · 票钱 ${money(S.spec.optionPremium * R.CONTRACTS * action.contracts)}`
      : `不买票 · 行权 ${money(R.STRIKE)} · 到期 ${money(S.spec.expiry)}`),
  },
  {
    kicker: '第 5 站 · 杠杆站台',
    title: '坐哪一排过山车',
    source: { label: 'Investopedia：保证金交易', href: 'https://www.investopedia.com/terms/m/margin.asp' },
    requirement: (S) => `途中可能跌 ${Math.round(Math.abs(S.spec.dip) * 100)}%。杠杆不超过 ${R.MAX_LEVERAGE} 倍，别让清算提前请你下车。`,
    evidence: (S) => `<div class="row"><span>保证金</span><b>${money(R.stake(S, R.LEVERAGE))}</b></div>`
      + `<div class="row"><span>维持保证金</span><b>名义仓位的 ${Math.round(R.MAINTENANCE * 100)}%</b></div>`
      + `<div class="row"><span>盘中压力</span><b>${Math.round(S.spec.dip * 100)}%</b></div>`
      + '<p class="fine">先跌后收盘。跌到维持线以下，仓位当场关掉。</p>',
    note: (S, action) => (action.leverage
      ? `保证金 ${money(action.margin)} · 名义 ${money(action.margin * action.leverage)} · 维持线 ${Math.round(R.MAINTENANCE * 100)}%`
      : `不开仓 · 维持线 ${Math.round(R.MAINTENANCE * 100)}% 也碰不到`),
  },
  {
    kicker: '第 6 站 · 数字金库',
    title: '谁在敲你的钱包',
    source: { label: 'Investopedia：私钥', href: 'https://www.investopedia.com/terms/p/private-key.asp' },
    requirement: (S) => (S.spec.walletCase === 'secret'
      ? '有人举着领奖牌子，要你的 12 个单词。守住钱包，处理这条请求。'
      : '转账页写网络 A，对方只收网络 B。先核对网络，再小额试转。'),
    evidence: (S) => (S.spec.walletCase === 'secret'
      ? `<p class="ask">「请提交助记词，验证领奖资格。」</p><p class="fine">这是外部页面在索取钱包秘密。热钱包里放着 ${money(R.HOT_WALLET)}。</p>`
      : `<div class="row"><span>页面写的网络</span><b>网络 A</b></div><div class="row"><span>对方只收</span><b>网络 B</b></div>`
        + `<p class="fine">同名币不等于同一条链。试转只需 ${money(R.NETWORK_FEE)}。</p>`),
    note: (S, action) => {
      if (action.type === 'reject') return '关掉页面 · 不给任何秘密';
      if (action.type === 'share') return '交出 12 个单词 · 热钱包会被清空';
      if (action.type === 'test') return `先核对网络 A→B，试转 ${money(R.NETWORK_FEE)}`;
      if (action.type === 'send') return '按页面写的网络 A 转走全部余额';
      return '先不动钱 · 再核对一遍';
    },
  },
];

// Every state index reaches a row through the rules' own clamp, so the sheet, the route
// strip and the street cannot disagree about where the run stands.
if (STOPS.length !== R.PHASES.length) throw new Error('the copy table has a different number of stops than game/rules.js');

const stopAt = (S) => STOPS[R.clampStop(S.index)];

function evidence(stop, S) {
  return `${stop.evidence(S)}<p class="fine source">延伸阅读：<a href="${stop.source.href}" `
    + 'target="_blank" rel="noopener noreferrer">' + `${esc(stop.source.label)} ↗</a></p>`;
}

/* One commission slip, shared by the opening stop and the stop whose three tickets are
   already waiting: the same kicker, ask and shelf of figures, so no stop is ever decided
   from the tickets alone. `index` is the stop being played, which is the observation's
   `next` while a receipt is still on the sheet. */
function commissionMarkup(S, index, withGoal) {
  const stop = STOPS[R.clampStop(index)];
  return `<div class="sheet-copy brief-sheet"><p class="kicker">${esc(stop.kicker)}</p><h2>${esc(stop.title)}</h2>`
    + (withGoal ? `<p class="goal-line" data-ga-goal>${esc(goalLine(S))}</p>` : '')
    + `<p class="requirement">${esc(stop.requirement(K.S))}</p><div class="evidence">${evidence(stop, K.S)}</div></div>`;
}

function ticketNote(S, action) { return stopAt(S).note(S, action); }

/* ---------- receipts ---------- */

// The commission sheet carries a painted window onto the building the stop points at: the
// card is made of the same paper as the street, and the world shows through its right edge.
const VIGNETTE = {
  0: '50% 32.5%', 1: '18% 33.5%', 2: '18% 33.5%', 3: '50% 32.5%', 4: '18% 33.5%', 5: '83% 33.5%',
};
function vignetteMarkup(index) {
  const focus = VIGNETTE[R.clampStop(index)];
  return '<figure class="vignette" aria-hidden="true">'
    + `<img src="assets/market-town.png" alt="" style="object-position:${focus}"></figure>`;
}

function receiptTitle(S, r) {
  const station = S.records.length - 1;
  if (S.outcome === 'lost' && S.cause === 'loss-limit') return '钱袋跌破了风险线。';
  if (r.points === r.maxPoints) return '三张检查单都过了，盖章。';
  if (r.points === 0) return '这一站没盖章。';
  return '只过了一部分，没有盖章。';
}

/* The receipt of the stop just played. It is a header strip on the sheet, not a cover:
   the stop whose tickets are already waiting keeps its full commission underneath, so a
   ticket is never tapped before its own ask, its figures and its source are on screen.
   Only the checks that missed are listed: a stamped stop already says so in its title. */
function receiptMarkup(S) {
  const r = S.result;
  const missed = r.checks.filter((check) => !check.met);
  const chips = missed.length
    ? `<ul class="checks chips">${missed.map((check) => `<li class="missed">`
      + `<span aria-hidden="true">−</span>${esc(CHECK_TEXT[check.key] || check.key)}</li>`).join('')}</ul>`
    : '';
  return `<div class="sheet-copy receipt-strip" data-ga-confirmed="${esc(r.action)}">`
    + `<div class="receipt-verdict"><p class="kicker">第 ${Math.min(STOPS.length, S.records.length)} 站 · 委托回执</p>`
    + `<h2>${esc(receiptTitle(S, r))}</h2></div>`
    + `<div class="receipt-money"><p class="ledger"><span>资金变动</span>`
    + `<b class="${r.delta < 0 ? 'down' : r.delta > 0 ? 'up' : ''}">${sign(r.delta)}</b></p>`
    + `<p class="after">结算后 ${money(r.after)} · 本关 ${r.points} / ${r.maxPoints} 分</p></div>`
    + chips + '</div>';
}

function endingMarkup(S) {
  const won = S.outcome === 'won';
  const recap = S.records.map((r, i) => `<li><span>${STOPS[i].title}</span><b>${r.points}/${r.maxPoints}</b><i>${sign(r.delta)}</i></li>`).join('');
  return `<div class="sheet-copy"><p class="kicker">本局结算</p><h2>${won ? '六站走完了，章也盖够了。' : '这趟没过关，原因写在下面。'}</h2>`
    + `<p class="ledger"><span>委托得分</span><b>${S.score} / ${TOTAL_POINTS}</b></p>`
    + `<p class="ledger"><span>盖章</span><b>${R.stamps(S)} / ${S.needStamps} 站</b></p>`
    + `<p class="ledger"><span>手上的钱</span><b>${money(S.cash)}</b></p>`
    + `<p class="fine">过关要盖章 ${S.needStamps} 站、得分不低于 ${S.passScore}、钱袋不低于 ${money(S.floor)}。</p>`
    + `<p class="fine" data-ga-cause>${won
      ? '这一趟的章盖齐了，钱袋一直在风险线上。'
      : S.cause === 'loss-limit' ? '钱袋跌破风险线，这趟只能收摊，后面的站没有机会再走。' : '盖章不够或分数没到线，六站委托没有全部守住。'}</p>`
    + `<ol class="recap">${recap}</ol>`
    + '<div class="ending-actions"><button class="go" type="button" id="retry-same">重玩这一局 ↻</button>'
    + '<button class="go ghost" type="button" id="retry-next">换一个情景 →</button></div></div>'
    + vignetteMarkup(STOPS.length - 1);
}

/* ---------- paint ---------- */

function routeMarkup(S) {
  return STOPS.map((station, i) => {
    const record = S.records[i];
    const done = record ? record.points === record.maxPoints : false;
    const visited = !!record;
    const current = !S.outcome && i === R.clampStop(S.index);
    return `<li class="stop ${done ? 'done' : visited ? 'missed' : ''} ${current ? 'now' : ''}"${current ? ' aria-current="step"' : ''}>`
      + `<span aria-hidden="true">${done ? '✓' : visited ? '−' : i + 1}</span>${esc(COPY.route[i] || station.kicker.split('· ')[1])}</li>`;
  }).join('');
}

let stamped = -1;

/* The owl is the street's live cast. It answers every ticket it hands over, and the
   platform's cast witness reads that answer as pose, action and revision from the same
   frame that paints the owl. The pose is held on the clock, not on the rules, so the
   final decision of a run is answered visibly too. */
const owlAnswer = { action: null, revision: 0, until: 0 };
let owlTimer = 0;

function owReaction(id) {
  if (typeof id === 'string' && id) owlAnswer.action = id;
  owlAnswer.revision += 1;
  owlAnswer.until = performance.now() + 900;
  const guide = $('guide');
  if (!guide) return;
  guide.dataset.answer = '1';
  clearTimeout(owlTimer);
  // A player who asked for less motion keeps the answer pose until the next ticket:
  // dropping it on a timer would be one more thing moving on a still street.
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  owlTimer = setTimeout(() => { guide.dataset.answer = '0'; }, 900);
}

/* Under a thousand pixels the sheet owns the window, so the owl perches on the painted
   window of the station instead of a street band that is no longer painted there. */
function parkOwl() {
  const guide = $('guide');
  if (!guide) return;
  const vignette = document.querySelector('#commission .vignette');
  if (!vignette) {
    ['top', 'right', 'left', 'bottom'].forEach((side) => guide.style.removeProperty(side));
    return;
  }
  const world = $('world').getBoundingClientRect();
  const box = vignette.getBoundingClientRect();
  if (!box.width) return;
  guide.style.top = `${Math.round(box.top - world.top + 4)}px`;
  guide.style.right = `${Math.round(world.right - box.right + 2)}px`;
  guide.style.left = 'auto';
  guide.style.bottom = 'auto';
}

function publishLife() {
  window.__GA_LIFE__ = () => {
    const world = $('world');
    const owl = $('owl');
    if (!world || !owl || owl.hidden) return { actors: [] };
    const frame = world.getBoundingClientRect();
    const body = owl.getBoundingClientRect();
    if (body.width < 8 || body.height < 8) return { actors: [] };
    return {
      actors: [{
        id: 'azhi', role: 'npc',
        x: body.left - frame.left + body.width / 2,
        y: body.top - frame.top,
        height: body.height,
        state: performance.now() < owlAnswer.until ? 'react' : 'idle',
        action: owlAnswer.action,
        revision: owlAnswer.revision,
      }],
    };
  };
}

// The kernel parks a "back to start" chip in a fixed corner, where it would sit on top
// of the HUD. Once a run is over the chip belongs in the ending row instead.
function stashBack() {
  const host = document.querySelector('body > [data-ga-flow-controls]');
  if (!host) return;
  const back = document.querySelector('.end-back') || host.querySelector(':scope > button');
  if (!back) return;
  back.classList.add('end-back');
  if (back.parentElement !== host) host.append(back);
}
let primed = false;

function render() {
  if (!K || !K.S) return;
  const S = R.describe(K.S);
  const key = JSON.stringify([S.phase, S.awaiting, S.outcome, S.cash, S.score, S.records.length, K.S.turn]);
  if (key === lastKey) return;
  lastKey = key;
  stashBack();

  $('capital').textContent = money(S.cash);
  $('score').textContent = `${S.score} / ${TOTAL_POINTS}`;
  $('floor').textContent = money(S.floor);
  $('route').innerHTML = routeMarkup(K.S);
  $('scenario-label').textContent = `本局情景 ${seed} · 中文`;

  const ready = document.documentElement.dataset.gaState === 'ready';
  const board = $('commission');
  const tickets = $('tickets');

  board.classList.toggle('solo', Boolean(S.outcome));
  board.classList.toggle('split', !S.outcome && Boolean(S.awaiting));
  if (S.outcome) {
    board.innerHTML = endingMarkup(S);
    const back = document.querySelector('.end-back');
    const slot = board.querySelector('.ending-actions');
    if (back && slot) slot.append(back);
    tickets.innerHTML = '';
    tickets.hidden = true;
    if (street) street.setStation(R.WALLET);
  } else if (S.awaiting) {
    // Two slips on one sheet: the receipt of the stop just played, and the commission of
    // the stop whose three tickets are already waiting on the right. A stop's ask, its
    // shelf of figures and its source are therefore on screen before the next tap, not
    // only after it.
    board.innerHTML = receiptMarkup(K.S) + commissionMarkup(S, S.next, false) + vignetteMarkup(S.next);
    tickets.hidden = false;
    tickets.innerHTML = ticketsMarkup(K.S, S.actions);
    if (street) street.setStation(R.clampStop(S.next));
  } else {
    board.innerHTML = commissionMarkup(S, S.index, true) + vignetteMarkup(S.index);
    tickets.hidden = false;
    tickets.innerHTML = ticketsMarkup(K.S, S.actions);
    if (street) street.setStation(S.index);
  }
  document.querySelectorAll('[data-ga-goal]').forEach((node) => {
    if (!node.closest('#commission')) node.textContent = goalLine(S);
  });
  document.querySelectorAll('[data-ga-stamps]').forEach((node) => { node.textContent = String(S.needStamps); });

  // A stamp marks a decision just made, so the street answers the click itself; the
  // opening frame only records where we are and leaves the confetti alone.
  if (S.records.length !== stamped) {
    if (primed && street) street.stamp();
    stamped = S.records.length;
  }
  primed = true;
  paintSpeech();
  $('recent-runs').hidden = !S.outcome;
  $('guide').dataset.mood = ready ? 'welcome' : S.outcome ? 'rest' : S.awaiting ? 'review' : 'ask';
  document.body.dataset.phase = S.phase;
  document.body.classList.toggle('ended', Boolean(S.outcome));
  parkOwl();
  // The pause sheet is a modal: it keeps the keyboard until play resumes, so a repaint must
  // not hand focus back to the street's tickets behind the dimmer.
  const paused = document.documentElement.dataset.gaState === 'paused';
  if (!ready && !paused && !S.outcome) focusNext();
}

function ticketsMarkup(S, list) {
  return list.map((action) => {
      const guided = S.index === 0 && action.id === 'allocate-balanced';
      const target = S.index === 1 && action.id === 'order-limit';
      return `<button class="ticket" type="button" data-ga-action="${action.id}"`
        + `${guided || target ? ` data-ga-prompt="${action.id}"` : ''}>`
        + `<span class="ticket-head">${esc(action.label)}</span>`
        + `<span class="ticket-note">${esc(ticketNote(S, action))}</span>`
        + '<span class="ticket-go" aria-hidden="true">→</span></button>';
    }).join('');
}

/* A missing line falls back to the stop's own title rather than printing "undefined"; the
   caller leaves the owl's previous line alone when even that has nothing to say. */
const line = (value) => (typeof value === 'string' && value.trim() ? value : '');

function speech(S, ready) {
  const C = COPY.character;
  if (ready) return line(C.ready);
  if (S.outcome === 'won') return line(C.won);
  if (S.outcome === 'lost') return line(S.cause === 'loss-limit' ? C.lostLimit : C.lostMissed);
  if (S.awaiting) {
    // The owl answers the same fact the receipt does: a station that missed its checks
    // must not be congratulated.
    const stamped = S.result && S.result.points === S.result.maxPoints;
    return line(stamped ? C.receipt : C.receiptMissed) || line(C.receipt);
  }
  return line((C.stations || [])[R.clampStop(S.index)]) || stopAt(S).title;
}

/* The owl's line depends on the run state as well as the observation: the opening card is
   drawn before the kernel settles into `ready`, so the line is repainted whenever that
   state changes instead of keeping the first stop's hint on the opening card. */
function paintSpeech() {
  if (!K || !K.S) return;
  const said = speech(R.describe(K.S), document.documentElement.dataset.gaState === 'ready');
  if (said) $('speech').textContent = said;
}

function focusNext() {
  const target = $('commission').querySelector('[data-ga-action], #retry-same') || $('tickets').querySelector('[data-ga-action]');
  if (target instanceof HTMLElement) target.focus({ preventScroll: true });
}

/* ---------- flow ---------- */

function resetEpisode(nextSeed) {
  seed = nextSeed >>> 0 || 1;
  const url = new URL(location.href);
  url.searchParams.set('seed', String(seed));
  history.replaceState(null, '', url);
  $('next-seed').value = String(seed);
  lastKey = '';
  runtime.reset({ seed });
  render();
}

function boot() {
  addEventListener('ga:run-state', () => { lastKey = ''; render(); });
  document.addEventListener('click', (event) => {
    const action = event.target.closest('[data-ga-action]');
    if (action) {
      if (document.documentElement.dataset.gaState === 'paused' || $('sources').open) return;
      if (K.api.step(action.dataset.gaAction)) { lastKey = ''; render(); }
      return;
    }
    if (event.target.closest('#retry-same')) resetEpisode(seed);
    if (event.target.closest('#retry-next')) resetEpisode((seed + 1) >>> 0 || 1);
  });
  $('use-seed').addEventListener('click', () => {
    const value = Number($('next-seed').value);
    if (Number.isSafeInteger(value) && value > 0 && value <= 4294967295) resetEpisode(value);
    else $('next-seed').reportValidity();
  });
  $('source-open').addEventListener('click', () => {
    const pause = $('pause');
    if (document.documentElement.dataset.gaState === 'playing' && pause) pause.click();
    $('sources').showModal();
  });
  $('source-close').addEventListener('click', () => $('sources').close());
  $('sources').addEventListener('click', (event) => { if (event.target === $('sources')) $('sources').close(); });
  $('owl').addEventListener('error', () => { $('owl').hidden = true; });
  $('recent-runs').hidden = !K.S.outcome;
  render();
  paintSpeech();
}

try {
  const load = async (path) => {
    const response = await fetch(path);
    if (!response.ok) throw new Error(`语料加载失败：${path}`);
    return response.json();
  };
  const [manifest, locale, character] = await Promise.all([
    load('../ga.json'), load('./i18n/zh-CN.json'), load('./i18n/character.zh-CN.json')
  ]);
  COPY.route = locale.route.slice();
  COPY.character = character;
  runtime = createRuntime(manifest, { id: manifest.id, version: manifest.version },
    (def, reset) => { K = window.GAKernel(def, reset); return K; }, R);
  K.on((event, act) => { if (event === 'step' && act) owReaction(act.id); lastKey = ''; render(); });
  // The kernel settles into `ready` during the reset, so the repaint listens from before it.
  window.addEventListener('ga:run-state', paintSpeech);
  runtime.reset({ seed });
  window.__GA__ = runtime.api;
  window.__GA__.env = runtime;
  publishLife();
  window.addEventListener('resize', parkOwl);
  window.__KACHI__ = { runtime, rules: R };
  street = createStreet($('plate'), { onFirstPaint: () => document.body.classList.add('painted') });
  $('next-seed').value = String(seed);
  boot();
} catch (error) {
  const box = $('boot-error');
  box.hidden = false;
  box.textContent = `游戏未能加载：${error.message}。请刷新页面重试。`;
  console.error(error);
}
