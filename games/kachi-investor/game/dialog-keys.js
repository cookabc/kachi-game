window.addEventListener('keydown', (event) => {
  document.documentElement.dataset.input = 'keyboard';
  if (event.repeat && ['Enter', ' '].includes(event.key)) event.preventDefault();
}, true);
window.addEventListener('pointerdown', () => { document.documentElement.dataset.input = 'pointer'; }, true);
