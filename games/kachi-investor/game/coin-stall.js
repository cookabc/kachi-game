// Each stallholder asks for small whole coins. Build the total from feasible
// piles, leaving players free to find any split that meets the request.
export function coinOrder(seed) {
  const kind = ['gap', 'times', 'limit', 'equal'][seed % 4];
  const cash = 2 + seed % 3;
  const stock = 1 + Math.floor(seed / 4) % 2;
  const variation = Math.floor(seed / 8);
  switch (kind) {
    case 'gap': {
      const gap = 1 + variation % 3;
      return { kind, cash, total: cash + 2 * stock + gap, gap,
        shop: '豆花摊要找零', rule: `宽基比单股多 ${gap} 枚` };
    }
    case 'times': {
      const times = 2 + variation % 2;
      return { kind, cash, total: cash + (1 + times) * stock, times,
        shop: '花店要进货', rule: `宽基的枚数是单股的 ${times} 倍` };
    }
    case 'limit': {
      const limit = 1 + variation % 2;
      return { kind, cash, total: cash + 3 + stock, limit,
        shop: '茶铺要买冰', rule: `两袋都装，单股最多 ${limit} 枚` };
    }
    case 'equal':
      return { kind, cash, total: cash + 2 * (1 + stock + variation % 2),
        shop: '面馆要买葱', rule: '剩下的平分给宽基和单股' };
  }
}

export function coinResult(order, broad, stock) {
  const { kind, total, cash, gap, times, limit } = order;
  const left = total - broad - stock;
  const ready = left < total;
  let hint = '';
  if (!ready) hint = '按一下 ＋，从现金袋拿一枚吧！';
  else if (left < cash) hint = `现金还差 ${cash - left} 枚，按 − 退回来吧。`;
  else if (left > cash) hint = `现金多了 ${left - cash} 枚，还能往两边分。`;
  else if (!broad || !stock) hint = '有只口袋还空着！先按 −，再往空袋里加。';
  else if (kind === 'limit' && stock > limit) hint = `单股多了 ${stock - limit} 枚，挪给宽基吧。`;
  else if (kind === 'times' && broad !== times * stock) hint = `单股每装 1 枚，宽基就得装 ${times} 枚哦。`;
  else if (kind === 'gap' && broad !== stock + gap) hint = `两袋要相差 ${gap} 枚，宽基拿大头。`;
  else if (kind === 'equal' && broad !== stock) hint = '两袋要一样重，从多的那袋挪一枚试试。';
  const tip = !ready ? hint : !hint ? '三袋刚刚好，交给阿知吧！'
    : left > cash ? `还能从现金袋分出 ${left - cash} 枚。`
      : left < cash ? `退回 ${cash - left} 枚，零钱就够啦。`
        : '零钱正好！再瞧瞧两边怎么分。';
  return { ready, ok: !hint, hint, tip, receipt: hint ? '' : `现金留了 ${cash} 枚，宽基 ${broad} 枚、单股 ${stock} 枚，刚刚好！` };
}

// Coins stack behind the folded lip. The square hole and milled edges stay
// visible when the stack is only a single coin high.
function stack(count) {
  if (!count) return '';
  const y = 34 - (count - 1) * 2.5;
  return `<path fill="#e49a36" d="M33 36V${y}h34V36z"/>
    <path stroke-width="1.3" fill="none" d="${Array.from({ length: count - 1 }, (_, i) =>
      `M33 ${y + 2.5 * (i + 1)}q16 6 34 0`).join(' ')}"/>
    <ellipse cx="50" cy="${y}" rx="17" ry="5.5" fill="#ffe477"/>
    <path fill="#ac6029" stroke="none" d="M44 ${y}l5 -2 7 1 -5 3z"/>
    <path fill="none" stroke="#fff7ca" d="M37 ${y}q0 -2 5 -2"/>`;
}

