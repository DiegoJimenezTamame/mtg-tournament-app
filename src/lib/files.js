// Leagues and tournaments as files. A copy is only to look at and holds what everybody may see. A backup is for
// organizers: everything, with the key that lets them change it on the server.
import { isCopy } from '~/lib/api';
import { adopt, allRuns, createTournament, followLeague, getRecord, allMine, unfollow } from '~/lib/store';
import { records, standings } from '~/lib/engine';
import { bestOf } from '~/lib/poster';
import { idOf, isLeague, numbers, publicView, table } from '~/lib/league';

const MOST = 6e6;
const FILE = 'FILE-';   // codes of copies: real ones have six characters
export { isCopy };

// ---------------------------------------------------------------- writing
/** A tournament as the server shows it to everybody. */
function shown({ agreed, hiddenFaces = [], phones, lists, known, faces = {}, ...s }) {
  const open = s.status === 'done' && !s.league?.hide;
  return { ...s, phones: [], lists: [], faces: Object.fromEntries(Object.entries(faces).filter(([id]) => !hiddenFaces.includes(id))), players: s.players.map(({ paid, deck, ...p }) => ({ ...p, ...(open && deck && { deck }) })) };
}
const looks = ({ hidden, inner, within, known, gate, ...s }) => ({ ...s, players: s.players.map(({ paid, ...p }) => p) });
const file = (name, kind, body) => ({ name: `${name.replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 40) || 'ouphe'}${kind === 'backup' ? ' - backup' : ''}.ouphe.json`, type: 'application/json', text: JSON.stringify({ ouphe: 1, kind, made: Date.now(), ...body }) });
const eventsOf = (league) => allRuns().filter((r) => r.state.league?.lid === league.lid && !r.lost);
/** For everybody. state: a league or a tournament, of an organizer or as a player sees it. */
export function copyFile(state) {
  if (!isLeague(state)) return file(state.name, 'copy', { main: shown(state) });
  const mine = eventsOf(state).filter((r) => r.state.status === 'done');
  return file(state.name, 'copy', { main: looks(publicView(state)), events: Object.fromEntries(mine.map((r) => [r.state.eid, shown(r.state)])) });
}
const whole = ({ code, key, state }) => ({ code, key, state });
export const backupFile = (record) => file(record.state.name, 'backup', { main: whole(record), ...(isLeague(record.state) && { events: eventsOf(record.state).map(whole) }) });

// ---------------------------------------------------------------- reading: anybody can write a file, so nothing in it is believed
const TEXTS = new Set(['name', 'deck', 'format', 'kind', 'status', 'structure', 'id', 'lid', 'eid', 'code', 'key', 'face', 'fee', 'note', 'seq', 'period', 'order', 'who', 'by', 'type']);
const NUMBERS = new Set(['at', 'made', 'place', 'w', 'l', 'd', 'b', 'omw', 'cut', 'rounds', 'bestOf', 'minutes', 'best', 'finalists', 'win', 'draw', 'play', 'first', 'second', 'semi', 'n', 'touched', 'edit', 'stamp', 'to']);   // from is a day in a league and a player in a result
class Bad extends Error {}
function check(x, key = '', depth = 0) {
  if (depth > 12) throw new Bad('deep');
  if (typeof x === 'string') { if (x.length > 60000 || NUMBERS.has(key)) throw new Bad(key); return x; }
  if (x == null || typeof x === 'boolean') return x;
  if (typeof x === 'number') { if (!Number.isFinite(x) || (TEXTS.has(key) && key !== 'key')) throw new Bad(key); return x; }
  if (Array.isArray(x)) { if (x.length > 5000) throw new Bad(key); return x.map((y) => check(y, '', depth + 1)); }
  if (TEXTS.has(key) || (NUMBERS.has(key) && key !== 'first')) throw new Bad(key);
  return Object.fromEntries(Object.entries(x).filter(([k]) => k !== '__proto__' && k !== 'constructor' && k !== 'prototype').map(([k, y]) => [k, check(y, k, depth + 1)]));
}
const list = (x, one) => { if (!Array.isArray(x)) throw new Bad('list'); x.forEach((y) => { if (!one(y)) throw new Bad('item'); }); };
const cards = (l) => typeof l === 'string' || (l && Array.isArray(l.cards) && l.cards.every((c) => Array.isArray(c) && typeof c[0] === 'number' && typeof c[1] === 'string'));
/** Works out everything that the pages will ask for. What can't be worked out isn't opened. */
function tried(s) {
  if (!s || typeof s !== 'object' || typeof s.name !== 'string' || typeof s.status !== 'string') throw new Bad('state');
  list(s.players, (p) => typeof p?.id === 'string' && typeof p.name === 'string' && (!p.lists || Object.values(p.lists).every(cards)));
  list(s.played, (r) => Array.isArray(r?.matches) && r.matches.every((m) => typeof m?.id === 'string' && Array.isArray(m.p) && m.p.every((id) => typeof id === 'string') && (!m.res || typeof m.res === 'object')));
  if (isLeague(s)) {
    list(s.events, (e) => typeof e?.id === 'string' && typeof e.name === 'string' && typeof e.at === 'number' && Array.isArray(e.rows) && Array.isArray(e.games) && Array.isArray(e.pods) && e.rows.every((r) => typeof r?.p === 'string') && e.games.every(Array.isArray) && e.pods.every(Array.isArray) && (!e.code || /^[A-Z0-9-]{6,30}$/.test(e.code)));
    list(s.plan || [], (p) => typeof p?.id === 'string' && typeof p.at === 'number');
    if (!s.points || typeof s.lid !== 'string' || (s.from && typeof s.from !== 'number')) throw new Bad('league');
    table(s); numbers(s); bestOf(s);
  } else { if (!s.points) throw new Bad('points'); records(s); standings(s); }
  return s;
}
/** { kind, what, name, made, main, events } or null when it is no file of ours. */
export function readFile(text) {
  if (typeof text !== 'string' || text.length > MOST) return null;
  try {
    const x = check(JSON.parse(text));
    if (x?.ouphe !== 1 || !['copy', 'backup'].includes(x.kind)) return null;
    const full = x.kind === 'backup';
    const one = (r) => { tried(r?.state); if (r.code && !(/^[A-Z2-9]{6}$/.test(r.code) && /^[a-z0-9]{32,100}$/.test(r.key || ''))) throw new Bad('key'); return { code: r.code || null, key: r.code ? r.key : null, state: r.state }; };
    const main = full ? one(x.main) : tried(x.main);
    const state = full ? main.state : main;
    const events = full ? (x.events || []).map(one) : Object.fromEntries(Object.entries(x.events || {}).map(([k, e]) => [k, tried(e)]));
    return { kind: x.kind, what: isLeague(state) ? 'league' : 'tournament', name: state.name.slice(0, 80), made: x.made || 0, main, events };
  } catch (e) { if (!(e instanceof Bad)) console.warn(e.message); return null; }
}

