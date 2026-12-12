// Six shopfronts at a 120-unit pitch. The tram runs along the top of the
// brass rail at y=105. Keep silhouettes distinct even in the 58px strip.
const horizon = `
  <defs>
    <linearGradient id="street-sky" x2="0" y2="1">
      <stop stop-color="#7bc8e1"/><stop offset=".68" stop-color="#ffefbf"/>
    </linearGradient>
  </defs>
  <path fill="url(#street-sky)" d="M0 0h720v112H0z"/>
  <circle cx="362" cy="27" r="17" fill="#ffda68" stroke="#fff7cd" stroke-width="4"/>
  <g class="sky-clouds" fill="#fff9df">
    <path d="M-20 21q7-9 21-8 11-19 31-5 8-1 21 13Zm94-3q9-6 17-5 12-21 32-7 9-2 23 12Z"/>
    <path d="M191 27q12-10 28-9 8-20 26-11 8 3 11 10 13-3 22 10ZM303 34q7-11 19-9 16-16 30 2 16-2 26 7Z"/>
    <path d="M433 27q11-13 27-11 12-20 34-4 14-2 27 15Zm118-8q5-7 16-6 8-13 21-8 6 2 10 8 7-1 12 6Zm121 10q6-7 17-6 9-24 26-13 8 5 8 12 10 0 18 7Z"/>
  </g>
  <path fill="#83b5b7" d="M0 56l49-17 30 12 39-23 58 31 65-22 51 21 57-12 48 11 62-21 40 19 47-23 44 23 54-26 76 26v48H0Z"/>
  <path fill="#649798" d="M0 65h95V51h8V40l6-11 6 11v14h12v-7h25v17h75V41h10v-9h10v24h99V39h18v20h9V43l9-10 8 10v23h66V38h23v21h17V45h13V34l7-10 7 10v29h76V47h16V34h28v28h77v39H0Z"/>
  <path fill="none" stroke="#deefcd" stroke-width="6" stroke-dasharray="3 4" d="M350 47h12m98-1h18m39-7h5m85 15h10"/>
  <path fill="#477f74" d="M0 75Q60 53 140 69T318 70Q358 49 430 67T514 64Q553 46 610 66T720 67V100H0Z"/>`;

const cottage = `
  <path fill="#f7d49a" d="M21 97V45h80v52M71 31V15h13v18"/>
  <path fill="#ee9660" d="M68 20v-7h19v7Z"/>
  <path fill="#ca5b3d" d="M12 48l22-22h52l22 22Z"/>
  <path fill="#fa9562" stroke="none" d="M18 44l17-16h50l7 8H34l-8 8Z"/>
  <path stroke="#ffe2ac" d="M34 29h49"/>
  <path fill="#3c776f" d="M31 96V66h58v30Z"/>
  <path fill="#ffe4a1" d="M31 86V67h18v19Zm40 0V67h18v19Z"/>
  <path fill="#fff6d4" d="M16 65l6-10h76l6 10v4H16Z"/>
  <path stroke="#ffa930" stroke-width="10" stroke-linecap="butt" d="m32 56-4 12m21-12-2 12m22-12 2 12m17-12 4 12"/>
  <circle cx="60" cy="42" r="18" fill="#ffbd35"/>
  <path stroke="#fff8ae" stroke-width="3" fill="none" d="M47 42q1-13 14-13"/>
  <path fill="#ad5828" d="M55 37h10v10H55Z"/>`;

