// node test/league.mjs: a league with random events, and what may never get out of it.
import assert from 'node:assert/strict';
import * as e from '../src/lib/engine.js';
import * as l from '../src/lib/league.js';
let seed = 11; const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
e.useDice(rnd);
const names = Array.from({ length: 12 }, (_, i) => `Player ${i}`);
const event = (k, who, more = {}) => { let t = { eid: `e${k}`, name: `E${k}`, made: 1000 * (k + 1), kind: 'constructed', format: k % 2 ? 'Modern' : 'Standard', structure: 'swiss', cut: 0, rounds: 3, bestOf: 3, minutes: 0, points: { win: 5, draw: 1 }, status: 'signup', players: who.map((n, i) => ({ id: `t${k}-${i}`, name: n, deck: `Deck ${names.indexOf(n.trim()) % 3}`, in: 0, out: null })), played: [], ...more };
  while (e.nextStep(t) !== 'end') { t = e.addRound(t); for (const m of e.now(t).matches) if (!e.isBye(m)) t = e.setResult(t, m.id, e.isPod(m) ? { w: Math.floor(rnd() * m.p.length) } : { g: rnd() < 0.15 && e.now(t).kind !== 'cut' ? [1, 1] : rnd() < 0.5 ? [2, 1] : [0, 2], d: 0 }); }
  return e.finish(t); };