// ---------------------------------------------------------------- copies: kept on this phone, never on the server
const base = () => new Promise((done, fail) => { const r = window.indexedDB.open('ouphe-files', 1); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onsuccess = () => done(r.result); r.onerror = () => fail(r.error); });
async function stored(mode, f) {
  const db = await base();
  try { return await new Promise((done, fail) => { const tx = db.transaction('files', mode); const r = f(tx.objectStore('files')); tx.oncomplete = () => done(r?.result); tx.onerror = () => fail(tx.error); tx.onabort = () => fail(tx.error); }); } finally { db.close(); }
}
const open = new Map();
/** Keeps a copy and says its code. The same league again replaces the older copy. */
export async function keepCopy({ main, events, made, name }) {
  const code = `${FILE}${idOf(main.lid || main.eid || `${main.name}${main.made || ''}`).toUpperCase()}`;
  const codes = Object.fromEntries(Object.keys(events).map((id, i) => [id, `${code}-${i + 1}`]));
  const all = { [code]: { ...main, copied: made, ...(main.events && { events: main.events.map((e) => ({ ...e, code: codes[e.id] || e.code })) }) } };
  Object.entries(events).forEach(([id, s]) => { all[codes[id]] = { ...s, copied: made, league: { ...s.league, code } }; });
  if (!isLeague(main) && main.league) { const { league, ...rest } = all[code]; all[code] = rest; }
  await stored('readwrite', (s) => s.put(all, code));
  open.set(code, all);
  followLeague(code, { name, ...(main.lid && { lid: `file ${main.lid}` }), file: made });
  return code;
}
const rootOf = (code) => code.split('-').slice(0, 2).join('-');
export async function dropCopy(code) { open.delete(rootOf(code)); unfollow(rootOf(code)); await stored('readwrite', (s) => s.delete(rootOf(code))).catch(() => {}); }
/** Answers for the server. */
export async function answer(name, { p_code: code, p_version: version }) {
  if (name !== 'tour_get') return { problem: 'over' };
  const root = rootOf(code);
  if (!open.has(root)) { const all = await stored('readonly', (s) => s.get(root)).catch(() => null); if (all) open.set(root, all); }
  const state = open.get(root)?.[code];
  if (!state) return { gone: true };
  return version === 1 ? { version: 1, mark: 1 } : { version: 1, mark: 1, state };
}

// ---------------------------------------------------------------- backups
const here = (state) => { const same = (r) => (isLeague(state) ? r.state.lid === state.lid : state.eid ? r.state.eid === state.eid : false); return allMine().find((r) => !r.lost && same(r))?.id; };
/** One of them comes back: from this phone, from the server, or as it is in the file. */
async function back({ code, key, state }) {
  const known = here(state) || (code && allMine().find((r) => r.code === code && !r.lost)?.id);
  if (known) return [known, 'here'];
  const live = code && await adopt(code, key);
  if (live) return [live, 'live'];
  // Gone from the server. What is over stays on this phone; the rest gets a new code.
  const { phones, lists, faces, hiddenFaces, agreed, ...rest } = state;
  return [createTournament({ ...rest, ...(!isLeague(state) && state.status === 'done' && { alone: true, ...(agreed && { agreed }) }) }), 'new'];
}
/** Brings a backup back. Answers with { path, how: 'here' | 'live' | 'new' }. Throws { offline } when the server can't be asked. */
export async function restore({ main, events, what }) {
  const [id, how] = await back(main);
  for (const e of events || []) if (!(how === 'live' && !e.code)) await back(e);
  return { path: `/${what === 'league' ? 'league' : 'run'}/${id}`, how, code: getRecord(id).code };
}
