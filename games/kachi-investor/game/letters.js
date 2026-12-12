// A post-game letter is a sandbox. Only the public scenario number goes in.
// No access to the live episode, the reward, future prices or its RNG.
export const senders = [
  { id: 'bread', name: '面包坊', invite: '帮面包坊挂限价单', title: '出炉前，帮我挂个单', prize: '麦香小屋', verb: '递出限价单' },
  { id: 'light', name: '灯塔', invite: '去灯塔点亮回本价', title: '点亮回本那一格', prize: '海湾灯火', verb: '点亮灯塔' },
  { id: 'post', name: '邮局', invite: '替邮局寄一枚测试币', title: '先送一枚探路', prize: '飞翼信封', verb: '模拟试转' },
];

export const nextSeed = seed => (seed + 1) >>> 0 || 1;
export const senderFor = seed => senders[(seed - 1) % senders.length];

export function letterFor(seed) {
  const sender = senderFor(seed);
  const n = Math.floor((seed - 1) / senders.length);
  if (sender.id === 'bread') {
    const book = [0, 1, 2].map(i => ({
      price: 1200 + n % 7 * 100 + i * 50,
      qty: 4 + ((n + i * 5) % 9),
    }));
    const quantity = book[0].qty + (n % 2 ? 2 : book[1].qty + 1);
    return { ...sender, book, quantity };
  }
  if (sender.id === 'light') {
    return { ...sender, strike: 9000 + (n % 5) * 500, premium: 150 + (n % 6) * 50 };
  }
  return { ...sender, network: n % 2 ? '云港' : '帆岛', balance: 20 + n % 8 * 10 };
}

// Wrong attempts have no cost. Keep the controls live and explain the
// difference so the player can correct a single setting and try again.
export function deliver(letter, choice, rules) {
  const { money, signed } = rules;
  if (letter.id === 'bread') {
    const { book, quantity } = letter;
    const limit = book[choice.level].price;
    const fill = rules.matchOrder(book, quantity, limit);
    if (fill.remaining) return { ok: false, text: `只买到 ${fill.filled} 股，还差 ${fill.remaining} 股。再往上一档试试？` };
    const last = fill.fills.at(-1).price;
    if (limit > last) return { ok: false, text: `买齐了！可最贵那股才花 ${money(last)}，限价还能再压低。` };
    const equation = fill.fills.map(f => f.qty + ' 股 × ' + money(f.price)).join(' ＋ ');
    return { ok: true, text: `${equation}，共花 ${money(fill.spent)}。最后一股刚好卡在限价上！` };
  }
  if (letter.id === 'light') {
    const { strike, premium } = letter;
    const spot = strike + choice.step * 50;
    const call = rules.callPayoff(spot, strike, premium, 1);
    if (call.pnl) return { ok: false, text: `到期 ${money(spot)}，扣掉票钱后 ${signed(call.pnl)}。灯要再往${call.pnl < 0 ? '上' : '下'}调一点。` };
    return { ok: true, text: `${money(strike)} ＋ ${money(premium)} ＝ ${money(spot)}。兑回的 ${money(call.value)} 刚好抵掉票钱，灯亮了！` };
  }
  if (choice.network !== letter.network) return { ok: false, text: `收件人只用${letter.network}网。阿知把信拦下了，换条路吧！` };
  if (choice.amount !== 1) return { ok: false, text: '路线对了！别把整袋都发出去，先送一枚探路。' };
  return { ok: true, text: `${letter.network}网收到一枚测试币！收件人确认到账，剩下 ${letter.balance - 1} 枚留在袋里。` };
}

// One compact entry per shop. Keep progress in this tab if storage is
// blocked; a new visit must never erase an already collected stamp.
export function createAlbum(store) {
  const memory = new Map();
  const key = id => 'kachi:letter:v1:' + id;
  function read(id) {
    const local = memory.get(id);
    try {
      const saved = JSON.parse(store.getItem(key(id)));
      if (Number.isInteger(saved?.seed) && saved.seed > 0 && saved.seed <= 0xffffffff
          && senderFor(saved.seed).id === id && typeof saved.stamped === 'boolean') {
        return { seed: local?.seed ?? saved.seed, stamped: Boolean(local?.stamped || saved.stamped) };
      }
    } catch { /* Disabled storage or an unreadable entry. */ }
    return local;
  }
  function save(seed, completed = false) {
    const { id } = senderFor(seed);
    const entry = { seed, stamped: completed || !!read(id)?.stamped };
    memory.set(id, entry);
    try { store.setItem(key(id), JSON.stringify(entry)); } catch { /* In-memory album. */ }
  }
  return { read, save, count: () => senders.filter(s => read(s.id)?.stamped).length };
}
