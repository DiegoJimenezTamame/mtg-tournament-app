// The running game, kept on this phone. It is saved after every tap, so closing the app or a flat battery loses nothing.
import { useSyncExternalStore } from 'react';
import { add, redo, undo } from '@/lib/game';

const NOW = 'ouphe_game';
const NAMES = 'ouphe_player_names';

const read = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
};
let game = read(NOW, null);
// Earlier versions kept every finished game. Only the players' names are still of use, as suggestions.
const old = read('ouphe_games', null);
if (old) {
  write(NAMES, [...new Set([...read(NAMES, []), ...old.flatMap((g) => g.config?.players?.map((p) => p.name) || [])].filter(Boolean))].slice(0, 40));
  write('ouphe_games', null);
}
const listeners = new Set();
const subscribe = (f) => { listeners.add(f); return () => listeners.delete(f); };

function write(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch { /* storage full: the game goes on, only without being saved */ }
}

export function setGame(next) {
  if (next === game) return;
  game = next;
  write(NOW, game);
  listeners.forEach((f) => f());
}
/** Names of players from earlier games, the latest first. */
export const knownNames = () => read(NAMES, []);
export const rememberNames = (names) => write(NAMES, [...new Set([...names.filter(Boolean), ...knownNames()])].slice(0, 40));

export const useGame = () => useSyncExternalStore(subscribe, () => game);

export const act = (event) => setGame(add(game, event));
export const undoLast = () => setGame(undo(game));
export const redoLast = () => setGame(redo(game));
