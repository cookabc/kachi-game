import { postage } from './postage.js';

// React to the receipt, never to a hypothetical trade or a change of price
// alone. A losing investment that met the mandate still gets the stamp.
export function reaction({ outcome, result, cash }) {
  if (outcome === 'won') return 'win';
  if (outcome) return cash === 0 ? 'empty' : 'loss';
  if (result.walk?.liquidated) return 'brake';
  return result.points === result.maxPoints ? 'stamp' : 'miss';
}

// The miniature stage is clipped to the award. Pieces have a fixed sequence
// so a burst never uses a random number belonging to the market.
function fanfare() {
  const inks = ['#cb532e', '#e2a225', '#218677', '#fdbd40'];
  const pieces = Array.from({ length: 22 }, (_, i) => {
    const angle = i * 2.4;
    const x = Math.round(Math.cos(angle) * (45 + i % 4 * 6));
    const y = Math.round(Math.sin(angle) * (20 + i % 3 * 6));
    return `<i style="--x:${x}px;--y:${y}px;--delay:${260 + i % 6 * 65}ms;background:${inks[i % 4]}"></i>`;
  });
  return `<div class="fanfare">${pieces.join('')}</div>`;
}

// A token hits the break between networks. This vignette only appears on
// the simulated wrong-network loss. Other early stops have their own seal.
function brokenRoute() {
  return `<svg viewBox="0 0 112 53" class="broken-route" stroke-linejoin="round" stroke-linecap="round">
    <path stroke="#7f6446" fill="#fff0c5" stroke-width="2" d="M18 12H94a15 15 0 0 1 0 30H18a15 15 0 1 1 0-30Z"/>
    <path d="M23 27H89" stroke="#8b6434" stroke-width="3" stroke-dasharray="3 6"/>
    <g fill="#16585c" stroke="#133c42" stroke-width="2"><circle cx="16" cy="27" r="14"/>
      <circle cx="96" cy="27" r="14"/></g>
    <g text-anchor="middle" font-size="19" fill="#fff6de" font-weight="850"><text x="16" y="34">A</text><text x="96" y="34">B</text></g>
    <g class="lost-coin" fill="#ffce52" stroke="#784223" stroke-width="2"><circle cx="35" cy="27" r="11"/>
      <circle cx="35" cy="27" r="7.5" stroke="#d8872b"/><path d="m35 22-3 5 3 5 3-5Z" fill="#b06427" stroke="none"/></g>
    <g class="roadblock"><path d="M63 8 50 46" stroke="#fff3c9" stroke-width="11"/>
      <path d="m48 18 17 18m0-18L48 36" stroke="#b4392a" stroke-width="7"/></g>
  </svg>`;
}

export function closingMark(s, label) {
  const seal = `<strong class="seal">${label}</strong>`;
  if (s.outcome === 'won') {
    return `<div class="honours" aria-hidden="true">${fanfare()}${seal}${postage('owl')}</div>`;
  }
  if (s.cash === 0 && s.result.action === 'wallet-send') {
    return `<div class="failed-transfer" aria-hidden="true">${brokenRoute()}${seal}</div>`;
  }
  return `<div aria-hidden="true">${seal}</div>`;
}
