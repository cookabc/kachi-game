// The rail follows the underlying price, measured from the opening quote.
// Inspect only the completed station. A liquidated car has no later quotes.
const x0 = 43, pitch = 111, gap = 54;
const x = i => x0 + i * pitch;
const y = change => 66 - change * 240;
const ink = '#173e42';
const colors = ['#0d6865', '#ad4134'];
const percent = change => (change > 0 ? '+' : '') + Math.round(change * 100) + '%';

export function rideData(results) {
  const cars = results.filter(r => r.walk).map(({ walk }) => ({
    leverage: walk.notional / walk.margin,
    path: walk.path,
    stopped: walk.liquidated,
  })).sort((a, b) => a.leverage - b.leverage);
  // The lower leverage path currently always reaches the close.
  const course = cars[0].path.map(p => p.change);
  return { cars, course };
}

// Smooth at each measured quote. Both tracks use the same curve for the
// illustration and the derivative for the angle of the wheels.
function point(course, t) {
  const i = Math.min(Math.floor(t), course.length - 2);
  const u = t - i;
  const rise = y(course[i + 1]) - y(course[i]);
  return [x(t), y(course[i]) + rise * u * u * (3 - 2 * u),
    Math.atan2(6 * rise * u * (1 - u), pitch) * 180 / Math.PI];
}

function scenery() {
  const homes = Array.from({ length: 18 }, (_, i) => {
    const h = 72 + (i * 29 % 40);
    const wall = ['#fedb98', '#fff3ca', '#e6bc7b'][i % 3];
    return `<g transform="translate(${25*i-14} ${h})" stroke="#957c54" stroke-width=".9">
      <path fill="${wall}" d="M0 0h27v52H0z"/><path fill="${i%2 ? '#d7754a' : '#408185'}" d="M-2 0l8-14h14L29 0z"/>
      <path stroke-width="3" stroke="#716546" stroke-dasharray="4 5" d="M3 7h22M3 16h22"/></g>`;
  }).join('');
  return `<defs><linearGradient id="bay-sky" x2="0" y2="1">
    <stop stop-color="#8fd3d1"/><stop offset=".55" stop-color="#ffedbd"/><stop offset="1" stop-color="#faad55"/>
    </linearGradient></defs>
    <path d="M0 0h420v178H0z" fill="url(#bay-sky)"/>
    <circle fill="#fff3ad" cx="292" cy="42" r="30"/><circle fill="#ffdb68" cx="292" cy="42" r="25"/>
    <path fill="#fff9e7" d="M75 30q4-10 14-8 6-20 28-12 7 3 8 9 15-2 21 11ZM226 48q3-7 12-7 6-18 24-10 6 2 7 9 16-3 17 8Z"/>
    <path fill="#5d9b9a" d="M0 80l33-30 13 12 30-17 17 19 22-11 38 22 41-35 29 25 26-10 24 12 62-38 17 20 36-26 32 33v96H0Z"/>
    <path fill="#eaf4d8" d="m165 65 29-25 19 16-16-6-8 5-3-3ZM366 39l22-16 19 19-20-10-5 6-4-4Z"/>
    <path fill="none" stroke="#306568" stroke-width="1.8" d="M207 20q6-1 9 4 1-5 8-6m7 9q4-2 7 2 1-3 6-4"/>
    ${homes}
    <path d="M0 131Q48 96 86 122T177 123T286 125T420 98V178H0Z" fill="#638d65"/>
    <path d="M0 156Q39 119 89 139T199 141T294 150T420 122V178H0Z" fill="#2b6868"/>`;
}

function track(course, lane) {
  const d = 'M-10 ' + y(course[0]) + 'H' + x(0)
    + course.slice(1).map((q, i) => `C${x(i)+pitch/3} ${y(course[i])} ${x(i+1)-pitch/3} ${y(q)} ${x(i+1)} ${y(q)}`).join('')
    + 'H430';
  const trestles = course.map((q, i) => `<path d="M${x(i)-6} ${y(q)}l-5 65h22l-5-65Zm0 6 13 15-15 13 16 16M${x(i)+6} ${y(q)+6}l-13 15 15 13-16 16"/>`).join('');
  return `<g transform="translate(0 ${lane * gap})" fill="none">
    <g stroke="#765941" stroke-width="2.5">${trestles}</g>
    <path d="${d}" stroke="#193c43" stroke-width="10"/>
    <path d="${d}" stroke="#df9945" stroke-width="6"/>
    <path d="${d}" stroke="#714431" stroke-width="5" stroke-dasharray="3 8"/>
    <path d="${d}" stroke="#fff3b2" stroke-width="2" transform="translate(0 -2)"/>
    </g>`;
}

