// Follows the tournaments that are going on and tells people what concerns them, on every page of
// the app and, on Android, also with the screen off: WatchService.java then calls window.oupheTick.
import { registerPlugin } from '@capacitor/core';
import { toast } from '@/components/ui/use-toast';
import { onPhone } from '@/lib/device';
import { t } from '@/lib/i18n';
import { getSettings, saveSettings } from '@/lib/settings';
import { look, onLive, seenOf, signal } from '~/lib/live';
import { clockNews, organizerNews, playerNews } from '~/lib/news';
import { allPlays, allRuns, onNews, onStore, sync } from '~/lib/store';
import { nameIn, outcome } from '~/lib/words';

export const News = registerPlugin('News');
const TOUCHED = 'ouphe_followed';
const LONG = 12 * 60 * 60 * 1000;   // a tournament nobody has opened for this long is over for this phone
const read = () => { try { return JSON.parse(localStorage.getItem(TOUCHED)) || {}; } catch { return {}; } };

// ---------------------------------------------------------------- the words
const names = (list) => (list.length > 3 ? t('{0} and {1} more', list.slice(0, 2).join(', '), list.length - 2) : list.join(', '));
function words(e, state, me) {
  const name = nameIn(state);
  const who = (ids) => names(ids.map(name));
  switch (e.kind) {
    case 'round': return [t('Round {0}: table {1}', state.played.length, e.table), t('You play against {0}', who(e.against))];
    case 'moved': return [t('Your table changed: {0}', e.table), t('You play against {0}', who(e.against))];
    case 'bye': return [t('You have a bye'), t('No match this round. It counts as a win.')];
    case 'out': return [t('You are out of the playoffs'), t('Thanks for playing!')];
    case 'undone': return [t('The round was undone'), t('Wait for the new pairings.')];
    case 'seat': return [t('Draft: table {0}, seat {1}', e.table, e.seat), t('Take your seat, the draft is about to begin.')];
    case 'done': return [t('The tournament is over'), t('Look at the final standings.')];
    case 'started': return [t('The clock is running'), t('You have {0} minutes. Good luck!', e.minutes)];
    case 'resumed': return [t('The clock is running again'), t('{0} minutes left', e.minutes)];
    case 'paused': return [t('The clock is paused'), t('Wait for the organizer.')];
    case 'extra': return [t('Extra time for your table'), t('+{0} minutes', e.minutes)];
    case 'five': return me ? [t('{0} minutes left', e.minutes), t('Finish your match soon.')] : [t('{0} minutes left', e.minutes), e.n === 1 ? t('1 match still playing') : t('{0} matches still playing', e.n)];
    case 'time': return me ? [t('Time!'), t('Finish the turn, then play five extra turns.')] : [t('Time! Extra turns begin'), e.n === 1 ? t('1 match still playing') : t('{0} matches still playing', e.n)];
    case 'reported': return [t('{0} reported a result', name(e.by)), `${outcome(e.match, me)}. ${t('Is it right?')}`];
    case 'disputed': return [t('You don\'t agree on the result'), t('The organizer decides.')];
    case 'set': return [t('The organizer set your result'), outcome(e.match, me)];
    case 'cleared': return [t('Your result was removed'), t('Report it again when you are done.')];
    case 'coming': return [t('The organizer saw your call'), t('Somebody is on the way to your table.')];
    case 'dropped': return [t('You are out of the tournament'), t('Talk to the organizer if that is wrong.')];
    case 'removed': return [t('You are not on the list any more'), t('Talk to the organizer if that is wrong.')];
    case 'back': return [t('You are back in the tournament'), t('You play from the next round.')];
    case 'list': return [t('Your decklist is missing'), t('Hand it in before round 1.')];
    case 'joined': return [e.who.length === 1 ? t('{0} joined', name(e.who[0])) : t('{0} people joined', e.who.length), e.who.length === 1 ? (e.n === 1 ? t('1 player') : t('{0} players now', e.n)) : who(e.who)];
    case 'left': return [t('{0} dropped out', names(e.names)), t('No more matches for them.')];
    case 'listIn': return [t('{0} handed in a decklist', who(e.who)), e.n ? t('{0} without a decklist', e.n) : ''];
    case 'listsIn': return [t('All decklists are in'), t('You can start.')];
    case 'call': return [t('Table {0} calls you', e.table), t('{0} is calling', who(e.who))];
    case 'dispute': return [t('Table {0} doesn\'t agree', e.table), who(e.who)];
    case 'ready': return [t('All results are in'), t('You can pair the next round.')];
    default: return null;
  }
}
export const showNews = (note) => { show(note)?.catch?.(() => {}); };
const LOUD = new Set(['round', 'moved', 'bye', 'seat', 'time', 'call', 'dispute', 'disputed', 'ready', 'extra']);

