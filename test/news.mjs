// Who hears what. Every case is a tournament before and after one change.
import assert from 'node:assert/strict';
import * as e from '../src/lib/engine.js';
import { clockNews, organizerNews, playerNews } from '../src/lib/news.js';

let at = 1e12; e.useClock(() => at);
const P = (id) => ({ id, name: id.toUpperCase(), deck: '', paid: false, in: 0, out: null });
const base = { name: 'FNM', kind: 'limited', format: 'Draft', structure: 'swiss', cut: 0, rounds: 3, bestOf: 3, minutes: 50, points: { win: 5, draw: 1 }, status: 'signup', players: ['a', 'b', 'c', 'd'].map(P), played: [], lists: [] };
const kinds = (list) => list.map((x) => x.kind);
const all = (before, after) => Object.fromEntries(after.players.map((p) => [p.id, kinds(playerNews(before, after, p.id))]));

assert.deepEqual(kinds(playerNews(base, base, 'a')), []); assert.deepEqual(organizerNews(base, base), []);
// joining, leaving, decklists
const five = { ...base, players: [...base.players, P('x')] };
assert.deepEqual(kinds(organizerNews(base, five)), ['joined']); assert.equal(organizerNews(base, five)[0].n, 5); assert.deepEqual(kinds(playerNews(base, five, 'a')), [], 'players do not hear about others');
assert.deepEqual(organizerNews(five, base)[0], { kind: 'left', group: 'people', key: 'left-X', names: ['X'] }); assert.deepEqual(kinds(playerNews(five, base, 'x')), ['removed']);
const need = { ...base, needList: true }; assert.deepEqual(all(base, need).a, ['list']);
assert.deepEqual(kinds(organizerNews(need, { ...need, lists: ['a'] })), ['listIn']); assert.deepEqual(kinds(organizerNews({ ...need, lists: ['a', 'b', 'c'] }, { ...need, lists: ['a', 'b', 'c', 'd'] })), ['listsIn']); assert.deepEqual(kinds(playerNews({ ...need, lists: ['a'] }, { ...e.seatDraft({ ...need, lists: ['a'] }) }, 'a')), ['seat']); assert.deepEqual(kinds(playerNews({ ...need, lists: ['a'] }, { ...e.seatDraft({ ...need, lists: ['a'] }) }, 'b')), ['seat', 'list']);
// the draft and the pairings
const drafted = e.seatDraft(base); for (const k of Object.values(all(base, drafted))) assert.deepEqual(k, ['seat']); assert.deepEqual(all(drafted, drafted).a, []);
const one = e.addRound(base); const news = playerNews(base, one, 'a')[0]; const mine = one.played[0].matches.find((m) => m.p.includes('a')); assert.equal(news.kind, 'round'); assert.equal(news.table, mine.table); assert.deepEqual(news.against, mine.p.filter((x) => x !== 'a')); assert.deepEqual(organizerNews(base, one), []);
const odd = e.addRound(five); assert.equal(Object.values(all(five, odd)).filter((k) => k[0] === 'bye').length, 1);
assert.deepEqual(all(one, base).a, ['undone']);
// the clock
const run = e.startClock(one); for (const k of Object.values(all(one, run))) assert.deepEqual(k, ['started']); assert.equal(playerNews(one, run, 'a')[0].minutes, 50);
at += 60000; const stop = e.pauseClock(run); assert.deepEqual(all(run, stop).a, ['paused']); const go = e.startClock(stop); assert.deepEqual(all(stop, go).a, ['resumed']); assert.equal(playerNews(stop, go, 'a')[0].minutes, 49);
const extra = e.setExtra(go, mine.id, 5); assert.deepEqual(all(go, extra).a, ['extra']); const other = one.played[0].matches.find((m) => !m.p.includes('a')); assert.deepEqual(all(go, extra)[other.p[0]], []);
// five minutes, time out: once each, with one's own extra time, and again if there was more time
const told = new Set(); const mt = new Set(); at += 40 * 60000; assert.deepEqual(clockNews(extra, null, told), []); at += 4.5 * 60000; assert.deepEqual(kinds(clockNews(extra, null, told)), ['five']); assert.deepEqual(clockNews(extra, null, told), []); assert.deepEqual(clockNews(extra, 'a', mt), []); assert.deepEqual(kinds(clockNews(extra, other.p[0], new Set())), ['five']);
at += 5 * 60000; assert.deepEqual(kinds(clockNews(extra, null, told)), ['time']); assert.deepEqual(clockNews(extra, null, told), []); assert.deepEqual(kinds(clockNews(extra, 'a', mt)), ['five'], 'five more minutes for this table'); at += 5 * 60000; assert.deepEqual(kinds(clockNews(extra, 'a', mt)), ['time']);
const more = e.addMinutes(extra, 15); assert.deepEqual(clockNews(more, null, told), []); at += 6 * 60000; assert.deepEqual(kinds(clockNews(more, null, told)), ['five']); at += 60 * 60000; assert.deepEqual(clockNews(more, null, new Set()), [], 'long over');
// results, calls, disagreements
const act = (t, id, changes) => ({ ...t, played: [...t.played.slice(0, -1), { ...e.now(t), matches: e.now(t).matches.map((m) => (m.id === id ? { ...m, ...changes } : m)) }] });
const [x, y] = mine.p; const said = act(go, mine.id, { res: { g: [2, 0], d: 0, by: x, at: 1 } });
assert.deepEqual(all(go, said)[x], []); assert.deepEqual(all(go, said)[y], ['reported']); assert.deepEqual(organizerNews(go, said), []);
const no = act(said, mine.id, { res: { g: [2, 0], d: 0, by: x, no: [y], at: 2 } }); assert.deepEqual(all(said, no)[x], ['disputed']); assert.deepEqual(all(said, no)[y], [], 'he said it himself'); assert.deepEqual(kinds(organizerNews(said, no)), ['dispute']);
const yes = act(said, mine.id, { res: { g: [2, 0], d: 0, by: x, ok: [y], at: 2 } }); assert.deepEqual(all(said, yes)[x], []); assert.deepEqual(all(said, yes)[y], []);
const set = act(no, mine.id, { res: { g: [0, 2], d: 0, by: 'org', at: 3 } }); assert.deepEqual(all(no, set)[x], ['set']); assert.deepEqual(all(no, set)[y], ['set']); assert.deepEqual(all(set, act(set, mine.id, { res: null }))[x], ['cleared']);
const call = act(go, mine.id, { call: { by: x, at: 9 } }); const c = organizerNews(go, call); assert.deepEqual(kinds(c), ['call']); assert.equal(c[0].table, mine.table); assert.deepEqual(organizerNews(call, call), []); assert.deepEqual(all(call, go)[x], ['coming']); assert.deepEqual(all(call, go)[other.p[0]], []);
const last = act(set, other.id, { res: { g: [2, 1], d: 0, by: other.p[0], at: 4 } }); assert.deepEqual(kinds(organizerNews(set, last)), ['ready']); assert.deepEqual(clockNews(last, 'a', new Set()), [], 'whoever is done hears no clock');
// dropping out, coming back, the end
const gone = e.removePlayer(last, 'a'); assert.deepEqual(all(last, gone).a, ['dropped']); assert.deepEqual(kinds(organizerNews(last, gone)), ['left']); assert.deepEqual(all(gone, e.returnPlayer(gone, 'a')).a, ['back']);
for (const k of Object.values(all(last, e.finish(last)))) assert.deepEqual(k, ['done']);
console.log('news good');
