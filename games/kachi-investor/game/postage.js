// An engraved plate per shop. All geometry is local to the viewBox so a page
// can hold several impressions of the same stamp without shared paint IDs.
const paper = 'M2 2'
  + 'h3a3 3 0 0 0 6 0h3'.repeat(8)
  + 'v3a3 3 0 0 0 0 6v3'.repeat(9)
  + 'h-3a3 3 0 0 0 -6 0h-3'.repeat(8)
  + 'v-3a3 3 0 0 0 0 -6v-3'.repeat(9) + 'Z';

const paired = shape => shape + '<g transform="translate(100) scale(-1 1)">' + shape + '</g>';

const wheat = paired(`
  <g stroke="#854b21" stroke-width="1.3" fill="#ffda69">
    <path fill="none" d="M37 96Q13 83 17 52"/>
    <path d="M17 59Q9 53 18 44Q24 52 17 59ZM18 71Q9 66 11 59Q18 61 18 71ZM18 71Q17 60 26 57Q26 67 18 71ZM23 83Q11 79 12 72Q21 74 23 83ZM23 83Q19 73 29 69Q30 78 23 83ZM33 93Q20 94 18 85Q28 84 33 93Z"/>
  </g>`);

const bread = `
  <rect x="10" y="10" width="80" height="92" fill="#ffc567"/>
  <circle cx="36" cy="42" r="26" fill="#fff1ad" stroke="none"/>
  <path stroke="none" fill="#fffbea" d="M11 30q5-1 7-6 7-8 11 2 8-1 10 4ZM61 22q4-5 8-4 6-10 12 1 5-1 8 3Z"/>
  <path stroke="none" fill="#96b366" d="M11 48q9-10 15-3l48-3q7-7 15-4v63H11Z"/>
  <path stroke="none" fill="#33665b" d="M11 64q17-9 33-4l45-7v48H11Z"/>
  <path d="M61 35V19h11v24" fill="#c55737"/>
  <path d="M59 17h15v6H59Z" fill="#ffb369"/>
  <path d="M23 43 50 23 77 43V83H23Z" fill="#ffe4a3"/>
  <path d="M18 42 47 19q3-2 6 0l29 23-4 6-28-21-28 21Z" fill="#d45e37"/>
  <path d="m26 38 24-18 17 13" stroke="#ffbc65" stroke-width="2"/>
  <path d="M40 33 50 29l17 13-17-12-16 12" fill="#bb6c35" stroke="none"/>
  <circle cx="50" cy="38" r="5" fill="#699998"/>
  <path d="M47 38h6m-3-3v6" stroke="#ffe4a3" stroke-width="1.4"/>
  <path fill="#214c49" d="M29 77V53h42v24Z"/>
  <path stroke="#ffd262" stroke-width="3" d="M35 66v-9m7 9v-9m17 9v-9m7 9v-9"/>
  <path fill="#ffd65e" d="M26 46h48l5 6v2q-5 7-11 1-6 6-12 0-6 6-12 0-6 6-12 0-6 6-11-1v-2Z"/>
  <path fill="#fff8de" stroke="none" d="M36 47h6l-1 8q-3 3-8 0Zm22 0h6l3 8q-5 3-8 0Z"/>
  ${wheat}
  <g transform="rotate(-12 50 78)">
    <path d="M21 81C22 64 40 61 51 61c17 0 27 8 28 18 1 11-9 14-29 14-18 0-30-1-29-12Z" fill="#bf5e26" stroke-width="3"/>
    <path fill="#f5a332" stroke="none" d="M23 80c1-12 13-18 28-18 14 0 25 6 26 17-7 10-48 11-54 1Z"/>
    <path fill="#ffce5a" stroke="none" d="M27 76q6-14 26-13 13 0 19 10-11-6-23-4-13 0-22 7"/>
    <path fill="#ffe79b" stroke="#a14f1b" stroke-width="1.6" d="M33 66q9-2 11 11-8-2-11-11Zm12-4q10-2 12 13-7-2-12-13Zm14 1q9 1 10 13-8-4-10-13Z"/>
    <path stroke="#ffe597" d="M30 81l2 1m30-3 1-1m-16 5h1"/>
  </g>`;