const exchange = `
  <path fill="#e8af62" d="M144 43V12"/>
  <path class="sky-flag" fill="#e35436" d="M144 14q9-4 21 1l-5 6 5 6q-10-4-21 0Z"/>
  <path fill="#ffd054" d="M180 25V7"/><circle cx="180" cy="9" r="4" fill="#ffbf47"/>
  <path fill="#307875" d="M158 38a22 22 0 1 1 44 0Z"/>
  <path fill="#6db6a1" d="M168 38q0-19 12-22 10 6 10 22Z"/>
  <path fill="#215659" d="M128 56l15-21h74l15 21Z"/>
  <path fill="#f1aa59" d="M140 91V55h80v36Z"/>
  <path fill="#276562" d="M141 91V61h78v30Z"/>
  <path stroke="#ffc666" stroke-width="8" d="M180 75V88"/>
  ${[146,164,196,214].map(x => `<path fill="#ffecbc" d="M${x - 5} 57h10v35h-10Z"/>`).join('')}
  <path fill="#ffe0a6" d="M132 60v-7l48-25 48 25v7Zm-1 38v-7h98v7Z"/>
  <path fill="#317974" d="M148 52l32-16 32 16Z"/>
  <path stroke="#ffcc50" stroke-width="5" d="M177 47h6"/>
  <path fill="none" stroke="#fffbda" d="M136 54l44-23 43 23"/>`;

const ledger = `
  <path fill="#d9905c" d="M255 96V44h90v52Z"/>
  <path fill="#ffc97b" d="M267 86V24h66v62Z"/>
  <path fill="#c95139" d="M250 45l9-13h82l9 13Z"/>
  <path fill="#347e7f" d="M260 96V52h80v44Z"/>
  <path stroke="#a9dbca" stroke-width="5" stroke-dasharray="6 6" d="M268 58v25m64-25v25"/>
  <path fill="#fff3c9" d="M274 96V20h52v76Z"/>
  <path fill="#f4a644" d="M270 24V14h60v10Zm0 55h60v6h-60Z"/>
  <path fill="#2e7d76" d="M291 96V85h18v11Z"/>
  <path fill="#eb8b39" d="M281 70V57h8v13Zm15 0V48h8v22Zm15 0V36h8v34Z"/>
  <path fill="none" stroke="#39766e" stroke-width="4" d="M282 45l10-8 4 2 9-8"/>`;

const clockTower = `
  <path fill="#f2b85e" d="M378 96V67h84v29Z"/>
  <path fill="#bf5737" d="M371 72l11-16h76l11 16Z"/>
  <path fill="#366665" d="M383 96V79h73v17Z"/>
  <path fill="#ffe4aa" d="M399 96V30h42v66Z"/>
  <path fill="#cf5b3b" d="M393 33l11-9 16-20 16 20 11 9Z"/>
  <path fill="#ffa654" stroke="none" d="M403 30l16-22-5 22Z"/>
  <path fill="#ffda68" d="M393 72h54v6h-54Z"/>
  <path fill="#387572" d="M411 96v-8a9 9 0 1 1 18 0v8Z"/>
  <circle fill="#ffc44a" cx="420" cy="49" r="21"/>
  <circle fill="#fff6d7" cx="420" cy="49" r="16"/>
  <path d="M420 49l-8-5" stroke-width="4"/>
  <path class="sky-hand" d="M420 49l6-10" stroke-width="3.5"/>
  <circle fill="#ae4834" stroke="none" cx="420" cy="49" r="3"/>`;

const rail = 'M461 79Q475 14 512 47T561 42Q582-12 599 59L614 89';
const coaster = `
  <path fill="none" stroke="#76462c" stroke-width="4" d="M475 95V48l28 46V42l-28 51m28-51 31 52V59l-31 35m31 0 29-47v48l-29-34m29 33 21-74v74l-21-54M584 94l16-34v34"/>
  <path fill="none" stroke-width="10" d="${rail}"/>
  <path fill="none" stroke-width="4" stroke="#ffc251" d="${rail}"/>
  <g transform="translate(500 39) rotate(16)">
    <path fill="#3d776e" d="M-8-15v-6h6v6m9 0v-6h6v6"/>
    <path fill="#e45335" d="M-16-16h31l4 6-4 6h-28Z"/>
    <path stroke="#fff2a5" d="M-13-13h26"/>
    <circle cx="-7" cy="-4" r="3" fill="#ffcc54"/><circle cx="10" cy="-4" r="3" fill="#ffcc54"/>
  </g>`;

