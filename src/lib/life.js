// The Collector's life counter, set up for the match at hand.
import { COLORS, newGame, PRESETS, usualLife, usualPoison } from '@/lib/game';
import { setGame } from '@/lib/gameStore';
import { isPod } from '~/lib/engine';
import { isGiant, kindOf } from '~/lib/words';

export function startLife(state, names) {
  const giant = isGiant(state);
  const people = giant ? names.flatMap((n) => { const [a, b] = n.split(' & '); return [a, b || '']; }) : names;
  const preset = PRESETS.find((p) => p.id === (giant ? '2v2' : kindOf(state) === 'commander' ? 'commander' : 'duel'));
  const config = { preset: preset.id, count: people.length, teamSize: preset.teamSize, shared: Boolean(preset.shared), commander: preset.commander, layout: '', timer: { mode: 'off', minutes: 0 }, players: people.map((name, i) => ({ name, deck: '', color: COLORS[i], art: '' })) };
  setGame(newGame({ ...config, life: usualLife(config), poison: usualPoison(config) }));
}
export const canStart = (match) => isPod(match) || match.p.length === 2;
