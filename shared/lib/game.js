import { t } from '@/lib/i18n';
// The life counter's rules. A game is its settings plus a list of events; the
// current state is always worked out from those, so undo, the history and the
// life chart can never disagree with the totals on screen.

export const LETHAL_COMMANDER = 21;
export const COLORS = ['#7A2F3B', '#1F5C73', '#3F6B35', '#6A4A8C', '#8A5A1C', '#2F4A86', '#8C3F6B', '#4A5560'];

export const COUNTERS = [
  { id: 'poison', label: t('Poison') },
  { id: 'energy', label: t('Energy') },
  { id: 'experience', label: t('Experience') },
  { id: 'rad', label: t('Rad') },
  { id: 'speed', label: t('Speed'), max: 4 },
  { id: 'treasure', label: t('Treasure') },
  { id: 'tickets', label: t('Tickets') },
  { id: 'other', label: t('Other') },
];
const MAX = Object.fromEntries(COUNTERS.map((c) => [c.id, c.max ?? 9999]));

export const PRESETS = [
  { id: 'duel', label: '1v1', count: 2, teamSize: 0, commander: false },
  { id: 'commander', label: t('Commander'), count: 4, teamSize: 0, commander: true },
  { id: '2v2', label: '2v2', count: 4, teamSize: 2, commander: false, shared: true },
  { id: '3v3', label: '3v3', count: 6, teamSize: 3, commander: false, shared: true },
  { id: '4v4', label: '4v4', count: 8, teamSize: 4, commander: false, shared: true },
  { id: '2v2v2', label: '2v2v2', count: 6, teamSize: 2, commander: false, shared: true },
  { id: 'free', label: t('Free for all'), count: 3, teamSize: 0, commander: false },
];

/** Two-Headed Giant starts at 30, or 60 in Commander; larger teams get the same per head. */
export function usualLife({ commander, teamSize, shared }) {
  if (shared && teamSize) return (commander ? 30 : 15) * teamSize;
  return commander ? 40 : 20;
}
export const usualPoison = ({ shared, teamSize }) => (shared && teamSize ? 15 : 10);

export const TIMERS = [
  { id: 'off', label: t('Off') },
  { id: 'turns', label: t('Count turns') },
  { id: 'limit', label: t('Time per turn'), minutes: 3 },
  { id: 'chess', label: t('Chess clock'), minutes: 25 },
  { id: 'round', label: t('Round timer'), minutes: 50 },
];
export const hasTurns = (config) => ['turns', 'limit', 'chess'].includes(config.timer.mode);

const range = (n) => Array.from({ length: n }, (_, i) => i);

export function newGame(config, now = Date.now()) {
  return { id: `${now}`, started: now, config, events: [], undone: [] };
}

/** Which players share a panel, a life total and a turn. */
export function sidesOf({ count, teamSize, shared }) {
  if (!shared || !teamSize) return range(count).map((p) => [p]);
  return range(count / teamSize).map((t) => range(teamSize).map((i) => t * teamSize + i));
}
export const teamOf = (config, p) => (config.teamSize ? Math.floor(p / config.teamSize) : p);
const commandersOf = (player) => (player.partner ? [0, 1] : [0]);
export const sourcesOf = (config) => config.players.flatMap((player, from) => commandersOf(player).map((which) => ({ from, which, key: `${from}:${which}` })));

function start(config) {
  const sides = sidesOf(config);
  return {
    players: config.players.map(() => ({ counters: {}, damage: {}, casts: [0, 0], blessing: false })),
    sides: sides.map((members) => ({ members, life: config.life, conceded: false, spared: false, out: false, why: '', used: 0, turns: 0 })),
    monarch: null, initiative: null, day: null,
    active: null, first: null, round: 0, turnStarted: null, turnUsed: 0,
    paused: false, played: 0, storm: 0, mana: {},
  };
}

function whyOut(config, state, side) {
  if (side.conceded) return t('Conceded');
  if (side.spared) return '';
  if (side.life <= 0) return t('No life left');
  const poison = side.members.reduce((sum, p) => sum + (state.players[p].counters.poison || 0), 0);
  if (poison >= config.poison) return t('{0} poison', poison);
  if (config.commander) {
    for (const p of side.members) {
      if (Object.values(state.players[p].damage).some((n) => n >= LETHAL_COMMANDER)) return t('Commander damage');
    }
  }
  return '';
}

const sideWith = (state, p) => state.sides.find((s) => s.members.includes(p));

function judge(config, state) {
  for (const side of state.sides) {
    side.why = whyOut(config, state, side);
    side.out = side.why !== '';
  }
}

function nextSide(state, from) {
  for (let i = 1; i <= state.sides.length; i++) {
    const s = (from + i) % state.sides.length;
    if (!state.sides[s].out) return s;
  }
  return from;
}

