// A tiny streetcar for the stop markers. All moving parts share the SVG's
// coordinates. The wheels touch the rail at y=82, below the sprung cab.
const wheel = x => `
  <g class="tram-wheel">
    <circle cx="${x}" cy="72" r="8.5" fill="#496260" stroke-width="3"/>
    <path d="M${x-5} 72h10m-5-5v10" stroke="#ffdf88" stroke-width="3"/>
    <path d="M${x+3} 77l2-2" stroke="#94c8bc" stroke-width="2"/>
    <circle cx="${x}" cy="72" r="2.8" fill="#eb9423" stroke-width="2"/>
  </g>`;

const eye = x => `
  <circle cx="${x}" cy="40" r="6" fill="#ffa71b"/>
  <ellipse cx="${x+1}" cy="40" rx="3.8" ry="4.6" fill="#302022" stroke="none"/>
  <circle cx="${x}" cy="38" r="1.7" fill="white" stroke="none"/>`;

const driver = `
  <g stroke="#482b21" stroke-width="2">
    <path fill="#b76b32" d="M55 52Q59 49 58 40Q59 26 76 26T94 40Q93 48 98 51L92 53H60Z"/>
    <path fill="#fff4ce" stroke="none" d="M76 39C60 23 55 48 66 49L64 51L76 55L88 51L86 49C99 45 90 24 76 39Z"/>
    ${eye(69)}${eye(83)}
    <path fill="#ffc438" d="M72 46L76 42L81 45L76 50Z"/>
    <path fill="#247774" d="M73 35Q52 36 55 22L64 27ZM79 35Q99 36 97 22L88 27Z"/>
    <path stroke="#ffa326" stroke-width="3" d="M68 27H85"/>
    <circle cx="69" cy="27" r="6.5" fill="#ffb928"/>
    <circle cx="83" cy="27" r="6.5" fill="#ffb928"/>
    <circle cx="69" cy="27" r="4.1" fill="#518e9c" stroke-width="1.3"/>
    <circle cx="83" cy="27" r="4.1" fill="#518e9c" stroke-width="1.3"/>
    <path d="M67 29l4-4m10 4 4-4" stroke="#e8ffff"/>
  </g>`;

export function tram() {
  return `<svg xmlns="http://www.w3.org/2000/svg" class="kachi-tram" viewBox="0 0 108 84" aria-hidden="true"
      fill="none" stroke="#242f31" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">
    <path fill="#263e41" d="M13 63H93L87 74H19Z"/>
    ${wheel(24)}${wheel(81)}
    <g class="tram-cab">
      <path d="M33 17L13 4H5M13 4H21" stroke-width="4"/>
      <path fill="#eba22d" d="M23 16L28 10H45L48 16Z"/>
      <g class="tram-bell" stroke-width="2.8">
        <path d="M68 4V7" stroke-width="5"/>
        <path fill="#ffb321" d="M58 15C63 11 59 5 68 5S73 11 78 15Z"/>
        <path stroke="#fff4a6" d="M65 11L66 9"/>
      </g>
      <path fill="#ffcb44" d="M86 17V11A6 6 0 0 1 98 11V17Z"/>
      <circle cx="92" cy="11" r="3" fill="#ffffdc" stroke="none"/>
      <path fill="#fcaf2d" d="M8 19H98L102 53V64Q102 69 96 69H13Q8 69 8 64Z"/>
      <path fill="#e45135" d="M8 49H101L102 64Q102 69 96 69H13Q8 69 8 64Z"/>
      <path fill="#ab372d" stroke="none" d="M10 65H99L100 61Q74 65 52 62H10Z"/>
      <path fill="#76c2c6" stroke-width="3" d="M14 47V30Q14 25 19 25H28V47ZM34 47V25H43Q47 25 47 30V47Z"/>
      <path fill="#337e87" stroke="none" d="M16 32V29Q16 27 19 27H26V32ZM36 32V27H43Q45 27 45 30V32Z"/>
      <path stroke="#fff8d9" d="M17 41L24 34M38 40L43 35"/>
      <path fill="#235055" d="M52 52V21H98L102 52Z"/>
      <path fill="#ed5436" d="M4 21Q4 14 14 14H93Q103 14 104 22Z"/>
      <path stroke="#ffdd69" stroke-width="2.5" d="M12 18H51M86 18H96"/>
      ${driver}
      <path fill="#ffd659" stroke-width="2.5" d="M7 49H53Q77 54 103 49V56Q79 61 53 56H7Z"/>
      <path stroke="#fff5ce" stroke-width="2.5" d="M11 52H50M66 55H86"/>
      <path stroke="#ffca63" stroke-width="2" d="M15 61H38M44 61H45"/>
      <path fill="#356366" d="M4 66H104V71H4Z"/>
      <path stroke="#82b5a3" stroke-width="1.5" d="M8 68H19M56 68H85"/>
      <circle cx="92" cy="60" r="7" fill="#ffbc25" stroke-width="3"/>
      <circle class="tram-light" cx="92" cy="60" r="4" fill="#fffce4" stroke="none"/>
    </g>
  </svg>`;
}
