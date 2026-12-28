// What is worth telling somebody: the difference between a tournament before and now, for one
// person. No texts and nothing about phones here, so it can be tested by itself (test/news.mjs).
import { active, disputed, finished, isBye, now, seatOf, timeLeft } from './engine.js';

/** The groups that can be switched off one by one. */
export const GROUPS = { play: ['rounds', 'clock', 'match', 'lists'], organize: ['calls', 'people', 'results', 'clock', 'lists'] };
const mineIn = (round, me) => round?.matches.find((m) => m.p.includes(me));
const others = (m, me) => m.p.filter((x) => x !== me);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const roundNumber = (t) => t.played.length;

/** For a player. Every piece of news: { kind, group, key, ... }. key: a later one with the same key replaces it. */
export function playerNews(before, after, me) {
  const out = [];
  const was = before.players.find((p) => p.id === me);
  const is = after.players.find((p) => p.id === me);
  if (!is) return was ? [{ kind: 'removed', group: 'match', key: 'me' }] : [];
  if (after.status === 'done') return before.status === 'done' ? [] : [{ kind: 'done', group: 'rounds', key: 'round' }];
  if (was && was.out == null && is.out != null) return [{ kind: 'dropped', group: 'match', key: 'me' }];
  if (was && was.out != null && is.out == null) out.push({ kind: 'back', group: 'match', key: 'me' });
  if (is.out != null) return out;
  const seat = after.draft && seatOf(after, me);
  if (after.status === 'signup' && seat && !same(seat, before.draft && seatOf(before, me))) out.push({ kind: 'seat', group: 'rounds', key: 'round', table: seat.table, seat: seat.seat });
  const missing = (t) => t.needList && !(t.lists || []).includes(me);
  if (after.status === 'signup' && missing(after) && (!before.needList || (!before.draft && after.draft))) out.push({ kind: 'list', group: 'lists', key: 'list' });
  const [r0, r1] = [now(before), now(after)];
  if (roundNumber(after) < roundNumber(before)) { out.push({ kind: 'undone', group: 'rounds', key: 'round' }); return out; }
  const [m0, m1] = [mineIn(r0, me), mineIn(r1, me)];
  const fresh = roundNumber(after) > roundNumber(before);
  if (fresh) {
    if (m1) out.push(isBye(m1) ? { kind: 'bye', group: 'rounds', key: 'round' } : { kind: 'round', group: 'rounds', key: 'round', table: m1.table, against: others(m1, me) });
    else if (r1.kind === 'cut') out.push({ kind: 'out', group: 'rounds', key: 'round' });
  } else if (m1 && (m1.table !== m0?.table || !same([...m1.p].sort(), [...(m0?.p || [])].sort()))) {
    out.push(isBye(m1) ? { kind: 'bye', group: 'rounds', key: 'round' } : { kind: 'moved', group: 'rounds', key: 'round', table: m1.table, against: others(m1, me) });
  }
  if (r1 && m1 && !isBye(m1)) {
    const old = fresh ? null : r0;
    if (r1.minutes && r1.start && r1.left == null && !(old?.start && old.left == null)) out.push({ kind: old?.left != null ? 'resumed' : 'started', group: 'clock', key: 'clock', minutes: Math.max(1, Math.round(timeLeft(r1) / 60)) });
    if (old && r1.left != null && old.left == null && !m1.res) out.push({ kind: 'paused', group: 'clock', key: 'clock' });
    if (!fresh && m0) {
      if ((m1.extra || 0) > (m0.extra || 0)) out.push({ kind: 'extra', group: 'clock', key: 'clock', minutes: m1.extra });
      if (m0.call && !m1.call && m0.call.by && !m1.res) out.push({ kind: 'coming', group: 'match', key: 'call' });
      const [a, b] = [m0.res, m1.res];
      if (disputed(m1) && !disputed(m0)) { if (!b.no.includes(me)) out.push({ kind: 'disputed', group: 'match', key: 'result' }); }
      else if (b && b.by === 'org' && (a?.by !== 'org' || !same([a.g, a.d, a.w], [b.g, b.d, b.w]))) out.push({ kind: 'set', group: 'match', key: 'result', match: m1 });
      else if (b && b.by !== me && b.by !== 'org' && !same([a?.by, a?.g, a?.d, a?.w], [b.by, b.g, b.d, b.w]) && !b.ok?.includes(me) && !b.no?.includes(me)) out.push({ kind: 'reported', group: 'match', key: 'result', by: b.by, match: m1 });
      else if (a && !b) out.push({ kind: 'cleared', group: 'match', key: 'result' });
    }
  }
  return out;
}

