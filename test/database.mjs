import assert from 'node:assert/strict'; import { admin, as, rpc, end, raw } from './server.mjs'; import * as e from '../src/lib/engine.js';
const K = 'k'.repeat(40) + Math.random(); const tok = (n) => `token-${n}-`.padEnd(40, 'x') + K.slice(-8);
const fails = (p, m) => assert.rejects(p, m);
let s = { name: 'FNM', status: 'signup', structure: 'swiss', cut: 0, rounds: 3, bestOf: 3, minutes: 50, points: { win: 5, draw: 1 }, players: [{ id: 'org1', name: 'Written', deck: 'Secret', paid: true, in: 0, out: null }], played: [] };
const { code } = await rpc('tour_create', { p_key: K, p_state: s }); assert.match(code, /^[A-Z2-9]{6}$/);
assert.equal((await rpc('tour_create', { p_key: K, p_state: s })).code, code);
await fails(raw('select * from public.tournaments'), /permission denied/); await fails(raw('select tour.ms()'), /permission denied/);
const seen = await rpc('tour_get', { p_code: code.toLowerCase() }); assert.equal(seen.state.players[0].deck, undefined); assert.equal(seen.state.players[0].paid, undefined);
assert.equal((await rpc('tour_get', { p_code: code, p_key: K })).state.players[0].deck, 'Secret');
const ids = []; for (const n of ['Ana', 'Bo', 'Cai']) ids.push((await rpc('tour_join', { p_code: code, p_token: tok(n), p_name: `  ${n}\n`, p_deck: 'Burn' })).player);
assert.equal((await rpc('tour_join', { p_code: code, p_token: tok('Ana'), p_name: 'Other' })).player, ids[0]);
assert.equal((await rpc('tour_join', { p_code: code, p_token: tok('q'), p_name: 'ana' })).problem, 'taken');
assert.equal((await rpc('tour_join', { p_code: code, p_token: tok('W'), p_player: 'org1' })).player, 'org1');
assert.equal((await rpc('tour_join', { p_code: code, p_token: tok('W2'), p_player: 'org1' })).problem, 'taken');
let g = await rpc('tour_get', { p_code: code, p_key: K }); assert.equal(g.state.players.length, 4); assert.equal(g.state.phones.length, 4);
await fails(rpc('tour_save', { p_code: code, p_key: 'z'.repeat(40), p_version: g.version, p_state: s }), /not_yours/);
let c = await rpc('tour_save', { p_code: code, p_key: K, p_version: 1, p_state: s }); assert.ok(c.conflict);
s = e.addRound(e.merge(s, c.state)); assert.equal(s.players.length, 4); c = await rpc('tour_save', { p_code: code, p_key: K, p_version: c.version, p_state: s }); assert.ok(c.version);
const T = (id) => (id === 'org1' ? tok('W') : tok(['Ana', 'Bo', 'Cai'][ids.indexOf(id)]));
const m = s.played[0].matches[0]; const [x, y] = m.p;
let r = await rpc('tour_act', { p_code: code, p_token: T(x), p_do: 'result', p_match: m.id, p_data: { g: [2, 1], d: 0 } }); assert.equal(r.match.res.by, x);
assert.deepEqual(Object.keys(await rpc('tour_get', { p_code: code, p_version: c.version, p_mark: c.mark, p_mine: y })).sort(), ['match', 'now']);
r = await rpc('tour_act', { p_code: code, p_token: T(y), p_do: 'result', p_match: m.id, p_data: { g: [1, 2], d: 0 } }); assert.deepEqual(r.match.res.no, [y]); assert.deepEqual(r.match.res.g, [2, 1]);
r = await rpc('tour_act', { p_code: code, p_token: T(y), p_do: 'result', p_match: m.id, p_data: { g: [2, 1], d: 0 } }); assert.deepEqual(r.match.res.ok, [y]);
r = await rpc('tour_act', { p_code: code, p_token: T(y), p_do: 'no', p_match: m.id }); assert.deepEqual(r.match.res.ok, []); assert.deepEqual(r.match.res.no, [y]);
r = await rpc('tour_act', { p_code: code, p_token: T(x), p_do: 'result', p_match: m.id, p_data: { g: [1, 2], d: 0 } }); assert.equal(r.match.res.no, undefined);
r = await rpc('tour_act', { p_code: code, p_token: T(y), p_do: 'ok', p_match: m.id }); assert.deepEqual(r.match.res.ok, [y]);
for (const bad of [{ g: [9, 0] }, { g: [0, 0] }, { g: [-1, 2] }, {}, { g: ['a', 1] }]) await fails(rpc('tour_act', { p_code: code, p_token: T(x), p_do: 'result', p_match: m.id, p_data: bad }));
const o = s.played[0].matches[1]; assert.equal((await rpc('tour_act', { p_code: code, p_token: T(x), p_do: 'result', p_match: o.id, p_data: { g: [2, 0] } })).problem, 'late');
await rpc('tour_act', { p_code: code, p_token: T(o.p[0]), p_do: 'call', p_match: o.id });
s = e.setResult(s, o.id, { g: [0, 2], d: 0, by: 'org', at: 5 }); let d = await rpc('tour_save', { p_code: code, p_key: K, p_version: c.version, p_state: s, p_big: false }); assert.ok(d.conflict); s = e.merge(s, d.state); assert.deepEqual(s.played[0].matches[0].res.g, [1, 2]); assert.ok(s.played[0].matches[1].call); assert.equal(s.played[0].matches[1].res.by, 'org');
d = await rpc('tour_save', { p_code: code, p_key: K, p_version: d.version, p_state: s, p_big: false }); assert.ok(d.version);
assert.equal((await rpc('tour_act', { p_code: code, p_token: T(o.p[0]), p_do: 'result', p_match: o.id, p_data: { g: [2, 0] } })).problem, 'fixed');
await rpc('tour_act', { p_code: code, p_token: T(x), p_do: 'drop' }); g = await rpc('tour_get', { p_code: code }); assert.equal(g.state.players.find((p) => p.id === x).out, 1);
assert.equal((await rpc('tour_join', { p_code: code, p_token: tok('late'), p_name: 'Late' })).player.length, 8); g = await rpc('tour_get', { p_code: code }); assert.equal(g.state.players[4].in, 1);
await rpc('tour_release', { p_code: code, p_key: K, p_player: y }); assert.equal((await rpc('tour_act', { p_code: code, p_token: T(y), p_do: 'drop' })).problem, 'unknown');
// 60 people joining at the same instant
const K2 = 'm'.repeat(40) + Math.random(); const big = (await rpc('tour_create', { p_key: K2, p_state: { ...s, players: [], played: [], status: 'signup' } })).code; const t0 = Date.now(); await Promise.all(Array.from({ length: 60 }, (_, i) => rpc('tour_join', { p_code: big, p_token: tok(`c${i}`), p_name: `N${i}` }))); g = await rpc('tour_get', { p_code: big }); assert.equal(g.state.players.length, 60); console.log('60 at once', Date.now() - t0, 'ms');
await rpc('tour_act', { p_code: big, p_token: tok('c3'), p_do: 'drop' }); g = await rpc('tour_get', { p_code: big }); assert.equal(g.state.players.length, 59); assert.equal(g.state.gone.length, 1);
{ // Decklists: only for their player and the organizer, and fixed once the tournament has started.
  g = await rpc('tour_get', { p_code: big, p_key: K2 }); const [p1, p2] = g.state.players.map((p) => p.id); const n1 = tok('c' + g.state.players[0].name.slice(1)); const list = { name: 'Burn', cards: [[4, 'Lightning Bolt', 'm']] };
  const put = (secret, player, l) => rpc('tour_list_save', { p_code: big, p_secret: secret, p_player: player, p_list: l }); const get = (secret, player) => rpc('tour_list_get', { p_code: big, p_secret: secret, p_player: player });
  assert.ok((await put(n1, p1, list)).ok); assert.deepEqual((await get(n1, p1)).list, list); assert.deepEqual((await get(K2, p1)).list, list);
  assert.equal((await put(n1, p2, list)).problem, 'unknown'); assert.equal((await get(n1, p2)).problem, 'unknown'); assert.equal((await get('nobody', p1)).problem, 'unknown'); assert.equal((await put(K2, 'nobody', list)).problem, 'unknown');
  for (const bad of [{ cards: [] }, { cards: 'x' }, { cards: Array(401).fill([1, 'A', 'm']) }, { cards: [['x'.repeat(41000)]] }]) await fails(put(n1, p1, bad), /bad_list/);
  const pub = await rpc('tour_get', { p_code: big }); assert.deepEqual(pub.state.lists, [p1]); assert.ok(!JSON.stringify(pub).includes('Lightning')); await fails(raw('select * from public.tournament_lists'), /permission denied/);
  g = await rpc('tour_get', { p_code: big, p_key: K2 }); let v = await rpc('tour_save', { p_code: big, p_key: K2, p_version: g.version, p_state: e.addRound(g.state) }); assert.ok(v.version);
  assert.equal((await put(n1, p1, list)).problem, 'locked'); assert.equal((await put(n1, p1, null)).problem, 'locked'); assert.ok((await put(K2, p1, { ...list, name: 'Fixed' })).ok); assert.equal((await get(n1, p1)).list.name, 'Fixed');
  const n2 = tok('c' + g.state.players[1].name.slice(1)); assert.ok((await put(n2, p2, list)).ok); assert.equal((await put(n2, p2, list)).problem, 'locked');
  assert.ok((await put(K2, p1, null)).ok); assert.equal((await get(K2, p1)).list, null); }
