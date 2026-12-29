// A league: several tournaments with one table. It is kept like a tournament (the same code, the same
// functions on the server), with the results of each event inside. Nothing here touches the screen.
import { finished, isBye, isPod, records, standings, winner } from './engine.js';

export const isLeague = (s) => s?.type === 'league';
export const isOver = (s) => s.status === 'league-end';
export const POINTS = { play: 3, win: 3, draw: 1, first: 0, second: 0, semi: 0 };

/** The same person on every phone: the id comes from the name. */
export const plain = (name) => String(name || '').normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
export function idOf(name) {
  let a = 0x811c9dc5;
  let b = 0x1b873593;
  for (const c of plain(name)) { const n = c.codePointAt(0); a = Math.imul(a ^ n, 0x01000193) >>> 0; b = Math.imul(b ^ n, 0x5bd1e995) >>> 0; b ^= b >>> 13; }
  return (a.toString(36) + (b >>> 0).toString(36)).slice(0, 11);
}
export const makeLeague = (settings, lid, now) => ({
  type: 'league', status: 'league', lid, made: now, touched: now, format: '', best: 0, finalists: 8, private: false, order: 'final', period: 'none', from: null, to: null, ...settings,
  points: { ...POINTS, ...settings.points }, players: [], played: [], events: [], plan: [], same: {}, removed: [],
});

// ---------------------------------------------------------------- how long it runs
export const PERIODS = ['month', 'quarter', 'half', 'year', 'custom', 'none'];
const MONTHS = { month: 1, quarter: 3, half: 6, year: 12 };
/** The period that `at` falls into, or the one after it: { from, to }, the last day included. */
export function periodAt(period, at, next = false) {
  const n = MONTHS[period];
  if (!n) return { from: null, to: null };
  const d = new Date(at);
  const first = Math.floor(d.getMonth() / n) * n + (next ? n : 0);
  return { from: new Date(d.getFullYear(), first, 1).getTime(), to: new Date(d.getFullYear(), first + n, 1).getTime() - 1 };
}
/** For a new league: this period, or the next one when most of this is over. */
export function periodFor(period, now) {
  const at = periodAt(period, now);
  return at.to && at.to - now < (at.to - at.from) / 3 ? periodAt(period, now, true) : at;
}
/** The season after this one. Own dates keep their length. */
export function nextPeriod({ period, from, to }) {
  if (MONTHS[period]) return periodAt(period, from, true);
  if (period !== 'custom' || !from || !to) return { from: null, to: null };
  const a = new Date(to + 1);
  const days = Math.round((to + 1 - from) / 864e5);
  return { from: a.getTime(), to: new Date(a.getFullYear(), a.getMonth(), a.getDate() + days).getTime() - 1 };
}
export const ended = (s, now) => isOver(s) || Boolean(s.to && now > s.to);

