/* Kachi 交易街 · painted street layer.
 *
 * The town plate is a hand-painted backdrop; this module keeps it alive with a few slow
 * light layers (cloud shadow, station lantern, drift motes) so the street breathes without
 * moving the whole picture. Everything is drawn in CSS pixels scaled by devicePixelRatio,
 * and every anchor is expressed in plate coordinates so labels stay pinned to their
 * buildings at any viewport size.
 */

import { seededRandom } from './env-runtime.mjs';

// rules.js is a plain script that runs before this module, so the shared clamp is there.
const RULES = window.GAME_RULES;

const PLATE_URL = 'assets/market-town.png';

// Where the painted buildings sit on the plate (u, v in 0..1 of the image).
const ANCHORS = {
  exchange: [0.18, 0.335],
  broker: [0.5, 0.325],
  vault: [0.83, 0.335],
};

// Station 0..5 → the building the commission points at, and the lantern colour.
const STATION_LOOK = [
  { anchor: 'broker', tint: [246, 214, 138] },
  { anchor: 'exchange', tint: [238, 196, 132] },
  { anchor: 'exchange', tint: [238, 196, 132] },
  { anchor: 'broker', tint: [246, 214, 138] },
  { anchor: 'exchange', tint: [238, 196, 132] },
  { anchor: 'vault', tint: [212, 226, 186] },
];

const CLOUDS = [
  { u: 0.14, v: 0.2, w: 0.56, h: 0.26, speed: 0.012, alpha: 0.1 },
  { u: 0.62, v: 0.34, w: 0.46, h: 0.22, speed: -0.009, alpha: 0.085 },
  { u: 0.4, v: 0.08, w: 0.7, h: 0.3, speed: 0.006, alpha: 0.06 },
];

const MOTES = 24;

// Coin piles painted on the plate; the glints sit on them so the light lands on metal.
// A merchant's paper pinwheel is planted by the bench: it turns all day, and it is the
// one piece of the street that moves fast enough to read as alive at a glance.
const PINWHEEL = { at: [0.115, 0.5], r: 0.05, spin: 3.0 };
// Pennants: one on the awning between the bourse and the broker, one on the vault parapet.
// The awning one keeps the second beat of movement near the pinwheel for a portrait window;
// the vault one stands in the band the page never covers at any review size, so the street
// keeps a fast, unmistakable pulse of life behind the sheet on the tallest stops too.
const PENNANTS = [
  { at: [0.352, 0.296], size: 0.052, swing: 2.1 },
  { at: [0.858, 0.225], size: 0.05, swing: 2.45 },
];
// The trolley runs the low pavement, and speed is how many canvas widths it crosses per
// second. It rides just under the sheet and the ticket rail (see tramLane) rather than a
// fixed fraction, because the paper is not the same height on a decision and a receipt.
const TRAM = { speed: 0.085 };

const COINS = [
  { at: [0.596, 0.573], r: 0.014, spin: 3.1, phase: 0 },
  { at: [0.712, 0.603], r: 0.012, spin: -2.6, phase: 1.3 },
];

// The click's answer bursts from the street's open right side. The sheet covers the left of
// the plate at every review size, so a burst drawn over a coin there would be hidden behind
// the page and the street would look like it ignored the stamp.
const BURST_AT = [0.86, 0.44];