const vault = `
  <path fill="#22565d" d="M617 97V43l43-30 43 30v54Z"/>
  <path fill="#5fccc2" d="M617 41l32-22h22l32 22Z"/>
  <path fill="#b3f8d6" d="M644 41l11-22h10l11 22Z"/>
  <path fill="#ffbd61" d="M612 47v-7h96v7Zm30-27v-6h36v6Z"/>
  <path fill="#388487" d="M613 97V52h16v45Zm78 0V52h16v45Z"/>
  <path fill="#ffa64f" d="M611 66h20v7h-20Zm78 0h20v7h-20Z"/>
  <path fill="#133f48" d="M635 97V85a25 25 0 0 1 50 0v12Z"/>
  <path fill="#f7a53d" d="M660 36l23 10-3 23q-3 11-20 20-17-9-20-20l-3-23Z"/>
  <path fill="#ffcf4b" d="M660 43l16 7-2 16q-2 7-14 15-12-8-14-15l-2-16Z"/>
  <path fill="#df7c32" stroke="none" d="M660 45l14 6-2 14q-2 7-12 14Z"/>
  <path stroke="#fff6bd" fill="none" stroke-width="4" d="M651 60l7 7 11-12"/>`;

function flowerBed(x) {
  return `<g transform="translate(${x} 96)">
    <path fill="#548450" d="M-16 0q-5-10 6-11 9-11 16-1 11-3 11 12Z"/>
    <path stroke="#e85946" stroke-width="6" d="M-7-8h1m7-4h1"/>
    <path stroke="#ffe896" stroke-width="5" d="M6-7h1m-9 2h1"/>
  </g>`;
}

function lamp(x) {
  return `<g transform="translate(${x} 96)">
    <path fill="#ffd961" d="M0 0v-14h-4l-2-13 6-5 6 5-2 13H0"/>
    <path d="M-7-26H7"/><path stroke="#fff8cf" d="M-1-22v4"/>
  </g>`;
}

function tree(x, y, gold) {
  return `<g transform="translate(${x} ${y})">
    <path fill="${gold ? '#eea634' : '#589157'}" d="M-13 2q-7-14 3-21-1-14 10-17 11 1 10 12 11 3 5 16Q23 9 4 9q-13 6-17-7Z"/>
    <path fill="${gold ? '#ffdb54' : '#a4ca55'}" stroke="none" d="M-13-7q-3-7 6-11-2-15 8-14 8 1 5 9-7 0-7 9Z"/>
    <path stroke="#664133" stroke-width="4" fill="none" d="M0 ${96 - y}V-9M0 4l8-11"/>
  </g>`;
}

export function skyline() {
  return `<svg class="kachi-skyline" aria-hidden="true" viewBox="0 0 720 112" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
    ${horizon}
    <g stroke="#294b49" stroke-width="2.7" stroke-linejoin="round" stroke-linecap="round">
      ${cottage}${exchange}${ledger}${clockTower}${coaster}${vault}
      ${tree(6,71,true)}${tree(117,74,false)}${tree(242,66,true)}
      ${tree(358,75,false)}${tree(468,83,true)}${tree(604,73,false)}${tree(719,68,true)}
      ${[16,121,253,361,480,593,706].map(flowerBed).join('')}
      ${[96,226,340,542,620].map(lamp).join('')}
      <path fill="#f5ce88" d="M-2 96h724v16H-2Z"/>
      <path stroke="#fff2bd" d="M0 99h720"/>
      <path stroke="#715239" stroke-width="6" d="M0 108h720"/>
      <path stroke="#ecaa5a" stroke-width="2" d="M0 107h720"/>
    </g>
  </svg>`;
}