// ---------------------------------------------------------------- the calendar
// plan: [{ id, at, was, note, off, gone, stamp }]. was: the date before it was moved. An event that is made
// for a date carries its id, and from then on the event stands for it.
export const RHYTHMS = ['week', 'two', 'month'];
const shift = (at, days) => { const d = new Date(at); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days, d.getHours(), d.getMinutes()).getTime(); };
/** All dates of a rhythm from the first one on. By month: the same weekday, like the second Friday. */
export function datesOf(first, rhythm, until, most = 60) {
  const out = [];
  const d = new Date(first);
  const nth = Math.floor((d.getDate() - 1) / 7);
  for (let i = 0; out.length < most && i < 200; i += 1) {
    let at;
    if (rhythm === 'month') {
      const month = new Date(d.getFullYear(), d.getMonth() + i, 1);
      const day = 1 + ((d.getDay() - month.getDay() + 7) % 7) + nth * 7;
      const x = new Date(month.getFullYear(), month.getMonth(), day, d.getHours(), d.getMinutes());
      if (x.getMonth() !== month.getMonth()) continue;   // no fifth Friday in this month
      at = x.getTime();
    } else at = shift(first, i * (rhythm === 'two' ? 14 : 7));
    if (until && at > until) break;
    out.push(at);
  }
  return out;
}
const sorted = (plan) => [...plan].sort((a, b) => a.at - b.at);
export const addDates = (s, list, makeId, now) => { const there = new Set((s.plan || []).filter((p) => !p.gone).map((p) => p.at)); const fresh = list.filter((at) => !there.has(at)); return fresh.length ? { ...s, plan: sorted([...(s.plan || []), ...fresh.map((at) => ({ id: makeId(), at, stamp: now }))]) } : s; };
/** Moves a date, or with later also all that come after it by the same time. */
export function moveDate(s, id, at, later, now) {
  const from = s.plan.find((p) => p.id === id);
  if (!from || from.at === at) return s;
  const days = Math.round((new Date(at).setHours(12, 0, 0, 0) - new Date(from.at).setHours(12, 0, 0, 0)) / 864e5);
  const clock = new Date(at);
  const used = new Set(s.events.map((e) => e.plan));
  return { ...s, plan: sorted(s.plan.map((p) => {
    if (p.id !== id && !(later && p.at > from.at && !p.gone && !used.has(p.id))) return p;
    const next = p.id === id ? at : new Date(shift(p.at, days)).setHours(clock.getHours(), clock.getMinutes(), 0, 0);
    const was = p.was ?? p.at;
    return { ...p, at: next, was: was === next ? undefined : was, stamp: now };
  })) };
}
export const setDate = (s, id, changes, now) => ({ ...s, plan: s.plan.map((p) => (p.id === id ? { ...p, ...changes, stamp: now } : p)) });
/** Dates that no event has been made for yet, with the past ones left out after a day. */
export const upcoming = (s, now) => { const used = new Set(s.events.map((e) => e.plan).filter(Boolean)); return (s.plan || []).filter((p) => !p.gone && !used.has(p.id) && p.at > now - 864e5); };
export const nextDate = (s, now) => upcoming(s, now).find((p) => !p.off && p.at > now - 12 * 36e5) || null;
/** When the league goes on: the next date, or an event whose sign-up is open already. */
export const nextUp = (s, now) => [nextDate(s, now), ...s.events.filter((e) => !e.done && e.at > now - 12 * 36e5)].filter(Boolean).sort((a, b) => a.at - b.at)[0] || null;
/** What somebody who follows the league should hear: [{ kind: 'moved' | 'off' | 'back' | 'added', at, was }]. */
export const planOf = (s) => Object.fromEntries((s.plan || []).filter((p) => !p.gone).map((p) => [p.id, [p.at, Boolean(p.off)]]));
export function planNews(before, s, now) {
  const news = [];
  Object.entries(planOf(s)).forEach(([id, [at, off]]) => {
    const old = before[id];
    if (at < now) return;
    if (!old) { if (!off) news.push({ kind: 'added', at, was: at }); } else if (off && !old[1]) news.push({ kind: 'off', at: old[0], was: old[0] }); else if (!off && old[1]) news.push({ kind: 'back', at, was: at }); else if (!off && old[0] !== at) news.push({ kind: 'moved', at, was: old[0] });
  });
  return news.sort((a, b) => a.at - b.at);
}