function pouch(key, name, total) {
  const controls = key === 'cash' ? `<span class="coin-total">共${total}枚</span>` : `
    <div class="coin-keys">
      <button type="button" data-coin="${key}-" aria-label="从${name}退回一枚到现金">−</button>
      <button type="button" data-coin="${key}+" aria-label="从现金分一枚给${name}">＋</button>
    </div>`;
  return `<div class="coin-pocket ${key}">
    <div class="coin-drawing" aria-hidden="true">
      <svg viewBox="0 0 100 132" fill="none" stroke="#563827" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">
        <ellipse cx="50" cy="123" rx="42" ry="6" fill="#9c623430" stroke="none"/>
        <path fill="var(--cloth)" d="M29 52Q11 42 17 34Q28 26 43 31Q54 24 64 30Q93 25 79 44L70 54Z"/>
        <path fill="var(--fold)" d="M20 36Q46 28 79 35Q76 44 50 44T20 36Z"/>
        <g data-pile="${key}" stroke="#884821" stroke-width="1.9"></g>
        <path fill="var(--cloth)" d="M19 37Q33 39 39 43Q61 45 80 36L68 53Q92 73 93 97Q96 125 50 124Q5 127 7 98Q6 74 31 53Z"/>
        <path fill="var(--fold)" stroke="none" d="M67 56Q90 77 91 95Q95 122 49 122Q19 124 12 110Q53 126 76 98Q87 83 67 56"/>
        <path stroke="var(--shine)" stroke-width="4.5" d="M15 93Q15 81 26 69M15 101l1 3"/>
        <path d="M34 42l5 8M55 53l5-9M43 56l-6 7M61 54l5 7M26 116l6-5M71 116l-5-6"/>
        <path fill="#f4b345" d="M29 48Q50 51 70 47Q75 49 71 54Q47 59 29 55Q25 52 29 48Z"/>
        <path stroke="#fff0af" d="M32 51Q44 53 56 52"/>
        <path fill="#f4b345" d="M69 51Q87 34 85 46Q84 54 69 51Q89 57 82 63Q76 66 69 51Z"/>
        <path fill="#fff2d1" d="M18 81Q20 60 49 60Q82 58 82 86Q85 115 50 115Q15 117 18 81Z"/>
        <ellipse cx="50" cy="88" rx="28" ry="24" stroke-dasharray="3 4" stroke-width="1.2" stroke="var(--fold)"/>
      </svg>
      <div class="coin-label">${name}<strong data-count="${key}"></strong></div>
    </div>${controls}
  </div>`;
}

export function coinStall(host, seed, report) {
  const order = coinOrder(seed);
  const counts = { broad: 0, cash: order.total, stock: 0 };
  host.innerHTML = `<div class="coin-stall">
    <p class="coin-task">${order.shop}，现金留 <b>${order.cash} 枚</b>。<br>${order.rule}。</p>
    <div class="coin-table">
      ${pouch('broad', '宽基')}${pouch('cash', '现金', order.total)}${pouch('stock', '单股')}
      <span class="coin-flight" aria-hidden="true"></span>
    </div>
    <span class="coin-live" aria-live="polite" aria-atomic="true"></span>
    <p class="coin-tip">＋ 放入，− 退回。两边都可能亏。</p>
  </div>`;
  const stall = host.firstElementChild;
  const buttons = stall.querySelectorAll('[data-coin]');
  function paint() {
    const { cash, broad, stock } = counts;
    for (const [key, value] of Object.entries(counts)) {
      stall.querySelector(`[data-count="${key}"]`).textContent = value;
      stall.querySelector(`[data-pile="${key}"]`).innerHTML = stack(value);
    }
    stall.querySelector('.coin-live').textContent = `现金 ${cash} 枚，宽基 ${broad} 枚，单股 ${stock} 枚。`;
    for (const button of buttons) {
      const key = button.dataset.coin;
      const available = key.endsWith('+') ? cash : counts[key.slice(0, -1)];
      // Keep keyboard focus on the same button after moving the last coin.
      button.setAttribute('aria-disabled', String(!available));
    }
    report(coinResult(order, broad, stock));
  }
  function move(event) {
    const button = event.currentTarget;
    if (button.getAttribute('aria-disabled') === 'true') return;
    const key = button.dataset.coin.slice(0, -1);
    const delta = button.dataset.coin.endsWith('+') ? 1 : -1;
    counts.cash -= delta;
    counts[key] += delta;
    stall.querySelector('.coin-flight').innerHTML = `<i class="${key} ${delta < 0 ? 'returning' : ''}"></i>`;
    paint();
  }
  for (const button of buttons) button.addEventListener('click', move);
  paint();
  return () => { for (const button of buttons) button.removeEventListener('click', move); };
}
