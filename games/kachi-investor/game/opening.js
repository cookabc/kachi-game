// Run before the module graph. A failed import cannot reach main's catch.
(() => {
  const note = document.getElementById('opening-note');
  const retry = document.querySelector('#opening a');
  const slow = setTimeout(() => {
    note.textContent = '街灯还没全亮。再等一会儿，或重新开门。';
    retry.hidden = false;
  }, 6000);

  function stop() {
    clearTimeout(slow);
    window.removeEventListener('error', scriptError, true);
    window.removeEventListener('kachi-boot-error', failed);
    window.removeEventListener('kachi-ready', stop);
  }
  function failed() {
    stop();
    note.textContent = '委托单没送到。检查连接，再试一次吧！';
    retry.hidden = false;
  }
  function scriptError(event) {
    if (event.target instanceof HTMLScriptElement) failed();
  }
  window.addEventListener('error', scriptError, true);
  window.addEventListener('kachi-boot-error', failed);
  window.addEventListener('kachi-ready', stop);
})();
