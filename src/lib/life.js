// The Collector's life counter, set up for the match at hand.
import { COLORS, newGame, PRESETS, usualLife, usualPoison } from '@/lib/game';
import { setGame } from '@/lib/gameStore';
import { getSettings, saveSettings } from '@/lib/settings';
import { isPod } from '~/lib/engine';
import { faceOf, srcOf } from '~/lib/faces';
import { isGiant, kindOf } from '~/lib/words';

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

export function startLife(state, names, faces = []) {
  const giant = isGiant(state);
  const people = giant ? names.flatMap((n) => { const [a, b] = n.split(' & '); return [a, b || '']; }) : names;
  const preset = PRESETS.find((p) => p.id === (giant ? '2v2' : kindOf(state) === 'commander' ? 'commander' : 'duel'));
  const config = { preset: preset.id, count: people.length, teamSize: preset.teamSize, shared: Boolean(preset.shared), commander: preset.commander, layout: '', timer: { mode: 'off', minutes: 0 }, players: people.map((name, i) => ({ name, deck: '', color: COLORS[i], art: giant ? '' : srcOf(faces[i]) })) };
  setGame(newGame({ ...config, life: usualLife(config), poison: usualPoison(config) }));
}
export const canStart = (match) => isPod(match) || match.p.length === 2;