// ---------------------------------------------------------------- who sees what
// show: { players, decks, lists, cards, poster }, each { who, when, names }. The organizer's phone works out what
// each group may see and sends only that. Everything else goes into `hidden`, which the server gives to organizers
// alone, except hidden.inner: that part it also gives to people who play in the league.
export const ITEMS = ['players', 'decks', 'lists', 'cards', 'poster'];
export const WHO = ['org', 'in', 'all'];
export const WHEN = ['now', 'week', 'end'];
const NAMED = ['decks', 'lists'];   // where the names of the players can stay out
export const hasNames = (item) => NAMED.includes(item);
export const same = (who, when = 'now', names = true) => Object.fromEntries(ITEMS.map((x) => [x, { who, when, names }]));
/** The rules of a league, also of one from before there was a choice. */
export function rulesOf(s) {
  const usual = same(s.private ? 'org' : 'all');
  return Object.fromEntries(ITEMS.map((x) => [x, { ...usual[x], ...(!s.show && x === 'poster' && { who: 'all' }), ...s.show?.[x] }]));
}
export const isOpen = (rules) => ITEMS.every((x) => rules[x].who === 'all' && rules[x].when === 'now' && rules[x].names);
/** Older versions of the app only know private or not. For them everything that isn't open is private. */
export const withRules = (show) => ({ show, private: ITEMS.some((x) => x !== 'poster' && !(show[x].who === 'all' && show[x].when === 'now' && show[x].names)) });
/** Whether b shows no more than a: after somebody agreed, the rules can only become stricter. */
export const stricter = (a, b) => b.who === 'org' || (WHO.indexOf(b.who) <= WHO.indexOf(a.who) && WHEN.indexOf(b.when) >= WHEN.indexOf(a.when) && (a.names || !b.names));
const finalDone = (s) => s.events.some((e) => e.final && e.done);
const opened = (s, rule, at, now) => rule.when === 'now' || isOver(s) || finalDone(s) || Boolean(s.to && now > s.to) || (rule.when === 'week' && now >= at + 7 * 864e5);
/** May this group see it? event: of that evening; without one, of any at all. */
export function maySee(s, item, who, now, event = null) {
  const rule = rulesOf(s)[item];
  if (who === 'org') return true;
  if (WHO.indexOf(who) > WHO.indexOf(rule.who)) return false;
  return event ? opened(s, rule, event.at, now) : item === 'poster' ? opened(s, rule, Infinity, now) : s.events.some((e) => e.done && opened(s, rule, e.at, now));
}
/** Changes when time opens something, so that the organizer's phone sends it out. */
export const gateOf = (s, now) => (isOpen(rulesOf(s)) ? '' : ITEMS.map((x) => s.events.filter((e) => e.done && opened(s, rulesOf(s)[x], e.at, now)).length).join('-'));

