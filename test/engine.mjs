// node test/engine.mjs: plays thousands of tournaments with random results.
import assert from 'node:assert/strict';
import * as e from '../src/lib/engine.js';
let seed = 7; const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
e.useDice(rnd);
const make = (n, o = {}) => ({ name: 'T', structure: 'swiss', cut: 0, rounds: 0, bestOf: 3, minutes: 50, points: { win: 5, draw: 1 }, status: 'signup', players: Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${String(i).padStart(3, '0')}`, in: 0, out: null })), played: [], ...o });
const play = (t) => { for (const m of e.now(t).matches) { if (e.isBye(m)) continue; const cut = e.now(t).kind === 'cut'; const x = rnd(); let res;
  if (e.isPod(m)) res = { w: !cut && x < 0.12 ? -1 : Math.floor(rnd() * m.p.length) }; else res = { g: !cut && x < 0.06 ? [1, 1] : [[2, 0], [2, 1], [1, 2], [0, 2]][Math.floor(rnd() * 4)], d: 0 };
  t = e.setResult(t, m.id, { ...res, by: 'org', at: 1 }); } return t; };
const sit = (t) => { const seen = e.now(t).matches.flatMap((m) => m.p); assert.equal(new Set(seen).size, seen.length, 'someone sits twice'); if (e.now(t).kind === 'swiss') assert.deepEqual([...seen].sort(), e.active(t).map((p) => p.id).sort(), 'someone is missing'); };
const stats = { rematches: 0, gap: 0, matches: 0, podsAgain: 0, pods: 0, twoByes: 0, threesTwice: 0 };
let games = 0;
for (const structure of ['swiss', 'cut', 'knockout', 'pods']) for (let n = structure === 'pods' ? 3 : 2; n <= 40; n += 1) for (let k = 0; k < 6; k += 1) {
  let t = make(n, { structure, cut: structure === 'cut' ? [2, 4, 8][k % 3] : structure === 'pods' ? [0, 4, 16][k % 3] : 0 }); let guard = 0;
  for (let step = e.nextStep(t); step !== 'end'; step = e.nextStep(t)) {
    assert.ok(step && (guard += 1) < 20); const before = e.records(t); t = e.addRound(t); sit(t); assert.equal(e.nextStep(t), e.now(t).matches.every(e.isBye) ? e.nextStep(t) : null);
    if (step === 'swiss') for (const m of e.now(t).matches) { if (e.isPod(m)) { stats.pods += 1; m.p.forEach((a, i) => m.p.slice(i + 1).forEach((b) => { if (before.get(a).met.includes(b)) stats.podsAgain += 1; })); } else if (!e.isBye(m)) { stats.matches += 1; const [a, b] = m.p.map((id) => before.get(id)); if (a.met.includes(b.id)) { stats.rematches += 1; if (n > 9) assert.fail(`rematch with ${n}`); } stats.gap += Math.abs(a.points - b.points); } else if (before.get(m.p[0]).byes) { stats.twoByes += 1; assert.ok(n < 4, 'two byes'); } }
    t = play(t);
    if (k === 5 && t.played.length === 1 && n > 8 && structure !== 'knockout') { t = e.removePlayer(t, 'p0'); t = e.addPlayer(t, { id: 'late', name: 'Late' }); }
  }
  const s = e.standings(t); assert.equal(s[0].place, 1); if (t.played.some((r) => r.kind === 'cut')) { const f = e.now(t).matches[0]; assert.equal(s[0].id, f.p[e.winner(f)]); }
  games += 1;
}
console.log(games, 'tournaments', stats);
// Tiebreakers against the examples of the Magic Tournament Rules, appendix C.
{ const t = make(2, { players: ['a', 'b', 'c', 'd'].map((id) => ({ id, name: id, in: 0, out: null })) });
  const m = (n, tb, p, g, d = 0) => ({ id: `${n}-${tb}`, table: tb, p, res: g && { g, d, by: 'org', at: 1 } });
  t.played = [{ kind: 'swiss', matches: [m(1, 1, ['a', 'b'], [2, 0]), m(1, 2, ['c', 'd'], [2, 1])] }, { kind: 'swiss', matches: [m(2, 1, ['a', 'c'], [2, 1]), m(2, 2, ['b', 'd'], [1, 1], 1)] }];
  const r = e.records(t); const near = (x, y) => assert.ok(Math.abs(x - y) < 1e-9, `${x} ${y}`);
  assert.equal(r.get('a').points, 6); near(r.get('a').gw, 12 / 15); near(r.get('a').omw, (0.33 + 0.5) / 2); near(r.get('b').gw, (0 + 4) / 15); near(r.get('a').ogw, (0.33 + 9 / 18) / 2); assert.equal(r.get('b').points, 1); near(r.get('c').omw, (1 / 6 < 0.33 ? 0.33 + 1 : 0) / 2); }
{ let t = make(3, { rounds: 1 }); t = e.addRound(t); const bye = e.now(t).matches.find(e.isBye); const other = e.now(t).matches[0]; t = e.setResult(t, other.id, { g: [2, 0], d: 0, by: 'org', at: 1 }); const r = e.records(t); assert.equal(r.get(bye.p[0]).points, 3); assert.equal(r.get(bye.p[0]).gw, 1); assert.equal(r.get(bye.p[0]).omw, 0); }
for (const [n, want] of [[3, '3'], [4, '4'], [5, '5'], [6, '33'], [7, '43'], [8, '44'], [9, '333'], [10, '433'], [11, '443'], [13, '4333'], [17, '44333']]) assert.equal(e.podSizes(n).join(''), want);
assert.deepEqual(e.bracket(8), [0, 7, 3, 4, 1, 6, 2, 5]);
// two phones at once
{ let t = e.addRound(make(6)); const [x, y, z] = e.now(t).matches; const mine = e.setResult(t, x.id, { g: [2, 0], d: 0, by: 'org', at: 50 }); let theirs = e.setResult(t, x.id, { g: [0, 2], d: 0, by: x.p[1], at: 60 }); theirs = e.setResult(theirs, y.id, { g: [2, 1], d: 0, by: y.p[0], at: 61 }); e.now(theirs).matches.find((q) => q.id === z.id).call = { by: z.p[0], at: 62 }; theirs = { ...theirs, players: [...theirs.players, { id: 'new', name: 'New', in: 1, out: null }] };
  const m = e.merge(mine, theirs); assert.deepEqual(e.now(m).matches.map((q) => q.res?.g?.join() || ''), ['2,0', '2,1', '']); assert.ok(e.now(m).matches[2].call); assert.equal(m.players.length, 7); }
{ let t = make(9); t = e.seatDraft(t); assert.equal(t.draft.flat().length, 9); t = make(16); t = e.seatDraft(t); assert.deepEqual(t.draft.map((d) => d.length), [8, 8]); const d = t.draft; t = e.addRound(t); assert.ok(e.now(t).matches.some((m) => m.p.includes(d[0][0]) && m.p.includes(d[0][4]))); }
for (const [n, s] of [[128, 'swiss'], [500, 'swiss'], [500, 'pods']]) { let t = make(n, { structure: s }); let worst = 0; for (let i = 0; i < 6; i += 1) { const a = Date.now(); t = e.addRound(t, 'swiss'); worst = Math.max(worst, Date.now() - a); sit(t); t = play(t); } const a = Date.now(); e.standings(t); console.log(n, s, 'slowest round', worst, 'ms, standings', Date.now() - a, 'ms'); }
console.log('all good');

// One bye in each round with an odd number, for the lowest who hasn't had one: a won match and 2-0 in games.
for (const n of [3, 5, 7, 9, 13, 21]) for (const draft of [false, true]) {
  let t = make(n, { rounds: Math.min(n, 5) }); if (draft) t = e.seatDraft(t);
  for (let r = 0; r < Math.min(n, 5); r += 1) {
    const before = e.records(t); t = e.addRound(t, 'swiss'); const byes = e.now(t).matches.filter(e.isBye); assert.equal(byes.length, 1); assert.ok(e.finished(byes[0]));
    const b = byes[0].p[0]; assert.equal(before.get(b).byes, 0); if (r) assert.equal(before.get(b).points, Math.min(...[...before.values()].filter((x) => !x.byes).map((x) => x.points)));
    const after = e.records(t).get(b); assert.equal(after.points, before.get(b).points + 3); assert.equal(after.games, before.get(b).games + 2); assert.equal(after.gamePoints, before.get(b).gamePoints + 6); assert.deepEqual(after.met, before.get(b).met);
    for (const m of e.now(t).matches) if (!e.isBye(m)) t = e.setResult(t, m.id, { g: Math.random() < 0.5 ? [2, 1] : [0, 2], d: 0 });
  }
}
// Draft seats.
for (const n of [6, 7, 11, 13, 18, 19, 24, 25]) { let t = e.seatDraft(make(n)); assert.equal(t.draft.flat().length, n); const d = t.draft; t = e.addRound(t); assert.equal(e.now(t).matches.flatMap((m) => m.p).length, n); assert.equal(e.now(t).matches.filter(e.isBye).length, n % 2); for (const ids of d) if (ids.length % 2 === 0 && n % 2 === 0) for (let i = 0; i < ids.length / 2; i += 1) assert.ok(e.now(t).matches.some((m) => m.p.includes(ids[i]) && m.p.includes(ids[i + ids.length / 2]))); }
{ let t = e.seatDraft(make(8)); const [a, b] = t.draft[0]; t = e.swapSeats(t, a, b); assert.equal(t.draft[0][0], b); assert.equal(e.seatOf(t, b).left, a); assert.equal(e.seatOf(t, a).right, b); t = e.addPlayer(t, { id: 'new', name: 'New' }); assert.equal(e.seatless(t).length, 1); t = e.seatRest(t); assert.equal(e.seatless(t).length, 0);
  const theirs = { ...t, draft: null, players: t.players.filter((p) => p.id !== a), gone: [a] }; assert.equal(e.keepSeats(t, theirs).draft[0].length, 8); assert.ok(!e.keepSeats(t, theirs).draft.flat().includes(a)); assert.equal(e.keepSeats(t, { ...theirs, edit: 99 }).draft, null); t = e.removePlayer(t, b); assert.equal(t.draft.flat().length, 8); }
console.log('byes and draft seats good');
