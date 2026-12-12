// Native modal dialogs own Escape and Tab. Prevent holding a key from playing
// consecutive tickets as focus moves from one stop to the next.
window.addEventListener('keydown', (event) => {
  document.documentElement.dataset.input = 'keyboard';
  if (event.repeat && ['Enter', ' '].includes(event.key)) event.preventDefault();
}, true);
window.addEventListener('pointerdown', () => { document.documentElement.dataset.input = 'pointer'; }, true);