const slim = ({ id, key, name, w, l, d, n, firsts, streak: run, people }) => ({ ...(id && { id }), key, ...(name && { name }), w, l, d, n, firsts, ...(run != null && { streak: run }), ...(people && { people }) });
/** The league as one group sees it: { players, events, sums }. sums are ready numbers, for what is shown without its details. */
function viewFor(s, who, now) {
  const rules = rulesOf(s);
  const ok = (item, e) => maySee(s, item, who, now, e);
  const events = s.events.map((e) => {
    if (!e.done) return e;
    const [stats, decks] = [ok('players', e), ok('decks', e) && rules.decks.names];
    return { ...e, rows: e.rows.map((r) => ({ ...r, deck: decks ? r.deck : '', seq: stats ? r.seq : '' })), games: stats ? e.games : [], pods: stats ? e.pods : [] };
  });
  const players = s.players.map(({ lists, ...p }) => {
    const mine = {};
    if (lists && rules.lists.names) {
      const first = new Map();   // the hints to an equal list are made new: the first one may be closed
      s.events.forEach((e) => { const x = lists[e.id]; if (!x || !ok('lists', e)) return; const from = typeof x === 'string' ? x : e.id; if (typeof lists[from] !== 'object') return; mine[e.id] = first.get(from) || lists[from]; if (!first.has(from)) first.set(from, e.id); });
    }
    return { ...p, stats: agrees(p) && maySee(s, 'players', who, now), ...(Object.keys(mine).length && { lists: mine }) };
  });
  const sums = {};
  const of = (item) => numbers({ ...s, events: s.events.filter((e) => e.done && ok(item, e)) });
  if (maySee(s, 'players', who, now)) { const n = of('players'); sums.players = { best: n.best.map(slim), enough: n.enough, records: n.records }; }
  if (maySee(s, 'decks', who, now)) sums.decks = of('decks').decks.map(slim);
  if (maySee(s, 'lists', who, now)) sums.lists = of('lists').lists.map(({ deck, name, p, place, event, w, l, d, list }) => (rules.lists.names ? { deck, name, p, place, event: { id: event.id, name: event.name, format: event.format }, w, l, d, list } : { deck, w, l, d, list, event: { format: event.format } }));
  if (maySee(s, 'cards', who, now)) { const n = of('cards'); sums.cards = { played: n.played, strong: n.strong, often: n.often, listCount: n.listCount }; }
  return { players, events, sums };
}
/** What players see beyond everybody: only the difference. */
function beyond(all, inner) {
  const rows = {};
  const games = {};
  inner.events.forEach((e, i) => {
    const o = all.events[i];
    if (e.rows.some((r, k) => r.deck !== o.rows[k].deck || r.seq !== o.rows[k].seq)) rows[e.id] = e.rows.map((r) => [r.deck, r.seq]);
    if (e.games.length !== o.games.length || e.pods.length !== o.pods.length) games[e.id] = [e.games, e.pods];
  });
  const lists = Object.fromEntries(inner.players.filter((p, i) => p.lists && JSON.stringify(p.lists) !== JSON.stringify(all.players[i].lists)).map((p) => [p.id, p.lists]));
  return { rows, games, lists, stats: inner.players.filter((p) => p.stats).map((p) => p.id), sums: inner.sums };
}
/** What goes to the server. */
export function pack(s, now = Date.now()) {
  if (!isLeague(s) || isOpen(rulesOf(s))) return s;
  const all = viewFor(s, 'all', now);
  const inner = ITEMS.some((x) => rulesOf(s)[x].who === 'in') ? beyond(all, viewFor(s, 'in', now)) : null;
  const out = { ...s, ...all, hidden: { players: s.players, events: s.events, ...(inner && { inner }) } };
  // A very big league: the details that the numbers were made from stay at home, the numbers go.
  if (weigh(out) > LIMIT) { out.players = all.players.map(({ lists, ...p }) => p); if (inner) inner.lists = {}; }
  if (weigh(out) > LIMIT && inner) { inner.games = {}; inner.rows = {}; }
  return out;
}
/** The league of an organizer. */
export function unpack(s) {
  if (!isLeague(s) || !s.hidden) return s;
  const { hidden, sums, ...rest } = s;
  return { ...rest, players: hidden.players, events: hidden.events };
}
/** The league of somebody who plays in it: the server added `inner`. */
export function unfold(s) {
  if (!isLeague(s) || !s.inner) return s;
  const { inner, ...rest } = s;
  const yes = new Set(inner.stats);
  return {
    ...rest, within: true, sums: inner.sums,
    players: s.players.map((p) => ({ ...p, stats: yes.has(p.id), ...(inner.lists[p.id] && { lists: inner.lists[p.id] }) })),
    events: s.events.map((e) => ({ ...e, ...(inner.rows[e.id] && { rows: e.rows.map((r, i) => ({ ...r, deck: inner.rows[e.id][i]?.[0] ?? r.deck, seq: inner.rows[e.id][i]?.[1] ?? r.seq })) }), ...(inner.games[e.id] && { games: inner.games[e.id][0], pods: inner.games[e.id][1] }) })),
  };
}
/** As everybody sees it, for the poster on the wall. */
export const publicView = (s, now = Date.now()) => (isOpen(rulesOf(s)) ? s : { ...s, ...viewFor(s, 'all', now) });

/** Follows "this is the same person as". */
export function real(league, id) {
  const seen = new Set();
  let at = id;
  while (league.same?.[at] && !seen.has(at)) { seen.add(at); at = league.same[at]; }
  return at;
}
const big = (s) => ({ ...s, edit: (s.edit || 0) + 1 });
export const setLeague = (s, changes) => big({ ...s, ...changes });
export const joinPlayers = (s, from, into) => (real(s, into) === from ? s : big({ ...s, same: { ...s.same, [from]: into } }));
export const partPlayers = (s, from) => { const same = { ...s.same }; delete same[from]; return big({ ...s, same }); };
export const renamePlayer = (s, id, name, now) => ({ ...s, players: s.players.map((p) => (p.id === id ? { ...p, name, at: now, also: [...new Set([...(p.also || []), plain(p.name)])] } : p)) });
export const dropEvent = (s, id) => big({ ...s, events: s.events.filter((e) => e.id !== id), removed: [...new Set([...(s.removed || []), id])] });

