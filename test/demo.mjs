// node test/demo.mjs: the example league is a complete one.
import assert from 'node:assert/strict';
import { answer, codeOf, DEMO } from '../src/lib/demo.js';
import * as l from '../src/lib/league.js';
const from = Date.now(); const { state } = answer('tour_get', { p_code: DEMO }); const ms = Date.now() - from;
const n = l.numbers(state); assert.equal(n.events, 52); assert.equal(n.players, 16); assert.equal(n.agreed, 16); assert.ok(l.champion(state)); assert.equal(n.listCount, state.events.reduce((a, e) => a + e.rows.length, 0));
const end = answer('tour_get', { p_code: codeOf(51) }).state; assert.deepEqual(end.played.map((r) => r.kind === 'cut'), [false, false, false, false, true, true]); assert.equal(end.players.length, 16); assert.ok(end.final);
assert.ok(answer('tour_get', { p_code: 'DEMOZZ' }).gone); assert.ok(state.players.every((p) => !p.paid));
console.log(`demo good: ${n.matches} matches in ${ms} ms, ${Math.round(JSON.stringify(state).length / 1024)} kB, champion ${l.champion(state).name}`);
if (process.argv[2]) { l.table(state).forEach((r) => console.log(r.place, r.name, r.points, r.events, `${r.w}-${r.l}-${r.d}`, r.firsts)); console.log(n.records, n.decks.map((d) => [d.key, d.n, Math.round(l.rate(d) * 100), d.firsts].join(' '))); }
