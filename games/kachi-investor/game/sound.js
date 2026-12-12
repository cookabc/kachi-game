// Original, optional Web Audio cues. No audio context exists before player input.
let context, master, current, paper, startedAt;
let enabled = false;
const key = 'kachi:sound';
try { enabled = localStorage.getItem(key) === 'on'; } catch {}

// Each cue owns its gain. A short fade silences even its future notes, so
// turning sound back on cannot resurrect the previous round's celebration.
function hush() {
  if (!current) return;
  const now = context.currentTime;
  // A burst of inputs can land in one audio quantum. Cancel an unplayed
  // cue outright so its attack never stacks with the winning input.
  if (now === startedAt) current.gain.setValueAtTime(0, now);
  else {
    current.gain.setValueAtTime(1, now);
    current.gain.linearRampToValueAtTime(0, now + 0.008);
  }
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
      context = new AudioContext({ latencyHint: 'interactive' });
      master = context.createGain();
      master.gain.value = 0.09;
      master.connect(context.destination);
      paper = paperBuffer();
    }
    if (context.state === 'suspended') context.resume().catch(() => {});
    current = context.createGain();
    current.connect(master);
    const start = context.currentTime;
    startedAt = start;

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
    function rustle(delay, level, attack = 0.012) {
      const source = context.createBufferSource();
      source.buffer = paper;
      strike(source, delay, paper.duration, level, attack);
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
    function coin(delay, pitch, level) {
      // Two inharmonic, quickly damped partials give the rim a metallic ring.
      note(delay, pitch, 0.19, level);
      note(delay, pitch * 2.38, 0.083, level * 0.39);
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
      // The envelope unfolds just before the final chord.
      rustle(0.72, 0.78, 0.032);
      rustle(0.78, 0.51);
      note(0.81, 1047, 0.53, 0.49);
      note(0.81, 659, 0.49, 0.23);
      note(0.81, 523, 0.52, 0.32);
    } else if (cue === 'brake') {
      // A slipping pulley accelerates until the wooden catch hits at 350 ms.
      rustle(0, 0.67);
      const wheel = context.createOscillator();
      wheel.frequency.setValueAtTime(730, start);
      wheel.frequency.exponentialRampToValueAtTime(205, start + 0.32);
      strike(wheel, 0, 0.35, 0.36, 0.16);
      for (const t of [0.078, 0.17, 0.24, 0.29, 0.325]) note(t, 470, 0.036, 0.22, 375);
      rustle(0.35, 0.74, 0.005);
      note(0.35, 224, 0.20, 0.78, 138);
      note(0.35, 495, 0.10, 0.30, 411);
    } else if (cue === 'empty') {
      rustle(0, 0.58);
      coin(0.02, 1568, 0.33);
      coin(0.11, 1319, 0.35);
      coin(0.18, 1047, 0.32);
      coin(0.24, 880, 0.28);
      coin(0.42, 698, 0.51);
      coin(0.50, 698, 0.19);
      stamp(0.64);
      note(0.69, 262, 0.44, 0.60, 247);
    } else if (cue === 'gift') {
      rustle(0, 0.48);
      note(0.02, 784, 0.25, 0.55);
      note(0.115, 988, 0.26, 0.55);
      note(0.21, 1319, 0.45, 0.45);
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
  const label = button.querySelector('span') || button;
  function sync() {
    label.textContent = enabled ? '音效开' : '音效关';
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

export function receiptSound(result, outcome, mood) {
  if (mood === 'win') return play('won');
  if (mood === 'empty' || mood === 'gift' || (mood === 'brake' && !outcome)) return play(mood);
  play(outcome || (result.points === result.maxPoints ? 'sealed' : 'missed'));
}