// ---------------------------------------------------------------- who agrees
// Decks, cards and records are only kept of people who said yes; no answer is a no. The answer itself is
// in `paid`: the server never shows that field of a player to anybody but the organizer. `stats` is what all may see.
export const agrees = (p) => Boolean(p?.stats);
/** The newest answer counts. */
export function answer(league, id, yes, by, at) {
  const p = league.players.find((x) => x.id === id);
  if (!p || (p.paid?.at || 0) >= at || (by === 'org' && p.paid?.by === 'player' && yes)) return league;
  const next = { ...league, players: league.players.map((x) => (x === p ? { ...x, stats: yes, paid: { yes, by, at }, at: Math.max(x.at || 0, at), ...(!yes && { lists: undefined }) } : x)) };
  return yes ? next : scrub(next);
}
/** Whatever is left of people who don't agree goes away. */
export function scrub(league) {
  const yes = new Set(league.players.filter(agrees).map((p) => p.id));
  let touched = false;
  const events = league.events.map((e) => {
    const games = e.games.filter(([a, b]) => yes.has(a) && yes.has(b));
    const rows = e.rows.map((r) => (yes.has(r.p) || (!r.deck && !r.seq) ? r : { ...r, deck: '', seq: '' }));
    const pods = e.pods.map(([w, ...ids]) => [w, ...ids.map((x) => (yes.has(x) ? x : ''))]);
    if (games.length === e.games.length && rows.every((r, k) => r === e.rows[k]) && JSON.stringify(pods) === JSON.stringify(e.pods)) return e;
    touched = true;
    return { ...e, games, rows, pods };
  });
  return touched ? { ...league, events } : league;
}

// ---------------------------------------------------------------- an event goes into the league
/** What the league keeps of a tournament. Results only once it is over. */
export function eventOf(t, code, find, yes) {
  const base = { id: t.eid, code: code || null, name: t.name, at: t.when || t.made || 0, ...(t.plan && { plan: t.plan }), kind: t.kind || '', format: t.format || '', structure: t.structure, final: Boolean(t.final), done: t.status === 'done' };
  if (!base.done) return { ...base, matches: 0, rows: [], games: [], pods: [] };
  const all = records(t);
  const games = [];
  const pods = [];
  let matches = 0;
  const sum = new Map(t.players.map((p) => [p.id, { w: 0, l: 0, d: 0, b: 0, seq: '' }]));
  const note = (id, how) => { const s = sum.get(id); if (s) { s[how] += 1; s.seq += how; } };
  t.played.forEach((round) => round.matches.forEach((m) => {
    if (!finished(m)) return;
    if (isBye(m)) { note(m.p[0], 'b'); return; }
    matches += 1;
    const w = winner(m);
    m.p.forEach((id, i) => note(id, w === -1 ? 'd' : w === i ? 'w' : 'l'));
    const ids = m.p.map((id) => { const x = find(all.get(id)?.player.name); return yes(x) ? x : ''; });
    if (isPod(m)) pods.push([w, ...ids]); else if (ids[0] && ids[1]) games.push([ids[0], ids[1], m.res.g[0], m.res.g[1], m.res.d || 0]);
  }));
  const rows = standings(t).map((r) => { const p = find(r.player.name); const { seq, ...s } = sum.get(r.id); return { p, from: r.id, place: r.place, ...s, omw: Math.round(r.omw * 1000) / 1000, deck: yes(p) ? r.player.deck || '' : '', seq: yes(p) ? seq : '' }; }).filter((r) => r.w + r.l + r.d + r.b > 0);
  return { ...base, matches, rows, games, pods };
}
/** Puts a tournament into the league, or its newer results. Returns the same league when nothing changed. */
export function takeIn(given, t, code, now) {
  if ((given.removed || []).includes(t.eid)) return given;
  let league = given;
  const names = new Map();
  league.players.forEach((p) => [plain(p.name), ...(p.also || [])].forEach((n) => names.set(n, p.id)));
  const added = [];
  const find = (name) => {
    const key = plain(name);
    if (!names.has(key)) { const id = idOf(name); names.set(key, id); if (!league.players.some((p) => p.id === id)) added.push({ id, name: String(name).trim(), at: now }); }
    return names.get(key);
  };
  if (t.status === 'done' || t.agreed) t.players.forEach((p) => find(p.name));
  if (added.length) league = { ...league, players: [...league.players, ...added] };
  Object.entries(t.agreed || {}).forEach(([id, a]) => { const p = t.players.find((x) => x.id === id); if (p) league = answer(league, find(p.name), a.yes, a.by, a.at); });
  // The pictures people show in their latest event.
  if (t.faces) {
    const when = t.when || t.made || 0;
    const shown = new Map(t.players.map((p) => [names.get(plain(p.name)), t.faces[p.id] || '']));
    if (league.players.some((p) => shown.has(p.id) && when >= (p.faceAt || 0) && (p.face || '') !== shown.get(p.id))) league = { ...league, players: league.players.map((p) => (shown.has(p.id) && when >= (p.faceAt || 0) && (p.face || '') !== shown.get(p.id) ? { ...p, face: shown.get(p.id), faceAt: when, at: now } : p)) };
  }
  const yes = (id) => agrees(league.players.find((p) => p.id === id));
  const next = eventOf(t, code, find, yes);
  const old = league.events.find((e) => e.id === t.eid);
  const { stamp, ...before } = old || {};
  if (old && JSON.stringify(before) === JSON.stringify(next)) return league;
  const event = { ...next, stamp: now };
  return { ...league, touched: now, events: (old ? league.events.map((e) => (e === old ? event : e)) : [...league.events, event]).sort((a, b) => a.at - b.at) };
}
/** Two phones of the organizer: every event and every player as they were written last. */
export function mergeLeague(mine, theirs) {
  const [base, other] = (theirs.edit || 0) > (mine.edit || 0) ? [theirs, mine] : [mine, theirs];
  const removed = [...new Set([...(mine.removed || []), ...(theirs.removed || [])])];
  const newest = (a, b, key) => { const all = new Map(a.map((x) => [x.id, x])); b.forEach((x) => { const had = all.get(x.id); if (!had || (x[key] || 0) > (had[key] || 0)) all.set(x.id, x); }); return [...all.values()]; };
  const players = newest(base.players, other.players, 'at').map((p) => {
    const both = [base, other].map((s) => s.players.find((x) => x.id === p.id)).filter(Boolean);
    const said = both.map((x) => x.paid).filter(Boolean).sort((a, b) => b.at - a.at)[0];
    const stats = said ? said.yes : false;
    return { ...p, paid: said, stats, lists: stats ? Object.assign({}, ...both.map((x) => x.lists || {})) : undefined };
  });
  return scrub({ ...base, removed, touched: Math.max(mine.touched || 0, theirs.touched || 0), players, plan: newest(base.plan || [], other.plan || [], 'stamp').sort((a, b) => a.at - b.at), events: newest(base.events, other.events, 'stamp').filter((e) => !removed.includes(e.id)).sort((a, b) => a.at - b.at) });
}