/** For an organizer, from what other phones changed. */
export function organizerNews(before, after) {
  const out = [];
  const known = new Map(before.players.map((p) => [p.id, p]));
  const joined = after.players.filter((p) => !known.has(p.id));
  if (joined.length) out.push({ kind: 'joined', group: 'people', key: `joined-${joined[joined.length - 1].id}`, who: joined.map((p) => p.id), n: active(after).length });
  const left = after.players.filter((p) => p.out != null && known.has(p.id) && known.get(p.id).out == null).map((p) => p.name);
  const here = new Set(after.players.map((p) => p.id));
  if (after.status === 'signup') left.push(...before.players.filter((p) => !here.has(p.id)).map((p) => p.name));
  if (left.length) out.push({ kind: 'left', group: 'people', key: `left-${left.join()}`, names: left });
  const had = new Set(before.lists || []);
  const lists = (after.lists || []).filter((id) => !had.has(id));
  if (lists.length) {
    const waits = active(after).filter((p) => !(after.lists || []).includes(p.id)).length;
    out.push({ kind: after.needList && !waits ? 'listsIn' : 'listIn', group: 'lists', key: 'lists', who: lists, n: waits });
  }
  const [r0, r1] = [now(before), now(after)];
  if (!r1 || !r0 || roundNumber(before) !== roundNumber(after) || after.status !== 'playing') return out;
  const old = new Map(r0.matches.map((m) => [m.id, m]));
  for (const m of r1.matches) {
    const was = old.get(m.id);
    if (!was) continue;
    if (m.call && m.call.at !== was.call?.at) out.push({ kind: 'call', group: 'calls', key: `call-${m.id}`, table: m.table, who: [m.call.by] });
    if (disputed(m) && !disputed(was)) out.push({ kind: 'dispute', group: 'calls', key: `dispute-${m.id}`, table: m.table, who: m.p });
  }
  const open = (r) => r.matches.filter((m) => !finished(m) || disputed(m)).length;
  if (open(r0) > 0 && open(r1) === 0) out.push({ kind: 'ready', group: 'results', key: 'ready' });
  return out;
}

const SOON = 300;     // seconds
const FORGET = 600;   // this long after the end nobody needs to hear about it
/**
 * What the clock says right now. told: names of what was said already; it is changed here.
 * me: a player, whose own extra minutes count, or null for the organizer.
 */
export function clockNews(state, me, told) {
  const round = now(state);
  if (state.status !== 'playing' || !round?.start || round.left != null) return [];
  const match = me && mineIn(round, me);
  if (me && (!match || isBye(match) || match.res)) return [];
  const waits = round.matches.filter((m) => !finished(m)).length;
  if (!me && !waits) return [];
  const extra = match?.extra || 0;
  const left = timeLeft(round) + extra * 60;
  const n = roundNumber(state);
  const [five, over] = [`five-${n}`, `time-${n}`];
  if (left > SOON + 30) told.delete(five);   // more minutes were given
  if (left > 5) told.delete(over);
  if (left <= 0) {
    told.add(five);
    if (told.has(over)) return [];
    told.add(over);
    return left > -FORGET ? [{ kind: 'time', group: 'clock', key: 'clock', n: waits }] : [];
  }
  if (left <= SOON && !told.has(five)) { told.add(five); if (round.minutes > 6 || extra) return [{ kind: 'five', group: 'clock', key: 'clock', minutes: Math.max(1, Math.round(left / 60)), n: waits }]; }
  return [];
}
