// The rules of a tournament: who plays whom, and who is ahead. No screens and no storage here.
// A tournament is one plain object, and everything on screen is worked out from it:
// { name, format, structure, cut, rounds, bestOf, minutes, points: { win, draw }, status,
//   players: [{ id, name, deck, paid, in, out }],       in/out: rounds missed at the start; the round after which he left
//   played: [{ kind, start, minutes, left, matches: [{ id, table, p: [ids], slot, res, call }] }] }
// res: { g: [games won by each], d: drawn games, w: index of a pod's winner or -1, by, at, ok, no }
import blossom from 'edmonds-blossom-fixed';

export const STRUCTURES = ['swiss', 'cut', 'knockout', 'pods'];
export const FLOOR = 0.33;       // Magic Tournament Rules: no opponent counts for less
export const POD_FLOOR = 0.2;
const ALONE = 1;

let dice = Math.random;
/** Tests use their own dice. */
export const useDice = (random) => { dice = random; };
export function shuffle(list) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) { const j = Math.floor(dice() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}
export const newId = () => Array.from({ length: 6 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 31)]).join('');

export const isPods = (t) => t.structure === 'pods';
export const pointsFor = (t) => (isPods(t) ? t.points : { win: 3, draw: 1 });
export const isBye = (m) => m.p.length === ALONE;
export const isPod = (m) => m.p.length > 2;
export const finished = (m) => isBye(m) || Boolean(m.res);
export const disputed = (m) => Boolean(m.res?.no?.length);
export const active = (t) => t.players.filter((p) => p.out == null);
export const now = (t) => t.played[t.played.length - 1];
export const swissRounds = (t) => t.played.filter((r) => r.kind !== 'cut');

/** The number of Swiss rounds that Magic's rules recommend; pods need fewer. */
export function usualRounds(count, structure) {
  if (structure === 'knockout') return count > 1 ? Math.ceil(Math.log2(count)) : 0;
  if (structure === 'pods') return count <= 4 ? 1 : count <= 8 ? 2 : count <= 16 ? 3 : count <= 32 ? 4 : count <= 64 ? 5 : count <= 128 ? 6 : 7;
  const steps = [[2, 1], [4, 2], [8, 3], [16, 4], [32, 5], [64, 6], [128, 7], [226, 8], [409, 9]];
  return steps.find(([most]) => count <= most)?.[1] || 10;
}
export const roundsOf = (t) => t.rounds || Math.max(swissRounds(t).length, usualRounds(active(t).length, t.structure));

/** Index of the winner of a finished match, -1 for a draw. */
export function winner(m) {
  if (isBye(m)) return 0;
  if (!m.res) return null;
  if (isPod(m)) return m.res.w;
  const [a, b] = m.res.g;
  return a === b ? -1 : a > b ? 0 : 1;
}

