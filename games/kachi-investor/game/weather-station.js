import { pin } from './atlas.js';
import { nextPractice, practiceDesk, sampleReport, weatherReport } from './market-weather.js';

const percent = n => (n * 100).toFixed(2).replace(/\.00$/, '') + '%';
const icons = {
  rise: '<circle cx="22" cy="22" r="12" fill="#ffbc3f"/><circle cx="19" cy="19" r="6" fill="#ffe987" stroke="none"/><path d="M22 1v5M22 38v5M1 22h5M38 22h5M7 7l4 4m22 22 4 4M7 37l4-4m22-22 4-4"/>',
  fall: '<path fill="#87a3cc" d="M9 28a8 8 0 0 1-2-16 12 12 0 0 1 23-2 9 9 0 0 1 3 18Z"/><path fill="#ffca38" d="m22 19-8 12h7l-3 12 14-17h-8l5-7Z"/><path d="m9 33-3 5m31-5-3 5"/>',
  swing: '<path fill="#92ddce" d="M4 13h20c-1-8 9-10 11-3 1 4-1 8-7 8H4m-1 5h32c10 0 8 14-1 11l-2-4H3m3 5h14c10 0 2 12-3 6l1-2H6"/>',
};
const symbol = id => `<svg class="forecast-icon" aria-hidden="true" viewBox="0 0 44 44" fill="none"
  stroke="#50301e" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${icons[id]}</svg>`;
const weatherSign = `<svg class="weather-badge" viewBox="0 0 60 48" aria-hidden="true" stroke="#543321"
  stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
  <circle fill="#ffb933" cx="21" cy="19" r="13"/><path d="M21 1v4M4 19h4m27 0h5M8 6l3 3m20 0 3-3" fill="none"/>
  <circle cx="18" cy="15" r="5" fill="#ffeb98" stroke="none"/>
  <path fill="#fffaea" d="M20 36a9 9 0 1 1 4-17 12 12 0 0 1 23 3 7 7 0 0 1 1 14Z"/>
  <path d="M12 32h37q5 0 5-4" stroke="#addee7" stroke-width="4" fill="none"/>
  <path d="M20 36h28" fill="none"/><path d="m33 24-8 13h6l-4 10 15-16h-8l5-7Z" fill="#ffbd29"/>
</svg>`;

export function weatherButton() {
  return `<button type="button" class="weather-open" data-weather="original" aria-haspopup="dialog">${weatherSign}<span>三种行情</span></button>`;
}

function chart(report, mode, station, selected, money) {
  const cash = mode === 'cash';
  const values = report.paths.flatMap(path => path.points.map(p => p[mode]));
  const max = cash ? Math.max(...values) : 0;
  const min = cash ? Math.min(report.floor,...values) : Math.max(...values);
  const x = i => 26 + i * 60;
  const y = v => 14 + 119 * (max - v) / (max - min || 1);
  const guides = cash ? [[report.start,'起点'],[report.floor,'风险线']] : [[0,'高点'],[min,'最大回撤']];
  const paths = report.paths.map(({points, pattern, cause},i) => {
    const current = selected === i;
    const line = points.map((point,j) => [x(j),y(point[mode])].join(',')).join(' ');
    return `<g class="weather-path" data-line="${pattern.id}" data-current="${current}">
      <polyline points="${line}" fill="none"/>
      ${points.map((point,j) => {
        const cx = x(j), cy = y(point[mode]);
        if (j === points.length - 1 && cause === 'loss-limit') {
          return `<path class="weather-stop" d="M${cx-6} ${cy-6}l12 12m0-12-12 12"/>`;
        }
        return `<circle cx="${cx}" cy="${cy}" r="${j === station ? 6 : 3.2}"/>`;
      }).join('')}
    </g>`;
  });
  const chosen = paths.splice(selected,1)[0];
  return `<svg viewBox="0 0 412 148" class="weather-plot" role="img" aria-label="${cash?'三条站后余额曲线':'三条站后回撤曲线'}，选站查看明细">
    ${Array.from({length:7},(_,i)=>`<line x1="${x(i)}" y1="6" x2="${x(i)}" y2="142" stroke="#fff" opacity=".15"/>`).join('')}
    <rect x="${x(station)-15}" y="3" width="30" height="142" rx="8" fill="#fff" opacity=".12"/>
    ${guides.map(([v],i)=>`<path d="M7 ${y(v)}H405" fill="none" stroke="${i?'#ff9580':'#ffeec9'}" stroke-dasharray="6 6" opacity=".7"/>`).join('')}
    ${paths.join('')}${chosen}
  </svg>
  <div class="weather-axis">${guides.map(([value,label])=>`<span>${label} ${cash?money(value):percent(value)}</span>`).join('')}</div>`;
}

