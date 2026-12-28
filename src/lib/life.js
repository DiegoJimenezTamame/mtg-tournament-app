// The Collector's life counter, set up for the match at hand.
import { COLORS, newGame, PRESETS, usualLife, usualPoison } from '@/lib/game';
import { setGame } from '@/lib/gameStore';
import { getSettings, saveSettings } from '@/lib/settings';
import { isPod, now } from '~/lib/engine';
import { faceIn, faceOf, srcOf } from '~/lib/faces';
import { isGiant, kindOf, nameIn } from '~/lib/words';

const artOf = (art) => srcOf(faceOf(art)) || '';
/** My name and picture on the first seat of a new game, unless somebody else sits there. */
export function dressLife() {
  const { game, playerName: name = '', playerArt, lifeArt = '' } = getSettings();
  const art = artOf(playerArt);
  const setup = game || { ...fromPreset(PRESETS[1]) };
  const [first, ...rest] = setup.players;
  if (first.name && name && first.name !== name) return;
  // His own choice for the seat stays; the picture of the profile from last time gives way to the new one.
  if (first.art && first.art !== lifeArt) return;
  if (first.art === art && (first.name || !name)) return;
  saveSettings({ game: { ...setup, players: [{ ...first, name: first.name || name, art }, ...rest] }, lifeArt: art });
}
const fromPreset = (p) => { const base = { preset: p.id, count: p.count || 2, teamSize: p.teamSize, shared: Boolean(p.shared), commander: p.commander, layout: '', timer: { mode: 'off', minutes: 0 }, players: COLORS.slice(0, 8).map((color) => ({ name: '', deck: '', color, art: '' })) }; return { ...base, life: usualLife(base), poison: usualPoison(base) }; };

/** The seats of a match, mine first: { state, names, faces }. */
export function seatsOf(state, match, me) {
  const ids = [me, ...match.p.filter((x) => x !== me)];
  return { state, names: ids.map(nameIn(state)), faces: ids.map((x) => (x === me ? faceOf(getSettings().playerArt) : '') || faceIn(state)(x)) };
}
/** The match I am playing right now, or null. */
export function matchNow(state, me) {
  const m = state?.status === 'playing' && now(state)?.matches.find((x) => x.p.includes(me));
  return m && !m.res && canStart(m) ? m : null;
}
/** Puts the people of a match on the life counter, once for each match, so that later changes stay. key: '' when there is none. */
export function seatLife(key, seats) {
  const { lifeMatch = '', game } = getSettings();
  if (key === lifeMatch) {
    // A picture that has only arrived now
    const late = key && game?.players.some((p, i) => !p.art && p.name === seats.names[i] && srcOf(seats.faces[i]));
    if (late) saveSettings({ game: { ...game, players: game.players.map((p, i) => (!p.art && p.name === seats.names[i] ? { ...p, art: srcOf(seats.faces[i]) } : p)) } });
    return;
  }
  if (key) saveSettings({ lifeMatch: key, lifeArt: srcOf(faceOf(getSettings().playerArt)), game: configOf(seats.state, seats.names, seats.faces) });
  else saveSettings({ lifeMatch: '', ...(game && { game: { ...game, players: game.players.map((p, i) => (i ? { ...p, name: '', art: '', deck: '' } : p)) } }) });   // the match is over: the others leave their seats
}
function configOf(state, names, faces = []) {
  const giant = isGiant(state);
  const people = giant ? names.flatMap((n) => { const [a, b] = n.split(' & '); return [a, b || '']; }) : names;
  const preset = PRESETS.find((p) => p.id === (giant ? '2v2' : kindOf(state) === 'commander' ? 'commander' : 'duel'));
  const config = { preset: preset.id, count: people.length, teamSize: preset.teamSize, shared: Boolean(preset.shared), commander: preset.commander, layout: '', timer: { mode: 'off', minutes: 0 }, players: people.map((name, i) => ({ name, deck: '', color: COLORS[i], art: giant ? '' : srcOf(faces[i]) })) };
  const players = [...config.players, ...COLORS.slice(config.players.length, 8).map((color) => ({ name: '', deck: '', color, art: '' }))];
  return { ...config, players, life: usualLife(config), poison: usualPoison(config) };
}
export function startLife({ state, names, faces }) {
  const config = configOf(state, names, faces);
  setGame(newGame({ ...config, players: config.players.slice(0, config.count) }));
}
export const canStart = (match) => isPod(match) || match.p.length === 2;