/** Everything the standings are made of, by player. Only Swiss rounds count. */
export function records(t) {
  const { win, draw } = pointsFor(t);
  const all = new Map(t.players.map((p) => [p.id, { id: p.id, player: p, points: 0, wins: 0, losses: 0, draws: 0, rounds: p.in || 0, games: 0, gamePoints: 0, met: [], byes: 0, small: 0, seats: [] }]));
  for (const r of all.values()) r.losses = r.rounds;     // rounds missed by coming late are lost
  swissRounds(t).forEach((round) => round.matches.forEach((m) => {
    m.p.forEach((id, seat) => { const r = all.get(id); if (!r) return; r.met.push(...m.p.filter((o) => o !== id)); if (isPod(m)) { r.seats.push(seat); if (m.p.length < 4) r.small += 1; } });
    if (!finished(m)) return;
    const w = winner(m);
    m.p.forEach((id, i) => {
      const r = all.get(id);
      if (!r) return;
      r.rounds += 1;
      if (isBye(m)) { r.byes += 1; r.wins += 1; r.points += win; r.games += 2; r.gamePoints += 6; return; }
      if (w === i) { r.wins += 1; r.points += win; } else if (w === -1) { r.draws += 1; r.points += draw; } else r.losses += 1;
      if (!isPod(m)) { const total = m.res.g[0] + m.res.g[1] + (m.res.d || 0); r.games += total; r.gamePoints += 3 * m.res.g[i] + (m.res.d || 0); }
    });
  }));
  const floor = isPods(t) ? POD_FLOOR : FLOOR;
  for (const r of all.values()) {
    r.mw = r.rounds ? r.points / (win * r.rounds) : 0;
    r.gw = r.games ? r.gamePoints / (3 * r.games) : 0;
  }
  const mean = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0);
  // A bye helps its player, but not the people who played him.
  const without = (o) => { const n = o.rounds - o.byes; return n ? (o.points - win * o.byes) / (win * n) : 0; };
  const gamesWithout = (o) => { const n = o.games - 2 * o.byes; return n ? (o.gamePoints - 6 * o.byes) / (3 * n) : 0; };
  for (const r of all.values()) {
    const against = r.met.map((id) => all.get(id)).filter(Boolean);
    r.omw = mean(against.map((o) => Math.max(floor, without(o))));
    r.ogw = mean(against.map((o) => Math.max(floor, gamesWithout(o))));
  }
  return all;
}
const close = (a, b) => Math.abs(a - b) < 1e-9;
export const compare = (a, b) => b.points - a.points || (close(a.omw, b.omw) ? 0 : b.omw - a.omw) || (close(a.gw, b.gw) ? 0 : b.gw - a.gw) || (close(a.ogw, b.ogw) ? 0 : b.ogw - a.ogw);

/** Best first, with place. After a cut, how far someone came decides first. */
export function standings(t) {
  const list = [...records(t).values()];
  const cut = t.played.filter((r) => r.kind === 'cut');
  const depth = new Map();
  cut.forEach((round, i) => round.matches.forEach((m) => m.p.forEach((id, k) => { depth.set(id, i + 1 + (finished(m) && winner(m) === k ? 0.5 : 0)); })));
  list.sort((a, b) => (depth.get(b.id) || 0) - (depth.get(a.id) || 0) || compare(a, b) || a.player.name.localeCompare(b.player.name));
  list.forEach((r, i) => {
    const last = list[i - 1];
    const same = last && (depth.get(last.id) || 0) === (depth.get(r.id) || 0) && ((depth.get(r.id) && t.structure === 'knockout') || compare(last, r) === 0);
    r.place = same ? last.place : i + 1;
  });
  return list;
}

const matchOf = (n, table, p, more) => ({ id: `${n}-${table || 'b'}`, table, p, ...more });
const count = (list, id) => list.reduce((n, x) => n + (x === id ? 1 : 0), 0);

function pairSwiss(t) {
  const all = records(t);
  const n = t.played.length + 1;
  const last = n >= roundsOf(t) && n > 1;
  let list = shuffle(active(t).map((p) => all.get(p.id)));
  list.sort((a, b) => (last ? compare(a, b) : b.points - a.points));
  let bye = null;
  if (list.length % 2) {
    // The lowest one who hasn't had a bye yet.
    const fewest = Math.min(...list.map((r) => r.byes));
    const could = [...list].reverse().filter((r) => r.byes === fewest);
    // In a draft with an odd table, somebody of that table has nobody across.
    const odd = n === 1 && t.draft ? t.draft.filter((ids) => ids.length % 2).flat() : [];
    bye = could.find((r) => odd.includes(r.id)) || could[0];
    list = list.filter((r) => r !== bye);
  }
  let pairs = [];
  if (n === 1 && t.draft) pairs = acrossTheTable(t, list);
  if (pairs.length * 2 !== list.length) pairs = bestPairs(list, last);
  const top = (pair) => Math.max(pair[0].points, pair[1].points) * 1000 + pair[0].points + pair[1].points;
  pairs.sort((a, b) => top(b) - top(a));
  const matches = pairs.map(([a, b], i) => matchOf(n, i + 1, dice() < 0.5 ? [a.id, b.id] : [b.id, a.id]));
  if (bye) matches.push(matchOf(n, 0, [bye.id]));
  return matches;
}

