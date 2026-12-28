// What somebody played, for his own account. The names of the others are left out on purpose:
// a tournament disappears from the server, and then nothing about them may stay behind.
import { isBye, isPod, standings, winner } from '~/lib/engine';
import { POINTS, worth } from '~/lib/league';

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
    record: [mine.wins, mine.losses, mine.draws], omw: cut3(mine.omw), gw: cut3(mine.gw), ogw: cut3(mine.ogw), deck: list?.name || mine.player.deck || '', list: list || null, rounds, ...(state.league && { league: state.league.name }),
  };
}
export const historyId = (code, made) => `${code}-${made || 0}`;

/** One tournament in numbers: { id, row, name, format, kind, at, n, place, w, l, d, b, points, deck, list, league }. A bye isn't a match. */
export function resultOf(row) {
  const { data } = row;
  const n = (o) => (data.rounds || []).filter((x) => x[0] === o).length;
  const sum = data.rounds?.length ? { w: n('w'), l: n('l'), d: n('d'), b: n('b') } : { w: data.record[0], l: data.record[1], d: data.record[2], b: 0 };
  return { id: row.id, row, name: data.name, format: data.format, kind: data.kind, structure: data.structure, at: data.at, n: data.n, place: data.place, deck: data.deck || '', list: data.list, league: data.league, ...sum, points: worth(POINTS, { ...sum, place: data.place }) };
}
/** Totals over everything. */
export function totals(rows) {
  const all = rows.map(resultOf);
  const [won, lost, drawn] = ['w', 'l', 'd'].map((k) => all.reduce((n, r) => n + r[k], 0));
  return { tournaments: rows.length, first: rows.filter((r) => r.data.place === 1).length, won, lost, drawn, share: won + lost + drawn ? won / (won + lost + drawn) : null };
}
