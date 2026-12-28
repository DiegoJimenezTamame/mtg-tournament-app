// The Ouphe account: optional, and the same one as in Ouphe Collector. With it, tournaments
// open on every phone of the same person, and what he played stays with him.
// The login itself (shared/lib/cloud.js) is only loaded when somebody uses an account.
import { useSyncExternalStore } from 'react';
import { getSettings, saveSettings } from '@/lib/settings';
import { call, newKey } from '~/lib/api';
import { faceOf, keepPicture } from '~/lib/faces';
import { historyId, summary } from '~/lib/history';
import { isLeague, unpack } from '~/lib/league';
import { addOpened, allMine, allPlays, dropLocal, dropPlay, mark, markPlay, onStore, settle } from '~/lib/store';

const KNOWN = 'ouphe_account';
const THERE = 'ouphe_account_tournaments';
const PLAYED = 'ouphe_account_history';
const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
const write = (key, value) => { try { if (value == null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(value)); } catch { /* full: asked again next time */ } };
const cloud = () => import('@/lib/cloud');

let now = { user: read(KNOWN, null), there: read(THERE, []), history: read(PLAYED, []), busy: false, failed: false };
const listeners = new Set();
const subscribe = (f) => { listeners.add(f); return () => listeners.delete(f); };
function put(changes) {
  now = { ...now, ...changes };
  if ('user' in changes) write(KNOWN, now.user);
  if ('there' in changes) write(THERE, now.user && now.there);
  if ('history' in changes) write(PLAYED, now.user && now.history);
  listeners.forEach((f) => f());
}
/** { user: { id, email, password } | null, there, history, busy, failed } */
export const useAccount = () => useSyncExternalStore(subscribe, () => now);
export const accountNow = () => now;

// ---------------------------------------------------------------- who is logged in
let started = null;
let leaving = false;
/** Follows the login. Called at the start of the app if somebody was logged in, and by the account page. */
export function startAccount() {
  started ||= cloud().then(({ supabase, hasPassword }) => {
    supabase.auth.onAuthStateChange((event, session) => {
      const user = session?.user;
      if (user) {
        const fresh = user.id !== now.user?.id;
        if (fresh || user.email !== now.user.email) put({ user: { id: user.id, email: user.email, password: hasPassword(user) }, ...(fresh && { there: [], history: [] }) });
        // The name and the picture go with the account. What is written on this phone counts if the account has none yet.
        if (fresh) {
          const { player_name: name, player_art: art } = user.user_metadata || {};
          const own = getSettings();
          called({ ...(name && { playerName: name }), ...(goodArt(art) && { playerArt: art }) });
          const add = { ...(!name && own.playerName && { player_name: own.playerName }), ...(!art && own.playerArt && { player_art: forLogin(own.playerArt) }) };
          if (Object.keys(add).length) setTimeout(() => toAccount(add).catch(() => {}), 0);
        }
        if (fresh || event === 'TOKEN_REFRESHED') setTimeout(syncAccount, 0);   // supabase waits for this function
      } else if (event === 'SIGNED_OUT' && !leaving && now.user) {
        // Logged out from another phone. A tournament that is going on here must not disappear.
        put({ user: null, there: [], history: [] });
      }
    });
  }).catch((e) => { started = null; console.error(e); });
  return started;
}

// ---------------------------------------------------------------- phone and account
async function rpc(name, args) {
  const { supabase, check } = await cloud();
  return check(await supabase.rpc(name, args));
}
const inAccount = (code, player) => now.there.some((x) => x.code === code && x.player === player);