// ---------------------------------------------------------------- telling
/** null: not asked yet. */
export const wantsNews = () => getSettings().news ?? null;
export const isOff = (side, group) => (getSettings().newsOff || []).includes(`${side}-${group}`);
let worker = null;
async function show(note) {
  if (onPhone) return News.show(note);
  if (!('Notification' in window) || Notification.permission !== 'granted') return undefined;
  worker ||= await navigator.serviceWorker?.ready;
  return worker?.showNotification(note.title, { body: note.text, tag: note.tag, renotify: true, icon: './icon.png', badge: './icon.png', data: { url: note.url }, vibrate: note.loud ? [200, 100, 200] : undefined });
}
function tell(e, { state, me, code, url }) {
  const side = me ? 'play' : 'organize';
  if (wantsNews() === false || isOff(side, e.group)) return;
  const said = words(e, state, me);
  if (!said) return;
  const [title, text] = said;
  const loud = LOUD.has(e.kind);
  if (!document.hidden) {
    // On the page of this tournament the change itself is on the screen. There a sound is enough, or for the organizer a line for calls.
    const there = window.location.hash.startsWith(`#${url}`);
    if (!there || (!me && ['call', 'dispute', 'left', 'ready'].includes(e.kind))) toast({ title, description: [text, !there && state.name].filter(Boolean).join(' · ') });
    if (loud && !(there && e.kind === 'time')) signal(e.kind === 'time');   // the clock on the page has its own
    return;
  }
  if (wantsNews()) show({ title, text: text ? `${text} · ${state.name}` : state.name, tag: `${code}-${e.key}`, url, loud }).catch(() => {});
}

// ---------------------------------------------------------------- following
const last = new Map();   // `${code} ${me}` -> { state, told }
function clock(at, state, me, target) { clockNews(state, me, at.told).forEach((e) => tell(e, { ...target, state, me })); }
function saw(code, me, state, url) {
  const key = `${code} ${me || ''}`;
  const target = { code, url };
  const at = last.get(key);
  if (!at) {   // the first look is nothing new
    const told = new Set();
    clockNews(state, me, told);
    last.set(key, { state, told });
    return;
  }
  const before = at.state;
  at.state = state;
  if (before !== state) (me ? playerNews(before, state, me) : []).forEach((e) => tell(e, { ...target, state, me }));
  clock(at, state, me, target);
}
const followed = read();
/** Somebody has this tournament open: from now on it counts as going on. */
export function follow(code) {
  if (!code || Date.now() - (followed[code] || 0) < 60000) return;
  followed[code] = Date.now();
  for (const c of Object.keys(followed)) if (Date.now() - followed[c] > LONG) delete followed[c];
  localStorage.setItem(TOUCHED, JSON.stringify(followed));
  serve();
}
const lately = (code) => Date.now() - (followed[code] || 0) < LONG;
const playsNow = () => allPlays().filter((p) => p.player && lately(p.code) && !seenOf(p.code)?.gone && !(seenOf(p.code)?.state?.status === 'done' && last.get(`${p.code} ${p.player}`)?.state.status === 'done'));
const runsNow = () => allRuns().filter((r) => r.code && !r.lost && r.state.status !== 'done' && lately(r.code));

onLive((code, { state }) => { const p = state && allPlays().find((x) => x.code === code && x.player); if (p) saw(code, p.player, state, `/p/${code}`); });
onNews((id, before, after) => {
  const r = allRuns().find((x) => x.id === id);
  if (!r?.code) return;
  organizerNews(before, after).forEach((e) => tell(e, { state: after, me: null, code: r.code, url: `/run/${id}` }));
});

let lastTick = 0;
/** One look at everything. Pages that are open look more often themselves. */
export function tick() {
  if (Date.now() - lastTick < 8000) return;
  lastTick = Date.now();
  for (const p of playsNow()) look(p.code, p.player, 9000);
  for (const r of runsNow()) sync(r.id);
  clocks();
  serve();
}
/** The clock goes on without news from the server. */
function clocks() {
  for (const p of playsNow()) { const state = seenOf(p.code)?.state; if (state) saw(p.code, p.player, state, `/p/${p.code}`); }
  for (const r of runsNow()) saw(r.code, null, r.state, `/run/${r.id}`);
}
let serving = '';
/** On Android a service keeps this going while the phone is in a pocket. It ends with the last tournament. */
function serve() {
  if (!onPhone) return;
  const now = wantsNews() ? [...new Set([...runsNow().map((r) => r.state.name), ...playsNow().map((p) => p.title || p.code)])].join(', ') : '';
  if (now === serving) return;
  serving = now;
  (now ? News.watch({ title: t('Following {0}', now), text: t('You hear about pairings, the clock and calls.'), stop: t('Stop') }) : News.rest()).catch(() => { serving = ''; });
}

// ---------------------------------------------------------------- permission
/** Whether it makes sense to offer it: this phone can, and nobody has said no. */
export const canOffer = () => wantsNews() == null && (onPhone || ('Notification' in window && 'serviceWorker' in navigator && Notification.permission !== 'denied'));
/** Asks the phone. Resolves to 'on', or 'blocked' when it has to be allowed in the phone's own settings. */
export async function turnOn() {
  const yes = onPhone ? (await News.ask()).granted : 'Notification' in window && (await Notification.requestPermission()) === 'granted';
  if (yes) { saveSettings({ news: true }); serve(); }
  return yes ? 'on' : 'blocked';
}
export function turnOff() { saveSettings({ news: false }); serve(); }
export const toggleGroup = (side, group) => { const key = `${side}-${group}`; const off = getSettings().newsOff || []; return saveSettings({ newsOff: off.includes(key) ? off.filter((x) => x !== key) : [...off, key] }); };

export function startWatching() {
  window.oupheTick = tick;
  setInterval(tick, 12000);
  setInterval(clocks, 1000);
  document.addEventListener('visibilitychange', tick);
  onStore(() => serve());
  if (onPhone) News.addListener('open', ({ url, file }) => { if (file) import('~/components/Files').then((m) => m.fileArrived(file)); if (/^\/[\w/]+$/.test(url || '')) window.location.hash = `#${url}`; }).catch(() => {});
  else if ('serviceWorker' in navigator && window.location.protocol !== 'file:') navigator.serviceWorker.register('./sw.js').catch(() => {});
  setTimeout(tick, 1500);
}
