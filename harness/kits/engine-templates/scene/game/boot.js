(() => {
  const query = new URLSearchParams(location.search);
  const seed = Number(query.get('seed') ?? 1);
  const kernel = window.GAKernel(window.GAME_RULES);
  kernel.api.reset(seed);
  window.__GA_READY__ = false;
  window.__GA__ = kernel.api;
  window.GAYard = { kernel, query, seed };
})();