async function round() {
  const uid = now.user.id;
  const here = () => now.user?.id === uid;
  // What this phone has and no account knows yet.
  for (const r of allMine()) {
    if (!r.code || r.lost || r.user) continue;
    await rpc('tour_link', { p_code: r.code, p_secret: r.key });
    if (!here()) return;
    mark(r.id, { user: uid });
  }
  for (const p of allPlays()) {
    if (!p.player || p.user) continue;
    await rpc('tour_link', { p_code: p.code, p_secret: p.token, p_player: p.player });
    if (!here()) return;
    markPlay(p.code, { user: uid });
  }
  const there = await rpc('tour_mine');
  if (!here()) return;
  put({ there });
  // What is over goes into the history.
  const { supabase, check } = await cloud();
  let rows = check(await supabase.from('tournament_history').select('id,played_at,data').order('played_at', { ascending: false }).limit(1000));
  const known = new Set(rows.map((r) => r.id));
  for (const x of there) {
    if (!x.player || x.status !== 'done' || known.has(historyId(x.code, x.made))) continue;
    const row = await remember(x);
    if (!here()) return;
    if (row) { check(await supabase.from('tournament_history').upsert(row, { onConflict: 'user_id,id' })); rows = [row, ...rows]; }
  }
  if (here()) put({ history: rows.filter((r) => !r.data.deleted).sort((a, b) => Date.parse(b.played_at) - Date.parse(a.played_at)) });
}
async function remember({ code, player, made }) {
  const { state } = await call('tour_get', { p_code: code });
  if (!state) return null;
  const { list } = await call('tour_list_get', { p_code: code, p_secret: await secretOf(code, player), p_player: player });
  const data = summary(state, player, list);
  return data && { id: historyId(code, made), played_at: new Date(data.at).toISOString(), data };
}
async function secretOf(code, player) {
  const known = allPlays().find((p) => p.code === code && p.player === player);
  if (known) return known.token;
  const secret = newKey();
  await rpc('tour_open', { p_code: code, p_secret: secret, p_player: player });
  return secret;
}

let running = null;
let again = false;
/** Joins this phone and the account. Safe to call often; without an account it does nothing. */
export function syncAccount() {
  if (!now.user) return Promise.resolve();
  if (running) { again = true; return running; }
  put({ busy: true });
  running = startAccount().then(round)
    .then(() => put({ busy: false, failed: false }), (e) => { console.warn('account', e.message); put({ busy: false, failed: !/find the function|schema cache/i.test(e.message) }); })   // a server from before 1.2 knows nothing of accounts
    .finally(() => { running = null; if (again) { again = false; syncAccount(); } });
  return running;
}