const color = n => n > 0 ? 'up' : n < 0 ? 'down' : '';

export function mountWeather({dialog, rules, kernel, route, signs, stops, levels, read}) {
  const body = dialog.querySelector('#weather-body');
  const head = dialog.querySelector('#weather-title');
  const close = dialog.querySelector('#weather-close');
  const {money, signed} = rules;
  const names = ['示范票','本局选票','独立试跑'];
  let home, report, kind, mode, station, selected, desk, training, trigger;

  function focusHead() {
    head.focus({preventScroll:true});
    dialog.scrollTop = 0;
    body.scrollTop = 0;
  }

  function draw() {
    const path = report.paths[selected];
    const slider = body.querySelector('.weather-scrub');
    slider.value = String(station);
    slider.setAttribute('aria-valuetext', station ? '第 '+station+' 站 · '+route[station-1] : '出发');
    body.querySelector('.weather-graph').innerHTML = chart(report, mode, station, selected, money);
    for (const el of body.querySelectorAll('[data-mode]')) el.setAttribute('aria-pressed', String(mode === el.dataset.mode));
    for (const el of body.querySelectorAll('[data-at]')) el.setAttribute('aria-pressed',String(station === Number(el.dataset.at)));
    for (const el of body.querySelectorAll('[data-sky]')) {
      el.setAttribute('aria-pressed',String(selected === Number(el.dataset.sky)));
    }
    const rows = report.paths.map((line,i) => {
      const point = line.points[station];
      return `<div class="weather-readout" data-highlight="${i===selected}">
        <b>${line.pattern.title}</b>${point
          ? `<span class="${color(point.delta)}">${signed(point.delta)}</span><span>${money(point.cash)}</span><span>${percent(point.drawdown)}</span>`
          : `<span class="weather-over">第 ${line.settlements.length} 站跌破风险线，未到本站</span>`}</div>`;
    }).join('');
    const point = path.points[station];
    const item = path.settlements[station-1];
    const stop = stops[station-1];
    const reason = !station ? '从相同的虚拟资金出发，三条路线使用相同的票。'
      : !item ? `跌破风险线后停止结算，后面的票不再执行。`
      : (stop.breakdown(item,path.spec) || stop.reason(item,path.spec));
    const loud = path.worst ? `最大回撤 ${percent(path.points[path.worst].drawdown)}，出现在第 ${path.worst} 站` : '站后没有回撤';
    const peak = point && station ? (point.loss ? `最高余额 ${money(point.peak)}，已回落 ${money(point.loss)}。` : '本站余额仍在高点。') : '';
    body.querySelector('.weather-details').innerHTML = `
      <h3>${station?`第 ${station} 站 · ${route[station-1]}`:'出发'} <small>${station?(item?.label ?? '原票 · '+report.labels[station-1]):'三条路线'}</small></h3>
      <div class="weather-table">
        <div class="weather-readout"><b>行情</b><b>本站</b><b>余额</b><b>回撤</b></div>${rows}
      </div>
      <p class="weather-explain"><b>${path.pattern.title} · </b>${reason}</p>
      <p class="weather-peak">${peak}${loud}。${path.cause==='loss-limit'?`第 ${path.settlements.length} 站跌破风险线。`:''}</p>`;
  }

  function showReport(data, origin) {
    report = data;
    kind = origin;
    mode = 'cash';
    station = data.widest.index || data.labels.length;
    selected = 1;
    const {index,gap} = data.widest;
    head.textContent = '行情气象站';
    const first = `${names[kind]} · ${levels[data.tier]} · ${data.labels.length} 张票`;
    const summary = index ? `${route[index-1]}，单站最多差 ${money(gap)}` : '这组票在三种行情下的变动都一样';
    const compare = data.paths.map(({pattern, cash, cause, settlements},i) => `<button type="button" data-sky="${i}" data-kind="${pattern.id}" aria-pressed="false">
      <span>${symbol(pattern.id)}${pattern.title}</span>
      <strong>${money(cash)}</strong>
      <small>${cause==='loss-limit'?`第 ${settlements.length} 站止步`:'共 '+settlements.length+' 站'}</small>
    </button>`).join('');
    body.innerHTML = `
      <section class="weather-report">
       <div class="weather-pane">
        <div class="weather-slogan"><small>${first}</small><h3>${summary}</h3></div>
        <div class="weather-skies" role="group" aria-label="选择一种行情看原因">${compare}</div>
        <div class="weather-chart">
          <div class="weather-tools"><strong>沿曲线滑动</strong><div role="group" aria-label="切换曲线">
            <button type="button" data-mode="cash">余额</button><button type="button" data-mode="drawdown">回撤</button>
          </div></div>
          <div class="weather-track">
           <div class="weather-graph"></div>
           <input class="weather-scrub" type="range" min="0" max="${data.labels.length}" step="1" value="${station}"
             style="--track:${data.labels.length/6}" aria-label="滑动查看各站账单" />
          </div>
          <div class="weather-stations" role="group" aria-label="查看站后余额与回撤">
          ${['出发',...signs].map((name,i)=>`<button type="button" data-at="${i}" aria-label="${i?route[i-1]:'出发'}" ${i>data.labels.length?'disabled':''}>${name}</button>`).join('')}
          </div>
        </div>
       </div>
       <div class="weather-notes">
        <div aria-live="polite" aria-atomic="true" class="weather-details"></div>
        <p class="weather-caption">回撤按每站结束时的余额和此前最高余额计算。换行情不换票，保证金按当时余额重算。${data.labels.length<6?'原路只走了 '+data.labels.length+' 站，剩下的票不补选。':''}</p>
        <p class="weather-origin">${kind===0?'示范票 · 同样选了 5 倍，哪条路会被清算？':names[kind]+' · '+data.stamps+' 枚章 · '+data.score+' 分 · '+money(data.cash)}</p>
       </div>
      </section>
      <div class="weather-actions">
        ${kind===2?'<button type="button" data-home>看原票</button>':''}
        <button type="button" class="go" data-practice>换新行情，独立试跑 →</button>
      </div>`;
    draw();
    focusHead();
  }

  function open(button) {
    const {tier, seed, actions} = read();
    const preview = button.dataset.weather === 'sample';
    const options = {rules,kernel,tier,seed:preview ? (seed===1042?1041:1042) : seed};
    const data = preview ? sampleReport(options) : weatherReport(options, actions);
    if (!data) return;
    trigger = button;
    home = {data, origin:preview?0:1, seed};
    training = options;
    dialog.showModal();
    showReport(data,home.origin);
  }

  function offer() {
    const task = desk.offer();
    const {cash, index, tickets, spec} = task;
    const stop = stops[index];
    const clues = index ? stop.facts(spec,cash) : '<p>宽基是一篮子股票，单股只买一家，现金留作备用。</p>';
    head.textContent = '独立试跑';
    body.innerHTML = `<section class="weather-try">
      <div class="weather-run"><small>${levels[training.tier.id]} · 第 ${index+1} 站 / 6</small>
        <strong>余额 ${money(cash)}</strong><span>风险线 ${money(task.floor)}</span></div>
      <div class="weather-task">
        <h3>${pin(index)}${stop.title}</h3>
        <p>${stop.ask(spec)}</p>
        <div class="evidence">${clues}</div>
      </div>
      <div class="weather-tickets">
        ${tickets.map(t=>`<button type="button" data-pick="${t.id}" data-index="${index}">
          <strong>${t.label}</strong><small>${stop.note(t,cash,spec)}</small>
        </button>`).join('')}
      </div>
      <p class="weather-caption">每站选一次。最后揭晓三种行情的对照，试跑不计入成绩或每日委托。</p>
    </section>`;
    focusHead();
  }

  function settle(index,id) {
    const receipt = desk.take(index,id);
    if (!receipt) return;
    const {result, cash, peak, reveal, stamps, score, report:finished} = receipt;
    const detail = stops[index].reason(result,reveal);
    const stamp = result.points===result.maxPoints;
    head.textContent = finished?'试跑到站':'试跑回执';
    body.innerHTML = `<section class="weather-receipt">
      <div class="weather-seal" data-stamped="${stamp}">${stamp?'盖章':'未盖章'}</div>
      <small>第 ${index+1} 站 · ${route[index]}</small>
      <h3>${result.label}</h3>
      <strong class="${color(result.delta)}">${signed(result.delta)}</strong>
      <p>${detail}</p>
      <div class="weather-results"><span>站后余额<b>${money(cash)}</b></span><span>回撤<b>${percent((peak-cash)/peak)}</b></span><span>印章<b>${stamps} / 6</b></span></div>
      ${finished?`<p>${cash<finished.floor?'跌破风险线，到这里收摊。':'抵达终点。'}试跑 ${score} 分，不改原成绩。</p>`:''}
      <button type="button" class="go" data-advance>${finished?'对照三种行情':'下一站 · '+signs[index+1]} →</button>
    </section>`;
    body.querySelector('[data-advance]').addEventListener('click',()=>finished?showReport(finished,2):offer(),{once:true});
    focusHead();
  }

  document.addEventListener('click', event => {
    const button = event.target.closest('button[data-weather]');
    if (button && !document.querySelector('dialog[open]')) open(button);
  });
  body.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || !body.contains(button) || button.disabled) return;
    const d = button.dataset;
    if (d.practice !== undefined) {
      const seed = nextPractice(training, [home.seed, home.data.seed]);
      if (!seed) return;
      training = {...training, seed};
      desk = practiceDesk(training);
      offer();
    } else if (d.pick) settle(Number(d.index), d.pick);
    else if (d.home !== undefined) showReport(home.data,home.origin);
    else {
      if (d.mode) mode = d.mode;
      else if (d.at) station = Number(d.at);
      else if (d.sky) selected = Number(d.sky);
      else return;
      draw();
    }
  });
  body.addEventListener('input',event=>{
    if (!event.target.matches('.weather-scrub')) return;
    station = event.target.valueAsNumber;
    draw();
  });
  body.addEventListener('keydown', event=>{
    if (!['ArrowRight','ArrowLeft','Home','End'].includes(event.key)) return;
    const group = event.target.closest('[role="group"]');
    if (!group) return;
    const buttons = [...group.querySelectorAll('button:enabled')];
    const at = buttons.indexOf(event.target);
    if (at < 0) return;
    event.preventDefault();
    const i = event.key==='Home'?0:event.key==='End'?buttons.length-1:
      (at+(event.key==='ArrowRight'?1:-1)+buttons.length)%buttons.length;
    buttons[i].focus();
    buttons[i].click();
  });
  close.addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>{
    if (dialog.open) return;
    desk = home = training = report = null;
    body.replaceChildren();
    trigger?.focus({preventScroll:true});
    if (location.hash === '#weather') {
      const url = new URL(location.href);
      url.hash = '';
      history.replaceState(history.state,'',url);
    }
  });
  const launch = document.getElementById('weather-sample');
  launch.insertAdjacentHTML('afterbegin',weatherSign);
}