// ---------------------------------------------------------------- decklists, only of people who agree
const LIMIT = 1200000;   // the server takes 1 500 000 for a league, spaces included
const weigh = (x) => { const s = JSON.stringify(x); return s.length + (s.match(/[,:]/g) || []).length; };
export function keepList(league, player, event, list) {
  const text = JSON.stringify(list);
  const players = league.players.map((p) => {
    if (p.id !== player || !agrees(p)) return p;
    const had = p.lists || {};
    const twin = Object.keys(had).find((k) => k !== event && typeof had[k] === 'object' && JSON.stringify(had[k]) === text);   // the same deck again: only a hint to it
    const lists = { ...had, [event]: twin || list };
    return { ...p, lists };
  });
  const next = { ...league, players };
  return weigh(pack(next)) > LIMIT ? league : next;   // full: the newest list stays out
}
export function listOf(league, player, event) {
  for (const p of league.players) {
    if (!agrees(p) || (p.id !== player && real(league, p.id) !== player)) continue;
    const x = p.lists?.[event];
    const list = typeof x === 'string' ? p.lists[x] : x;
    if (list?.cards) return list;
  }
  return null;
}

// ---------------------------------------------------------------- numbers
/** Matches won: a draw counts as a third, as in the standings of a tournament. */
export const rate = ({ w, l, d }) => (w + l + d ? (w + d / 3) / (w + l + d) : null);
export const noDraws = ({ w, l }) => (w + l ? w / (w + l) : null);
export const drawn = ({ w, l, d }) => (w + l + d ? d / (w + l + d) : null);
export const add = (list) => list.reduce((s, r) => ({ w: s.w + r.w, l: s.l + r.l, d: s.d + r.d }), { w: 0, l: 0, d: 0 });
/** Sums of a list by something: [{ key, n, w, l, d, rows }], the most played first. */
export function by(rows, keyOf) {
  const all = new Map();
  rows.forEach((r) => { const key = keyOf(r); if (!key) return; const k = plain(key); if (!all.has(k)) all.set(k, { key, rows: [] }); all.get(k).rows.push(r); });
  return [...all.values()].map((x) => ({ ...x, n: x.rows.length, ...add(x.rows) })).sort((a, b) => b.n - a.n || (rate(b) || 0) - (rate(a) || 0));
}
const bonus = (points, place) => (place === 1 ? points.first : place === 2 ? points.second : place <= 4 ? points.semi : 0) || 0;
/** Points of one result. A bye counts as a win. */
export const worth = (points, r) => points.play + points.win * (r.w + (r.b || 0)) + points.draw * r.d + bonus(points, r.place);

