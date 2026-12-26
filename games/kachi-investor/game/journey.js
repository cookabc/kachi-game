export function replayJourney({rules, kernel, tier, seed, actions, finished = false}) {
  if (!Number.isSafeInteger(seed) || seed <= 0 || seed > 0xffffffff) return null;
  if (!rules.TIERS.includes(tier)) return null;
  if (!Array.isArray(actions) || !actions.length || actions.length > rules.PHASES.length) return null;
  const replay = kernel({...rules, init: (initial, tools) => rules.init(initial, tools, tier.difficulty)});
  replay.api.reset(seed);
  for (const id of actions) {
    if (typeof id !== 'string' || id.length > 64 || !replay.api.step(id)) return null;
  }
  return Boolean(replay.S.outcome) === finished ? replay.api.snapshot() : null;
}