await rpc('tour_delete', { p_code: big, p_key: K }); assert.ok(!(await rpc('tour_get', { p_code: big })).gone); await rpc('tour_delete', { p_code: big, p_key: K2 }); assert.ok((await rpc('tour_get', { p_code: big })).gone);
{ // Accounts: the same tournaments on another phone, and nobody else's.
  const make = async (n) => (await admin('insert into auth.users (email, password) values ($1, $2) returning id', [`${n}${Math.random()}@x`, 'p'])).rows[0].id; const [ana, eve] = [await make('ana'), await make('eve')];
  const K3 = 'o'.repeat(40) + Math.random(); const st = { ...s, players: [], played: [], status: 'signup', made: 5 }; const { code: n } = await rpc('tour_create', { p_key: K3, p_state: st }); const P = tok('acc'); const { player } = await rpc('tour_join', { p_code: n, p_token: P, p_name: 'Ana' });
  await fails(rpc('tour_link', { p_code: n, p_secret: K3 }), /permission denied/); await fails(rpc('tour_mine'), /permission denied/);
  assert.equal((await rpc('tour_link', { p_code: n, p_secret: 'q'.repeat(40) }, eve)).problem, 'unknown'); assert.equal((await rpc('tour_link', { p_code: n, p_secret: P }, eve)).problem, 'unknown'); assert.equal((await rpc('tour_link', { p_code: n, p_secret: P, p_player: 'other' }, eve)).problem, 'unknown');
  assert.equal((await rpc('tour_open', { p_code: n, p_secret: 'e'.repeat(40) }, eve)).problem, 'gone'); assert.deepEqual(await rpc('tour_mine', {}, eve), []);
  assert.ok((await rpc('tour_link', { p_code: n, p_secret: K3 }, ana)).ok); assert.ok((await rpc('tour_link', { p_code: n, p_secret: K3 }, ana)).ok); assert.ok((await rpc('tour_link', { p_code: n, p_secret: P, p_player: player }, ana)).ok);
  const list = await rpc('tour_mine', {}, ana); assert.equal(list.length, 2); assert.deepEqual(list.map((x) => x.player).sort(), ['', player].sort()); assert.equal(list.find((x) => x.player).name, 'Ana');
  const N1 = 'n'.repeat(40) + Math.random(); const N2 = 'w'.repeat(40) + Math.random();
  assert.ok((await rpc('tour_open', { p_code: n, p_secret: N1 }, ana)).ok); assert.ok((await rpc('tour_open', { p_code: n, p_secret: N2, p_player: player }, ana)).ok);
  const own = await rpc('tour_get', { p_code: n, p_key: N1 }); assert.equal(own.state.players[0].paid, false); assert.equal((await rpc('tour_get', { p_code: n, p_key: N2 })).state.players[0].paid, undefined);
  assert.ok((await rpc('tour_save', { p_code: n, p_key: N1, p_version: own.version, p_state: { ...own.state, minutes: 40 } })).version); await fails(rpc('tour_save', { p_code: n, p_key: N2, p_version: own.version, p_state: st }), /not_yours/);
  assert.equal((await rpc('tour_join', { p_code: n, p_token: N2, p_name: 'Again' })).player, player); assert.ok((await rpc('tour_list_save', { p_code: n, p_secret: N2, p_player: player, p_list: { cards: [[4, 'A', 'm']] } })).ok); assert.ok((await rpc('tour_list_get', { p_code: n, p_secret: N1, p_player: player })).list);
  for (let i = 0; i < 24; i += 1) await rpc('tour_open', { p_code: n, p_secret: `${i}`.padStart(40, 'r') }, ana); assert.equal((await admin("select count(*)::int as c from public.tournament_keys where user_id = $1 and player = ''", [ana])).rows[0].c, 20);
  // What was played: my own only, and not too big.
  const put = (user, id, data) => as(user, (c) => c.query("insert into public.tournament_history (id, played_at, data) values ($1, now(), $2)", [id, data])); await put(ana, 'ABC-123', { name: 'x' }); const read = (user) => as(user, (c) => c.query('select * from public.tournament_history')).then((q) => q.rows.length);
  assert.equal(await read(ana), 1); assert.equal(await read(eve), 0); await fails(put(ana, 'big-123', { x: 'x'.repeat(25000) }), /check/); await fails(as(eve, (c) => c.query("insert into public.tournament_history (user_id, id, played_at, data) values ($1, 'steal-1', now(), '{}')", [ana])), /row-level security/); await fails(raw('select * from public.tournament_history'), /permission denied/);
  for (const table of ['tournament_members', 'tournament_keys']) await fails(as(ana, (c) => c.query(`select * from public.${table}`)), /permission denied/);
  // Dropping out, and deleting the account.
  assert.ok((await rpc('tour_act', { p_code: n, p_token: N2, p_do: 'drop' })).ok); assert.equal((await rpc('tour_mine', {}, ana)).length, 1); assert.equal((await rpc('tour_act', { p_code: n, p_token: N2, p_do: 'drop' })).problem, 'unknown');
  await rpc('tour_open', { p_code: n, p_secret: N1 }, ana); await admin('delete from auth.users where id = $1', [ana]); await fails(rpc('tour_save', { p_code: n, p_key: N1, p_version: 1, p_state: st }), /not_yours/); assert.ok(!(await rpc('tour_get', { p_code: n, p_key: K3 })).gone); assert.equal((await admin('select count(*)::int as c from public.tournament_history where user_id = $1', [ana])).rows[0].c, 0);
  await rpc('tour_delete', { p_code: n, p_key: K3 }); assert.ok((await rpc('tour_get', { p_code: n })).gone); console.log('accounts good'); }
{
  // Leagues and who agrees to their statistics
  const L = 'l'.repeat(40) + Math.random(); const E = 'e'.repeat(40) + Math.random(); const P = 'p'.repeat(40) + Math.random();
  const league = { type: 'league', status: 'league', name: 'Winter', players: [{ id: 'a1', name: 'Ana', stats: true, paid: { yes: true, by: 'player', at: 5 }, lists: {} }], played: [], events: [], hidden: { players: [{ secret: 1 }] } };
  const lg = (await rpc('tour_create', { p_key: L, p_state: league })).code; const out = await rpc('tour_get', { p_code: lg }); assert.equal(out.state.hidden, undefined); assert.equal(out.state.players[0].paid, undefined); assert.equal(out.state.type, 'league');
  assert.equal((await rpc('tour_get', { p_code: lg, p_key: L })).state.hidden.players[0].secret, 1);
  // a part of a league only for the people who play in it, and an event that keeps its decks to itself
  { const ev = { ...e.finish({ name: 'E', status: 'signup', structure: 'swiss', cut: 0, rounds: 1, bestOf: 3, minutes: 0, points: { win: 5, draw: 1 }, players: [{ id: 'x1', name: 'Written', deck: 'Hush', in: 0, out: null }], played: [] }), status: 'signup', league: { lid: 'lid9', hide: true } }; const E9 = 'e9'.padEnd(40, 'q') + K.slice(-6); const ec = (await rpc('tour_create', { p_key: E9, p_state: ev })).code; const P9 = 'p9'.padEnd(40, 'q') + K.slice(-6); await rpc('tour_join', { p_code: ec, p_token: P9, p_name: 'Pia' });
    const L9 = 'l9'.padEnd(40, 'q') + K.slice(-6); const lk = (await rpc('tour_create', { p_key: L9, p_state: { ...league, lid: 'lid9', events: [{ id: 'e', code: ec }], hidden: { players: [], inner: { sums: 7 } } } })).code; const get = async (k) => (await rpc('tour_get', { p_code: lk, ...(k && { p_key: k }) })).state;
    assert.equal((await get()).inner, undefined); assert.equal((await get()).hidden, undefined); assert.deepEqual((await get(P9)).inner, { sums: 7 }); assert.equal((await get(P9)).hidden, undefined); assert.equal((await get('z'.repeat(44))).inner, undefined); assert.equal((await get(L9)).hidden.inner.sums, 7);
    // somebody else's event with the same league id opens nothing: only the events in the league's own list count
    const F9 = 'f9'.padEnd(40, 'q') + K.slice(-6); const fc = (await rpc('tour_create', { p_key: F9, p_state: ev })).code; const Q9 = 'q9'.padEnd(40, 'r') + K.slice(-6); await rpc('tour_join', { p_code: fc, p_token: Q9, p_name: 'Eve' }); assert.equal((await get(Q9)).inner, undefined); assert.equal((await get(F9)).inner, undefined);
    let g9 = await rpc('tour_get', { p_code: ec, p_key: E9 }); await rpc('tour_save', { p_code: ec, p_key: E9, p_version: g9.version, p_state: { ...g9.state, status: 'done' } }); assert.equal((await rpc('tour_get', { p_code: ec })).state.players[0].deck, undefined, 'hidden decks'); g9 = await rpc('tour_get', { p_code: ec, p_key: E9 }); assert.equal(g9.state.players[0].deck, 'Hush'); await rpc('tour_save', { p_code: ec, p_key: E9, p_version: g9.version, p_state: { ...g9.state, league: { lid: 'lid9' } } }); assert.equal((await rpc('tour_get', { p_code: ec })).state.players[0].deck, 'Hush'); console.log('who sees what on the server good'); }
  const big = { ...league, x: 'y'.repeat(900000) }; const v = (await rpc('tour_get', { p_code: lg, p_key: L })).version; assert.ok((await rpc('tour_save', { p_code: lg, p_key: L, p_version: v, p_state: big })).version); await fails(rpc('tour_create', { p_key: 'q'.repeat(40) + Math.random(), p_state: { ...big, type: undefined } }), /bad_state/);
  const ev = (await rpc('tour_create', { p_key: E, p_state: { ...s, status: 'signup', players: [{ id: 'org1', name: 'Paper', in: 0, out: null }], played: [], agreed: { org1: { yes: true } } } })).code;
  const me = (await rpc('tour_join', { p_code: ev, p_token: P, p_name: 'Ana' })).player; const say = (secret, player, yes) => rpc('tour_consent', { p_code: ev, p_secret: secret, p_player: player, p_agreed: yes });
  assert.equal((await say(P, me, null)).agreed, null); assert.equal((await say(P, me, true)).agreed, true); assert.equal((await say(P, 'org1', true)).problem, 'unknown'); assert.equal((await say('z'.repeat(40), me, true)).problem, 'unknown');
  assert.equal((await say(E, me, false)).problem, 'theirs'); assert.equal((await say(E, 'org1', true)).agreed, true); assert.equal((await say(E, 'org1', false)).agreed, false);
  let own = (await rpc('tour_get', { p_code: ev, p_key: E })).state; assert.deepEqual([own.agreed[me].yes, own.agreed[me].by, own.agreed.org1.yes], [true, 'player', false]); assert.equal((await rpc('tour_get', { p_code: ev })).state.agreed, undefined, 'the answers are nobody else\'s business');
  await say(P, me, false); own = (await rpc('tour_get', { p_code: ev, p_key: E })).state; assert.equal(own.agreed[me].yes, false); await rpc('tour_release', { p_code: ev, p_key: E, p_player: me }); assert.equal((await rpc('tour_get', { p_code: ev, p_key: E })).state.agreed[me], undefined);
  await fails(raw('select * from public.tournament_consents'), /permission denied/); for (const [c, k] of [[lg, L], [ev, E]]) await rpc('tour_delete', { p_code: c, p_key: k }); console.log('consent good');
}
{
  // Pictures: only with an account, only images, and the organizer can hide one
  const pic = 'data:image/webp;base64,' + 'A'.repeat(4000); const E = 'f'.repeat(40) + Math.random(); const P = 'g'.repeat(40) + Math.random();
  const [ann, bad] = (await admin("insert into auth.users (id, email) values (gen_random_uuid(), 'ann-pic@x.y'), (gen_random_uuid(), 'bad-pic@x.y') returning id")).rows.map((r) => r.id);
  const save = (user, data) => as(user, async (c) => (await c.query('select public.tour_picture_save($1) as r', [data])).rows[0].r); const face = (user, ...a) => as(user, async (c) => (await c.query('select public.tour_face($1, $2, $3, $4) as r', a)).rows[0].r);
  await fails(rpc('tour_picture_save', { p_data: pic }), /permission denied/); const { id } = await save(ann, pic); assert.equal((await save(ann, pic + 'BBBB')).id, id, 'the id stays'); for (const x of ['data:image/svg+xml;base64,AAAA', 'https://evil.example/x.png', 'data:image/png;base64,AA"onerror=', 'data:image/png;base64,' + 'A'.repeat(70000)]) await fails(save(ann, x), /check/);
  assert.deepEqual(Object.keys(await rpc('tour_pictures', { p_ids: [id, 'nothing'] })), [id]); await fails(raw('select * from public.profile_pictures'), /permission denied/);
  const c = (await rpc('tour_create', { p_key: E, p_state: { ...s, status: 'signup', players: [], played: [] } })).code; const me = (await rpc('tour_join', { p_code: c, p_token: P, p_name: 'Ann' })).player;
  assert.equal((await face(bad, c, P, me, `pic:${id}`)).problem, 'face', 'not somebody else\'s'); assert.equal((await rpc('tour_face', { p_code: c, p_secret: P, p_player: me, p_face: 'https://evil.example/a.jpg' })).problem, 'face'); assert.equal((await rpc('tour_face', { p_code: c, p_secret: 'n'.repeat(40), p_player: me, p_face: null })).problem, 'unknown');
  const art = 'https://cards.scryfall.io/art_crop/front/1/2/12345678-abcd.jpg?1562404626'; assert.ok((await rpc('tour_face', { p_code: c, p_secret: P, p_player: me, p_face: art })).ok); assert.equal((await rpc('tour_get', { p_code: c })).state.faces[me], art); assert.ok((await face(ann, c, P, me, `pic:${id}`)).ok); assert.equal((await rpc('tour_get', { p_code: c })).state.faces[me], `pic:${id}`);
  assert.equal((await rpc('tour_face', { p_code: c, p_secret: E, p_player: me, p_face: art })).problem, 'unknown'); await rpc('tour_face', { p_code: c, p_secret: E, p_player: me, p_face: 'hide' }); assert.deepEqual((await rpc('tour_get', { p_code: c })).state.faces, {}); await face(ann, c, P, me, `pic:${id}`); assert.deepEqual((await rpc('tour_get', { p_code: c })).state.faces, {}, 'hidden stays hidden'); assert.deepEqual((await rpc('tour_get', { p_code: c, p_key: E })).state.hiddenFaces, [me]); await rpc('tour_face', { p_code: c, p_secret: E, p_player: me, p_face: 'show' }); assert.equal((await rpc('tour_get', { p_code: c })).state.faces[me], `pic:${id}`);
  await admin('delete from auth.users where id = any($1)', [[ann, bad]]); assert.deepEqual(await rpc('tour_pictures', { p_ids: [id] }), {}); await rpc('tour_delete', { p_code: c, p_key: E }); console.log('pictures good');
}
console.log('database good'); await end();