const done = (league) => league.events.filter((e) => e.done);
const nameOf = (league) => { const names = new Map(league.players.map((p) => [p.id, p.name])); return (id) => names.get(id) || '?'; };
/** Every result of the league: { ...row, p, event, points }. The final is played for the title, not for points. */
export const results = (league) => done(league).flatMap((event) => event.rows.map((r) => ({ ...r, p: real(league, r.p), event, points: event.final ? 0 : worth(league.points, r) })));

/** The table, best first: { id, name, place, points, all, events, firsts, w, l, d, mw, omw, rows, counted }. */
export function table(league) {
  const name = nameOf(league);
  const people = new Map();
  results(league).forEach((r) => { if (r.event.final) return; if (!people.has(r.p)) people.set(r.p, []); people.get(r.p).push(r); });
  const list = [...people].map(([id, rows]) => {
    const best = [...rows].sort((a, b) => b.points - a.points || b.event.at - a.event.at);
    const counted = league.best ? best.slice(0, league.best) : best;
    const sum = add(rows);
    return { id, name: name(id), rows, counted: new Set(counted.map((r) => r.event.id)), points: counted.reduce((n, r) => n + r.points, 0), all: rows.reduce((n, r) => n + r.points, 0), events: rows.length, firsts: rows.filter((r) => r.place === 1).length, ...sum, mw: rate(sum) || 0, omw: rows.reduce((n, r) => n + r.omw, 0) / rows.length };
  });
  const same = (a, b) => Math.abs(a - b) < 1e-9;
  const order = (a, b) => b.points - a.points || b.firsts - a.firsts || (same(a.mw, b.mw) ? 0 : b.mw - a.mw) || (same(a.omw, b.omw) ? 0 : b.omw - a.omw);
  list.sort((a, b) => order(a, b) || a.name.localeCompare(b.name));
  list.forEach((r, i) => { r.place = i && order(list[i - 1], r) === 0 ? list[i - 1].place : i + 1; });
  return list;
}
export const facesOf = (league) => { const all = new Map(league.players.map((p) => [p.id, p.face || ''])); return (id) => all.get(id) || league.players.find((p) => p.face && real(league, p.id) === id)?.face || ''; };
export const champion = (league) => { const last = done(league).filter((e) => e.final).pop(); const row = last?.rows.find((r) => r.place === 1); return row ? { id: real(league, row.p), name: nameOf(league)(real(league, row.p)) } : null; };

