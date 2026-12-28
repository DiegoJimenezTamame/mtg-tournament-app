// The tournaments on this phone. Everything is written here first, so a shop without
// signal can run its tournament; the server gets it as soon as it can.
import { useEffect, useSyncExternalStore } from 'react';
import { call, newKey } from '~/lib/api';
import { keepSeats, merge, newId } from '~/lib/engine';

const LIST = 'ouphe_tournaments';
const PLAYS = 'ouphe_playing';
const NAMES = 'ouphe_player_names';
const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* full: it goes on in memory */ } };

const listeners = new Set();
const subscribe = (f) => { listeners.add(f); return () => listeners.delete(f); };
const tell = () => listeners.forEach((f) => f());

// ---------------------------------------------------------------- my own tournaments
// { id, key, code, version, mark, state, dirty, offline }
const records = new Map();
let ids = read(LIST, []);
export function getRecord(id) {
  if (!records.has(id)) records.set(id, read(`ouphe_t_${id}`, null));
  return records.get(id);
}
function put(id, changes) {
  const next = { ...getRecord(id), ...changes };
  records.set(id, next);
  write(`ouphe_t_${id}`, next);
  tell();
  return next;
}
export const useRecord = (id) => useSyncExternalStore(subscribe, () => getRecord(id));
let mine = null;
const allMine = () => {
  const now = ids.map(getRecord).filter(Boolean);
  if (!mine || mine.length !== now.length || mine.some((r, i) => r !== now[i])) mine = now;
  return mine;
};
export const useMine = () => useSyncExternalStore(subscribe, allMine);

export function createTournament(state) {
  const id = newId();
  ids = [id, ...ids];
  write(LIST, ids);
  put(id, { id, key: newKey(), code: null, version: 0, mark: 0, dirty: true, state });
  sync(id);
  return id;
}
/** Changes a tournament of mine: update(id, (t) => addRound(t)). */
export function update(id, how) {
  const record = getRecord(id);
  const state = how(record.state);
  if (state === record.state) return;
  put(id, { state, dirty: true });
  sync(id);
}
export function forget(id) {
  const { code, key } = getRecord(id);
  ids = ids.filter((x) => x !== id);
  write(LIST, ids);
  localStorage.removeItem(`ouphe_t_${id}`);
  records.delete(id);
  tell();
  if (code) call('tour_delete', { p_code: code, p_key: key }).catch(() => {});
}
/** Another phone of the organizer: opens the same tournament with the same rights. */
export async function adopt(code, key) {
  const known = ids.map(getRecord).find((r) => r?.code === code);
  if (known) return known.id;
  const news = await call('tour_get', { p_code: code, p_key: key });
  if (news.gone) return null;
  const id = newId();
  ids = [id, ...ids];
  write(LIST, ids);
  put(id, { id, key, code, version: news.version, mark: news.mark, dirty: false, state: news.state });
  return id;
}

const busy = new Map();
/** Sends what is new here and fetches what is new there. One at a time for each tournament. */
export function sync(id) {
  if (busy.has(id)) { busy.set(id, 'again'); return; }
  busy.set(id, 'once');
  exchange(id)
    .then(() => { if (getRecord(id)?.offline) put(id, { offline: false }); })
    .catch((e) => { if (getRecord(id) && !getRecord(id).offline) put(id, { offline: true }); if (!e.offline) console.error(e); })
    .finally(() => { const again = busy.get(id) === 'again'; busy.delete(id); if (again) sync(id); });
}
async function exchange(id) {
  let r = getRecord(id);
  if (!r || r.state.alone) return;
  if (!r.code) {
    const sent = r.state;
    const { code } = await call('tour_create', { p_key: r.key, p_state: sent });
    r = getRecord(id);
    if (!r) return;
    r = put(id, { code, version: 1, mark: 1, dirty: r.state !== sent });
  }
  for (let turn = 0; turn < 8; turn += 1) {
    r = getRecord(id);
    if (!r) return;
    if (!r.dirty) {
      const news = await call('tour_get', { p_code: r.code, p_version: r.version, p_mark: r.mark, p_key: r.key });
      if (news.gone) { put(id, { lost: true }); return; }
      if (!news.state || !getRecord(id)) return;
      if (!getRecord(id).dirty) {
        const state = keepSeats(getRecord(id).state, news.state);
        put(id, { state, version: news.version, mark: news.mark, dirty: state !== news.state });
        if (state === news.state) return;
      }
      continue;   // changed here while asking
    }
    const sent = r.state;
    const answer = await call('tour_save', { p_code: r.code, p_key: r.key, p_version: r.version, p_state: sent, p_big: (sent.edit || 0) !== (r.sentEdit ?? -1) || sent.players.length !== r.sentPlayers });
    r = getRecord(id);
    if (!r) return;
    if (answer.gone) { put(id, { lost: true, dirty: false }); return; }
    if (answer.conflict) { put(id, { state: { ...merge(r.state, answer.state), phones: answer.state.phones, lists: answer.state.lists }, version: answer.version, mark: answer.mark }); continue; }
    r = put(id, { version: answer.version, mark: answer.mark, dirty: r.state !== sent, sentEdit: sent.edit || 0, sentPlayers: sent.players.length });
    if (!r.dirty) return;
  }
}

/** Runs f now, every few seconds and when the page comes back to the front. Not while nobody looks. */
export function useEvery(ms, f, deps) {
  useEffect(() => {
    const go = () => { if (!document.hidden) f(); };
    go();
    const timer = setInterval(go, ms + Math.random() * ms * 0.2);
    document.addEventListener('visibilitychange', go);
    window.addEventListener('online', go);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', go); window.removeEventListener('online', go); };
  }, deps);   // eslint-disable-line react-hooks/exhaustive-deps
}

// ---------------------------------------------------------------- tournaments I play in
// { code, token, player, name, at }
let plays = read(PLAYS, []);
export const usePlays = () => useSyncExternalStore(subscribe, () => plays);
export const playOf = (code) => plays.find((p) => p.code === code);
export function savePlay(code, changes) {
  const old = playOf(code) || { code, token: newKey() };
  const next = { ...old, ...changes, at: Date.now() };
  plays = [next, ...plays.filter((p) => p.code !== code)].slice(0, 60);
  write(PLAYS, plays);
  tell();
  return next;
}
export function forgetPlay(code) {
  plays = plays.filter((p) => p.code !== code);
  write(PLAYS, plays);
  tell();
}

/** People from earlier tournaments, the latest first. */
export const knownNames = () => read(NAMES, []);
export const rememberName = (name) => write(NAMES, [name, ...knownNames().filter((n) => n.toLowerCase() !== name.toLowerCase())].slice(0, 300));
