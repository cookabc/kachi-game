// The first pair always trades at the same price. Different earnings give
// two different multiples, so sorting by share price won't solve the stall.
const pairs = [
  [24, 2, 3], [30, 5, 2], [40, 2, 4], [36, 4, 3],
  [60, 5, 3], [48, 3, 4], [20, 4, 2], [45, 3, 5],
];
const shops = ['面包坊', '奶茶铺', '鱼丸摊'];
const orders = [[1, 2, 0], [0, 2, 1], [2, 0, 1], [1, 0, 2], [2, 1, 0]];
const multiple = shop => shop.earning > 0 ? shop.price / shop.earning : null;
const label = value => value === null ? '亏损' : `${value} 倍`;

export function pricePuzzle(seed) {
  const n = seed - 1;
  const [price, a, b] = pairs[n % pairs.length];
  const spare = [5, 6, 8, 10, 12, 15].filter(x => x !== price / a && x !== price / b);
  const earning = 2 + Math.floor(n / 3) % 4;
  const third = [0, 2, 5].includes(n % 7)
    ? { price: 18 + n % 5 * 2, earning: -(1 + n % 3) }
    : { price: spare[n % spare.length] * earning, earning };
  const quotes = [{ price, earning: a }, { price, earning: b }, third];
  const stores = shops.map((name, i) => ({ name, ...quotes[(i + n) % 3] }));
  const tags = orders[n % orders.length].map(i => multiple(stores[i]));
  return { shops: stores, tags };
}

// Each slot stores an index into the tray. An empty slot contains null.
export function placeTag(slots, target, tag) {
  const moved = [...slots];
  const previous = slots.indexOf(tag);
  if (previous !== -1) moved[previous] = slots[target];
  moved[target] = tag;
  return moved;
}

export function priceFeedback({ shops, tags }, slots) {
  if (slots.includes(null)) {
    const hint = tags.includes(null) ? '亏钱的店不算倍数，挂「亏损」签。' : '股价一样？瞧瞧每股赚了多少。';
    return { ready: false, ok: false, hint, receipt: '' };
  }
  const tip = '三家都挂好啦，来验一验！';
  const wrong = shops.find((shop, i) => multiple(shop) !== tags[slots[i]]);
  if (wrong) {
    const hint = wrong.earning < 0
      ? `${wrong.name}每股亏 $${-wrong.earning}，市盈率不适用，找找亏损签。`
      : `再瞧瞧${wrong.name}，$${wrong.price} 除以 $${wrong.earning} 是几倍？`;
    return { ready: true, ok: false, hint, tip, receipt: '' };
  }
  const loss = shops.find(shop => shop.earning < 0);
  const [a, b] = shops.filter(shop =>
    shop.earning > 0 && shops.some(other => other !== shop && other.earning > 0 && other.price === shop.price));
  const receipt = loss
    ? `${a.name} ${label(multiple(a))}，${b.name} ${label(multiple(b))}。${loss.name}亏损，市盈率不适用。`
    : `同是 $${a.price} 一股，${a.name}每股赚 $${a.earning} 是 ${label(multiple(a))}，${b.name}赚 $${b.earning} 是 ${label(multiple(b))}。`;
  return { ready: true, ok: true, hint: '', tip, receipt };
}

const bakery = `
  <path fill="#ffcc88" d="M14 30h82v30H14z"/>
  <path fill="#994326" d="M20 58V40h42v18Zm50 0V46a10 10 0 0 1 20 0v12Z"/>
  <path stroke="#ffda74" d="M80 39v15m-7-8h14"/>
  <path fill="#ffdc7b" d="M23 55q-3-7 6-8 7-1 8 8Zm15 0q-1-11 9-9 7-8 12 7v2Z"/>
  <path fill="#df5739" d="M9 30l12-14h68l12 14v3q-4 9-15 1-6 8-15 0-7 8-16 0-7 8-16 0-7 8-15 0-9 8-15-1Z"/>
  <path fill="#fff1cb" stroke="none" d="M32 17h11l-5 17q-6 6-13 0ZM57 17h10l3 17q-6 6-14 0Zm21 0h10l11 14q0 7-12 3Z"/>
  <path fill="#e9a347" d="M33 18C27 4 68-5 77 12q6 9-13 10l-23 1q-7 0-8-5Z"/>
  <path stroke="#fff2a7" stroke-width="3.5" d="M43 7l4 7m6-9 4 7m6-6 4 6"/>`;

const tea = `
  <path fill="#82c7ae" d="M16 27h78v33H16z"/>
  <path fill="#216363" d="M23 35h64v18H23z"/>
  <path fill="#f4b884" d="M29 53l-1-10h9l-1 10Zm15 0-1-13h10l-1 13Z"/>
  <path stroke="#fff4ce" d="M34 45v-6m14 4 2-7"/>
  <path fill="#ffe5ad" d="M67 53V41c0-6 13-6 13 0v12Zm-54 0h84v7H13z"/>
  <path fill="#3d9989" d="M7 32Q20 28 24 16h62q5 12 17 16l-4 4H11Z"/>
  <path fill="none" stroke="#ffdf75" d="M15 32h80M33 21l-7 7m49-7 7 7"/>
  <path fill="#edb165" d="M41 10h28l-4 21H45Z"/>
  <path fill="#faf6c7" d="M57 8l5-7 4 1-5 6M39 8h32v5H39z"/>
  <path fill="#fff1ba" stroke="none" d="M44 14h22l-1 6q-6-5-20 1Z"/>
  <path stroke-width="4.5" d="M50 25h.1m5-2h.1m5 3h.1"/>`;

