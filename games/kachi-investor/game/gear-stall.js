// Night market only. Each gentler dip band lets one more gear through.
// Vary the load within that gear so a lighter car can't take the order.
export function gearChallenge(seed) {
  const n = seed - 1;
  const band = n % 3;
  const margin = (2 + n % 5) * 10000;
  const minimum = margin * (2 + band) - (1 + Math.floor(n / 9) % 3) * 5000;
  const dip = [30, 22, 16][band] + Math.floor(n / 3) % 3;
  return { margin, minimum, dip };
}

export function gearTrial({ margin, minimum, dip }, level, rules) {
  // Both quotes are relative to the start. A stopped car never sees the rebound.
  const walk = rules.marginPath(margin, level, [-dip / 100, 0]);
  const low = walk.path[1];
  const { money } = rules;
  const missing = minimum - walk.notional;
  const ok = !walk.liquidated && missing <= 0;
  const result = walk.liquidated ? '低谷清算，小车停啦！'
    : missing > 0 ? '能到站，仓位还差 ' + money(missing)
      : '满载到站！比清算线高 ' + money(low.equity - low.required);
  const hint = walk.liquidated ? '降挡试试，让低谷权益高过清算线。'
    : missing > 0 ? '加一挡，看看仓位够不够。' : '';
  const receipt = ok ? `${level} 倍挡 · 仓位 ${money(walk.notional)}。跌 ${dip}% 后，权益 ${money(low.equity)}，清算线 ${money(low.required)}，还多 ${money(low.equity - low.required)}！` : '';
  return { walk, low, ok, result, hint, receipt };
}

const pitch = 126;
const x = t => 36 + t * pitch;
const y = t => t === 1 ? 90 : 48;

// The two cubic spans have linear x, so the derivative gives wheel angle
// without sampling SVG geometry or interpolating any market amounts.
function pose(t) {
  const i = Math.min(1, Math.floor(t));
  const u = t - i;
  const rise = y(i + 1) - y(i);
  const top = y(i) + rise * u * u * (3 - 2 * u);
  const tilt = Math.atan2(6 * rise * u * (1 - u), pitch) * 180 / Math.PI;
  return `translate(${x(t)} ${top}) rotate(${tilt})`;
}

function fairground() {
  const rail = 'M-6 48H36' + [0, 1].map(i =>
    `C${x(i + 1/3)} ${y(i)} ${x(i + 2/3)} ${y(i+1)} ${x(i+1)} ${y(i+1)}`
  ).join('') + 'H330';
  const stands = Array.from({length: 9}, (_, i) => {
    const top = 74 + (i * 19 % 14);
    const awning = ['#be5340', '#296e6f', '#b76534'][i % 3];
    return `<g transform="translate(${i*38-8} ${top})">
      <path fill="#703f33" d="M1 0h36v37H1z"/><path fill="#ffcb67" d="M4 4h30v12H4Z"/>
      <path fill="${awning}" stroke="#3d4244" d="M-1 2l7-11h26l7 11q-3 6-8 1-4 5-8 0-4 5-8 0-4 5-8 0-4 5-8 0Z"/>
      <path fill="#ffe2a0" d="M8 2l4-10h5L15 2ZM23 2 21-8h5l4 10Z"/></g>`;
  }).join('');
  return `<svg viewBox="0 0 324 108" aria-hidden="true" stroke-linecap="round" stroke-linejoin="round">
    <path fill="#16435b" d="M0 0h324v108H0Z"/>
    <circle cx="157" cy="34" r="28" fill="#fff3af" opacity=".11"/>
    <circle cx="157" cy="34" r="21" fill="#ffdf87"/>
    <path fill="#5a8896" d="M0 34q27-28 66 7 12-15 39 4 20-8 38 10 32-22 58-6 20-20 51-10 15-19 34-9 17-13 38-8v86H0Z"/>
    <path fill="#2a6369" d="M0 53Q45 35 80 54T164 59T233 53T324 60V108H0Z"/>
    <path fill="#ffefad" d="M91 19l2 6 5 2-5 2-2 6-2-6-5-2 5-2ZM207 11l2 6 6 2-6 2-2 6-2-6-6-2 6-2Z"/>
    <path fill="none" stroke="#ffd579" stroke-dasharray="1 12" stroke-width="3" d="M-6 3Q57 19 126 4M221 3Q287 20 330 4"/>
    ${stands}
    <g fill="none" stroke="#173e42" stroke-width="3">
      <path d="M26 49l-4 61m23-61 4 61M26 56l21 25-25 24m23-49L24 81l25 24M276 49l-4 61m23-61 4 61M276 56l21 25-25 24m23-49-21 25 25 24"/>
      <path d="${rail}" stroke-width="10"/><path d="${rail}" stroke="#e39141" stroke-width="6"/>
      <path d="${rail}" stroke="#74422b" stroke-dasharray="1 8"/>
      <path d="${rail}" stroke="#ffeaa1" stroke-width="2" transform="translate(0 -3)"/>
    </g>
    <g class="gear-cart" stroke="#1c3037" stroke-width="1.7">
      <path fill="#d38c48" d="M-11-22q-6-20 12-19 13 0 11 19Z"/>
      <path fill="#ffe7ad" d="M-9-22q-4-16 10-11 12-5 9 11Z"/>
      <path fill="#2a9987" d="M1-31q3-7 13-8-1 7-13 8-14 0-15-9 9 3 15 9Z"/>
      <path stroke="#ffd055" stroke-width="3" d="M-5-39h3m5 0h3"/>
      <path stroke-width="3.4" d="M-3-29v1m9-1v1"/>
      <path fill="#ffb030" stroke-width="1" d="M-1-27l2-2 3 2-3 3Z"/>
      <path fill="#ec533e" d="M-20-23H9l11 6-3 8h-32Z"/>
      <path d="M-18-21H9l7 4M-8-17l6 2 8-2" fill="none" stroke="#ffe59b" stroke-width="2.5"/>
      <circle cx="-10" cy="-8" r="4" fill="#ffcf69"/><circle cx="11" cy="-8" r="4" fill="#ffcf69"/>
      <path class="gear-halt" d="M23-5v-25" stroke-width="3"/>
      <g class="gear-halt"><circle cx="23" cy="-33" r="9" fill="#ce342a"/><path d="M18-33h10" stroke="white" stroke-width="3"/></g>
    </g></svg>`;
}

