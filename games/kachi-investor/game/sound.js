// Short original cues. Sound starts only on a user gesture, and is optional
// even in browsers that deny audio or local storage.
let context;
let volume;
let enabled = false;
const key = 'kachi:sound';
try { enabled = localStorage.getItem(key) === 'on'; } catch {}

function play(notes) {
  if (!enabled || !window.AudioContext) return;
  try {
    if (!context) {
      context = new AudioContext();
      volume = context.createGain();
      volume.connect(context.destination);
    }
    if (context.state === 'suspended') context.resume().catch(() => {});
    volume.gain.value = 0.09;
    for (const [pitch, delay, duration, type = 'sine'] of notes) {
      const at = context.currentTime + delay;
      const voice = context.createOscillator();
      const envelope = context.createGain();
      voice.type = type;
      voice.frequency.value = pitch;
      envelope.gain.setValueAtTime(0, at);
      envelope.gain.linearRampToValueAtTime(1, at + 0.006);
      envelope.gain.exponentialRampToValueAtTime(0.001, at + duration);
      voice.connect(envelope).connect(volume);
      voice.start(at);
      voice.stop(at + duration);
    }
  } catch { /* The receipt remains the authoritative feedback. */ }
}

export function setupSound(button) {
  function sync() {
    button.textContent = enabled ? '音效开' : '音效关';
    button.setAttribute('aria-pressed', String(enabled));
  }
  sync();
  button.addEventListener('click', () => {
    enabled = !enabled;
    if (!enabled && volume) volume.gain.value = 0;
    try { localStorage.setItem(key, enabled ? 'on' : 'off'); } catch {}
    sync();
    play([[660, 0, 0.18], [880, 0.08, 0.25]]);
  });
}

export function receiptSound(result, outcome) {
  const thump = [138, 0, 0.09, 'triangle'];
  const sealed = result.points === result.maxPoints;
  if (outcome === 'won') play([thump, [523, 0.04, 0.25], [659, 0.14, 0.25], [784, 0.24, 0.44]]);
  else if (outcome === 'lost') play([thump, [392, 0.04, 0.25], [294, 0.17, 0.38]]);
  else if (sealed) play([thump, [784, 0.05, 0.22], [1046, 0.13, 0.24]]);
  else play([thump, [330, 0.05, 0.2, 'triangle']]);
}