const light = `
  <rect x="10" y="10" width="80" height="92" fill="#24537a"/>
  <path fill="#3986a7" stroke="none" d="M11 49q36-15 78-6v36H11Z"/>
  <g fill="#fff0ac" stroke="none">
    <path d="m60 35 29-9v20ZM49 32 11 20v29Z"/>
    <path d="m30 13 1 4 4 1-4 1-1 4-1-4-4-1 4-1Zm47 37 1 5 5 1-5 1-1 5-1-5-5-1 5-1Z"/>
    <path d="M85 18A8 8 0 1 1 74 13q-2 10 11 5Z"/>
    <circle cx="19" cy="16" r="1.4"/><circle cx="41" cy="23" r="1.2"/><circle cx="64" cy="17" r="1.4"/>
  </g>
  <path stroke="none" fill="#ade4dc" d="M11 59q4-8 9-5 9-14 16 0 5-1 8 5Zm58 9q2-6 10-5 5-5 10-2v7Z"/>
  <path fill="#294862" d="M11 79 34 69l26-3 29 15v16H11Z"/>
  <path d="M54 24v-7" stroke="#fff0a9" stroke-width="3"/>
  <path stroke="#fffce9" stroke-width="1.6" d="M14 24l29 8m26 1 17-4"/>
  <path fill="#e06b45" d="m40 29 14-10 14 10Z"/>
  <path fill="#ffd463" d="M44 29h20v13H44Z"/>
  <path fill="#fffedd" stroke="none" d="M48 31h7v9h-7Z"/>
  <path d="M45 44h18l6 38H38Z" fill="#fff4d7"/>
  <path stroke="none" fill="#df5f42" d="m44.5 51 19 4 1.5 9-22-5Zm-3 17 25 5 1 7-27-5Z"/>
  <path d="m60 45 5 36" stroke="#163d4e" stroke-opacity=".18" stroke-width="5"/>
  <rect x="39" y="41" width="30" height="5" rx="2" fill="#46aba4"/>
  <path d="M43 43h9" stroke="#a1e1ca" stroke-width="1.4"/>
  <path d="M53 50v5m-2 8v5" stroke-width="4"/>
  <path fill="#1b778f" d="M11 73q11 2 18-5-6 11 7 12 24 2 34 0 11-5 19-4v25H11Z"/>
  <path fill="#66d2cc" d="M11 87q8 2 18-4 10-6 19-1-7 1-9 6 21 4 34-4 9-5 16-2v19H11Z"/>
  <path fill="#25628b" d="M11 98q8-8 21-7t23 5q12 2 20-3 9-6 14-4v12H11Z"/>
  <path d="M15 87q5 1 14-4 10-6 19-1-7 1-9 6m23 2q8-2 13-6 6-4 11-2m-68 14q7-5 19-4" stroke="#f8fff2" stroke-width="3"/>
  <path d="M17 77h1m16-4h1m43 1h1" stroke="#d8ffea" stroke-width="3"/>`;

const post = `
  <rect x="10" y="10" width="80" height="92" fill="#ed8268"/>
  <circle cx="50" cy="50" r="34" fill="#ffb577" stroke="none"/>
  <path fill="#fff2cf" stroke="none" d="M11 26q5-9 11-7 6-8 13 1 9-1 13 6Zm57-6q10-13 21-3v3Z"/>
  <path fill="#aedbd5" stroke="none" d="M11 69q0-17 13-15 5-5 10-4l36 5q13-8 19 1v45H11Z"/>
  <path fill="#fcf7e4" stroke="none" d="M11 71q17-19 31 0l29 5q5-9 18-8v33H11Z"/>
  <path fill="#b9e0d1" stroke="none" d="M11 88q18-16 28 0l28 6q11-12 22-8v15H11Z"/>
  <path d="M30 99V66q0-13 20-13t20 13v33Z" fill="#c54838"/>
  <path stroke="none" fill="#f86a45" d="M32 97V66h24v31Z"/>
  <path d="M25 66q2-12 25-12t25 12v3H25Z" fill="#ef5c43"/>
  <path d="M26 64H74" stroke="#ac3e31" stroke-width="1.3"/>
  <path d="M35 85v6" stroke="#ffae66" stroke-width="2.7"/>
  <path d="M31 64q5-7 18-7" stroke="#ffb872" stroke-width="3"/>
  <rect x="36" y="73" width="28" height="6" rx="1" fill="#173e42" stroke="#ffb872"/>
  <path fill="#ffcf52" stroke="#7e392b" stroke-width="1.6" d="m50 82 2 4 5 1-4 3 1 5-4-2-4 2 1-5-4-3 5-1Z"/>
  <rect x="26" y="97" width="48" height="4" rx="1" fill="#934337"/>
  ${paired(`<path fill="#fcfaf0" d="M38 39Q26 37 14 25q-2 12 5 15-3 6 5 9-1 6 12 7Z"/>
    <path stroke="#659d9b" stroke-width="1.6" d="m20 39 7 4m-2 5 5 2"/>`)}
  <g transform="rotate(-9 50 42)">
    <rect x="31" y="28" width="38" height="28" rx="3" fill="#fff5c8" stroke-width="3"/>
    <path fill="#ffe0a2" d="m32 54 18-15 17 15Z"/>
    <path fill="#fffbe6" d="M32 30q1-2 3-2h30q2 0 3 2L50 45Z"/>
    <circle cx="50" cy="44" r="5" fill="#e85536"/>
    <circle cx="49" cy="43" r="1.5" fill="#ffb065" stroke="none"/>
  </g>`;