const clearMana = (state) => { state.storm = 0; state.mana = {}; };

function apply(config, state, e) {
  const player = e.p === undefined || e.p === null ? null : state.players[e.p];
  if (e.type === 'life') sideWith(state, e.p).life += e.by;
  else if (e.type === 'counter') player.counters[e.name] = (player.counters[e.name] || 0) + e.by;
  else if (e.type === 'damage') {
    player.damage[`${e.from}:${e.which}`] = (player.damage[`${e.from}:${e.which}`] || 0) + e.by;
    sideWith(state, e.p).life -= e.by;
  } else if (e.type === 'drain') {
    const me = sideWith(state, e.p);
    let lost = 0;
    for (const side of state.sides) {
      if (side === me || side.out || (config.teamSize && teamOf(config, side.members[0]) === teamOf(config, e.p))) continue;
      side.life -= e.by;
      lost += e.by;
    }
    if (e.gain === 'same') me.life += e.by;
    if (e.gain === 'total') me.life += lost;
  } else if (e.type === 'cast') player.casts[e.which] += e.by;
  else if (e.type === 'monarch') state.monarch = e.p;
  else if (e.type === 'initiative') state.initiative = e.p;
  else if (e.type === 'blessing') player.blessing = e.on;
  else if (e.type === 'day') state.day = e.to;
  else if (e.type === 'storm') state.storm += e.by;
  else if (e.type === 'mana') state.mana[e.color] = (state.mana[e.color] || 0) + e.by;
  else if (e.type === 'clear') clearMana(state);
  else if (e.type === 'concede') sideWith(state, e.p).conceded = e.on;
  else if (e.type === 'spare') Object.assign(sideWith(state, e.p), { spared: true, conceded: false });
  else if (e.type === 'pause') state.paused = e.on;
  else if (e.type === 'first') {
    state.first = state.sides.indexOf(sideWith(state, e.p));
    if (hasTurns(config)) Object.assign(state, { active: state.first, round: 1, turnStarted: e.at, turnUsed: 0 });
  } else if (e.type === 'turn' && state.active !== null) {
    const n = state.sides.length;
    const to = e.p === undefined ? nextSide(state, state.active) : state.sides.indexOf(sideWith(state, e.p));
    state.sides[state.active].turns += 1;
    // A new round starts when the turn gets back to, or past, whoever went first.
    if (e.p === undefined && (to - state.first + n) % n <= (state.active - state.first + n) % n) state.round += 1;
    Object.assign(state, { active: to, turnStarted: e.at, turnUsed: 0 });
    clearMana(state);
  }
}

function pass(state, ms) {
  if (state.paused || ms <= 0) return;
  state.played += ms;
  if (state.active !== null) {
    state.sides[state.active].used += ms;
    state.turnUsed += ms;
  }
}

/** Everything about the game right now. `each(state, event)` sees every step on the way. */
export function stateOf(game, now = null, each = null) {
  const { config } = game;
  const state = start(config);
  let time = game.started;
  for (const e of game.events) {
    pass(state, e.at - time);
    time = Math.max(time, e.at);
    apply(config, state, e);
    judge(config, state);
    each?.(state, e);
  }
  if (now !== null) pass(state, (game.ended || now) - time);
  const teams = [...new Set(state.sides.filter((s) => !s.out).map((s) => teamOf(config, s.members[0])))];
  const all = new Set(state.sides.map((s) => teamOf(config, s.members[0])));
  state.winner = all.size > 1 && teams.length === 1 ? teams[0] : null;
  state.over = all.size > 1 && teams.length <= 1;
  return state;
}

const SAME = ['type', 'p', 'name', 'from', 'which', 'color', 'gain'];
const MERGE_WITHIN = 1500;

/** Adds an event. Quick taps on the same thing become one step to undo. */
export function add(game, event, now = Date.now()) {
  const e = { ...event, at: now };
  const state = stateOf(game);
  if (e.type === 'counter') e.by = Math.max(-(state.players[e.p].counters[e.name] || 0), Math.min(MAX[e.name] - (state.players[e.p].counters[e.name] || 0), e.by));
  if (e.type === 'damage') e.by = Math.max(-(state.players[e.p].damage[`${e.from}:${e.which}`] || 0), e.by);
  if (e.type === 'cast') e.by = Math.max(-state.players[e.p].casts[e.which], e.by);
  if (e.type === 'storm') e.by = Math.max(-state.storm, e.by);
  if (e.type === 'mana') e.by = Math.max(-(state.mana[e.color] || 0), e.by);
  if ('by' in e && !e.by) return game;
  const last = game.events[game.events.length - 1];
  if ('by' in e && last && 'by' in last && SAME.every((k) => last[k] === e[k]) && now - (last.until ?? last.at) < MERGE_WITHIN) {
    const merged = { ...last, by: last.by + e.by, until: now };
    return { ...game, events: [...game.events.slice(0, -1), ...(merged.by ? [merged] : [])], undone: [] };
  }
  return { ...game, events: [...game.events, e], undone: [] };
}

