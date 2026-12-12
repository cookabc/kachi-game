// Ticket faces use only public terms. Settlement prices appear in the receipt,
// never in the question, even when a player is replaying the same street.
const R = window.GAME_RULES;
const { money, signed } = R;
const percent = n => Math.round(n * 100) + '%';
const movement = n => (n > 0 ? '+' : '') + percent(n);
const limit = (spec) => money(spec.limitBudget);
const row = (key, value) => `<div class="datum"><span>${key}</span><b>${value}</b></div>`;
const names = { pine: '青松工业', nova: '星河科技' };

// Each stop has a short field note. A player can open one from the map
// even before arriving, without revealing a future price or result.
export const notes = [
  '把钱分开放，能减轻一家公司的坏消息带来的冲击。要是整条街都在跌，一篮子股票也可能亏钱。',
  '买入限价单像给跑腿的阿知写了最高价。便宜的卖完，贵的就不碰。市价单会接着往下一档买。',
  '把股价除以每股盈利，就能算出市盈率。亏损时不套用正倍数。倍数低，也不保证以后能赚钱。',
  '这张看涨票到期能兑多少钱？股价超过行权价的部分，乘上每张的股数。没超过就兑不到钱。最后还得扣掉票钱。',
  '保证金是押上的钱，杠杆会放大涨跌。盯紧途中还剩的权益，一旦碰到清算线就得下车，赶不上之后的反弹。',
  '助记词能恢复钱包，别交给陌生页面。转账时先对一遍网络和地址，确认收款方支持，再做小额测试。',
];

export const pockets = [
  ['宽基 ETF', '一篮子股票', '把许多家公司放在同一个篮子里。单家公司出状况，影响分摊开了。市场一起下跌，篮子也会变轻。'],
  ['单股', '一家公司', '只买一家公司的股票，涨跌都看它的表现。委托人给这个口袋设了上限。'],
  ['现金', '这局不涨跌', '这局里现金不跟着股市涨跌。留足备用金，也给下一站留点余地。'],
];