export function createStreet(canvas, { onFirstPaint } = {}) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const plate = new Image();
  const random = seededRandom(20261211);
  const motes = Array.from({ length: MOTES }, () => ({
    u: random(), v: 0.35 + random() * 0.62, r: 1.4 + random() * 3,
    speed: 0.03 + random() * 0.05, phase: random() * Math.PI * 2, alpha: 0.22 + random() * 0.32,
  }));
  let width = 0;
  let height = 0;
  let dpr = 1;
  let base = null;
  let loaded = false;
  let station = 0;
  let burstAt = -1e4;
  let paintedOnce = false;
  let handle = 0;
  const motionQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  // Read the preference on every frame: engines that apply it late still get a still street
  // from the first paint onwards, so nothing ever drifts behind the player's back.
  const reducedMotion = () => Boolean(motionQuery?.matches);

  function fit() {
    const rect = canvas.getBoundingClientRect();
    const nextW = Math.max(1, Math.round(rect.width));
    const nextH = Math.max(1, Math.round(rect.height));
    // Two backing surfaces are kept, so cap the pixel budget on high-DPI displays.
    dpr = Math.min(window.devicePixelRatio || 1, Math.sqrt(5000000 / (nextW * nextH)));
    if (nextW === width && nextH === height && canvas.width === Math.round(nextW * dpr)) return false;
    width = nextW;
    height = nextH;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    base = null;
    return true;
  }

  // Plate → CSS pixels, using the same cover fit as the base painting.
  function cover() {
    const iw = plate.naturalWidth || 1536;
    const ih = plate.naturalHeight || 1024;
    const scale = Math.max(width / iw, height / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    return { dx: (width - dw) / 2, dy: (height - dh) * 0.46, dw, dh };
  }

  function point([u, v]) {
    const { dx, dy, dw, dh } = cover();
    return [dx + u * dw, dy + v * dh];
  }

  function paintBase() {
    base = document.createElement('canvas');
    base.width = canvas.width;
    base.height = canvas.height;
    const g = base.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#b3cdc7';
    g.fillRect(0, 0, width, height);
    if (loaded) {
      const { dx, dy, dw, dh } = cover();
      g.drawImage(plate, dx, dy, dw, dh);
    }
    // Late-afternoon warmth from the upper left, gentle in the corners.
    const sun = g.createRadialGradient(width * 0.2, height * 0.05, 0, width * 0.2, height * 0.05, height * 0.95);
    sun.addColorStop(0, 'rgba(255, 236, 188, 0.34)');
    sun.addColorStop(0.55, 'rgba(255, 226, 170, 0.12)');
    sun.addColorStop(1, 'rgba(255, 226, 170, 0)');
    g.fillStyle = sun;
    g.fillRect(0, 0, width, height);
    // Ground haze so the street sits under the panels instead of floating behind them.
    const haze = g.createLinearGradient(0, height * 0.62, 0, height);
    haze.addColorStop(0, 'rgba(16, 51, 57, 0)');
    haze.addColorStop(1, 'rgba(16, 51, 57, 0.26)');
    g.fillStyle = haze;
    g.fillRect(0, height * 0.62, width, height * 0.38);
    const vig = g.createRadialGradient(width * 0.5, height * 0.46, height * 0.32, width * 0.5, height * 0.5, height * 0.95);
    vig.addColorStop(0, 'rgba(12, 40, 44, 0)');
    vig.addColorStop(1, 'rgba(12, 40, 44, 0.22)');
    g.fillStyle = vig;
    g.fillRect(0, 0, width, height);
    // Paper grain: a fixed dot layer keeps large areas from reading as flat colour.
    const grain = seededRandom(7);
    g.fillStyle = 'rgba(255, 249, 232, 0.05)';
    for (let i = 0; i < 2600; i += 1) {
      g.fillRect(Math.floor(grain() * width), Math.floor(grain() * height), 2, 2);
    }
  }

  function cloud(t, index) {
    const { dw, dh } = cover();
    const spec = CLOUDS[index];
    const drift = ((spec.u + spec.speed * t + 1.4) % 2.4) - 0.7;
    const x = drift * width;
    const y = (spec.v + Math.sin(t * 0.06 + index) * 0.02) * height;
    const rx = spec.w * dw * 0.5;
    const ry = spec.h * dh * 0.5;
    const g = ctx.createRadialGradient(x, y, Math.min(rx, ry) * 0.15, x, y, Math.max(rx, ry));
    g.addColorStop(0, `rgba(18, 52, 58, ${spec.alpha})`);
    g.addColorStop(0.6, `rgba(18, 52, 58, ${spec.alpha * 0.45})`);
    g.addColorStop(1, 'rgba(18, 52, 58, 0)');
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / Math.max(rx, 1));
    ctx.translate(-x, -y);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(rx, ry), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function lantern(t) {
    // The station lantern breathes: a warm halo marks the stop the commission points at,
    // so the eye finds the building before it reads a word.
    const spec = STATION_LOOK[station % STATION_LOOK.length];
    const [ax, ay] = point(ANCHORS[spec.anchor]);
    const [r, g, b] = spec.tint;
    const pulse = reducedMotion() ? 0.62 : 0.44 + 0.32 * Math.sin(t * 2.4);
    const radius = Math.min(width, height) * 0.12;
    const glow = ctx.createRadialGradient(ax, ay, radius * 0.08, ax, ay, radius);
    glow.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${0.52 * pulse})`);
    glow.addColorStop(0.55, `rgba(${r}, ${g}, ${b}, ${0.24 * pulse})`);
    glow.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(ax, ay, radius, 0, Math.PI * 2);
    ctx.fill();
    // A lit pane on the targeted building.
    ctx.fillStyle = `rgba(255, 246, 214, ${0.3 + 0.4 * pulse})`;
    ctx.beginPath();
    ctx.arc(ax, ay - radius * 0.24, Math.max(2, Math.min(width, height) * 0.013), 0, Math.PI * 2);
    ctx.fill();
  }

  function pinwheel(t) {
    // A merchant's paper pinwheel planted by the bench: six hard-edged blades, painted in
    // the palette, turning fast enough to read as alive at a glance.
    const [cx, cy] = point(PINWHEEL.at);
    const r = Math.max(Math.min(width, height) * PINWHEEL.r, Math.max(width, height) * 0.032);
    const angle = t * PINWHEEL.spin;
    ctx.strokeStyle = 'rgba(122, 148, 96, 0.95)';
    ctx.lineWidth = Math.max(2, r * 0.11);
    ctx.beginPath();
    ctx.moveTo(cx, cy + r * 0.1);
    ctx.lineTo(cx + r * 0.1, cy + r * 2.6);
    ctx.stroke();
    ctx.lineWidth = Math.max(1, r * 0.06);
    ctx.strokeStyle = 'rgba(23, 62, 66, 0.7)';
    for (let i = 0; i < 6; i += 1) {
      const a = angle + (i / 6) * Math.PI * 2;
      const [tx, ty] = [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
      const [lx, ly] = [cx + Math.cos(a - 0.4) * r * 0.2, cy + Math.sin(a - 0.4) * r * 0.2];
      const [rx, ry] = [cx + Math.cos(a + 0.4) * r * 0.2, cy + Math.sin(a + 0.4) * r * 0.2];
      ctx.fillStyle = i % 2 ? '#fff8e6' : '#edbe58';
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(lx, ly);
      ctx.lineTo(rx, ry);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = '#ac3b38';
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(2.4, r * 0.16), 0, Math.PI * 2);
    ctx.fill();
  }

  function pennant(t, spec) {
    // A cloth pennant: a pole, a two-tone flag and a ripple that travels along its edge, so
    // the moving beats sit away from the pinwheel and clear of the page.
    const [cx, cy] = point(spec.at);
    const size = Math.max(Math.min(width, height) * spec.size, Math.max(width, height) * 0.038);
    ctx.strokeStyle = 'rgba(23, 62, 66, 0.85)';
    ctx.lineWidth = Math.max(2, size * 0.1);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx, cy + size * 1.7);
    ctx.stroke();
    const wave = (phase) => Math.sin(t * spec.swing + phase) * size * 0.22;
    const tip = cx + size * 1.6;
    const flap = (offset, phase) => cy + size * 0.16 + offset + wave(phase);
    ctx.lineWidth = Math.max(1, size * 0.06);
    for (const [fill, lift, phase] of [['#fff8e6', 0, 0], ['#ac3b38', size * 0.3, 0.9]]) {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(cx, cy + lift);
      ctx.quadraticCurveTo(cx + size * 0.8, flap(lift, phase) - size * 0.12, tip, flap(lift, phase));
      ctx.quadraticCurveTo(cx + size * 0.8, flap(lift, phase) + size * 0.12, cx, cy + lift + size * 0.3);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(23, 62, 66, 0.75)';
      ctx.stroke();
    }
    ctx.fillStyle = '#edbe58';
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(2, size * 0.13), 0, Math.PI * 2);
    ctx.fill();
  }

  function glints(t) {
    // Four-point stars turning on the coin piles: the light lands on metal, not on paint.
    for (const coin of COINS) {
      const [x, y] = point(coin.at);
      const size = Math.min(width, height) * coin.r;
      const pulse = Math.sin(t * coin.spin + coin.phase);
      if (pulse <= 0.02) continue;
      const alpha = 0.3 + 0.6 * pulse;
      const reach = size * (0.6 + 0.6 * pulse);
      ctx.fillStyle = `rgba(255, 250, 230, ${alpha})`;
      ctx.beginPath();
      ctx.moveTo(x, y - reach);
      ctx.quadraticCurveTo(x + reach * 0.16, y - reach * 0.16, x + reach, y);
      ctx.quadraticCurveTo(x + reach * 0.16, y + reach * 0.16, x, y + reach);
      ctx.quadraticCurveTo(x - reach * 0.16, y + reach * 0.16, x - reach, y);
      ctx.quadraticCurveTo(x - reach * 0.16, y - reach * 0.16, x, y - reach);
      ctx.fill();
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
      ctx.beginPath();
      ctx.arc(x, y, Math.max(1.2, size * 0.22 * pulse), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drift(t) {
    for (const mote of motes) {
      const cycle = (mote.v - t * mote.speed) % 1;
      const v = cycle < 0 ? cycle + 1 : cycle;
      const [x, y] = point([mote.u + Math.sin(t * 0.5 + mote.phase) * 0.02, v]);
      const alpha = mote.alpha * Math.min(1, Math.max(0, (v - 0.32) * 3)) * (0.55 + 0.45 * Math.sin(t * 5.2 + mote.phase));
      ctx.fillStyle = `rgba(255, 244, 206, ${Math.max(0, alpha)})`;
      ctx.beginPath();
      ctx.arc(x, y, mote.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /* Reading the sheet and the rail costs a layout pass, and this runs inside a frame
   callback: measuring every frame is what the trolley's lane used to do. The lane is cached
   and re-measured only when one of the two boxes changes size or the canvas is refitted. */
  let lane = 0;
  let laneDirty = true;

  function measureLane() {
    const top = canvas.getBoundingClientRect().top;
    let floor = 0;
    for (const node of [document.getElementById('commission'), document.getElementById('tickets')]) {
      if (!node || node.hidden) continue;
      const box = node.getBoundingClientRect();
      if (box.height > 0) floor = Math.max(floor, box.bottom - top);
    }
    // The pavement strip under the sheet and the ticket rail. The receipt makes the paper
    // taller than a decision does, so the lane follows the boxes instead of a fixed
    // fraction: the trolley must never disappear behind the page it answers.
    lane = Math.min(height - 26, Math.max(height * 0.78, floor + 26));
  }

  function tram(t) {
    // A paper trolley runs the low street at a walking pace, so the street keeps a visible
    // pulse of movement on every screen it is played on.
    if (laneDirty) {
      measureLane();
      laneDirty = false;
    }
    const w = Math.max(width * 0.1, 120);
    const h = w * 0.22;
    const span = w * 1.6;
    const x = ((t * TRAM.speed) % 1 + 1) % 1 * (width + span) - span * 0.8;
    const y = lane - h * 0.5;
    ctx.fillStyle = 'rgba(23, 62, 66, 0.16)';
    ctx.beginPath();
    ctx.ellipse(x + w * 0.5, y + h * 0.96, w * 0.46, h * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#17454a';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, h * 0.3);
    ctx.fill();
    ctx.fillStyle = '#fff8e6';
    ctx.beginPath();
    ctx.roundRect(x + w * 0.07, y + h * 0.16, w * 0.86, h * 0.34, h * 0.12);
    ctx.fill();
    for (let i = 0; i < 3; i += 1) {
      ctx.fillStyle = '#edbe58';
      ctx.fillRect(x + w * (0.12 + i * 0.26), y + h * 0.22, w * 0.18, h * 0.22);
    }
    ctx.fillStyle = '#ac3b38';
    ctx.fillRect(x + w * 0.04, y + h * 0.58, w * 0.92, h * 0.16);
    ctx.fillStyle = '#12332f';
    for (const cx of [x + w * 0.24, x + w * 0.76]) {
      ctx.beginPath();
      ctx.arc(cx, y + h * 0.92, h * 0.16, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function sparks(t) {
    // With motion switched off the receipt answers the click instead; a frozen burst
    // would only leave a ring of dots that changes when it finally clears.
    if (reducedMotion()) return;
    const age = (t * 1000 - burstAt) / 1000;
    if (age < 0 || age > 0.55) return;
    // The ring travels fast on purpose: a slow one reads as a still image between frames.
    const held = age * 2.4;
    // Deep ink against cream pavement keeps the burst readable at a glance; the pale
    // station tints that read well as paper accents vanish on the street.
    const [x, y] = point(BURST_AT);
    const reach = Math.min(width, height) * 0.24;
    const fade = Math.max(0, 1 - Math.max(0, age - 0.3) / 0.25);
    for (let i = 0; i < 18; i += 1) {
      const angle = (i / 18) * Math.PI * 2 + held * 0.9;
      const distance = (0.12 + held * 0.95) * reach;
      ctx.fillStyle = `rgba(23, 62, 66, ${0.8 * fade})`;
      ctx.beginPath();
      ctx.arc(x + Math.cos(angle) * distance, y + Math.sin(angle) * distance * 0.72 - held * 18, 4.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(172, 59, 56, ${0.85 * fade})`;
      ctx.beginPath();
      ctx.arc(x + Math.cos(angle) * distance * 0.86, y + Math.sin(angle) * distance * 0.6 - held * 15, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // The kernel may be ready at a different point in page load on each run.
  // Start the street at the same point in its cycle, including on replay.
  const playTime = () => window.GAPlayTime?.() ?? performance.now();
  let origin = playTime();
  const clock = () => Math.max(0, playTime() - origin);
  let lastPaint = -1;
  function paint() {
    if (!width || !height) fit();
    // Ready and pause freeze the kernel clock. A still street needs repainting
    // only when the image, layout, station, or motion preference changes.
    const t = clock() / 1000;
    const t2 = reducedMotion() ? 0 : t;
    if (base && !laneDirty && lastPaint === t2) return;
    lastPaint = t2;
    if (!base) paintBase();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (base) ctx.drawImage(base, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (let i = 0; i < CLOUDS.length; i += 1) cloud(t2, i);
    lantern(t2);
    pinwheel(t2);
    for (const spec of PENNANTS) pennant(t2, spec);
    glints(t2);
    drift(t2);
    tram(t2);
    sparks(t);
    if (!paintedOnce) {
      paintedOnce = true;
      onFirstPaint?.();
    }
  }

  plate.addEventListener('load', () => {
    loaded = true;
    base = null;
  });
  plate.src = PLATE_URL;

  const resize = new ResizeObserver(() => fit());
  resize.observe(canvas);
  fit();

  /* The sheet is replaced on every decision and the rail on every stop, so both are watched
   for size: the lane is only re-measured when one of them actually changed. */
  const boxes = new ResizeObserver(() => { laneDirty = true; });
  const watchBoxes = () => {
    for (const id of ['commission', 'tickets']) {
      const node = document.getElementById(id);
      if (node) boxes.observe(node);
    }
  };
  watchBoxes();
  window.addEventListener('resize', () => { laneDirty = true; });

  function loop() {
    handle = requestAnimationFrame(loop);
    paint();
  }
  handle = requestAnimationFrame(loop);

  return {
    point,
    reset() {
      origin = playTime();
      burstAt = -1e4;
      laneDirty = true;
      lastPaint = -1;
    },
    setStation(next) {
      // rules.js loads before this module, and main.js checks the two tables agree.
      station = RULES.clampStop(next);
      laneDirty = true;
      lastPaint = -1;
    },
    stamp() {
      burstAt = clock();
    },
    stop() {
      cancelAnimationFrame(handle);
      resize.disconnect();
      boxes.disconnect();
    },
  };
}