export function undo(game) {
  if (!game.events.length) return game;
  return { ...game, events: game.events.slice(0, -1), undone: [...(game.undone || []), game.events[game.events.length - 1]] };
}
export function redo(game) {
  if (!game.undone?.length) return game;
  return { ...game, events: [...game.events, game.undone[game.undone.length - 1]], undone: game.undone.slice(0, -1) };
}

// ------------------------------------------------------------- in words

export const nameOf = (config, p) => config.players[p]?.name || t('Player {0}', p + 1);
export const sideName = (config, members) => members.map((p) => nameOf(config, p)).join(t(' and '));
export const teamName = (config, team) => sideName(config, range(config.count).filter((p) => teamOf(config, p) === team));
const signed = (n) => (n > 0 ? `+${n}` : `−${-n}`);
const COLOR_NAMES = { W: t('white'), U: t('blue'), B: t('black'), R: t('red'), G: t('green'), C: t('colorless') };

export function describe(config, e) {
  const who = e.p === undefined || e.p === null ? '' : nameOf(config, e.p);
  switch (e.type) {
    case 'life': return t('{0} {1} life', who, signed(e.by));
    case 'counter': return `${who} ${signed(e.by)} ${COUNTERS.find((c) => c.id === e.name)?.label.toLowerCase()}`;
    case 'damage': return t('{0} {1} commander damage from {2}{3}', who, signed(e.by), nameOf(config, e.from), config.players[e.from].partner ? (e.which ? t(' (partner)') : t(' (first)')) : '');
    case 'drain': return t('{0} makes each opponent lose {1}{2}', who, e.by, e.gain === 'none' ? '' : e.gain === 'same' ? t(', gains {0}', e.by) : t(', gains what they lost'));
    case 'cast': return `${who} ${e.by > 0 ? t('cast their commander') : t('took back a commander cast')}${Math.abs(e.by) > 1 ? t(' {0} times', Math.abs(e.by)) : ''}`;
    case 'monarch': return who ? t('{0} is the monarch', who) : t('No monarch');
    case 'initiative': return who ? t('{0} has the initiative', who) : t('No one has the initiative');
    case 'blessing': return t('{0} {1} the city\'s blessing', who, e.on ? t('has') : t('lost'));
    case 'day': return e.to === 'day' ? t('It becomes day') : e.to === 'night' ? t('It becomes night') : t('No day or night');
    case 'storm': return t('Storm {0}', signed(e.by));
    case 'mana': return t('{0} {1} mana', signed(e.by), COLOR_NAMES[e.color]);
    case 'clear': return t('Storm and mana cleared');
    case 'concede': return `${who} ${e.on ? t('conceded') : t('is back in the game')}`;
    case 'spare': return t('{0} keeps playing', who);
    case 'first': return t('{0} goes first', who);
    case 'turn': return e.p === undefined ? t('Next turn') : t('{0} takes the turn', who);
    case 'pause': return e.on ? t('Paused') : t('Clock running');
    case 'note': return e.text;
    default: return e.type;
  }
}

/** [{ at, round, active, text }], and each side's life over time for the chart. */
export function historyOf(game) {
  const lines = [];
  const chart = sidesOf(game.config).map(() => [{ at: 0, life: game.config.life }]);
  stateOf(game, null, (state, e) => {
    lines.push({ at: e.at - game.started, round: state.round, active: state.active, text: describe(game.config, e) });
    state.sides.forEach((side, i) => {
      if (chart[i][chart[i].length - 1].life !== side.life) chart[i].push({ at: e.at - game.started, life: side.life });
    });
  });
  return { lines, chart };
}

/** "1:05" or "1:02:05"; negative once a clock has run out. */
export function clock(ms) {
  const s = Math.floor(Math.abs(ms) / 1000);
  const two = (n) => String(n).padStart(2, '0');
  const h = Math.floor(s / 3600);
  return `${ms <= -1000 ? '−' : ''}${h ? `${h}:${two(Math.floor(s / 60) % 60)}` : Math.floor(s / 60)}:${two(s % 60)}`;
}

/** Time left (or used) on the clock that matters now: { ms, down } or null. */
export function clockOf(config, state, side = state.active) {
  const { mode, minutes } = config.timer;
  if (mode === 'round') return { ms: minutes * 60000 - state.played, down: true };
  if (side === null || !hasTurns(config)) return null;
  if (mode === 'chess') return { ms: minutes * 60000 - state.sides[side].used, down: true };
  if (side !== state.active) return null;
  if (mode === 'limit') return { ms: minutes * 60000 - state.turnUsed, down: true };
  return { ms: state.turnUsed, down: false };
}