function car({leverage}, lane) {
  return `<g class="car" stroke="${ink}" stroke-width="2.5" stroke-linejoin="round">
    <path d="M-22-31v-10h15l4 10m14 0 4-10h5v10" fill="#eca549"/>
    <path fill="${colors[lane]}" d="M-32-35h52l11 9-4 15H-23Z"/>
    <path fill="#ffe091" d="M-33-37h55l6 5h-59Z"/>
    <path fill="#ffc54e" d="M-27-15h56v5h-56Z"/>
    <path d="M-22-28l5 9m-10-8 4 8" stroke="#ffe3a1"/>
    <circle cx="-15" cy="-8" r="6" fill="#e6ac4a"/><circle cx="16" cy="-8" r="6" fill="#e6ac4a"/>
    <circle cx="23" cy="-24" r="3.5" fill="#ffed91"/>
    <text y="-17" x="1" fill="white" stroke="none" text-anchor="middle" font-size="17" font-weight="900">${leverage}×</text>
    <g class="barrier"><path stroke-width="5" d="M36-4v-40"/>
      <path fill="#bb3935" d="m29-48 7-4 9 4 3 8-3 8-9 4-7-4-3-8Z"/>
      <path d="M30-40h13" stroke="#fff" stroke-width="4"/></g>
  </g>`;
}

// Only this dialog owns the replay clock. No market values are interpolated.
export function mountRide(panel, results, copy) {
  const { cars, course } = rideData(results);
  const last = course.length - 1;
  const money = window.GAME_RULES.money;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const ride = document.createElement('section');
  ride.className = 'ride';
  ride.setAttribute('aria-label', copy.name);
  ride.innerHTML = `<div class="ride-head"><strong>${copy.name}</strong>
    <button type="button" class="run-ride"></button></div>
    <svg viewBox="0 0 420 178" aria-hidden="true">${scenery()}
      ${cars.map((_, i) => track(course, i)).join('')}${cars.map(car).join('')}</svg>
    <div class="ride-stops">${course.map((c,i) =>
      `<button type="button" data-stage="${i}">${copy.stops[i]}<b>${percent(c)}</b></button>`).join('')}</div>
    <div class="ride-details" aria-live="polite" aria-atomic="true"></div>`;
  panel.prepend(ride);
  const trains = ride.querySelectorAll('.car');
  const stages = ride.querySelectorAll('[data-stage]');
  const run = ride.querySelector('.run-ride');
  const details = ride.querySelector('.ride-details');
  let stage = -1, frame = 0, playing = false;

  function draw(t) {
    cars.forEach((car, i) => {
      const end = car.path.length - 1;
      const [left, top, tilt] = point(course, Math.min(t, end));
      trains[i].setAttribute('transform', `translate(${left} ${top + gap*i}) rotate(${tilt})`);
      trains[i].classList.toggle('stopped', car.stopped && t >= end);
    });
  }
  function read(i) {
    if (stage === i) return;
    stage = i;
    stages.forEach((b,n) => b.setAttribute('aria-pressed', n === i));
    const rows = cars.map(car => {
      const at = Math.min(i, car.path.length - 1);
      const p = car.path[at];
      const out = car.stopped && at === car.path.length - 1;
      return `<tr><th>${car.leverage}×</th><td>${money(p.equity)}</td><td>${money(p.required)}</td>
        <td class="${out ? 'down' : 'up'}">${out ? copy.off : i === last ? copy.finish : copy.on}</td></tr>`;
    });
    const stalled = cars.some(car => car.stopped && i >= car.path.length - 1);
    details.innerHTML = `<table><thead><tr><th>${copy.stops[i]}</th><th>${copy.equity}</th>
      <th>${copy.limit}</th><th>${copy.status}</th></tr></thead><tbody>${rows.join('')}</tbody></table>
      <p>${stalled ? copy.stalled : i === last ? copy.both : copy.hint}</p>`;
  }

  const instant = () => reduce.matches || document.documentElement.dataset.fast === '1';
  function show(i) {
    cancelAnimationFrame(frame);
    playing = false;
    draw(i);
    read(i);
    run.textContent = instant() ? (i === last ? copy.start : copy.step) : (i === last ? copy.again : copy.go);
  }
  function play() {
    if (playing) return show(stage);
    const start = stage === last ? 0 : stage;
    if (instant()) return show(stage === last ? 0 : stage + 1);
    playing = true;
    run.textContent = copy.pause;
    // The kernel subtracts time on the invitation and in the pause menu
    // from animation-frame timestamps. Start on that same clock.
    const at = window.GAPlayTime?.() ?? performance.now();
    const advance = now => {
      const elapsed = Math.max(0, now - at);
      const i = start + Math.floor(elapsed / 1100);
      if (i >= last) return show(last);
      read(i);
      draw(i + Math.max(0, (elapsed % 1100 - 460) / 640));
      frame = requestAnimationFrame(advance);
    };
    advance(at);
  }
  ride.addEventListener('click', event => {
    const b = event.target.closest('button');
    if (b === run) play();
    else if (b?.hasAttribute('data-stage')) show(Number(b.dataset.stage));
  });
  show(last);
  if (!instant()) play();
  const stop = () => show(stage);
  reduce.addEventListener('change', stop);
  return () => {
    cancelAnimationFrame(frame);
    reduce.removeEventListener('change', stop);
  };
}