/** After a draft, the first opponent is the one across the table. */
function acrossTheTable(t, list) {
  const there = new Map(list.map((r) => [r.id, r]));
  const pairs = [];
  const alone = [];
  for (const seats of t.draft) {
    const ids = seats.filter((id) => there.has(id));
    if (ids.length % 2) alone.push(ids.splice(ids.length >> 1, 1)[0]);
    for (let i = 0; i < ids.length / 2; i += 1) pairs.push([there.get(ids[i]), there.get(ids[i + ids.length / 2])]);
  }
  alone.push(...list.filter((r) => !t.draft.flat().includes(r.id)).map((r) => r.id));
  for (let i = 0; i + 1 < alone.length; i += 2) pairs.push([there.get(alone[i]), there.get(alone[i + 1])]);   // two odd tables
  return pairs;
}

/** Pairs people with the closest points who haven't met: a maximum weight matching. */
function bestPairs(list, last) {
  for (const reach of [24, list.length]) {
    const edges = [];
    list.forEach((a, i) => {
      for (let j = i + 1; j < Math.min(list.length, i + 1 + reach); j += 1) {
        const b = list[j];
        const gap = a.points - b.points;
        const again = count(a.met, b.id);
        edges.push([i, j, 5e7 - again * 2e6 - gap * gap * 1500 - (last ? (j - i) * 40 : Math.floor(dice() * 900))]);
      }
    });
    const mate = blossom(edges, true);
    const pairs = [];
    let again = false;
    mate.forEach((j, i) => { if (j > i) { pairs.push([list[i], list[j]]); if (list[i].met.includes(list[j].id)) again = true; } });
    if (pairs.length * 2 === list.length && (!again || reach >= list.length)) return pairs;
  }
  return [];
}

/** How many people sit at each table: fours, then threes. */
export function podSizes(n) {
  if (n < 3) return [];
  if (n <= 5) return [n];
  const tables = Math.ceil(n / 4);
  return Array.from({ length: tables }, (_, i) => (i < 4 * tables - n ? 3 : 4)).reverse();
}

function pairPods(t) {
  const all = records(t);
  const n = t.played.length + 1;
  const list = shuffle(active(t).map((p) => all.get(p.id))).sort((a, b) => b.points - a.points);
  const sizes = podSizes(list.length);
  let from = 0;
  const pods = sizes.map((size) => list.slice(from, (from += size)));
  const cost = (pod) => {
    let sum = 0;
    pod.forEach((a, i) => { for (let j = i + 1; j < pod.length; j += 1) { const met = count(a.met, pod[j].id); const gap = (a.points - pod[j].points) / t.points.win; sum += met * met * 60 + gap * gap * 12; } if (pod.length < 4) sum += a.small * 25; });
    return sum;
  };
  if (pods.length > 1) {
    const costs = pods.map(cost);
    for (let turn = 0; turn < 3000 * Math.min(8, pods.length); turn += 1) {
      const a = Math.floor(dice() * pods.length);
      const b = (a + 1 + Math.floor(dice() * Math.min(pods.length - 1, 6))) % pods.length;
      if (a === b) continue;
      const i = Math.floor(dice() * pods[a].length);
      const j = Math.floor(dice() * pods[b].length);
      const swap = () => { [pods[a][i], pods[b][j]] = [pods[b][j], pods[a][i]]; };
      swap();
      const [ca, cb] = [cost(pods[a]), cost(pods[b])];
      if (ca + cb <= costs[a] + costs[b]) { costs[a] = ca; costs[b] = cb; } else swap();
    }
  }
  pods.sort((a, b) => b.reduce((s, r) => s + r.points, 0) / b.length - a.reduce((s, r) => s + r.points, 0) / a.length);
  return pods.map((pod, i) => matchOf(n, i + 1, seatsFor(pod)));
}
/** Going first matters in Commander, so everybody gets a turn at it. */
function seatsFor(pod) {
  let best = null;
  for (let turn = 0; turn < 24; turn += 1) {
    const order = shuffle(pod);
    const bad = order.reduce((sum, r, seat) => sum + count(r.seats, seat) ** 2 * (seat === 0 ? 3 : 1), 0);
    if (!best || bad < best.bad) best = { bad, order };
  }
  return best.order.map((r) => r.id);
}