export function gearStall(host, seed, report) {
  const rules = window.GAME_RULES;
  const { money } = rules;
  const challenge = gearChallenge(seed);
  const { margin, minimum, dip } = challenge;
  host.classList.add('gear-stall');
  host.innerHTML = `
    <p class="gear-order">保证金 ${money(margin)}，仓位至少 <b>${money(minimum)}</b>。<br>跌 <b>${dip}%</b> 时，权益要高过清算线。</p>
    ${fairground()}
    <dl><div><dt>起始仓位</dt><dd></dd></div><div><dt>低谷权益</dt><dd></dd></div><div><dt>清算线</dt><dd></dd></div></dl>
    <div class="gear-lever">
      <button type="button" data-gear-step="-1" aria-label="降一挡">−</button>
      <b aria-hidden="true"></b>
      <input type="range" min="1" max="6" step="1" value="1" aria-label="杠杆倍数">
      <button type="button" data-gear-step="1" aria-label="升一挡">＋</button>
    </div>
    <div class="gear-result" role="status"></div>`;
  const slider = host.querySelector('input');
  const buttons = host.querySelectorAll('button');
  const car = host.querySelector('.gear-cart');
  const amounts = host.querySelectorAll('dd');
  const result = host.querySelector('.gear-result');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let frame;
  function ride(walk, ready) {
    cancelAnimationFrame(frame);
    const end = ready ? walk.path.length - 1 : 0;
    const start = performance.now();
    // Wall time keeps the fair running while the main game is paused.
    function advance() {
      const instant = reduce.matches || document.documentElement.dataset.fast === '1';
      const u = instant || !end ? 1 : Math.min(1, (performance.now() - start) / (450 * end));
      const t = end * (1 - Math.cos(Math.PI * u)) / 2;
      car.setAttribute('transform', pose(t));
      car.classList.toggle('halted', walk.liquidated && u === 1);
      if (u < 1) frame = requestAnimationFrame(advance);
    }
    advance();
  }
  function tune(ready) {
    const level = slider.valueAsNumber;
    const trial = gearTrial(challenge, level, rules);
    const { walk, low, ok, hint, receipt } = trial;
    const label = level + ' 倍';
    slider.setAttribute('aria-valuetext', label);
    host.querySelector('.gear-lever b').textContent = label;
    buttons[0].disabled = level === 1;
    buttons[1].disabled = level === 6;
    amounts[0].textContent = money(walk.notional);
    amounts[1].textContent = money(low.equity);
    amounts[2].textContent = money(low.required);
    host.dataset.gearState = walk.liquidated ? 'halt' : ok ? 'pass' : 'short';
    result.textContent = !ready ? '阿知上车啦！调挡试跑一圈。' : trial.result;
    ride(walk, ready);
    const tip = !ready ? '拖动滑杆或按 ＋，试试不同挡位。'
      : ok ? '载够了，也过了低谷！交单吧。'
        : walk.liquidated ? '挡位太高了，往左调一调。' : '还装得下，往右调一调。';
    report({ ready, ok, hint, tip, receipt });
  }
  for (const button of buttons) button.addEventListener('click', () => {
    slider.valueAsNumber += Number(button.dataset.gearStep);
    tune(true);
  });
  slider.addEventListener('input', () => tune(true));
  tune(false);
  return () => cancelAnimationFrame(frame);
}
