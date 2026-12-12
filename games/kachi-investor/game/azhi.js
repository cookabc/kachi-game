// Original articulated portrait of 阿知. Coordinates are in the 200 × 184
// stage, including the shoulder joints and the contact point below the stamp.
const pair = shape => shape + '<g transform="translate(200 0) scale(-1 1)">' + shape + '</g>';

const jacket = `
  <path fill="#175756" d="M47 157Q42 122 72 108L132 107Q159 116 158 159L132 171L118 168L96 178L72 170Z"/>
  <path d="M49 154L96 174 119 164 132 167 155 156" stroke="#f7bd45" stroke-width="4"/>
  <path fill="#fff5cd" d="M62 114L80 145 102 161 133 114Z"/>
  <path fill="#32827b" stroke="#163839" d="M56 119L71 145 66 150 112 168 95 150 73 113ZM143 116L123 117 95 170 135 149 129 143Z"/>
  <path stroke="#ffcf55" d="M70 151L102 164 134 148"/>
  <path stroke="#613424" stroke-width="15" d="M66 164L119 116"/>
  <path stroke="#b16036" stroke-width="9" d="M66 164L119 116"/>
  <circle cx="122" cy="160" r="5" fill="#f6ae2a"/>
  <path d="M120 159L121 158" stroke="#fff3a0"/>
`;

const wing = `
  <path fill="#1e6a68" d="M67 132Q55 113 39 123Q24 134 8 115Q2 137 13 144L9 146Q13 159 28 161L23 166Q41 178 56 163Q68 153 67 132Z"/>
  <path fill="#bb753c" d="M64 135Q57 113 36 128L22 126Q23 138 34 143L25 143Q25 151 39 155L33 158Q51 169 64 144Z"/>
  <path fill="#ffdaa0" stroke="none" d="M58 128Q47 123 37 131L25 129Q30 140 47 140L32 146Q45 151 51 147L45 156Q64 148 58 128Z"/>
  <path stroke="#88b8a2" stroke-width="2" d="M15 139L11 130M18 153L14 149M36 168L30 166"/>
`;

const goggles = `
  <path stroke="#542f26" stroke-width="10" d="M43 41Q94 5 157 39M88 23Q100 18 112 23"/>
  <path stroke="#f3a133" stroke-width="5" d="M88 22Q100 17 112 22"/>
  ${pair(`
    <circle cx="76" cy="24" r="19" fill="#e98f24"/>
    <path d="M60 22A16 16 0 0 1 87 12" stroke="#ffe89a" stroke-width="4"/>
    <circle cx="76" cy="24" r="13.2" fill="#7fb0b9" stroke-width="2.6"/>
    <path fill="#d8e3db" stroke="none" d="M65 26Q75 20 87 25Q86 35 76 35Q66 35 65 26Z"/>
    <path d="M68 28L80 15M74 31L84 20" stroke="#fff9d9" stroke-width="3"/>
  `)}
`;

const plumage = `
  <path fill="#b96d39" d="M100 24Q36 21 27 79L22 91 29 89Q27 100 17 104Q22 112 34 111L26 118Q34 126 49 123L46 129Q64 134 83 131L100 140 116 131Q132 135 153 129L150 124Q165 126 173 117L166 111Q177 113 183 104Q173 99 170 90L177 91Q165 21 100 24Z"/>
  ${pair(`
    <path fill="#ecad56" stroke="none" d="M48 53L27 86 35 83Q32 100 22 104Q34 108 41 102L32 118Q52 120 58 104Z"/>
    <path fill="#f5c68c" stroke="#874c32" stroke-width="2.5" d="M100 70Q71 26 44 46Q26 58 34 77L27 81 35 84Q28 98 44 101Q39 112 55 112Q54 123 71 120Q79 130 88 126L100 135"/>
    <path fill="#fff3cb" stroke="none" d="M102 72Q69 32 46 48Q28 62 39 77L34 80 43 82Q31 96 54 98L47 104Q60 110 66 104L63 115Q77 115 82 108L82 118Q90 118 101 128Z"/>
    <path fill="#e99965" stroke="none" d="M47 94L51 89 54 90 51 95ZM56 96L59 92 62 92 60 97Z"/>
  `)}
  <path fill="#eeb65b" stroke="none" d="M100 68L88 43Q95 45 100 51Q104 41 112 42Z"/>
`;