/** Seeds in the order of a bracket: 1 and 2 can only meet at the end. */
export function bracket(size) {
  let order = [0];
  while (order.length < size) { const n = order.length * 2; order = order.flatMap((s) => [s, n - 1 - s]); }
  return order;
}
function firstCut(t, seeds) {
  const size = 2 ** Math.ceil(Math.log2(seeds.length));
  const n = t.played.length + 1;
  const order = bracket(size).map((s) => seeds[s] || null);
  let table = 0;
  return Array.from({ length: size / 2 }, (_, slot) => {
    const p = [order[slot * 2], order[slot * 2 + 1]].filter(Boolean);
    return { ...matchOf(n, p.length > 1 ? (table += 1) : 0, p), id: `${n}-c${slot}`, slot };
  });
}
function nextCut(t) {
  const last = now(t);
  const n = t.played.length + 1;
  const through = [...last.matches].sort((a, b) => a.slot - b.slot).map((m) => m.p[winner(m)]);
  if (last.matches.some(isPod)) return [{ ...matchOf(n, 1, through), id: `${n}-c0`, slot: 0 }];
  return Array.from({ length: through.length / 2 }, (_, slot) => ({ ...matchOf(n, slot + 1, [through[slot * 2], through[slot * 2 + 1]]), id: `${n}-c${slot}`, slot }));
}
/** Commander: the best four play for the title, or the best sixteen at four tables first. */
function podCut(t, seeds) {
  const n = t.played.length + 1;
  const tables = seeds.length / 4;
  return Array.from({ length: tables }, (_, slot) => ({ ...matchOf(n, slot + 1, Array.from({ length: 4 }, (__, k) => seeds[k % 2 ? (k + 1) * tables - 1 - slot : k * tables + slot])), id: `${n}-c${slot}`, slot }));
}

export const cutSizes = (t) => (isPods(t) ? [0, 4, 16] : [0, 2, 4, 8, 16]).filter((n) => n < Math.max(5, active(t).length) || n === 0);
/** What comes next: 'swiss' | 'cut' | 'end', or null while results are missing. */
export function nextStep(t) {
  const last = now(t);
  if (last && !last.matches.every((m) => finished(m) && !disputed(m))) return null;
  if (t.structure === 'knockout') return last && last.matches.length === 1 ? 'end' : 'cut';
  if (last?.kind === 'cut') return last.matches.length === 1 ? 'end' : 'cut';
  if (swissRounds(t).length < roundsOf(t)) return 'swiss';
  return t.cut && t.structure !== 'swiss' && active(t).length >= t.cut ? 'cut' : 'end';
}
export function enough(t) {
  const n = active(t).length;
  return n >= (isPods(t) ? 3 : 2);
}

/** Adds the next round. The clock starts when the organizer says so. */
export function addRound(t, kind = nextStep(t)) {
  if (kind !== 'swiss' && kind !== 'cut') return t;
  let matches;
  if (kind === 'swiss') matches = isPods(t) ? pairPods(t) : pairSwiss(t);
  else if (now(t)?.kind === 'cut') matches = nextCut(t);
  else {
    const seeds = t.structure === 'knockout' ? (t.seeded ? active(t) : shuffle(active(t))).map((p) => p.id) : standings(t).filter((r) => r.player.out == null).slice(0, t.cut).map((r) => r.id);
    matches = isPods(t) ? podCut(t, seeds) : firstCut(t, seeds);
  }
  return big({ ...t, status: 'playing', played: [...t.played, { kind, start: null, left: null, minutes: t.minutes, matches }] });
}
/** Takes the last round back, results and all. */
export const dropRound = (t) => big({ ...t, status: t.played.length > 1 ? 'playing' : 'signup', played: t.played.slice(0, -1) });
export const finish = (t) => big({ ...t, status: 'done' });
export const reopen = (t) => big({ ...t, status: 'playing' });

