// What somebody played, for his own account. The names of the others are left out on purpose:
// a tournament disappears from the server, and then nothing about them may stay behind.
import { isBye, isPod, standings, winner } from '~/lib/engine';

/** { name, kind, format, structure, at, n, place, points, record, omw, gw, ogw, deck, list, rounds: [[outcome, score, kind]] } or null. */
export function summary(state, me, list) {
  const mine = standings(state).find((r) => r.id === me);
  if (!mine) return null;
  const rounds = state.played.map((round) => {
    const m = round.matches.find((x) => x.p.includes(me));
    if (!m || (!isBye(m) && !m.res)) return ['-', '', round.kind];
    if (isBye(m)) return ['b', '2–0', round.kind];
    const seat = m.p.indexOf(me);
    const w = winner(m);
    const score = isPod(m) ? '' : `${m.res.g[seat]}–${m.res.g[1 - seat]}${m.res.d ? `–${m.res.d}` : ''}`;
    return [w === -1 ? 'd' : w === seat ? 'w' : 'l', score, round.kind];
  });
  const cut3 = (x) => Math.round(x * 1000) / 1000;
  return {
    name: state.name, kind: state.kind, format: state.format, structure: state.structure, at: state.made || Date.now(), n: state.players.length, place: mine.place, points: mine.points,
    record: [mine.wins, mine.losses, mine.draws], omw: cut3(mine.omw), gw: cut3(mine.gw), ogw: cut3(mine.ogw), deck: list?.name || mine.player.deck || '', list: list || null, rounds,
  };
}
export const historyId = (code, made) => `${code}-${made || 0}`;

/** Totals over everything. A bye isn't a match. */
export function totals(rows) {
  const played = rows.flatMap((r) => r.data.rounds || []);
  const n = (o) => played.filter((x) => x[0] === o).length;
  const [won, lost, drawn] = [n('w'), n('l'), n('d')];
  return { tournaments: rows.length, first: rows.filter((r) => r.data.place === 1).length, won, lost, drawn, share: won + lost + drawn ? won / (won + lost + drawn) : null };
}