const fish = `
  <path fill="#6c9cc3" d="M13 23h84v37H13z"/>
  <path fill="#233f5c" d="M20 30h70v24H20z"/>
  <path fill="#ffe19b" d="M33 48l4 9h36l4-9Z"/>
  <path fill="#ffeaca" d="M38 48c-5-11 7-12 11-7-1-8 14-9 13 1 5-8 16-2 10 6Z"/>
  <path fill="#5485ae" d="M6 26l11-11h76l11 11H6Z"/>
  <path fill="#fe9a57" d="M16 27c-11 0-11 20 0 20s11-20 0-20ZM94 27c-11 0-11 20 0 20s11-20 0-20Z"/>
  <path stroke="#fff29c" stroke-width="4" d="M16 33v7m78-7v7"/>
  <path fill="#72c6d2" d="M28 16Q40-4 69 12L81 6l-2 10 2 9-12-6Q42 33 28 16Z"/>
  <path fill="none" d="M46 8q6 8 0 15m8-12 4 3-4 3m7-5 3 2-3 2"/>
  <circle fill="#193933" cx="39" cy="14" r="1.5"/>`;

function facade(i) {
  return `<svg aria-hidden="true" viewBox="0 0 110 65" fill="none" stroke="#463725" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round">
    <ellipse cx="55" cy="60" rx="51" ry="4" fill="#d0a96b" stroke="none"/>
    ${[bakery, tea, fish][i]}
    <path d="M9 60h92"/>
  </svg>`;
}

export function priceStall(host, seed, report) {
  const puzzle = pricePuzzle(seed);
  const { shops, tags } = puzzle;
  let slots = [null, null, null];
  let picked = null;
  host.innerHTML = `<div class="price-stall">
    <div class="price-prompt" role="status"></div>
    <div class="price-formula">市盈率 = 股价 ÷ 每股盈利</div>
    <div class="price-grid">${tags.map((tag, i) =>
      `<button type="button" data-price-tag="${i}">${label(tag)}</button>`).join('')}</div>
    <div class="price-grid">${shops.map(({ name, price, earning }, i) =>
      `<button type="button" data-price-shop="${i}">
        ${facade(i)}<strong>${name}</strong>
        <span>股价 $${price}</span><span>每股${earning > 0 ? '赚' : '亏'} $${Math.abs(earning)}</span>
        <span class="price-slot"></span>
      </button>`).join('')}</div>
  </div>`;
  const tray = host.querySelectorAll('[data-price-tag]');
  const stores = host.querySelectorAll('[data-price-shop]');
  const prompt = host.querySelector('.price-prompt');
  function draw() {
    const instruction = picked !== null
      ? `拿好「${label(tags[picked])}」，点店铺贴上！`
      : slots.includes(null) ? '先点价签，再点店铺。贴错可换！' : '想换一换？点价签，再点另一家。';
    prompt.textContent = instruction;
    tray.forEach((button, i) => {
      const where = slots.indexOf(i);
      button.setAttribute('aria-pressed', String(picked === i));
      button.toggleAttribute('data-placed', where !== -1);
      button.setAttribute('aria-label', `${label(tags[i])}价签，${where === -1 ? '待贴' : '已贴在' + shops[where].name}`);
    });
    stores.forEach((button, i) => {
      const tag = slots[i];
      button.toggleAttribute('data-placed', tag !== null);
      button.querySelector('.price-slot').textContent = tag === null ? '贴这里' : label(tags[tag]);
    });
    report(priceFeedback(puzzle, slots));
  }
  tray.forEach((button, i) => button.addEventListener('click', () => {
    picked = picked === i ? null : i;
    draw();
  }));
  stores.forEach((button, i) => button.addEventListener('click', () => {
    if (picked === null && slots[i] === null) {
      prompt.textContent = '还没拿价签，先点上面那排！';
      return;
    }
    if (picked === null) {
      picked = slots[i];
    } else {
      slots = placeTag(slots, i, picked);
      picked = null;
    }
    draw();
  }));
  // Keep standard Tab/Shift+Tab, and let arrows move within the two rows.
  for (const row of [tray, stores]) {
    row.forEach((button, i) => button.addEventListener('keydown', event => {
      if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
      const next = {
        ArrowLeft: row[i - 1], ArrowRight: row[i + 1],
        ArrowUp: tray[i], ArrowDown: stores[i],
      }[event.key];
      if (next) {
        event.preventDefault();
        next.focus();
      }
    }));
  }
  draw();
}
