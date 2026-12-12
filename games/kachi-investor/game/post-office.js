import { postage } from './postage.js';
import { createAlbum, senderFor, senders, letterFor, nextSeed, deliver } from './letters.js';
import { receiptSound } from './sound.js';

const rules = window.GAME_RULES;
const { money } = rules;
const $ = id => document.getElementById(id);
const choice = (field, value, label, active) =>
  `<button type="button" data-pick="${field}" data-value="${value}" aria-pressed="${active === value}">${label}</button>`;

function letterBody(l, pick) {
  if (l.id === 'bread') return `
    <p>“烤箱快响啦！帮我买 ${l.quantity} 股小麦公司股票，限价压到刚好买齐的最低一档。”</p>
    <fieldset><legend>点一个卖价，设为每股上限</legend>
    <div class="picks">${l.book.map((q, i) => choice('level', i,
      `<b>${money(q.price)}</b><span>有 ${q.qty} 股</span>`, pick.level)).join('')}</div></fieldset>`;
  if (l.id === 'light') return `
    <p>“这张看涨票管 100 股，行权价 ${money(l.strike)}，每股权利金 ${money(l.premium)}。找到到期不赚不亏的那一格，替我点亮灯塔吧！”</p>
    <fieldset><legend>到期股价 · 每格 $0.50</legend>
    <div class="dial"><button type="button" data-nudge="-1" aria-label="调低半美元">−</button>
    <output id="dial-value"></output><button type="button" data-nudge="1" aria-label="调高半美元">＋</button></div>
    <div class="ticks" aria-hidden="true">${'<i></i>'.repeat(11)}</div></fieldset>`;
  return `
    <p>“收件人只用${l.network}网，地址核过啦！这袋有 ${l.balance} 枚测试币，先让一枚探探路。”</p>
    <fieldset><legend>选网络</legend><div class="picks">${['云港','帆岛'].map(n =>
      choice('network', n, n + '网', pick.network)).join('')}</div></fieldset>
    <fieldset><legend>寄多少？</legend><div class="picks">${[1, l.balance].map(n =>
      choice('amount', n, n + ' 枚', pick.amount)).join('')}</div></fieldset>`;
}

