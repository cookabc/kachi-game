// Run before the shared kernel: Escape closes the native source dialog without resuming play.
window.addEventListener('keydown', (event) => {
  const dialog=document.getElementById('sources');
  if(event.key==='Escape'&&dialog?.open){event.preventDefault();event.stopImmediatePropagation();dialog.close();}
},true);
// Keep keyboard focus visible without painting a keyboard ring after every mouse/touch choice.
window.addEventListener('pointerdown',()=>{document.documentElement.dataset.input='pointer';},true);
window.addEventListener('keydown',()=>{document.documentElement.dataset.input='keyboard';},true);
