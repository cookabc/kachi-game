/* Original teaching simulation. All monetary ledgers use integer US cents. */
(function () {
  'use strict';
  const phases = ['allocation', 'orders', 'valuation', 'options', 'leverage', 'wallet'];
  const weights = [20, 15, 15, 20, 15, 15];
  const money = (n) => '$' + (n / 100).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
  const signed = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + money(Math.abs(n));
  function scenario(random, difficulty = 1) {
    const pick = (a) => a[Math.floor(random() * a.length)];
    return {
      difficulty,
      reserve: [200000, 250000, 300000][difficulty],
      stockCap: [300000, 250000, 200000][difficulty],
      market: pick(['pullback', 'rally', 'rotation']),
      firstAsk: pick([10020, 10040, 10080]),
      askDepth: pick([10, 15, 20]),
      limitBudget: 10050,
      profitable: pick(['pine', 'nova']),
      optionLimit: [60000, 50000, 40000][difficulty],
      optionPremium: pick([300, 400]),
      expiry: pick([9600, 10200, 10800, 11400]),
      dip: pick([-.12, -.15, -.18]),
      close: pick([-.06, .04, .08]),
      walletCase: pick(['secret', 'network']),
      hiddenReturnPine: pick([-.1, .05, .09]),
      hiddenReturnNova: pick([-.12, .04, .12]),
    };
  }
  function initWith(spec) {
    return {spec, index: 0, awaiting: false, cash: 1000000, score: 0, result: null,
      records: [], events: [], reward: 0, outcome: null, phaseId: phases[0],
      initialCapital: 1000000, invested: 0, good: 0, target: weights.reduce((n, weight) => n + weight, 0)};
  }
  function orderBook(spec) {
    return [{price: spec.firstAsk, qty: spec.askDepth}, {price: 10100, qty: 20}, {price: 10250, qty: 50}];
  }
  // Buy orders can consume asks at or below the limit. No future liquidity is invented.
  function matchOrder(book, quantity, limit = null) {
    let remaining = quantity, spent = 0;
    const fills = [];
    for (const row of [...book].sort((a, b) => a.price - b.price)) {
      if (limit !== null && row.price > limit) break;
      const qty = Math.min(remaining, row.qty);
      if (qty > 0) { fills.push({price: row.price, qty}); spent += row.price * qty; remaining -= qty; }
      if (!remaining) break;
    }
    return {filled: quantity - remaining, remaining, spent, average: quantity === remaining ? 0 : spent / (quantity - remaining), fills};
  }
  function callPayoff(spot, strike, premium, contracts = 1) {
    const cost = premium * 100 * contracts;
    const value = Math.max(spot - strike, 0) * 100 * contracts;
    return {cost, value, pnl: value - cost, maxLoss: cost, breakEven: strike + premium};
  }
  function marginPath(margin, leverage, returns, maintenance = .05) {
    const notional = margin * leverage;
    let equity = margin, minEquity = margin, liquidated = false, liquidationAt = null;
    const path = [{change: 0, equity: margin, required: Math.round(notional * maintenance)}];
    for (const r of returns) {
      equity = Math.max(0, Math.round(margin + notional * r));
      const required = Math.round(notional * (1 + r) * maintenance);
      minEquity = Math.min(minEquity, equity);
      path.push({change: r, equity, required});
      if (equity <= required) { liquidated = true; liquidationAt = r; break; }
    }
    return {notional, equity, pnl: equity - margin, maxDrawdown: margin - minEquity, liquidated, liquidationAt, path};
  }
  function companies(spec) {
    return [
      {id:'pine', name:'青松工业', price:4000, eps:spec.profitable === 'pine' ? 200 : -100, rate:spec.hiddenReturnPine},
      {id:'nova', name:'星河科技', price:6000, eps:spec.profitable === 'nova' ? 300 : 100, rate:spec.hiddenReturnNova},
    ];
  }
  function actions(S) {
    if (S.outcome) return [];
    if (S.awaiting) return [{id:'continue', type:'continue', label:S.index === 5 ? '查看本局结算' : '前往下一站', idle:true}];
    switch (S.index) {
      case 0: return [
        {id:'allocate-balanced',type:'allocate',label:'分散配置',etf:600000,stock:100000},
        {id:'allocate-concentrated',type:'allocate',label:'重仓单股',etf:100000,stock:800000},
        {id:'allocate-cash',type:'reserve',label:'全部留存现金',etf:0,stock:0,idle:true},
      ];
      case 1: return [
        {id:'order-limit',type:'limit',label:'买入限价 $100.50',limit:10050},
        {id:'order-market',type:'market',label:'提交市价买单',limit:null},
        {id:'order-wait',type:'wait',label:'暂不下单',idle:true},
      ];
      case 2: return [{id:'buy-pine',type:'equity',label:'买入青松工业'}, {id:'buy-nova',type:'equity',label:'买入星河科技'},
        {id:'valuation-wait',type:'wait',label:'保留资金',idle:true}];
      case 3: return [{id:'call-1',type:'call',label:'买入 1 张看涨期权',contracts:1},
        {id:'call-5',type:'call',label:'买入 5 张看涨期权',contracts:5},
        {id:'options-wait',type:'wait',label:'不建立期权仓位',idle:true}];
      case 4: return [{id:'leverage-2',type:'leverage',label:'建立 2 倍仓位',leverage:2},
        {id:'leverage-5',type:'leverage',label:'建立 5 倍仓位',leverage:5},
        {id:'leverage-wait',type:'wait',label:'不使用杠杆',idle:true}];
      case 5: return S.spec.walletCase === 'secret' ? [
        {id:'wallet-reject',type:'reject',label:'关闭请求，不提供助记词',idle:true},
        {id:'wallet-verify',type:'verify',label:'退出页面，从官方入口核验'},
        {id:'wallet-share',type:'share',label:'向页面提交助记词'},
      ] : [
        {id:'wallet-test',type:'test',label:'核对网络，再小额试转'},
        {id:'wallet-reject',type:'reject',label:'取消这次转账',idle:true},
        {id:'wallet-send',type:'send',label:'忽略网络差异，直接发送'},
      ];
      default: return [];
    }
  }
  function assess(S, action) {
    const a = typeof action === 'string' ? actions(S).find((x) => x.id === action) : action;
    if (!a || a.id === 'continue') return null;
    const spec = S.spec;
    const base = {phase: phases[S.index], action:a.id, label:a.label, before:S.cash, delta:0, points:0,
      maxPoints:weights[S.index], title:'', explanation:'', details:[], checks:[], tags:[]};
    const check = (label, met) => base.checks.push({label, met:!!met});
    if (S.index === 0) {
      const reserve = S.cash - a.etf - a.stock;
      const rates = spec.market === 'pullback' ? [-.08,-.35] : spec.market === 'rally' ? [.06,.18] : [.03,-.2];
      base.delta = Math.round(a.etf * rates[0]) + Math.round(a.stock * rates[1]);
      check('应急现金不少于 ' + money(spec.reserve), reserve >= spec.reserve);
      check('单股投入不超过 ' + money(spec.stockCap), a.stock <= spec.stockCap);
      check('至少投入 $5,000.00 参与本轮市场', a.etf + a.stock >= 500000);
      base.points = (base.checks[0].met ? 8:0) + (base.checks[1].met ? 6:0) + (base.checks[2].met ? 6:0);
      base.title = spec.market === 'pullback' ? '市场回调，仓位承受了冲击' : spec.market === 'rally' ? '市场上行，组合完成结算' : '板块轮动，单股与宽基表现分化';
      base.explanation = '本轮全部持仓按情景价格平仓。分散可以降低单一公司的影响，但无法消除市场风险。高收益和遵守资金边界是两件事。';
      base.details = [['宽基 ETF', money(a.etf) + ' × ' + (rates[0]*100).toFixed(0) + '%'],['单只股票',money(a.stock)+' × '+(rates[1]*100).toFixed(0)+'%'],['留存现金',money(reserve)]];
    } else if (S.index === 1) {
      const fill = a.type === 'wait' ? {filled:0,remaining:30,spent:0,average:0,fills:[]} : matchOrder(orderBook(spec),30,a.limit);
      // Close filled shares at a separately authored settlement quote, not at a predicted price.
      base.delta = fill.filled * 10060 - fill.spent;
      const available = spec.firstAsk <= spec.limitBudget;
      check('不接受高于 $100.50 的成交价', fill.filled ? fill.average <= spec.limitBudget : true);
      check(available ? '价格合适时至少买到 10 股' : '所有卖价超预算时不成交', available ? fill.filled >= 10 : fill.filled === 0);
      base.points = (base.checks[0].met ? 9:0) + (base.checks[1].met ? 6:0);
      base.title = fill.filled === 0 ? '没有成交，资金仍在账户中' : fill.remaining ? '部分成交，其余订单已撤销' : '订单已全部成交';
      base.explanation = '买入限价单只接受限价或更低价格，可能无法成交。市价单按可用卖盘逐档撮合，最后成交价不是保证成交价。本关撮合后立即撤余单，并按模拟收盘价 $100.60 平仓。';
      base.details = [['成交数量', fill.filled+' / 30 股'],['平均成交价',fill.filled ? money(Math.round(fill.average)) : '未成交'],['实际买入支出',money(fill.spent)]];
      base.fill = fill;
    } else if (S.index === 2) {
      const co = companies(spec).find((x) => a.id === 'buy-'+x.id);
      const pe = co && co.eps > 0 ? co.price / co.eps : null;
      const budget = Math.min(100000,Math.floor(S.cash/5));
      check('买入持续盈利的公司', !!co && co.eps > 0);
      check('市盈率不超过本关委托上限 25 倍',pe !== null && pe <= 25);
      base.points = (base.checks[0].met ? 5:0) + (base.checks[1].met ? 10:0);
      base.delta = co ? Math.round(budget * co.rate) : 0;
      base.title = co ? co.name+'已完成本轮持有' : '本轮未建立股票仓位';
      base.explanation = '市盈率 = 股价 ÷ 每股收益。亏损时常规正市盈率不适用。本关只检验是否符合虚构委托，低市盈率本身不能证明低估，也不保证股价上涨。';
      base.details = [['本轮投入',co ? money(budget) : money(0)],['每股收益',co ? money(co.eps) : '未买入'],['市盈率',pe === null ? '不适用' : pe.toFixed(1)+' 倍']];
    } else if (S.index === 3) {
      const contracts = a.contracts || 0;
      const payoff = callPayoff(spec.expiry,10000,spec.optionPremium,contracts);
      check('期权权利金不超出 '+money(spec.optionLimit)+' 风险预算',payoff.cost <= spec.optionLimit);
      check('建立一笔看涨期权仓位',contracts > 0);
      base.points = (base.checks[0].met ? 12:0) + (base.checks[0].met && base.checks[1].met ? 8:0);
      base.delta = payoff.pnl;
      base.title = contracts === 0 ? '没有期权仓位，本轮无盈亏' : payoff.value === 0 ? '期权到期归零，损失已付权利金' : payoff.pnl < 0 ? '股价上涨，期权仍未覆盖成本' : '期权到期获得正收益';
      base.explanation = '本关把买入看涨期权持有至到期并现金结算：每张覆盖 100 股，到期价值为 max(股价 − 行权价, 0) × 100。净收益还须扣除权利金。只讨论独立期权买方；卖方和行权后的持股风险不同。';
      base.details = [['到期股价',money(spec.expiry)],['权利金总额 / 最大期权损失',money(payoff.cost)],['到期价值',money(payoff.value)],['盈亏平衡股价',money(payoff.breakEven)]];
      base.payoff = payoff;
    } else if (S.index === 4) {
      const margin = Math.min(100000,Math.floor(S.cash/4));
      const result = a.leverage ? marginPath(margin,a.leverage,[-.03,spec.dip,spec.close]) : {equity:0,pnl:0,maxDrawdown:0,liquidated:false,path:[]};
      const riskBudget = Math.round(margin*.4);
      check('盘中最大权益损失不超过 '+money(riskBudget),result.maxDrawdown <= riskBudget);
      check('仓位未触发清算',!result.liquidated);
      check('完成一笔杠杆压力测试',!!a.leverage);
      base.points = (base.checks[0].met ? 6:0)+(base.checks[1].met ? 4:0)+(base.checks.every((c)=>c.met)?5:0);
      base.delta = result.pnl;
      base.title = result.liquidated ? '盘中已触发清算，后续反弹不再参与' : a.leverage ? '仓位穿过盘中压力，按尾盘价格结算' : '未使用杠杆，资金没有暴露于本轮波动';
      base.explanation = '教学逐仓模型：权益 = 保证金 + 初始名义仓位 × 价格变动。权益不高于当前名义仓位的 5% 时清算，以当时剩余权益退出。实际平台的保证金档位、标记价格、清算费及滑点可能不同。';
      base.details = [['测试保证金',a.leverage ? money(margin):money(0)],['盘中最大权益损失',money(result.maxDrawdown)],['是否清算',result.liquidated?'是':'否'],['尾盘价格变动',(spec.close*100).toFixed(0)+'%']];
      base.margin = result;
    } else {
      const wallet = Math.min(100000,Math.floor(S.cash/5));
      if (spec.walletCase === 'secret') {
        const safe = a.id !== 'wallet-share';
        base.delta = safe ? 0 : -wallet;
        base.points = safe ? 15 : 0;
        check('未把助记词交给索取它的页面',safe);
        base.title = safe ? '可疑请求被隔离，钱包资金保留' : '助记词泄露，模拟钱包被转走';
        base.explanation = '助记词可恢复私钥和钱包控制权。把它交给页面会暴露钱包控制权，连接钱包或领取奖励不需要向网站提交助记词。游戏不会收集或连接真实钱包。';
      } else {
        const test = a.id === 'wallet-test', reject = a.id === 'wallet-reject';
        base.delta = test ? -100 : reject ? 0 : -wallet;
        base.points = test ? 15 : reject ? 8 : 0;
        check('发送前核对收款网络',test || reject);
        check('用小额试转验证到账后再继续',test);
        base.title = test ? '网络已核对，小额试转确认到账' : reject ? '转账已取消，资金保留' : '网络不匹配，模拟转账无法正常入账';
        base.explanation = '同一资产名称不代表同一转账网络。本关先改为收款方支持的网络，再支付 $1 模拟网络费完成试转。真实转账仍需核对地址、网络、代币合约及平台支持情况，小额试转也不能排除后续所有风险。';
      }
      base.details = [['本关模拟钱包金额',money(wallet)],['账户变动',signed(base.delta)]];
    }
    base.after = base.before + base.delta;
    base.tags = ['K'+(S.index+1)+':' +(base.points === base.maxPoints ? 'follow':'violate'),'content:'+base.phase];
    return base;
  }
  function observe(S) {
    const spec = S.spec;
    return {index:S.index,phase:phases[S.index],awaiting:S.awaiting,cash:S.cash,score:S.score,difficulty:spec.difficulty,
      reserve:spec.reserve,stockCap:spec.stockCap,firstAsk:spec.firstAsk,askDepth:spec.askDepth,
      limitBudget:spec.limitBudget,profitable:spec.profitable,optionLimit:spec.optionLimit,
      optionPremium:spec.optionPremium,dip:spec.dip,walletCase:spec.walletCase,
      lastPoints:S.result ? S.result.points : 0,outcome:S.outcome || 'playing'};
  }
  window.GAME_RULES = {
    phases,weights,money,signed,orderBook,matchOrder,callPayoff,marginPath,companies,assess,
    init:(_seed,tools)=>initWith(scenario(tools.rand)),
    actions,
    apply(S,a) {
      S.reward = 0; S.events = [];
      if (a.id === 'continue') {
        if (S.index === 5) {
          S.outcome = S.score >= 70 && S.cash > 0 ? 'won':'lost';
          S.reward = S.outcome === 'won' ? 1:-1;
          S.events = [{kind:S.outcome,cause:S.score>=70?'mandates-kept':'risk-boundaries'}];
        } else {S.index++; S.phaseId = phases[S.index]; S.awaiting = false; S.result = null;}
        return;
      }
      const result = assess(S,a);
      S.cash = result.after; S.score += result.points; S.reward = result.points / 100;
      // Compatibility fields consumed by the shared kernel's recent-run score display.
      S.good = S.score;
      S.records.push(result); S.result = result; S.awaiting = true;
      S.events = [{kind:'settled',phase:result.phase,delta:result.delta,points:result.points}];
    },
    status:S=>S.outcome || 'playing',
    progress:S=>S.outcome ? Number(S.outcome==='won') : (S.index + (S.awaiting?.8:0))/6,
    phase:S=>phases[S.index],
    tags:(S,a)=>a.id==='continue'?[]:assess(S,a).tags,
    env:{
      observe,
      reward:S=>S.reward,
      task:({difficulty},random)=>scenario(random,difficulty),
      setup(S,task){Object.assign(S,initWith(task.spec));},
      verify(S){return S.outcome ? {success:S.outcome==='won',outcome:S.outcome,score:S.score,metrics:{cash:S.cash,decisions:S.records.length}}:null;},
      counterfactual(S){return [{...S,seed:((S.seed||1)^1)>>>0},{...S,spec:{...S.spec,expiry:S.spec.expiry+100,close:S.spec.close+.01}}];},
    },
  };
}());