const stamp = () => clock();
let clock = Date.now;
/** The server's time, so that the phones agree on what came last. */
export const useClock = (now_) => { clock = now_; };
const big = (t) => ({ ...t, edit: (t.edit || 0) + 1 });
const change = (t, id, how) => ({ ...t, played: t.played.map((r) => (r.matches.some((m) => m.id === id) ? { ...r, matches: r.matches.map((m) => (m.id === id ? how(m) : m)) } : r)) });
/** The organizer's word: nobody else can change it any more. null takes a result back. */
export const setResult = (t, id, res) => change(t, id, (m) => (res ? { ...m, res: { at: stamp(), by: 'org', ...res } } : { ...m, res: null, cleared: stamp() }));
export const answerCall = (t, id) => change(t, id, (m) => ({ ...m, call: null, answered: stamp() }));
export const setExtra = (t, id, extra) => big(change(t, id, (m) => ({ ...m, extra })));
/** Name, rounds, minutes and so on. */
export const setUp = (t, changes) => big({ ...t, ...changes });
export const setPlayer = (t, id, changes) => ({ ...t, players: t.players.map((p) => (p.id === id ? { ...p, ...changes, at: stamp() } : p)) });

/** Two players of the current round change places. */
export function swapPlayers(t, a, b) {
  const last = now(t);
  const at = (id) => last.matches.find((m) => m.p.includes(id));
  if (!last || at(a) === at(b) || at(a)?.res || at(b)?.res) return t;
  const matches = last.matches.map((m) => ({ ...m, p: m.p.map((id) => (id === a ? b : id === b ? a : id)) }));
  return big({ ...t, played: [...t.played.slice(0, -1), { ...last, matches }] });
}

export function addPlayer(t, player) {
  const late = t.status === 'signup' ? 0 : swissRounds(t).length;
  return { ...t, players: [...t.players, { deck: '', paid: false, out: null, at: stamp(), ...player, in: late }] };
}
/** Before the start he is gone; later his results stay and he gets no more opponents. */
export function removePlayer(t, id) {
  if (t.status === 'signup') return { ...t, players: t.players.filter((p) => p.id !== id), draft: withoutSeats(t.draft, [id]), gone: [...(t.gone || []), id] };
  return setPlayer(t, id, { out: t.played.length });
}
export function returnPlayer(t, id) {
  const all = records(t);
  const swiss = swissRounds(t).length;
  return setPlayer(t, id, { out: null, in: (all.get(id).player.in || 0) + Math.max(0, swiss - all.get(id).rounds) });
}