const brows = pair(`
  <path fill="#216361" d="M93 66Q77 39 63 33Q43 26 37 16L36 24Q27 18 22 6Q14 27 26 39L19 37Q23 53 49 53Q68 45 93 66Z"/>
  <path fill="#3e9588" stroke="none" d="M25 18Q32 31 47 34L38 25Q55 38 67 41Q43 38 32 34Q27 30 25 18ZM26 42Q38 48 51 46Q33 56 26 42Z"/>
  <path fill="#398276" d="M94 65Q91 45 77 40L77 45Q63 40 47 33Q48 51 69 53Q84 56 94 65Z"/>
  <path d="M23 14Q21 23 25 30M54 40L69 46" stroke="#e5d994" stroke-width="2"/>
`);

function eye(x) {
  return `
    <g transform="translate(${x} 73)">
      <g class="az-eye">
        <ellipse rx="21" ry="20" fill="#fffbe3"/>
        <circle cy="1" r="18.5" fill="#d77722" stroke-width="2"/>
        <path fill="#ffc337" stroke="none" d="M-17 0Q-7 3 0 -1L17 -3Q18 16 1 18Q-16 18 -17 0Z"/>
        <path d="M-12 10Q-6 18 4 16" stroke="#ffec75" stroke-width="3"/>
        <g class="az-pupil">
          <ellipse cx="-3" rx="11.7" ry="13.8" fill="#2d2021" stroke="none"/>
          <circle cx="-7" cy="-6" r="4.8" fill="#fff" stroke="none"/>
          <circle cx="3" cy="6" r="2" fill="#ffd671" stroke="none"/>
        </g>
        <path stroke-width="4.2" d="M-21 -3Q-15 -24 2 -20Q19 -18 21 -4"/>
      </g>
      <path class="az-droop" stroke-width="6" d="M-16 1Q-3 17 16 1"/>
      <path class="az-smile" stroke-width="6" d="M-16 7Q0 -11 16 6"/>
    </g>`;
}

const head = `
  <g transform="rotate(-5 100 77)">
    ${plumage}
    ${eye(71)}${eye(128)}
    <g class="az-brows">${brows}</g>
    <g class="az-glasses">${goggles}</g>
    <g class="az-chin">
      <path fill="#7f3524" d="M81 94L96 116Q101 117 114 93Z"/>
      <path fill="#fa825e" stroke="none" d="M90 101Q100 96 106 101L97 112Z"/>
    </g>
    <path fill="#efa11d" d="M79 93Q89 91 95 80Q102 90 116 93Q105 93 92 104L90 95Z"/>
    <path stroke="#ffe56d" d="M94 96L96 88"/>
  </g>`;

const bow = `
  ${pair(`
    <path fill="#f3a31b" d="M98 143Q74 120 67 130Q60 151 71 157Q88 156 98 143Z"/>
    <path d="M71 138L72 133Q80 133 84 137" stroke="#ffe870" stroke-width="3"/>
    <path d="M78 145L88 143" stroke="#ae591c" stroke-width="4"/>
  `)}
  <rect x="91" y="134" width="18" height="18" rx="6" fill="#ffca31"/>
`;

const stamp = `
  <path d="M27 150L26 137C4 122 17 109 34 109Q61 109 49 131L42 138V150Z" fill="#a8512e"/>
  <path stroke="#f79852" stroke-width="5" d="M22 124Q19 116 32 115"/>
  <path fill="#ffd453" d="M20 141H49V149H20Z"/>
  <rect x="7" y="148" width="54" height="16" rx="4" fill="#f1bb50"/>
  <path stroke="#ae3428" stroke-width="6" d="M12 164H56"/>
  <path fill="#ffce8e" d="M40 135Q48 120 57 131Q64 139 40 145L45 138 40 139Z"/>
`;
const envelope = `
  <g transform="rotate(-13 49 130)">
    <rect x="11" y="100" width="82" height="61" rx="7" fill="#ffe2a1"/>
    <path d="M17 155L52 126 87 155" stroke="#c59156"/>
    <path fill="#fffbe4" d="M11 111Q11 100 19 100H86Q93 100 93 111L52 139Z"/>
    <circle cx="52" cy="133" r="13" fill="#cb3c2a"/>
    <path d="M45 131Q49 123 56 126" stroke="#ff9660"/>
    <path d="M51 130L55 135" stroke="#ffa46d"/>
  </g>`;