export const stops = [
  {
    place: '经纪小屋', title: '先给钱找几个口袋',
    source: ['分散投资', 'd/diversification'],
    ask: (s) => `宽基、单股、现金都要有。留足 ${money(s.reserve)} 现金，单股最多放 ${money(s.stockCap)}。`,
    facts: () => pockets.map(([name, meaning], i) =>
      `<button class="pocket" type="button" data-pocket="${i}" aria-haspopup="dialog">
        <b>${name}</b><span>${meaning} ›</span></button>`).join(''),
    note: ({ etf, stock }, cash) => [
      etf && '宽基 ' + money(etf), stock && '单股 ' + money(stock), '现金 ' + money(cash - etf - stock)
    ].filter(Boolean).join(' · '),
    breakdown: r => `宽基 ${money(r.detail.etf)} × ${movement(r.detail.impacts.etf)}，单股 ${money(r.detail.stock)} × ${movement(r.detail.impacts.stock)}。现金 ${money(r.detail.cash)} 没动。`,
    reason: (r) => {
      const { impacts } = r.detail;
      if (r.action === 'allocate-cash') return '现金一分没少，宽基和单股两个口袋却空着。';
      if (r.action === 'allocate-concentrated') return '单股超了上限，宽基口袋也空着。';
      return `宽基 ${movement(impacts.etf)}，单股 ${movement(impacts.stock)}。`;
    },
  },
  {
    place: '交易柜台', title: '别被报价晃了眼',
    source: ['限价单', 'l/limitorder'],
    ask: (s) => `买 ${R.SHARES} 股，每股最多 ${limit(s)}。有多少买多少，超价就停。`,
    facts: (s) => '<table><thead><tr><th>卖价</th><th>可买股数</th></tr></thead><tbody>'
      + R.orderBook(s).map(({ price, qty }) => `<tr><td>${money(price)}</td><td><meter min="0" max="50" value="${qty}"></meter>${qty} 股</td></tr>`).join('') + '</tbody></table>',
    note: (a, cash, s) => {
      if (a.idle) return '一股不买，钱留在口袋里';
      const fill = R.matchOrder(R.orderBook(s), R.SHARES, a.limit);
      if (!fill.filled) return '卖价都太高，挂单后全部撤回';
      return `成交 ${fill.filled} 股 · 花费 ${money(fill.spent)}` + (fill.remaining ? ` · 撤 ${fill.remaining} 股` : '');
    },
    breakdown: r => r.fill.filled ? r.fill.fills.map(f => `${f.qty} 股 × ${money(f.price)}`).join(' + ')
      + `，共花 ${money(r.fill.spent)}。收盘卖得 ${money(R.CLOSE * r.fill.filled)}。` : '没有成交，资金不变。',
    reason: (r, s) => {
      if (r.action === 'order-market') return `最后一股花了 ${money(r.fill.fills.at(-1).price)}，超过 ${limit(s)}。`;
      if (r.points < r.maxPoints) return `有 ${s.askDepth} 股只卖 ${money(s.firstAsk)}，这次错过了。`;
      if (!r.fill.filled) return `最低也要 ${money(s.firstAsk)}，没买正好守住上限。`;
      return `买 ${r.fill.filled} 股，撤 ${r.fill.remaining} 股，收盘 ${money(R.CLOSE)}。`;
    },
  },
  {
    place: '公司信箱', title: '哪家赚钱，哪家贵？',
    source: ['市盈率', 'p/price-earningsratio'],
    ask: () => `挑一家赚钱的公司，投 ${money(R.INVEST)}。市盈率不能超过 25 倍。`,
    facts: (s) => '<table><thead><tr><th>公司</th><th>股价</th><th>每股盈利</th><th>市盈率</th></tr></thead><tbody>'
      + Object.keys(names).map(id => {
        const q = R.quote(s, id);
        return `<tr><td>${names[id]}</td><td>${money(q.price)}</td><td>${signed(q.eps)}</td><td>${q.pe ? q.pe + ' 倍' : '亏损'}</td></tr>`;
      }).join('') + '</tbody></table>',
    note: (a) => a.quote ? (a.quote.pe ? `股价 ÷ 每股盈利 ≈ ${a.quote.pe} 倍` : '每股亏损，正市盈率不适用') : '保留现金，暂不买入',
    breakdown: r => r.quote ? `投入 ${money(R.INVEST)}，随后股价变动 ${movement(r.return)}。估值合格也可能亏钱。` : '',
    reason: (r, s) => !r.quote ? `${names[s.profitable]} 赚了钱，20 倍也在限内。`
      : !r.quote.pe ? '这家公司还在亏损，不能按正市盈率比较。'
      : r.quote.pe > 25 ? `约 ${r.quote.pe} 倍，超过了委托的 25 倍上限。`
      : `市盈率 ${r.quote.pe} 倍，符合委托。随后股价变动 ${movement(r.return)}。`,
  },
  {
    place: '期权工坊', title: '涨多少才回本？',
    source: ['看涨期权', 'c/calloption'],
    ask: (s) => `买 1 张看涨期权，每张管 ${R.CONTRACTS} 股。票钱最多 ${money(s.optionLimit)}。`,
    facts: (s) => row('行权价', money(R.STRIKE)) + row('每股权利金（票钱）', money(s.optionPremium))
      + row('到期回本价', money(R.STRIKE + s.optionPremium)),
    note: (a, cash, s) => a.contracts ? `最多损失 ${money(a.contracts * R.CONTRACTS * s.optionPremium)}` : '不付票钱，放弃这次委托',
    breakdown: (r, s) => r.payoff.cost ? `到期股价 ${money(s.expiry)}，每股比行权价高出的部分按 ${money(Math.max(0, s.expiry - R.STRIKE))} 算。共兑得 ${money(r.payoff.value)}，再扣 ${money(r.payoff.cost)} 票钱。` : '',
    reason: (r, s) => !r.payoff.cost ? '这张委托要买一张票，你跳过了。'
      : r.points === 0 ? `买了 5 张，票钱 ${money(r.payoff.cost)} 超过预算。`
      : `到期 ${money(s.expiry)}，兑得 ${money(r.payoff.value)}，扣掉票钱 ${money(r.payoff.cost)}。`,
  },
  {
    place: '杠杆站台', title: '过山车，坐哪排？',
    source: ['保证金交易', 'm/margin'],
    ask: (s) => `开一次仓，杠杆最多 ${R.MAX_LEVERAGE} 倍。途中要跌 ${percent(-s.dip)}，别被提前请下车。`,
    facts: (s, cash) => row('保证金', money(R.stake({ cash }, R.LEVERAGE)))
      + row('清算线', `当前仓位价值的 ${percent(R.MAINTENANCE)}`)
      + '<p>仓位权益一碰到清算线，就得下车。</p>',
    note: (a, cash, s) => {
      if (!a.leverage) return '不占用保证金，留在站台';
      const path = R.marginPath(a.margin, a.leverage, [s.dip]);
      return `权益 ${money(path.equity)} · 清算线 ${money(path.path.at(-1).required)}`;
    },
    breakdown: r => {
      if (!r.walk) return '';
      const low = r.walk.path[2];
      return `仓位 ${money(r.walk.notional)}，盘中权益 ${money(low.equity)}，清算线 ${money(low.required)}。离场拿回 ${money(r.walk.equity)}。`;
    },
    reason: (r, s) => !r.walk ? '没上车，避开了波动，也没完成开仓委托。'
      : r.walk.liquidated ? `中途被清算，只退回 ${money(r.walk.equity)}，尾盘涨跌都与你无关。`
      : r.points === 0 ? '虽然坐到了终点，5 倍还是超过了上限。'
      : `扛过了 ${percent(s.dip)} 的低谷，最终按 ${movement(s.close)} 结算。`,
  },
  {
    place: '数字金库', title: '谁在敲你的钱包？',
    source: ['私钥', 'p/private-key'],
    ask: (s) => s.walletCase === 'secret' ? '陌生网页让你交出助记词领奖。你怎么回？'
      : '同一种币，收款方只支持网络 B。核对好网络，先小额试转。',
    facts: (s, cash) => s.walletCase === 'secret'
      ? row('热钱包余额', money(R.HOT_WALLET)) + '<p>「填入 12 个单词，马上领取大奖！」</p>'
      : row('当前网络', '网络 A') + row('收款网络', '网络 B') + row('钱包余额', money(cash)),
    note: (a, cash) => ({
      reject: '关闭领奖页，保住助记词', share: `本局将损失 ${money(R.HOT_WALLET)}`,
      test: `核对后试转 · 模拟费用 ${money(R.NETWORK_FEE)}`, send: `网络不符，本局将损失 ${money(cash)}`,
      check: '保留余额，委托暂时搁下',
    })[a.type],
    breakdown: (r, s) => s.walletCase === 'secret' ? '助记词能恢复钱包。任何人索要，都别给。' : '本局把转错网络的余额记作全损，实际后果取决于链和收款方。',
    reason: (r) => ({
      'wallet-reject': '关掉假领奖页，钱包钥匙还在你手里。',
      'wallet-share': '助记词泄露，模拟热钱包被掏空。',
      'wallet-test': '换对网络，试转成功，扣除模拟费用。',
      'wallet-send': '收款方不支持网络 A，模拟余额全部损失。',
      'wallet-verify': '钱还在，但这条请求还没处理完。',
    })[r.action],
  },
];
