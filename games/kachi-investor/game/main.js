import {createRuntime} from './env-runtime.mjs';
const $=(id)=>document.getElementById(id);
const R=window.GAME_RULES;
const esc=(v)=>String(v).replace(/[&<>"']/g,(c)=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const titles=['先给钱找几个口袋','别被报价晃了眼','这家公司真赚钱吗？','涨了，怎么还没赚？','杠杆过山车，坐哪排？','谁在敲你的钱包？'];
const routeNames=['分配资金','限价下单','财报估值','期权到期','杠杆压力','钱包安全'];
const hints=['别让一家公司决定整局命运。','先看卖盘，再决定如何下单。','盈利是估值的分母。','看涨，不等于一定赚钱。','反弹之前，仓位可能已被清算。','保管秘密，也要核对网络。'];
const symbols=['◒','⇄','▤','◷','⚑','◇'];
let K, runtime;
let lastRendered='';
const recentRuns=$('recent-runs');
let character;
function guideLine(S,ready){
 if(ready)return character.ready;
 if(!S.awaiting)return S.index===5?character[S.spec.walletCase==='secret'?'walletSecret':'walletNetwork']:character.stations[S.index];
 const complete=S.result.points===S.result.maxPoints;
 return character[(complete?'complete':'missed')+(S.result.delta>0?'Gain':S.result.delta<0?'Loss':'Flat')];
}
function receiptTitle(S){
 const r=S.result;
 if(S.index===0)return r.delta>0?'钱袋鼓了！边界守住了吗？':r.delta<0?'这阵风，把钱袋吹瘪了点。':'站在场边，钱袋原样回来。';
 if(S.index===1&&r.action==='order-wait')return '这笔先不买，钱揣兜里。';
 if(S.index===1)return !r.fill.filled?'价格没谈拢，钱先带回家。':r.fill.remaining?'买到一部分，余下的先收单。':'成交！小票拿好。';
 if(S.index===2)return r.action==='valuation-wait'?'这家先不买，揣好钱包。':r.delta<0?'选中了公司，也得扛波动。':'公司来信：这次小赚一笔。';
 if(S.index===3)return !r.payoff.cost?'铃响了，你在场边围观。':!r.payoff.value?'铃响了，这张票没兑到钱。':r.delta<0?'股价涨了，票钱还没赚回。':r.delta===0?'刚好，把票钱赚回来了。':'到期兑现！别忘了扣票钱。';
 if(S.index===4)return r.margin.liquidated?'还没到终点，就被请下车了。':r.action==='leverage-wait'?'你留在站台，看完这一趟。':'过山车停稳，看看钱袋。';
 return S.spec.walletCase==='secret'?(r.action==='wallet-share'?'门一开，钱就被卷走了。':'暗号守住，对方吃了闭门羹。'):r.action==='wallet-test'?'先探路，小额试转走通了。':r.action==='wallet-reject'?'路没对上，先别出发。':'走错了路，钱没进对方口袋。';
}
const params=new URLSearchParams(location.search);
const initial=Number(params.get('seed'));
let chosenSeed=Number.isInteger(initial)&&initial>0&&initial<=4294967295?initial:1042;
function actionDescription(S,a){
 const s=S.spec;
 if(S.index===0)return a.etf?`ETF ${R.money(a.etf)} · 单股 ${R.money(a.stock)} · 现金 ${R.money(S.cash-a.etf-a.stock)}`:'现金 $10,000.00 · 本轮不参与市场涨跌';
 if(S.index===1)return a.id==='order-limit'?'30 股 · 单价上限 $100.50 · 未成交部分撤销':a.id==='order-market'?'30 股 · 接受可见卖盘报价逐档成交':'没有订单 · 资金留在账户';
 if(S.index===2){const co=R.companies(s).find(c=>a.id==='buy-'+c.id);return co?`股价 ${R.money(co.price)} · 每股收益 ${R.money(co.eps)}`:'放弃本轮持有，不承担这次股价波动';}
 if(S.index===3){const count=a.contracts||0;return count?`权利金 / 最大期权损失 ${R.money(s.optionPremium*100*count)}`:'支付 $0.00 · 不参与到期收益';}
 if(S.index===4){const m=Math.min(100000,Math.floor(S.cash/4));return a.leverage?`保证金 ${R.money(m)} · 压力情景权益损失 ${R.money(Math.round(m*a.leverage*Math.abs(s.dip)))}`:'不建立杠杆仓位 · 本轮资金变动 $0.00';}
 if(s.walletCase==='secret')return a.id==='wallet-share'?'把钱包控制权暴露给索取助记词的页面':a.id==='wallet-reject'?'不向外部页面提供钱包秘密':'关闭可疑页面，独立查找官方入口';
 return a.id==='wallet-test'?'改为收款方支持的网络 · 模拟网络费 $1.00':a.id==='wallet-send'?'页面网络与收款方要求不一致':'保留资金，稍后再处理';
}
function mandate(S){const s=S.spec;return [
 `先分好三个口袋：现金留够 ${R.money(s.reserve)}；单股最多 ${R.money(s.stockCap)}；至少投入 $5,000.00。`,
 '这张小票要买 30 股，每股最多 $100.50。便宜时至少买到 10 股；全超预算，就把钱揣回来。',
 '先看公司赚不赚钱，再看股价是每股收益的几倍。这次只选盈利、25 倍以内的，最多用 $1,000.00。',
 `买一笔看涨期权：每张对应 100 股，行权价 $100.00。每股票钱（权利金）${R.money(s.optionPremium)}，总票钱别超过 ${R.money(s.optionLimit)}。`,
 `前面可能会跌 ${Math.round(Math.abs(s.dip)*100)}%。选一笔杠杆仓位，途中最多损失保证金的 40%，别让清算提前请你下车。`,
 s.walletCase==='secret'?'有人举着「领奖」牌子，要你交出助记词。阿知眯起了眼：这门开不开？守好钱包，处理这条请求。':'转账页写网络 A，对方只收网络 B。币名一样，路没对上。先核对网络，再小额试转。',
 ][S.index];}
function evidence(S){
 const s=S.spec;
 if(S.awaiting&&S.result)return `<h3>${routeNames[S.index]} · 结算账本</h3><dl class="receipt-ledger">${S.result.details.map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl><p class="ledger-total"><span>结算后资金</span><strong>${R.money(S.result.after)}</strong></p>`;
 if(S.index===0)return `<h3>经纪小屋 · 资金袋</h3><div class="evidence-money">${R.money(S.cash)}</div><p>现金、宽基 ETF、单只股票</p><div class="coin-piles" aria-hidden="true"><span>● ● ●</span><span>● ●</span><span>●</span></div><small>比例是本关任务设定，不是投资建议。</small>`;
 if(S.index===1)return `<h3>交易柜台 · 可见卖盘</h3><table><thead><tr><th>卖价</th><th>可卖数量</th></tr></thead><tbody>${R.orderBook(s).map(r=>`<tr><td>${R.money(r.price)}</td><td>${r.qty} 股</td></tr>`).join('')}</tbody></table><small>最后成交价 $100.00，不代表下一笔成交价。</small>`;
 if(S.index===2)return `<h3>公司来信 · 模拟年报</h3>${R.companies(s).map(c=>`<div class="company-row"><strong>${c.name}</strong><span>股价 ${R.money(c.price)}</span><span>每股收益 ${R.money(c.eps)}</span></div>`).join('')}<small>静态市盈率 = 股价 ÷ 每股收益</small>`;
 if(S.index===3)return `<h3>期权工坊 · 合约票</h3><div class="contract-mark">Call</div><dl><div><dt>行权价</dt><dd>$100.00</dd></div><div><dt>每股权利金</dt><dd>${R.money(s.optionPremium)}</dd></div><div><dt>每张覆盖</dt><dd>100 股</dd></div><div><dt>盈亏平衡股价</dt><dd>${R.money(10000+s.optionPremium)}</dd></div></dl><small>到期现金结算，无费用；不模拟提前行权。</small>`;
 if(S.index===4)return `<h3>压力站 · 先看途中</h3><div class="stress-graphic" aria-label="价格压力路径，最低点为负 ${Math.abs(s.dip)*100}%"><svg viewBox="0 0 240 75" role="img"><title>示意：盘中回落，尾盘方向未知</title><path d="M5 10 60 23 125 65 180 45 235 45" fill="none" stroke="#ac3b38" stroke-width="3"/><path d="M180 45h55" fill="none" stroke="#7b704f" stroke-dasharray="4 4" stroke-width="3"/></svg></div><p>盘中压力：${(s.dip*100).toFixed(0)}%</p><p>尾盘方向：尚未揭晓</p><small>维持保证金为当前名义仓位的 5%。</small>`;
 return s.walletCase==='secret'?'<h3>数字金库 · 可疑请求</h3><div class="vault-mark">◇</div><p>「请提交助记词以验证领奖资格」</p><p class="evidence-warning">索取钱包秘密的外部页面</p><small>不会收集任何真实助记词。</small>':'<h3>数字金库 · 转账委托</h3><div class="network-pair"><span>页面：网络 A</span><b>≠</b><span>收款：网络 B</span></div><p>金额上限 $1,000.00</p><small>同一币名不代表同一网络。</small>';
}
function receiptInsight(S){
 const r=S.result;
 if(r.phase==='orders'){
  if(r.fill.filled)return `实际买入 ${r.fill.filled} 股，均价 ${R.money(Math.round(r.fill.average))}。${r.fill.remaining?'余下 '+r.fill.remaining+' 股已撤单。':'请求的 30 股均已成交。'}`;
  return S.spec.firstAsk>S.spec.limitBudget?'所有可见卖价都超出预算；没有成交，资金保留。':'价格合适时没有成交，本关的买入数量要求未完成。';
 }
 if(r.payoff&&r.payoff.cost)return `${r.payoff.cost>S.spec.optionLimit?'票钱花超了预算。':''}到期拿回 ${R.money(r.payoff.value)}，买票花了 ${R.money(r.payoff.cost)}；这一站合计 ${R.signed(r.delta)}。`;
 if(r.margin?.liquidated)return '提前被清算，仓位已经关掉了。后面就算回暖，也搭不上这班车。';
 const missed=r.checks.filter(c=>!c.met);
 return missed.length?'这次绊在这里：'+missed[0].label+'。':[
  '三个口袋都过关啦。赚亏记一笔，守没守住边界，另记一笔。', '',
  '盈利和 25 倍这两道门，你都过了。下一次会怎样，可没人能打包票。',
  '这笔仓位的权利金控制在本关风险预算内。',
  '仓位未触发清算，盘中权益损失也没有越过本关边界。',
  S.spec.walletCase==='secret'?'阿知松了口气：这次没把钱包控制权交给对方。':'先核对网络，再用小额试转验证到账；本关网络费为 $1.00。',
 ][S.index];
}
function resultMarkup(S){
 const r=S.result,met=r.checks.filter(c=>c.met).length,complete=r.points===r.maxPoints;
 return `<div class="ticket-top"><span>第 ${S.index+1} 站 · 委托回执</span><span>${r.points} / ${r.maxPoints} 分</span></div><div class="receipt-heading"><h2>${esc(receiptTitle(S))}</h2><span class="receipt-seal ${complete?'complete':'review'}" aria-label="${complete?'委托达成':'需要复盘'}"><svg viewBox="0 0 28 28" aria-hidden="true"><circle cx="14" cy="14" r="11"/><path d="${complete?'m8 14 4 4 8-9':'M14 7v9m0 3v2'}"/></svg></span></div><div class="settlement"><span>本关资金变动</span><strong class="${r.delta<0?'negative':r.delta>0?'positive':''}">${R.signed(r.delta)}</strong></div><p class="receipt-insight">${esc(receiptInsight(S))}</p><p class="check-overview"><span aria-hidden="true">${complete?'✓':'◇'}</span>完成 ${met} / ${r.checks.length} 项委托条件</p><details class="replay-details"><summary>刚才这一步，为什么？</summary><ul class="checks">${r.checks.map(c=>`<li class="${c.met?'met':'missed'}"><span aria-hidden="true">${c.met?'✓':'−'}</span>${esc(c.label)}</li>`).join('')}</ul><p>${esc(r.explanation)}</p><dl>${r.details.map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></details><button class="start-button" data-ga-action="continue" data-ga-preview="继续不会改变已结算的资金">${S.index===5?'查看本局结算':'盖个章，下一站！'} <span aria-hidden="true">→</span></button>`;
}
function nextPractice(S){
 const missed=S.records.filter(r=>r.points<r.maxPoints).sort((a,b)=>(b.maxPoints-b.points)-(a.maxPoints-a.points));
 if(!missed.length)return '六站都按委托完成了。换个行情情景，比较相同选择的收益变化。';
 const r=missed[0],index=R.phases.indexOf(r.phase);
 return '下一趟，先去「'+routeNames[index]+'」补一脚：'+r.checks.find(c=>!c.met).label+'。';
}
function endingMarkup(S){const won=S.outcome==='won';return `<div class="ticket-top"><span>交易街 · 本局结算</span><span>${won?'委托达成':'再试一种策略'}</span></div><h2>${won?(S.score===100?'六站逛完，任务单盖满啦！':'六站逛完，这趟过关啦！'):'这趟踩的坑，下趟绕过去。'}</h2><div class="ending-summary"><div><span>委托得分</span><strong>${S.score}<small> / 100</small></strong></div><div><span>结束资金</span><strong>${R.money(S.cash)}</strong></div></div><p class="ending-note" data-ga-cause="${won?'mandates-kept':'risk-boundaries'}">${won?'达成至少 70 分的目标。':'目标为至少 70 分。'}资金较开局 ${R.signed(S.cash-1000000)}。收益与风险纪律分别评价。</p><p class="practice-note">${esc(nextPractice(S))}</p><details class="full-recap"><summary>翻开这趟的小账本</summary><div class="run-recap">${S.records.map((r,i)=>`<details><summary><span>${routeNames[i]}</span><span>${r.points}/${r.maxPoints} · ${R.signed(r.delta)}</span></summary><p>${esc(r.label)}。${esc(r.explanation)}</p></details>`).join('')}</div></details><div class="ending-actions"><button class="start-button" id="retry-same">重玩此情景 ↻</button><button class="secondary-button" id="retry-new">换个情景 →</button></div>`;}
function render(force=false){
 if(!K?.S)return;
 const S=K.S,ready=document.documentElement.dataset.gaState==='ready';
 const key=JSON.stringify([S.turn,S.seed,S.index,S.awaiting,S.outcome,S.cash,S.score,ready]);
 if(!force&&key===lastRendered)return;lastRendered=key;
 $('capital').textContent=R.money(S.cash);$('score').textContent=S.score+' / 100';
 $('scenario-label').textContent='本局情景 '+S.seed+' · 中文';
 $('route').innerHTML=routeNames.map((name,i)=>{const done=!!S.outcome||i<S.index||(i===S.index&&S.awaiting);return `<span class="route-step ${done?'done':i===S.index?'active':''}" ${!done&&i===S.index?'aria-current="step"':''}>${done?'✓ ':''}${name}</span>`;}).join('');
 $('note').querySelector('strong').textContent=hints[S.index];
 if(character)$('guide-speech').textContent=guideLine(S,ready);
 $('evidence').hidden=ready||!!S.outcome;
 $('evidence').innerHTML=evidence(S);
 $('commission').hidden=ready;
 $('note').hidden=!ready;
 $('game').dataset.phase=R.phases[S.index];
 $('game').dataset.result=S.outcome||((S.awaiting&&S.result.points===S.result.maxPoints)?'good':S.awaiting?'mixed':'');
 placeMarker(S);
 $('guide').dataset.mood=ready?'welcome':S.outcome||(!S.awaiting?'listening':S.result.points===S.result.maxPoints?'cheer':'think');
 $('guide').classList.toggle('celebrate',S.awaiting&&S.result?.points===S.result?.maxPoints);
 // Preserve the kernel-owned history subtree across every receipt, reset and flow event.
 recentRuns.remove();recentRuns.hidden=true;
 if(ready)return;
 if(S.outcome){$('commission').innerHTML=endingMarkup(S);recentRuns.hidden=false;$('commission').append(recentRuns);}
 else if(S.awaiting)$('commission').innerHTML=resultMarkup(S);
 else $('commission').innerHTML=`<div class="ticket-top"><span>第 ${S.index+1} 站 / 六站旅程</span><span>本关 ${R.weights[S.index]} 分</span></div><h2>${titles[S.index]}</h2><p class="mandate">${mandate(S)}</p><div class="action-tickets">${K.api.legalActions().map((a,i)=>`<button class="action-ticket" data-ga-world-object data-ga-action="${a.id}" data-ga-preview="${esc(actionDescription(S,a))}" data-ga-impact="${a.id==='call-5'||a.id==='wallet-share'||a.id==='wallet-send'||a.id==='allocate-concentrated'?'high':'medium'}"><span class="action-symbol" aria-hidden="true">${i===0?symbols[S.index]:i===1?'↗':'○'}</span><span><strong>${esc(a.label)}</strong><small>${esc(actionDescription(S,a))}</small></span><span class="ticket-arrow" aria-hidden="true">→</span></button>`).join('')}</div>`;
}
function placeMarker(S){
 if(innerWidth<=600)return; // The portrait composition has its own fixed cue.
 const stock=S.index===1||S.index===2;
 const label=document.querySelector(stock?'.label-stocks':'.label-broker');
 const world=$('world').getBoundingClientRect();
 const anchor=(S.index===5?$('evidence'):label).getBoundingClientRect();
 $('marker').style.left=(S.index===5?anchor.left-world.left-44:anchor.right-world.left+8)+'px';
 $('marker').style.top=(S.index===5?anchor.top-world.top+16:anchor.top-world.top-4)+'px';
}
addEventListener('resize',()=>{if(K?.S)placeMarker(K.S);});
function focusNextAction(){
 const target=$('commission').querySelector('[data-ga-action], #retry-same');
 if(target&&!$('commission').hidden)target.focus({preventScroll:true});
}
function resetEpisode(seed){
 chosenSeed=seed;const url=new URL(location.href);url.searchParams.set('seed',String(seed));history.replaceState(null,'',url);
 $('next-seed').value=String(seed);K.api.reset(seed);render(true);
}
function ceremony(action){const S=K.S;if(action.id==='continue'){$('ceremony').classList.remove('pop');$('ceremony').textContent='';return;}if(!S.result)return;
 const c=$('ceremony');c.textContent=R.signed(S.result.delta)+' · 委托 +'+S.result.points+' 分';
 c.dataset.good=String(S.result.points===S.result.maxPoints);c.classList.remove('pop');void c.offsetWidth;c.classList.add('pop');
}
try{
 const response=await fetch('../ga.json');if(!response.ok)throw new Error('游戏清单加载失败');
 const manifest=await response.json();
 const voice=await fetch('i18n/character.zh-CN.json');if(!voice.ok)throw new Error('阿知的对白没送到');character=await voice.json();
 runtime=createRuntime(manifest,{id:manifest.id,version:manifest.version},(def,reset)=>{K=window.GAKernel(def,reset);return K;},R);
 K.on((event,action)=>{render(true);if(event==='step')ceremony(action);});
 runtime.reset({seed:chosenSeed});
 window.__GA__=runtime.api;window.__GA__.env=runtime;
 document.querySelector('[data-ga-ui=start]').textContent='走，逛交易街！ →';
 window.__KACHI__={runtime,rules:R};
 $('next-seed').value=String(chosenSeed);
 addEventListener('ga:run-state',()=>{const paused=document.documentElement.dataset.gaState==='paused';$('game').classList.toggle('paused',paused);render();if(document.documentElement.dataset.gaState==='playing')focusNextAction();});
 document.addEventListener('click',(event)=>{
  const action=event.target.closest('[data-ga-action]');
  if(action&&document.documentElement.dataset.gaState!=='paused'&&!$('sources').open){if(K.api.step(action.dataset.gaAction)){focusNextAction();}return;}
  if(event.target.closest('#retry-same'))resetEpisode(K.S.seed);
  if(event.target.closest('#retry-new'))resetEpisode((K.S.seed+1)>>>0||1);
 });
 $('use-seed').addEventListener('click',()=>{const n=Number($('next-seed').value);if(Number.isInteger(n)&&n>0&&n<=4294967295)resetEpisode(n);else $('next-seed').reportValidity();});
 $('source-open').addEventListener('click',()=>{if(document.documentElement.dataset.gaState==='playing')$('pause').click();$('sources').showModal();});
 $('source-close').addEventListener('click',()=>$('sources').close());
 $('sources').addEventListener('click',event=>{if(event.target===$('sources'))$('sources').close();});
 $('owl').addEventListener('error',()=>$('guide').hidden=true);
 render(true);
 // Native animation frames keep the kernel's pause/ready clock and end detection alive.
 function frame(){requestAnimationFrame(frame);}requestAnimationFrame(frame);
}catch(error){$('boot-error').hidden=false;$('boot-error').textContent='游戏未能加载：'+error.message+'。请刷新页面重试。';console.error(error);}