const pouch = `
  <path fill="#f9b746" d="M28 127L15 107 35 110 48 103 63 111 51 128Q80 149 64 165Q42 179 14 164Q1 153 28 127Z"/>
  <path fill="#b87829" d="M10 147Q27 152 42 142L49 151 74 147 56 154 46 163 29 156Z"/>
  <path d="M26 151L43 144 50 150 65 148" stroke="#823528" stroke-width="6"/>
  <path d="M22 124H56" stroke="#c04828" stroke-width="9"/>
  <path d="M23 122H55" stroke="#fd9b5a" stroke-width="3"/>
  <g class="az-coin">
    <circle cx="43" cy="149" r="15" fill="#ffd23d"/>
    <circle cx="43" cy="149" r="9" stroke="#bb6d1c"/>
    <path d="M38 143L45 139" stroke="#fff5a6"/>
  </g>`;
const star = '<path d="M0 -18Q2 -3 13 0Q2 1 0 18Q-2 1 -13 0Q-2 -3 0 -18Z" fill="#ffdb39" stroke="#9a591b" stroke-width="2.8"/>';
const parcel = `
  <g transform="rotate(12 155 135)">
    <rect x="120" y="102" width="63" height="69" fill="#fff5da" stroke-width="5" stroke-dasharray="7 4"/>
    <rect x="127" y="109" width="49" height="55" rx="3" fill="#21706f"/>
    <path d="M151 114L159 128 174 129 162 140 165 155 151 148 138 155 140 140 130 129 144 128Z" fill="#ffcb37"/>
  </g>`;

export function azhi() {
  return `<svg class="azhi" viewBox="0 0 200 184" fill="none" stroke="#432b21" stroke-width="4"
    stroke-linejoin="round" stroke-linecap="round" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <g class="az-body">
      ${jacket}
      <g class="az-head">${head}</g>
      <g class="az-left">${wing}</g>
      <g transform="translate(200 0) scale(-1 1)"><g class="az-right">${wing}</g></g>
      <g class="az-bow">${bow}</g>
      <g class="az-prop az-press">${stamp}</g>
      <g class="az-prop az-mail">${envelope}</g>
      <g class="az-prop az-bag">${pouch}</g>
      <g class="az-prop az-prize">${parcel}</g>
    </g>
    <g class="az-prop az-stars">
      <g transform="translate(17 96)">${star}</g>
      <g transform="translate(181 39)">${star}</g>
    </g>
    <g class="az-prop az-drop">
      <path fill="#88e0e5" stroke="#144c57" d="M174 59Q176 64 184 72C202 99 151 105 166 74Z"/>
      <path d="M171 79L170 83" stroke="#fcffef"/>
    </g>
    <g class="az-prop az-alert" stroke="#fffbdd" stroke-width="11">
      <path d="M13 53L25 62M20 80H6M182 64L193 58"/>
      <path stroke="#d14c29" stroke-width="6" d="M13 53L25 62M20 80H6M182 64L193 58"/>
    </g>
  </svg>`;
}

export function pose(owl, mood) {
  const repeat = owl.dataset.mood === mood;
  owl.dataset.mood = mood;
  if (repeat && mood !== 'idle') {
    // Repeated stamps have no selector change. Restart only the one-shot
    // reactions, leaving the blink cycle on its own clock.
    for (const clip of owl.getAnimations({ subtree: true })) {
      if (clip.animationName?.startsWith('az-cue-')) clip.currentTime = 0;
    }
  }
}