const says = (t, yes, by = 'player', at = 50) => ({ ...t, agreed: Object.fromEntries(t.players.filter((p) => yes.includes(p.name)).map((p) => [p.id, { yes: true, by, at }])) });
const list = (n) => ({ name: `L${n}`, cards: [[4, 'Lightning Bolt', 'm'], [20, 'Mountain', 'm'], [n + 1, 'Goblin Guide', 'm'], [2, 'Smash to Smithereens', 's']] });
const yes = names.slice(0, 8);
let s = l.makeLeague({ name: 'L', best: 3 }, 'lid', 1); const ts = [];
for (let k = 0; k < 5; k += 1) { const t = says(event(k, k === 2 ? names.slice(1).map((n) => (n === 'Player 3' ? ' player  3 ' : n)) : names), yes); ts.push(t); s = l.takeIn(s, t, `C${k}`, 100 + k); assert.equal(l.takeIn(s, t, `C${k}`, 999), s, 'nothing new'); }
assert.equal(s.players.length, 12, 'the same person has one entry, however it is written');
const rows = l.table(s); assert.equal(rows.length, 12); rows.slice(1).forEach((r, i) => assert.ok(rows[i].points >= r.points));
for (const r of rows) { assert.ok(r.counted.size <= 3); assert.ok(r.all >= r.points); assert.equal(r.points, [...r.rows].map((x) => x.points).sort((a, b) => b - a).slice(0, 3).reduce((a, b) => a + b, 0)); }
assert.equal(l.worth(l.POINTS, { w: 3, l: 0, d: 0, b: 0, place: 1 }), 12); assert.equal(l.worth({ ...l.POINTS, first: 5 }, { w: 2, l: 0, d: 1, b: 1, place: 1 }), 3 + 9 + 1 + 5);
// Lists only of those who agree
for (const t of ts) for (const r of s.events.find((x) => x.id === t.eid).rows) s = l.keepList(s, r.p, t.eid, list(names.indexOf(s.players.find((p) => p.id === r.p).name) % 3));
const no = new Set(s.players.filter((p) => !yes.includes(p.name)).map((p) => p.id)); assert.equal(no.size, 4);
const clean = (x, ids) => { for (const p of x.players) if (ids.has(p.id)) { assert.ok(!p.stats); assert.ok(!p.lists); } for (const ev of x.events) { ev.rows.forEach((r) => { if (ids.has(r.p)) { assert.equal(r.deck, ''); assert.equal(r.seq, ''); } }); ev.games.forEach(([a, b]) => assert.ok(!ids.has(a) && !ids.has(b))); } };
clean(s, no);
let n = l.numbers(s); assert.equal(n.agreed, 8); assert.equal(n.players, 12); assert.ok(n.best.every((p) => !no.has(p.id))); assert.ok(n.lists.length && n.lists.every((r) => !no.has(r.p)));
assert.ok(n.played.some((c) => c.key === 'Lightning Bolt' && c.n === n.listCount)); assert.ok(!n.played.some((c) => /Mountain|Smithereens/.test(c.key)), 'no basics, no sideboards');
const shy = l.playerOf(s, [...no][0]); assert.ok(shy.rows.length && !shy.against.length && !shy.decks.length);
const p0 = l.playerOf(s, l.idOf('Player 0')); assert.equal(p0.rows.length, 4); assert.ok(p0.against.every((o) => !no.has(o.id)));
// The same deck is written down once
assert.ok(s.players.find((p) => p.name === 'Player 1' && Object.values(p.lists).filter((x) => typeof x === 'object').length === 1)); assert.ok(l.listOf(s, l.idOf('Player 1'), 'e4').cards.length === 4);
// Changing one's mind: everything goes, in all events, and stays away when an old answer comes in again
const gone = l.idOf('Player 1'); const t5 = { ...ts[4], agreed: { ...ts[4].agreed, [ts[4].players[1].id]: { yes: false, by: 'player', at: 90 } } };
let w = l.takeIn(s, t5, 'C4', 200); clean(w, new Set([...no, gone])); for (const t of ts.slice(0, 4)) w = l.takeIn(w, t, `C${ts.indexOf(t)}`, 201); clean(w, new Set([...no, gone])); assert.equal(l.table(w).length, 12); assert.deepEqual(l.table(w).map((r) => [r.name, r.points]), rows.map((r) => [r.name, r.points]), 'the table stays');
assert.equal(l.keepList(w, gone, 'e0', list(1)).players.find((p) => p.id === gone).lists, undefined);
const back = l.answer(w, gone, true, 'org', 300); assert.equal(back, w, 'the organizer can\'t say yes for him'); assert.ok(l.answer(w, gone, true, 'player', 300).players.find((p) => p.id === gone).stats);
// Two phones: an old copy doesn't bring the data back
const joined = l.mergeLeague(s, w); clean(joined, new Set([...no, gone])); clean(l.mergeLeague(w, s), new Set([...no, gone])); assert.equal(joined.events.length, 5);
// Private: players get nothing, the organizer everything
const closed = l.setLeague(s, { private: true }); const out = l.pack(closed); const { hidden, ...seen } = out; clean(seen, new Set(s.players.map((p) => p.id))); assert.ok(!JSON.stringify(seen).includes('Deck ') && !JSON.stringify(seen).includes('Goblin')); assert.deepEqual(l.unpack(JSON.parse(JSON.stringify(out))), JSON.parse(JSON.stringify(closed))); assert.deepEqual(l.table(seen).map((r) => r.points), rows.map((r) => r.points));
// Two names, one person
const two = l.joinPlayers(s, l.idOf('Player 9'), l.idOf('Player 8')); assert.equal(l.table(two).length, 11); assert.equal(l.joinPlayers(two, l.idOf('Player 8'), l.idOf('Player 9')), two); assert.equal(l.table(l.partPlayers(two, l.idOf('Player 9'))).length, 12);
const renamed = l.renamePlayer(s, l.idOf('Player 5'), 'Eva', 400); assert.equal(l.takeIn(renamed, says(event(6, names), yes), 'C6', 401).players.length, 12);
// An event taken out stays out; the final gives no points but a champion
const less = l.dropEvent(s, 'e1'); assert.equal(l.takeIn(less, ts[1], 'C1', 500), less); assert.equal(less.events.length, 4);
const fin = l.takeIn(s, event(7, rows.slice(0, 4).map((r) => r.name), { structure: 'knockout', rounds: 0, final: true, seeded: true }), 'F', 600); assert.ok(l.champion(fin)); assert.deepEqual(l.table(fin).map((r) => r.points), rows.map((r) => r.points));
// Commander tables
let c = l.makeLeague({ name: 'C' }, 'x', 1); c = l.takeIn(c, says(event(8, names, { structure: 'pods', format: 'Commander', kind: 'commander' }), yes), 'P', 2); assert.ok(l.numbers(c).best.length); assert.ok(l.playerOf(c, l.idOf('Player 0')).against.length); assert.ok(c.events[0].pods.every(([, ...ids]) => ids.every((x) => x === '' || !no.has(x))));
// Seasons
const d = (y, m, x) => new Date(y, m - 1, x).getTime(); const q = l.periodAt('quarter', d(2026, 12, 28)); assert.deepEqual([q.from, q.to], [d(2026, 10, 1), d(2027, 1, 1) - 1]); assert.deepEqual(l.nextPeriod({ period: 'quarter', ...q }), { from: d(2027, 1, 1), to: d(2027, 4, 1) - 1 });
assert.deepEqual(l.periodAt('year', d(2027, 3, 3)), { from: d(2027, 1, 1), to: d(2028, 1, 1) - 1 }); assert.deepEqual(l.nextPeriod({ period: 'custom', from: d(2027, 3, 20), to: d(2027, 4, 10) - 1 }), { from: d(2027, 4, 10), to: d(2027, 5, 1) - 1 });
assert.equal(l.periodFor('quarter', d(2026, 12, 28)).from, d(2027, 1, 1), 'not a league of three days'); assert.equal(l.periodFor('quarter', d(2026, 11, 2)).from, d(2026, 10, 1)); assert.equal(l.periodFor('none', 5).from, null);
assert.ok(l.ended({ ...s, to: 5 }, 6) && !l.ended(s, 6));
// The calendar
const at = (y, m, x, h = 18, n = 30) => new Date(y, m - 1, x, h, n).getTime(); let ids = 0; const mk = () => `d${(ids += 1)}`;
assert.deepEqual(l.datesOf(at(2027, 3, 19), 'week', at(2027, 4, 5)), [at(2027, 3, 19), at(2027, 3, 26), at(2027, 4, 2)], 'the hour stays when the clocks change'); assert.deepEqual(l.datesOf(at(2027, 1, 8), 'month', at(2027, 4, 30)), [at(2027, 1, 8), at(2027, 2, 12), at(2027, 3, 12), at(2027, 4, 9)], 'the second Friday'); assert.equal(l.datesOf(at(2027, 1, 29), 'month', at(2027, 12, 31)).length, 5, 'only months with a fifth Friday'); assert.equal(l.datesOf(at(2027, 1, 1), 'two', null, 12).length, 12);
let k = l.addDates(l.makeLeague({ name: 'K' }, 'k', 1), l.datesOf(at(2027, 1, 8), 'week', at(2027, 2, 1)), mk, 1); assert.equal(k.plan.length, 4); assert.equal(l.addDates(k, [at(2027, 1, 8)], mk, 2), k); const seenPlan = l.planOf(k);
let one = l.moveDate(k, 'd2', at(2027, 1, 16, 17, 0), false, 3); assert.deepEqual(one.plan.map((p) => p.at), [at(2027, 1, 8), at(2027, 1, 16, 17, 0), at(2027, 1, 22), at(2027, 1, 29)]); assert.equal(one.plan[1].was, at(2027, 1, 15)); assert.deepEqual(l.planNews(seenPlan, one, 0), [{ kind: 'moved', at: at(2027, 1, 16, 17, 0), was: at(2027, 1, 15) }]);
const all = l.moveDate(k, 'd2', at(2027, 1, 16, 17, 0), true, 3); assert.deepEqual(all.plan.map((p) => p.at), [at(2027, 1, 8), at(2027, 1, 16, 17, 0), at(2027, 1, 23, 17, 0), at(2027, 1, 30, 17, 0)]); assert.equal(l.moveDate(one, 'd2', at(2027, 1, 15), false, 4).plan[1].was, undefined);
one = l.setDate(one, 'd3', { off: true }, 5); assert.equal(l.planNews(seenPlan, one, 0).length, 2); assert.deepEqual(l.planNews(l.planOf(one), l.setDate(one, 'd3', { off: false }, 6), 0).map((x) => x.kind), ['back']); assert.equal(l.planNews(seenPlan, one, at(2028, 1, 1)).length, 0); assert.equal(l.nextDate(one, at(2027, 1, 17)).id, 'd4');
assert.equal(l.mergeLeague(k, one).plan.find((p) => p.id === 'd3').off, true); assert.equal(l.mergeLeague(one, k).plan.find((p) => p.id === 'd2').at, at(2027, 1, 16, 17, 0)); one = l.takeIn(one, { ...event(9, names), plan: 'd1', when: at(2027, 1, 9) }, 'Q', 7); assert.ok(!l.upcoming(one, 0).some((p) => p.id === 'd1')); assert.equal(one.events[0].at, at(2027, 1, 9)); assert.equal(l.pack({ ...one, private: true }).plan.length, 4);
// Big: forty events with forty people fit on the server
const many = Array.from({ length: 40 }, (_, i) => `Somebody ${i}`); let b = l.makeLeague({ name: 'Big' }, 'b', 1); for (let k = 0; k < 40; k += 1) b = l.takeIn(b, says(event(k, many), many), `B${k}`, k + 2);
for (const ev of b.events) for (const r of ev.rows) b = l.keepList(b, r.p, ev.id, { cards: Array.from({ length: 30 }, (_, i) => [4, `Some Long Card Name ${i}-${ev.id}-${r.p}`, 'm']) });
const size = JSON.stringify(b).length; assert.ok(size < 1300000, `${size}`); const t0 = Date.now(); l.numbers(b); l.table(b); console.log(`league good; 40 events with 40 people: ${Math.round(size / 1000)} kB, ${Date.now() - t0} ms`);