const plates = { bread, light, post };

const owl = `
  ${paired(`<path fill="#cb5b35" d="m26 59-14 36 14-5 7 8 15-27Z"/>
    <path d="m17 90 12-29" stroke="#ffd678" stroke-width="3"/>`)}
  <circle cx="50" cy="45" r="43" fill="#f2ae35" stroke-width="3"/>
  <path d="M12 57A40 40 0 0 1 83 23" stroke="#fff1a1" stroke-width="4"/>
  <path d="M13 60A40 40 0 0 0 89 51" stroke="#a85a28" stroke-width="4"/>
  <circle cx="50" cy="45" r="37" fill="#164f53"/>
  <circle cx="50" cy="45" r="33.5" stroke="#70ac98" stroke-width="1.4" stroke-dasharray="1 4"/>
  <path d="M21 51q0-30 29-30t29 30l2 9-6-1q-4 13-25 15-21-2-25-15l-6 1Z" fill="#b77442"/>
  <path d="M50 41Q34 26 25 41q-4 10 1 16l-2 4 7-1q4 7 12 7l7 5 7-5q8 0 12-7l7 1-2-4q5-6 1-16-9-15-25 0Z" fill="#fff2c8" stroke="none"/>
  ${paired(`
    <path d="M47 45Q36 21 21 22L16 15q-5 16 3 19l-4 1q5 5 14 3l-2-4Q40 38 47 45Z" fill="#318a81"/>
    <path d="M19 24q4 8 13 7t12 9" stroke="#acd4ad" stroke-width="2.2"/>
    <path d="M28 42q7-7 17 4 0 11-10 9-7-2-7-13Z" fill="#ffb526"/>
    <ellipse cx="38" cy="48" rx="4.8" ry="6.3" fill="#1b3436" stroke="none"/>
    <circle cx="36.5" cy="45.5" r="1.8" fill="#fffde4" stroke="none"/>
    <path d="M26 40q8-7 18 5" stroke-width="3.2"/>
    <path d="m30 57 3 1m2-1 2 2" stroke="#db9e61"/>
    <circle cx="41" cy="23" r="8" fill="#ffd15d"/>
    <circle cx="41" cy="23" r="5.1" fill="#82c3c5" stroke-width="1.3"/>
    <path d="m38 24 4-4" stroke="#fff" stroke-width="2.5"/>
  `)}
  <path d="M43 54q7-16 14 0l-7 9Z" fill="#f4a635" stroke-width="2"/>
  <path d="m47 53 3-3" stroke="#ffe27d"/>
  ${paired(`<g fill="#f8bd44" stroke="#804520" stroke-width="1.3">
    <path d="M49 76Q17 80 12 47" stroke="#feda6e"/>
    <path d="M14 55Q4 47 12 37q6 8 2 18Zm6 12Q6 62 8 52q10 5 12 15Zm1-1Q14 55 20 49q7 8 1 17Zm10 8Q17 76 15 66q11-1 16 8Zm0-1q-11-6-5-15 8 8 5 15Zm12 5Q33 85 25 76q12-5 18 2Z"/>
    <path d="M49 73q-17-11-14 0-3 12 14 2Z" stroke-width="2"/>
  </g>`)}
  <path fill="#ffdd71" d="m43 72-5-2 3 5m16-3 5-2-3 5" stroke="#a55f22" stroke-width="1.4"/>
  <circle cx="50" cy="74" r="5" fill="#ffce51"/>
  <circle cx="48.6" cy="72.3" r="1.7" fill="#ffface" stroke="none"/>
  <path d="m14 30 1.8 4.5L20 36l-4.2 1.5L14 42l-1.5-4.5L8 36l4.5-1.5ZM85 22l2.5 6 6 2-6 2.5-2.5 6-2-6-6-2.5 6-2Z" fill="#fffad7" stroke="none"/>`;

export function postage(kind) {
  const medal = kind === 'owl';
  if (!medal && !Object.hasOwn(plates, kind)) return '';
  const art = medal ? owl : `
    <path d="${paper}" fill="#fff5ce"/>
    ${plates[kind]}
    <rect x="10" y="10" width="80" height="92" stroke-width="2.8"/>
    <rect x="7.5" y="7.5" width="85" height="97" stroke="#ad713d" stroke-width="1"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" class="postage" aria-hidden="true"
    viewBox="0 0 100 ${medal ? 100 : 112}" fill="none" stroke="#173e42"
    stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">${art}</svg>`;
}
