import { coinStall } from './coin-stall.js';
import { priceStall } from './price-stall.js';
import { gearStall } from './gear-stall.js';
import { azhi } from './azhi.js';
import { nextSeed } from './letters.js';
import { receiptSound } from './sound.js';

const stalls = [
  { title: '分金币', mount: coinStall, cheer: '叮！每枚金币都找到了家。' },
  { title: '挂价签', mount: priceStall, cheer: '开张啦！三家小店都挂上了牌。' },
  { title: '调车挡', mount: gearStall, cheer: '呼——小车稳稳滑回站台！' },
];
const key = 'kachi:night:v1';
const $ = id => document.getElementById(id);
const lantern = `<svg class="night-lantern" viewBox="0 0 56 64" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round">
  <path stroke="#ffd687" stroke-width="3" d="M28 2V12M28 46V61M24 55L23 60M32 55L33 60"/>
  <g stroke="#723a28" stroke-width="2">
    <rect x="16" y="7" width="24" height="46" rx="5" fill="#ffb846"/>
    <rect x="4" y="12" width="48" height="36" rx="16" fill="#e75238"/>
    <ellipse cx="28" cy="30" rx="15" ry="18" fill="#ff8d3e"/>
    <ellipse cx="28" cy="30" rx="7" ry="17" fill="#ffd65e" stroke="none"/>
    <path d="M7 21Q28 24 49 21M7 39Q28 36 49 39" stroke="#ffdf83"/>
  </g><path d="M13 20L10 25" stroke="#fff5d7" stroke-width="3"/></svg>`;

function fresh(seed) {
  return { seed, bills: stalls.map(() => ''), missed: false };
}

function loadNight() {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved?.seed > 0 && saved.seed === (saved.seed >>> 0) && typeof saved.missed === 'boolean'
      && Array.isArray(saved.bills) && saved.bills.length === stalls.length
      && saved.bills.every(b => typeof b === 'string' && b.length < 200)) return saved;
  } catch { /* Storage is optional. */ }
  return fresh(1);
}

// Each counter owns a draft for this visit. Only text receipts and the
// night number survive a page reload. No episode actions or RNG are used.
export function nightMarket(currentStop) {
  const dialog = $('night-market');
  const work = $('night-work');
  const win = $('night-win');
  const send = $('night-send');
  const reset = $('night-reset');
  const hint = $('night-hint');
  const drafts = new Map();
  let night = loadNight();
  let selected = -1;

  function count() { return night.bills.filter(Boolean).length; }
  function next() {
    for (let i = 1; i <= stalls.length; i++) {
      const index = (selected + i) % stalls.length;
      if (!night.bills[index]) return index;
    }
    return -1;
  }
  function save() {
    try { localStorage.setItem(key, JSON.stringify(night)); }
    catch { $('night-note').textContent = '进度只保留到关页 · 不影响正局'; }
  }

  $('night-open').insertAdjacentHTML('afterbegin', lantern);
  $('night-quick').insertAdjacentHTML('afterbegin', lantern);
  const tabs = stalls.map(({ title }, i) => {
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.innerHTML = lantern + '<span>' + title + '</span>';
    tab.addEventListener('click', () => select(i));
    $('night-lamps').append(tab);
    return tab;
  });

  function lights() {
    const total = count();
    $('night-number').textContent = '第 ' + night.seed + ' 晚 · ' + total + '/3 盏';
    $('night-count').textContent = total === 3 ? '三灯齐亮 · 再逛一晚 ›' : '动手点灯 ' + total + '/3 ›';
    tabs.forEach((tab, i) => {
      const lit = !!night.bills[i];
      tab.classList.toggle('lit', lit);
      tab.setAttribute('aria-label', stalls[i].title + (lit ? '，已点亮' : '，等你点灯'));
      tab.setAttribute('aria-pressed', String(selected === i));
    });
  }

  function update({ ready, hint: feedback, tip }) {
    send.disabled = !ready;
    hint.classList.remove('down');
    hint.textContent = tip || feedback;
  }

  function clear(i) {
    const draft = drafts.get(i);
    if (!draft) return;
    draft.dispose?.();
    draft.host.remove();
    drafts.delete(i);
  }

  function select(i) {
    selected = i;
    lights();
    const done = !!night.bills[i];
    win.classList.toggle('full-house', done && next() < 0);
    work.hidden = reset.hidden = done;
    work.setAttribute('aria-label', stalls[i].title);
    win.hidden = !done;
    hint.textContent = '';
    hint.classList.remove('down');
    for (const [index, { host }] of drafts) host.hidden = index !== i;
    if (done) {
      const all = next() < 0;
      const title = all ? '夜市掌灯人' : stalls[i].title + ' · 点亮了！';
      const cheer = all ? (night.missed ? '三盏都亮了！下一晚试试一把过？' : '一把过！三张委托全都一次搞定。') : stalls[i].cheer;
      win.innerHTML = `<div class="night-parade" aria-hidden="true">
        ${lantern}<span class="owl" data-mood="${all ? 'win' : 'gift'}">${azhi()}</span>${lantern}</div>
        <h3 id="night-honour">${title}</h3><p>${cheer}</p><p class="night-bill"></p>`;
      win.querySelector('.night-bill').textContent = night.bills[i];
      send.textContent = all ? '再逛一晚 · 换新题 →' : '去' + stalls[next()].title + ' →';
      send.disabled = false;
    } else {
      send.textContent = '交单点灯';
      if (!drafts.has(i)) {
        const host = document.createElement('div');
        const draft = { host };
        drafts.set(i, draft);
        work.append(host);
        draft.dispose = stalls[i].mount(host, night.seed, status => {
          draft.status = status;
          if (selected === i && drafts.get(i) === draft) update(status);
        });
      } else update(drafts.get(i).status);
    }
    dialog.scrollTop = 0;
    if (dialog.open) (done ? win : work).focus({ preventScroll: true });
  }

  reset.addEventListener('click', () => { clear(selected); select(selected); });
  send.addEventListener('click', () => {
    if (night.bills[selected]) {
      const target = next();
      if (target >= 0) return select(target);
      night = fresh(nextSeed(night.seed));
      save();
      return select(0);
    }
    const { ready, ok, hint: feedback, receipt } = drafts.get(selected).status;
    if (!ready) return;
    if (!ok) {
      night.missed = true;
      save();
      hint.classList.add('down');
      hint.textContent = feedback;
      receiptSound({ points: 0, maxPoints: 1 });
      hint.scrollIntoView({ block: 'nearest' });
      return;
    }
    night.bills[selected] = receipt;
    save();
    clear(selected);
    select(selected);
    receiptSound({ points: 1, maxPoints: 1 }, null, count() === stalls.length ? 'win' : 'gift');
  });

  function open(preferred) {
    const fallback = selected >= 0 ? selected : Math.max(0, next());
    select(preferred >= 0 && !night.bills[preferred] ? preferred : fallback);
    dialog.showModal();
    (work.hidden ? win : work).focus({ preventScroll: true });
  }
  $('night-open').addEventListener('click', () => open(-1));
  $('night-quick').addEventListener('click', () => open(Math.floor(currentStop() / 2)));
  $('night-close').addEventListener('click', () => dialog.close());
  lights();
}
