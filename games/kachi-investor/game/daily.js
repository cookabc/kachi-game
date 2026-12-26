const calendarDate = date => typeof date === 'string' && /^[1-9]\d{3}-\d{2}-\d{2}$/.test(date)
  && Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0,10) === date;
const pad = n => String(n).padStart(2, '0');
const pairs = Array.from({length:5}, (_, i) =>
  Array.from({length:5-i}, (_, j) => [i, i + j + 1])).flat();

export function localDay(now = new Date()) {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function shiftDay(date, offset) {
  const value = new Date(date);
  value.setUTCDate(value.getUTCDate() + offset);
  return value.toISOString().slice(0,10);
}

export function dailyOffer(date, latest = localDay()) {
  if (!calendarDate(date) || date > latest) return null;
  const ordinal = Math.floor(Date.parse(date) / 86400000);
  const index = (ordinal * 7 % pairs.length + pairs.length) % pairs.length;
  return { date, seed: Number(date.replaceAll('-', '')), stops: [...pairs[index]], target: 80 };
}

export function dailyVerdict(day, run) {
  const missing = day.stops.filter(index => {
    const record = run.records[index];
    return !record || record.points !== record.maxPoints;
  });
  const complete = run.outcome === 'won' && run.score >= day.target && missing.length === 0;
  return { complete, missing };
}

function outranks(day, run, previous) {
  if (!previous) return true;
  const rank = state => [
    Number(dailyVerdict(day, state).complete), Number(state.outcome === 'won'), state.score, state.cash,
  ];
  const next = rank(run), best = rank(previous);
  const diff = next.findIndex((number, i) => number !== best[i]);
  return diff !== -1 && next[diff] > best[diff];
}

export function dailyBook({ rules, kernel, version, storage }) {
  const key = 'kachi-investor:daily:v1';
  const recent = 14;
  const tier = rules.TIERS.find(t => t.id === 'practice');

  function replay(day, actions, finished) {
    if (!Array.isArray(actions) || !actions.length || actions.length > rules.PHASES.length) return null;
    const game = kernel({ ...rules, init: (seed, tools) => rules.init(seed, tools, tier.difficulty) });
    game.api.reset(day.seed);
    for (const id of actions) {
      if (typeof id !== 'string' || !game.api.step(id)) return null;
    }
    return Boolean(game.S.outcome) === finished ? game.api.snapshot() : null;
  }

  function read(source) {
    try {
      const raw = storage[source].getItem(key);
      if (!raw || raw.length > 16384) return [];
      const entries = JSON.parse(raw);
      if (!Array.isArray(entries) || entries.length > recent) return [];
      return entries.filter(entry => entry?.version === version && calendarDate(entry.date)
        && Array.isArray(entry.actions) && entry.actions.length <= rules.PHASES.length
        && entry.actions.every(action => typeof action === 'string' && action.length <= 64));
    } catch { return []; }
  }

  function write(source, day, actions) {
    try {
      const entries = read(source).filter(entry => entry.date !== day.date);
      if (actions.length) entries.unshift({ version, date:day.date, actions });
      if (!entries.length) storage[source].removeItem(key);
      else storage[source].setItem(key, JSON.stringify(entries.slice(0, recent)));
      return true;
    } catch { return false; }
  }

  const load = (source, day) => replay(day, read(source).find(item => item.date === day.date)?.actions,
    source === 'localStorage');
  const best = day => load('localStorage', day);
  const save = (day, actions) => write('sessionStorage', day, actions);

  function finish(day, actions) {
    const run = replay(day, actions, true);
    if (!run) return null;
    save(day, []);
    const previous = best(day);
    const improved = outranks(day, run, previous);
    return { previous, run, improved, saved: !improved || write('localStorage', day, actions) };
  }
  return { tier, save, resume: day => load('sessionStorage', day), best, finish };
}