const withoutSeats = (draft, ids) => { const left = (draft || []).map((table) => table.filter((id) => !ids.includes(id))).filter((table) => table.length); return left.length ? left : null; };
/** Eight at a table where possible. */
export const usualTables = (n) => Math.max(1, Math.round(n / 8 + 0.12));
/** Random seats for a draft. A draft is a list of tables, each a list of players in clockwise order. */
export function seatDraft(t, tables = usualTables(active(t).length)) {
  const draft = Array.from({ length: tables }, () => []);
  shuffle(active(t).map((p) => p.id)).forEach((id, i) => draft[i % tables].push(id));
  return big({ ...t, draft: draft.filter((table) => table.length) });
}
export const seatless = (t) => { const seated = new Set((t.draft || []).flat()); return active(t).filter((p) => !seated.has(p.id)); };
/** Who came after the draw sits down where there are the fewest. */
export function seatRest(t) {
  const draft = t.draft.map((table) => [...table]);
  for (const { id } of seatless(t)) draft.reduce((a, b) => (b.length < a.length ? b : a)).push(id);
  return big({ ...t, draft });
}
export const swapSeats = (t, a, b) => big({ ...t, draft: t.draft.map((table) => table.map((id) => (id === a ? b : id === b ? a : id))) });
/** { table, seat, left, right }: packs go to the left first, and that is the next number. */
export function seatOf(t, id) {
  const table = (t.draft || []).findIndex((ids) => ids.includes(id));
  if (table < 0) return null;
  const ids = t.draft[table];
  const at = ids.indexOf(id);
  return { table: table + 1, seat: at + 1, left: ids[(at + 1) % ids.length], right: ids[(at + ids.length - 1) % ids.length] };
}
/** The server forgets the seats when a player leaves by himself. Everybody else stays where he is. */
export const keepSeats = (mine, theirs) => (mine.draft && !theirs.draft && theirs.status === 'signup' && (mine.edit || 0) === (theirs.edit || 0) ? { ...theirs, draft: withoutSeats(mine.draft, theirs.gone || []) } : theirs);

/**
 * Joins what the organizer changed here with what happened elsewhere meanwhile
 * (players on their phones, a second organizer). `edit` counts the big changes:
 * rounds, clock, settings. The side with more of them gives the frame.
 */
export function merge(mine, theirs) {
  const [base, other] = (theirs.edit || 0) > (mine.edit || 0) ? [theirs, mine] : [mine, theirs];
  const gone = [...new Set([...(mine.gone || []), ...(theirs.gone || [])])];
  const elsewhere = new Map(other.players.map((p) => [p.id, p]));
  const known = new Set(base.players.map((p) => p.id));
  const newer = (p, o) => (o && (o.at || 0) > (p.at || 0) ? o : p);
  const players = [...base.players.map((p) => newer(p, elsewhere.get(p.id))), ...other.players.filter((p) => !known.has(p.id))].filter((p) => !gone.includes(p.id));
  const others = new Map(other.played.flatMap((r) => r.matches).map((m) => [m.id, m]));
  const played = base.played.map((r) => ({ ...r, matches: r.matches.map((m) => {
    const o = others.get(m.id);
    return o && o.p.join() === m.p.join() ? join(m, o) : m;
  }) }));
  return { ...base, players, played, gone, ...(base.draft && { draft: withoutSeats(base.draft, gone) }) };
}
function join(m, o) {
  const cleared = Math.max(m.cleared || 0, o.cleared || 0);
  const answered = Math.max(m.answered || 0, o.answered || 0);
  const worth = (res) => (!res || res.at <= cleared ? -1 : (res.by === 'org' ? 1e15 : 0) + res.at);
  const res = worth(o.res) > worth(m.res) ? o.res : m.res;
  const call = [m.call, o.call].filter((c) => c && c.at > answered).sort((a, b) => b.at - a.at)[0] || null;
  return { ...m, ...(cleared && { cleared }), ...(answered && { answered }), res: worth(res) < 0 ? null : res, call };
}

/** Seconds left on the clock, null before it starts. */
export function timeLeft(round, at = clock()) {
  if (!round?.minutes) return null;
  if (round.left != null) return round.left;            // paused
  return round.start ? round.minutes * 60 - (at - round.start) / 1000 : null;
}
const setClock = (t, how) => big({ ...t, played: [...t.played.slice(0, -1), { ...now(t), ...how(now(t)) }] });
export const startClock = (t) => setClock(t, (r) => ({ start: stamp() - (r.left != null ? (r.minutes * 60 - r.left) * 1000 : 0), left: null }));
export const pauseClock = (t) => setClock(t, (r) => ({ left: Math.round(timeLeft(r)) }));
export const addMinutes = (t, by) => setClock(t, (r) => ({ minutes: Math.max(1, r.minutes + by), left: r.left != null ? r.left + by * 60 : null }));