export function postOffice({ onNext, onCollect }) {
  let store;
  try { store = localStorage; } catch { /* Private browsing. */ }
  const album = createAlbum(store);
  const modal = $('post-office');
  const body = $('post-body');
  let currentSeed, won, openSeed, letter, pick;
  const count = () => album.count() + '/' + senders.length;
  function labels() {
    const sender = senderFor(currentSeed);
    const earned = album.read(sender.id)?.stamped;
    $('album').innerHTML = `<span>集邮册 ${count()}</span><span>本局 · ${sender.name}来信 ›</span>`;
    $('letter-open').hidden = !won;
    $('letter-open').innerHTML = won ? `${postage(sender.id)}<span>${sender.name}${earned ? '返场' : '来信'} ›<small>${earned ? '再玩一次' : '拆信收邮票'}</small></span>` : '';
  }
  function panel(title, html) {
    $('post-title').textContent = title;
    body.innerHTML = html;
    if (!modal.open) modal.showModal();
    modal.scrollTop = 0;
    $('post-title').focus({ preventScroll: true });
  }
  function collection() {
    const full = album.count() === senders.length;
    const slots = senders.map(s => {
      const entry = album.read(s.id);
      const text = entry?.stamped ? '已收集' : entry ? '拆信 ›' : '待送达';
      return `<button type="button" class="collect ${entry?.stamped ? 'earned' : ''}"
        ${entry ? 'data-letter="' + entry.seed + '"' : 'disabled'} aria-label="${s.name} · ${s.prize} · ${text}">
        ${postage(s.id)}<b>${s.name}</b><span>${text}</span></button>`;
    }).join('');
    panel('交易街集邮册 · ' + count(), `<div class="collection">${slots}</div>
      <p>${full ? '三枚齐了，你是交易街的金牌邮差！点邮票能再玩一回。' : '每次过关收到一封信，帮街坊办完小事就能盖邮戳。换个情景，下一家就来信了。'}</p>
      <p class="post-fine">这局是${senderFor(currentSeed).name}，下一局是${senderFor(nextSeed(currentSeed)).name}。加场不改分数和资金。</p>`);
  }
  function sync() {
    const isLight = letter.id === 'light';
    const ready = isLight || (letter.id === 'bread' ? pick.level != null : pick.network && pick.amount);
    $('deliver').disabled = !ready;
    if (isLight) {
      $('dial-value').textContent = money(letter.strike + pick.step * 50);
      body.querySelectorAll('.ticks i').forEach((node, i) => node.classList.toggle('lit', i <= pick.step));
      body.querySelectorAll('[data-nudge]').forEach(b => {
        b.disabled = pick.step === (Number(b.dataset.nudge) > 0 ? 10 : 0);
      });
    }
    body.querySelectorAll('[data-pick]').forEach(b => {
      b.setAttribute('aria-pressed', String(pick[b.dataset.pick]) === b.dataset.value);
    });
    $('post-hint').textContent = '';
  }
  function open(seed) {
    openSeed = seed;
    letter = letterFor(seed);
    pick = { step: 0 };
    panel(letter.name + '来信', `<div class="letter-heading">${postage(letter.id)}
      <div><p class="post-fine">街坊加场 · 不改本局成绩</p><h3>${letter.title}</h3></div></div>
      ${letterBody(letter, pick)}
      <p id="post-hint" role="status"></p>
      <div class="post-buttons"><button type="button" data-album>集邮册 ${count()}</button>
      <button type="button" class="go" id="deliver" disabled>${letter.verb} →</button></div>`);
    sync();
  }
  function send() {
    const result = deliver(letter, pick, rules);
    receiptSound({ points: Number(result.ok), maxPoints: 1 }, null, result.ok ? 'gift' : null);
    if (!result.ok) {
      $('post-hint').textContent = result.text;
      return;
    }
    const repeat = album.read(letter.id)?.stamped;
    album.save(openSeed, true);
    labels();
    const more = won && openSeed === currentSeed;
    const complete = album.count() === senders.length;
    if (more) onCollect(letter.prize, complete);
    const full = !repeat && complete;
    panel(full ? '集齐啦，金牌邮差！' : repeat ? '又帮上忙了！' : '新邮票到手！', `
      <div class="mail-reward"><div class="postcard">${postage(letter.id)}
        <span aria-hidden="true" class="postmark"><i>★</i>${full ? '集齐啦' : '已送达'}<i>✦</i></span></div><strong>${letter.prize}</strong>
      <p>交易街集邮册 · ${count()}</p></div>
      <p>${result.text}</p><div class="post-buttons">
      <button type="button" data-album>看集邮册</button>
      ${more ? `<button type="button" class="go" data-post-next>下一局 · ${senderFor(nextSeed(currentSeed)).name} →</button>` : ''}
      </div>`);
  }
  $('album').addEventListener('click', collection);
  $('letter-open').addEventListener('click', () => { if (won) open(currentSeed); });
  modal.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (e.target === modal) {
      const r = modal.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) modal.close();
      return;
    }
    if (b?.id === 'post-close') return modal.close();
    if (!b) return;
    const data = b.dataset;
    if (data.letter) open(Number(data.letter));
    if ('album' in data) collection();
    if (data.pick) {
      pick[data.pick] = data.pick === 'network' ? data.value : Number(data.value);
      sync();
    }
    if (data.nudge) { pick.step += Number(data.nudge); sync(); }
    if (b.id === 'deliver') send();
    if ('postNext' in data) { modal.close(); onNext(); }
  });
  return {
    render(seed, outcome, event) {
      if (modal.open) modal.close();
      currentSeed = seed;
      won = outcome === 'won';
      if (won && event === 'step') album.save(seed);
      labels();
    },
  };
}