/** Opens a tournament of the account on this phone. Returns where to go, or null if it is gone. */
export async function openFromAccount({ code, player, title, name }) {
  const secret = newKey();
  const answer = await rpc('tour_open', { p_code: code, p_secret: secret, p_player: player });
  if (answer.problem) { put({ there: now.there.filter((x) => x.code !== code || x.player !== player) }); return null; }
  if (player) { markPlay(code, { token: secret, player, name, title, user: now.user.id, via: true }, true); return `/p/${code}`; }
  const news = await call('tour_get', { p_code: code, p_key: secret });
  if (news.gone) return null;
  news.state = unpack(news.state);
  return `${isLeague(news.state) ? '/league' : '/run'}/${addOpened(code, secret, news, { user: now.user.id, via: true })}`;
}
const called = (changes) => { saveSettings(changes); put({}); };
const goodArt = (art) => Boolean(faceOf(art));
// The login only carries the id of an uploaded picture, never the picture.
const forLogin = (art) => (art?.pic ? { pic: art.pic } : art);
async function toAccount(data) {
  if (!now.user) return;
  const { supabase, check } = await cloud();
  check(await supabase.auth.updateUser({ data }));
}
export const useName = () => useSyncExternalStore(subscribe, () => getSettings().playerName || '');
/** How somebody is called when he joins a tournament. */
export async function saveName(name) {
  called({ playerName: name });
  await toAccount({ player_name: name });
}
/** The artwork somebody has as a picture: { url, card, artist } or null. */
export const useArt = () => useSyncExternalStore(subscribe, () => getSettings().playerArt || null);
export async function saveArt(art) {
  const had = getSettings().playerArt;
  let next = art;
  if (art?.data) {   // uploaded: it goes to the server, and its id into the profile
    const { id } = await rpc('tour_picture_save', { p_data: art.data });
    keepPicture(id, art.data);
    next = { pic: id };
  }
  called({ playerArt: next });
  tellFaces();
  await toAccount({ player_art: forLogin(next) });
  if (had?.pic && !next?.pic) await rpc('tour_picture_save', { p_data: null });
}
export const canUpload = () => Boolean(now.user);
let noFaces = false;   // a server from before 1.7
/** Shows my picture in a tournament I play in, or takes it away. */
export async function tellFace(code) {
  const play = allPlays().find((p) => p.code === code);
  const face = faceOf(getSettings().playerArt);
  if (noFaces || !play?.player || (play.face || '') === face) return;
  const args = { p_code: code, p_secret: play.token, p_player: play.player, p_face: face || null };
  try {
    const answer = face.startsWith('pic:') ? await rpc('tour_face', args) : await call('tour_face', args);
    if (!answer.problem || answer.problem === 'gone') markPlay(code, { face });
  } catch (e) { if (/find the function|schema cache/i.test(e.message)) noFaces = true; else if (!e.offline) console.warn('face', e.message); }
}
const tellFaces = () => allPlays().filter((p) => Date.now() - p.at < 60 * 864e5).slice(0, 12).reduce((before, p) => before.then(() => tellFace(p.code)), Promise.resolve());
/** Tournaments of the account that aren't on this phone yet. */
export function elsewhere({ there }, mine, plays) {
  return there.filter((x) => (x.player ? !plays.some((p) => p.code === x.code && p.player === x.player) : !mine.some((r) => r.code === x.code)));
}
/** A result that was played without this app. */
export async function addResult(data) {
  const { supabase, check } = await cloud();
  const row = { id: `own-${newKey().slice(0, 16)}`, played_at: new Date(data.at).toISOString(), data };
  check(await supabase.from('tournament_history').upsert(row, { onConflict: 'user_id,id' }));
  put({ history: [row, ...now.history].sort((a, b) => Date.parse(b.played_at) - Date.parse(a.played_at)) });
}
export async function forgetHistory(id) {
  const { supabase, check } = await cloud();
  const row = now.history.find((r) => r.id === id);
  // Something stays, without content: otherwise the next look would bring it back.
  check(await supabase.from('tournament_history').upsert({ id, played_at: row.played_at, data: { deleted: true } }, { onConflict: 'user_id,id' }));
  put({ history: now.history.filter((r) => r.id !== id) });
}

// ---------------------------------------------------------------- leaving
async function signOut() {
  const { supabase, forgetSession } = await cloud();
  leaving = true;
  try { const { error } = await supabase.auth.signOut({ scope: 'local' }); if (error) await forgetSession(); } finally { leaving = false; }
}
/** Logs out and takes the account's tournaments off this phone. Throws { unsaved } if something isn't on the server yet. */
export async function logOut({ force = false } = {}) {
  const uid = now.user.id;
  if (!force) {
    await syncAccount();
    const waits = await settle();
    if (waits) throw Object.assign(new Error('unsaved'), { unsaved: true });
  }
  await signOut();
  allMine().filter((r) => r.user === uid && !r.dirty).forEach((r) => dropLocal(r.id));
  allPlays().filter((p) => p.user === uid).forEach((p) => dropPlay(p.code));
  called({ playerName: '', playerArt: null });   // the next person on this phone is somebody else
  put({ user: null, there: [], history: [] });
}
/** Deletes the account for every Ouphe app. What was made on this phone goes on without it. */
export async function deleteAccount(password) {
  const { accountAction } = await cloud();
  await accountAction('delete', { password }, { signedIn: true });
  await signOut().catch(console.error);
  allMine().forEach((r) => (r.via ? dropLocal(r.id) : mark(r.id, { user: undefined })));
  allPlays().forEach((p) => (p.via ? dropPlay(p.code) : markPlay(p.code, { user: undefined })));
  put({ user: null, there: [], history: [] });
}

// A tournament that was just made or joined goes to the account by itself.
let timer;
onStore(() => {
  if (!now.user || !(allMine().some((r) => r.code && !r.user && !r.lost) || allPlays().some((p) => p.player && !p.user && !inAccount(p.code, p.player)))) return;
  clearTimeout(timer);
  timer = setTimeout(syncAccount, 1500);
});
if (now.user) setTimeout(syncAccount, 400);
let last = Date.now();
document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - last > 60000) { last = Date.now(); syncAccount(); } });
