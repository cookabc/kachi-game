// Original, optional Web Audio cues. No audio context exists before player input.
let context, master, current, paper;
let enabled = false;
const key = 'kachi:sound';
try { enabled = localStorage.getItem(key) === 'on'; } catch {}

// Each cue owns its gain. A short fade silences even its future notes, so
// turning sound back on cannot resurrect the previous round's celebration.
function hush() {
  if (!current) return;
  const now = context.currentTime;
  current.gain.setValueAtTime(1, now);
  current.gain.linearRampToValueAtTime(0, now + 0.008);
  current = null;
}

// Two soft bands of deterministic noise give the ticket a dry paper sound.
// This has its own sequence and never consumes any game randomness.
function paperBuffer() {
  const rate = context.sampleRate;
  const buffer = context.createBuffer(1, Math.ceil(rate * 0.12), rate);
  const samples = buffer.getChannelData(0);
  let state = 743, fast = 0, slow = 0;
  for (let i = 0; i < samples.length; i++) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const noise = state / 2147483648 - 1;
    fast += (noise - fast) * 0.48;
    slow += (noise - slow) * 0.12;
    samples[i] = fast - slow;
  }
  return buffer;
}

function play(cue) {
  hush();
  if (!enabled || !window.AudioContext) return;
  try {
    if (!context || context.state === 'closed') {
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.09;
      master.connect(context.destination);
      paper = paperBuffer();
    }
    if (context.state === 'suspended') context.resume().catch(() => {});
    current = context.createGain();
    current.connect(master);
    const start = context.currentTime;

    function strike(voice, delay, length, level, attack = 0.005) {
      const at = start + delay;
      const envelope = context.createGain();
      envelope.gain.setValueAtTime(0, at);
      envelope.gain.linearRampToValueAtTime(level, at + attack);
      envelope.gain.exponentialRampToValueAtTime(0.0001, at + length);
      voice.connect(envelope).connect(current);
      voice.start(at);
      voice.stop(at + length);
    }
    function rustle(delay, level) {
      const source = context.createBufferSource();
      source.buffer = paper;
      strike(source, delay, paper.duration, level, 0.012);
    }
    function note(delay, pitch, length, level, endPitch = pitch) {
      const voice = context.createOscillator();
      voice.frequency.setValueAtTime(pitch, start + delay);
      if (pitch !== endPitch) {
        voice.frequency.exponentialRampToValueAtTime(endPitch, start + delay + length * 0.45);
      }
      strike(voice, delay, length, level);
    }
    function stamp(delay) {
      rustle(delay, 0.55);
      note(delay, 225, 0.14, 0.88, 105);
      note(delay, 492, 0.08, 0.31, 320);
    }

    if (cue === 'on') {
      note(0, 660, 0.18, 0.70);
      note(0.08, 880, 0.25, 0.62);
    } else if (cue === 'won') {
      rustle(0, 0.56);
      stamp(0.28);
      note(0.36, 523, 0.32, 0.74);
      note(0.48, 659, 0.34, 0.72);
      note(0.60, 784, 0.40, 0.66);
      note(0.78, 1047, 0.56, 0.53);
      note(0.78, 523, 0.55, 0.36);
    } else if (cue === 'lost') {
      rustle(0, 0.50);
      note(0.05, 392, 0.21, 0.58, 349);
      stamp(0.26);
      note(0.31, 262, 0.44, 0.60, 247);
    } else if (cue === 'sealed') {
      stamp(0);
      note(0.06, 659, 0.21, 0.60);
      note(0.14, 880, 0.24, 0.52);
    } else {
      rustle(0, 0.65);
      note(0.04, 349, 0.23, 0.58, 294);
    }
  } catch { /* Receipts still carry every result if audio is unavailable. */ }
}

export function setupSound(button) {
  function sync() {
    button.textContent = enabled ? '音效开' : '音效关';
    button.setAttribute('aria-pressed', String(enabled));
  }
  sync();
  window.addEventListener('ga:run-state', hush);
  window.addEventListener('pagehide', hush);
  button.addEventListener('click', () => {
    enabled = !enabled;
    try { localStorage.setItem(key, enabled ? 'on' : 'off'); } catch {}
    sync();
    play('on');
  });
}

export function receiptSound(result, outcome) {
  play(outcome || (result.points === result.maxPoints ? 'sealed' : 'missed'));
}