/** Everything about one player. Without his yes only what stands in the table. */
export function playerOf(league, id) {
  const name = nameOf(league);
  const stats = agrees(league.players.find((p) => p.id === id));
  const rows = results(league).filter((r) => r.p === id).sort((a, b) => b.event.at - a.event.at);
  const base = { id, name: name(id), stats, rows, ...add(rows), decks: [], formats: [], against: [] };
  const against = new Map();
  const meet = (o, how) => { if (!o || o === id) return; if (!against.has(o)) against.set(o, { id: o, name: name(o), w: 0, l: 0, d: 0 }); against.get(o)[how] += 1; };
  done(league).forEach((e) => {
    e.games.forEach(([a, b, x, y]) => { const [p, q] = [real(league, a), real(league, b)]; if (p === id) meet(q, x === y ? 'd' : x > y ? 'w' : 'l'); else if (q === id) meet(p, x === y ? 'd' : y > x ? 'w' : 'l'); });
    e.pods.forEach(([w, ...ids]) => { const all = ids.map((x) => x && real(league, x)); const me = all.indexOf(id); if (me < 0) return; all.forEach((o, i) => { if (i !== me) meet(o, w === me ? 'w' : w === i ? 'l' : 'd'); }); });
  });
  return { ...base, decks: by(rows, (r) => r.deck), formats: stats ? by(rows, (r) => r.event.format) : [], against: [...against.values()].sort((a, b) => b.w + b.l + b.d - (a.w + a.l + a.d) || b.w - a.w || a.name.localeCompare(b.name)) };
}
const BASICS = new Set(['plains', 'island', 'swamp', 'mountain', 'forest', 'wastes'].flatMap((n) => [n, `snow-covered ${n}`]));
/** Matches won in a row, over all events. */
export function streak(rows) {
  let best = 0;
  let run = 0;
  for (const c of [...rows].sort((a, b) => a.event.at - b.event.at).map((r) => r.seq || '').join('')) { if (c === 'b') continue; run = c === 'w' ? run + 1 : 0; best = Math.max(best, run); }
  return best;
}
/** The statistics of the league: only people who agree are in them. */
export function numbers(league) {
  const events = done(league);
  const yes = new Set(league.players.filter(agrees).map((p) => real(league, p.id)));
  const everybody = results(league);
  const rows = everybody.filter((r) => yes.has(r.p));
  const name = nameOf(league);
  const people = by(rows, (r) => r.p).map((x) => ({ ...x, id: x.key, name: name(x.key), firsts: x.rows.filter((r) => r.place === 1).length, streak: streak(x.rows) }));
  // Somebody with one lucky evening isn't the best yet: a third of the events, and three matches.
  const enough = Math.max(1, Math.ceil(events.filter((e) => !e.final).length / 3));
  const better = (a, b) => rate(b) - rate(a) || b.w - a.w;
  const best = people.filter((x) => x.n >= enough && x.w + x.l + x.d >= 3).sort(better);
  const top = (list, value) => { const most = Math.max(0, ...list.map(value)); return most ? { n: most, who: list.filter((x) => value(x) === most).map((x) => x.name) } : null; };
  const decks = by(rows, (r) => r.deck).map((x) => ({ ...x, people: new Set(x.rows.map((r) => r.p)).size, firsts: x.rows.filter((r) => r.place === 1).length }));
  const lists = rows.map((r) => ({ ...r, name: name(r.p), list: listOf(league, r.p, r.event.id) })).filter((r) => r.list);
  const cards = new Map();
  lists.forEach((r) => {
    const seen = new Map();
    r.list.cards.forEach(([n, card, board]) => { if (board !== 's' && !BASICS.has(plain(card))) seen.set(card, (seen.get(card) || 0) + n); });
    seen.forEach((n, card) => { if (!cards.has(card)) cards.set(card, { key: card, n: 0, copies: 0, w: 0, l: 0, d: 0 }); const c = cards.get(card); c.n += 1; c.copies += n; c.w += r.w; c.l += r.l; c.d += r.d; });
  });
  const often = Math.max(2, Math.ceil(lists.length / 10));
  const perfect = rows.filter((r) => r.w >= 3 && !r.l && !r.d);
  return {
    events: events.length, players: new Set(everybody.map((r) => r.p)).size, agreed: people.length, matches: events.reduce((n, e) => n + e.matches, 0), crowd: events.length ? events.reduce((n, e) => n + e.rows.length, 0) / events.length : 0,
    best, enough, decks,
    lists: [...lists].sort((a, b) => better(a, b) || a.place - b.place).slice(0, 20), listCount: lists.length,
    played: [...cards.values()].sort((a, b) => b.n - a.n || b.copies - a.copies || a.key.localeCompare(b.key)).slice(0, 40),
    strong: [...cards.values()].filter((c) => c.n >= often && c.w + c.l + c.d >= 3).sort((a, b) => better(a, b) || b.n - a.n).slice(0, 40), often,
    records: { wins: top(people, (x) => x.w), events: top(people, (x) => x.n), firsts: top(people, (x) => x.firsts), streak: top(people, (x) => (x.streak > 1 ? x.streak : 0)), perfect: top(by(perfect, (r) => r.p).map((x) => ({ ...x, name: name(x.key) })), (x) => x.n) },
  };
}
