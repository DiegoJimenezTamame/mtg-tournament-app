// Keeps the leagues of this phone up to date: every tournament of a league puts its results into it,
// and the decklists of whoever agrees. Nobody has to press anything.
import { call, newKey } from '~/lib/api';
import { newId } from '~/lib/engine';
import { addDates, agrees, gateOf, isOver, keepList, listOf, makeLeague, maySee, moveDate, nextPeriod, rulesOf, setLeague, takeIn, withRules } from '~/lib/league';
import { allLeagues, allPlays, allRuns, createTournament, followLeague, getRecord, markPlay, onStore, playOf, sync, update } from '~/lib/store';

const DAY = 864e5;
export const leagueOf = (lid) => allLeagues().find((r) => r.state.lid === lid);
export const newLeague = (settings, dates = []) => createTournament(addDates(makeLeague(settings, newKey().slice(0, 16), Date.now()), dates, () => newId() + newId(), Date.now()));
/** What a tournament has to know about its league. */
export const tagOf = (r) => ({ lid: r.state.lid, name: r.state.name, code: r.code || null, private: Boolean(r.state.private), ...(r.state.show && { show: r.state.show }) });
/** The names of the decks also stand on the page of the event itself. hide: the server leaves them out there. */
const tagFor = (r, { when, made }) => ({ ...tagOf(r), ...(r.state.show && !(rulesOf(r.state).decks.names && maySee(r.state, 'decks', 'all', Date.now(), { at: when || made || 0 })) && { hide: true }) });
export const newEid = () => newId() + newId();
/** The next season: the same people and rules, new dates, and everybody is asked again. */
export function nextSeason(r, name) {
  const { format, best, finalists, points, period, players, host, order = 'final' } = r.state;
  update(r.id, (s) => setLeague(s, { status: 'league-end' }));
  const id = newLeague({ name, host, format, best, finalists, points, period, order, ...withRules(rulesOf(r.state)), ...nextPeriod(r.state), before: r.code });
  update(id, (s) => ({ ...s, known: players.map((p) => p.name).sort((a, b) => a.localeCompare(b)) }));
  return id;
}

const done = new WeakMap();    // state of a tournament -> the league state it is already in
const tried = new Map();
let timer = null;
function gather() {
  timer = null;
  for (const league of allLeagues()) {
    if (league.lost) continue;
    const runs = allRuns().filter((r) => r.state.league?.lid === league.state.lid && r.state.eid);
    for (const r of runs) {
      const tag = tagFor(getRecord(league.id), r.state);
      if (JSON.stringify(r.state.league) !== JSON.stringify(tag)) update(r.id, (s) => ({ ...s, league: tag, edit: (s.edit || 0) + 1 }));
      const now = getRecord(r.id);
      const before = getRecord(league.id).state;
      if (done.get(now.state) === before) continue;
      // The tournament was moved: its date in the calendar goes with it, and everybody hears of it.
      const { plan, when, status } = now.state;
      if (plan && when && status === 'signup') update(league.id, (s) => (s.plan?.some((p) => p.id === plan) ? moveDate(s, plan, when, false, Date.now()) : s));
      update(league.id, (s) => takeIn(s, now.state, now.code, Date.now()));
      done.set(now.state, getRecord(league.id).state);
      if (now.state.status === 'done' && now.code) lists(league.id, now);
    }
    const { state } = getRecord(league.id);
    const gate = gateOf(state, Date.now());
    if (gate !== (state.gate || '')) update(league.id, (s) => ({ ...s, gate }));   // something may be seen from today on
    // The server forgets what nobody touches for 120 days. A league should outlive a break.
    if (!isOver(state) && Date.now() - (state.touched || 0) > 20 * DAY) update(league.id, (s) => ({ ...s, touched: Date.now() }));
  }
}
async function lists(id, { code, key, state }) {
  for (const row of getRecord(id).state.events.find((e) => e.id === state.eid)?.rows || []) {
    const league = getRecord(id)?.state;
    if (!league) return;
    const name = `${state.eid} ${row.p}`;
    if (!(state.lists || []).includes(row.from) || !agrees(league.players.find((p) => p.id === row.p)) || listOf(league, row.p, state.eid) || Date.now() - (tried.get(name) || 0) < 60000) continue;
    tried.set(name, Date.now());
    try { const { list } = await call('tour_list_get', { p_code: code, p_secret: key, p_player: row.from }); if (list?.cards) update(id, (s) => keepList(s, row.p, state.eid, { ...(list.name && { name: list.name }), cards: list.cards })); } catch { tried.delete(name); return; }
  }
}
const soon = () => { timer ||= setTimeout(gather, 400); };
export function startLeagues() { onStore(soon); soon(); }
/** The page of a league is open: look again at its tournaments, somebody may have changed his mind. */
export const refresh = (id) => { sync(id); const lid = getRecord(id)?.state.lid; allRuns().filter((r) => r.state.league?.lid === lid && r.code && !r.lost).forEach((r) => sync(r.id)); };

// ---------------------------------------------------------------- the answer of a player
// One answer for the whole league: { yes, at }. It is told to every tournament of it that this phone plays in.
const ANSWERS = 'ouphe_league_answers';
const read = () => { try { return JSON.parse(localStorage.getItem(ANSWERS)) || {}; } catch { return {}; } };
const hearers = new Set();
export const onAnswer = (f) => { hearers.add(f); return () => hearers.delete(f); };
export const myAnswer = (lid) => read()[lid]?.yes ?? null;
const write = (all) => { localStorage.setItem(ANSWERS, JSON.stringify(all)); hearers.forEach((f) => f()); };
const missing = (e) => /find the function|schema cache/i.test(e.message);   // the server doesn't know about consent yet
let known = null;
/** Whether the server can keep an answer. Nobody is asked before it can. */
export async function canAnswer(code) {
  if (known != null) return known;
  try { await call('tour_consent', { p_code: code, p_secret: 'x'.repeat(40), p_player: '-', p_agreed: null }); known = true; } catch (e) { if (missing(e)) known = false; else return false; }
  return known;
}
export function remember(lid, yes) { const all = read(); all[lid] = { yes, at: Date.now() }; write(all); }
export async function tellAnswer(code) {
  const play = playOf(code);
  const tag = play?.league;
  const mine = tag && read()[tag];
  if (!mine || !play.player || play.told === mine.at) return;
  const answer = await call('tour_consent', { p_code: code, p_secret: play.token, p_player: play.player, p_agreed: mine.yes });
  if (!answer.problem) markPlay(code, { told: mine.at });
}
/** Agree or not, for all events of the league. Throws when one of them couldn't be told. */
export async function answerLeague(lid, yes) {
  remember(lid, yes);
  await Promise.all(allPlays().filter((p) => p.league === lid && p.player).map((p) => tellAnswer(p.code)));
}
/** On another phone of the same person: what he said there. */
export async function askAnswer(code) {
  const play = playOf(code);
  if (!play?.league || !play.player || myAnswer(play.league) != null) return;
  const answer = await call('tour_consent', { p_code: code, p_secret: play.token, p_player: play.player, p_agreed: null });
  if (answer.agreed != null && answer.by === 'player') remember(play.league, answer.agreed);
}
export function follow(state, name) { if (state.league?.code) followLeague(state.league.code, { name: state.league.name, lid: state.league.lid, ...(name && { as: name }) }); }
