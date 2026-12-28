// How a tournament is put into words, the same on every screen.
import { locale, t } from '@/lib/i18n';
import { active, addRound, disputed, dropRound, finished, isBye, isPod, isPods, now, roundsOf, standings, swissRounds, timeLeft, winner } from '~/lib/engine';

/** The five kinds of tournament, and what can be chosen inside each. */
export const KINDS = ['constructed', 'limited', 'sealed', 'giant', 'commander'];
export const FORMATS = {
  constructed: ['Standard', 'Pioneer', 'Modern', 'Legacy', 'Vintage', 'Pauper', 'Premodern', 'Duel Commander', 'Other'],
  limited: ['Draft', 'Cube'], sealed: ['Sealed'], giant: ['Sealed', 'Draft', 'Constructed'], commander: ['Commander'],
};
export const kindName = (k) => ({ constructed: t('Constructed'), limited: t('Draft or cube'), sealed: t('Sealed'), giant: t('Two-Headed Giant'), commander: t('Commander') }[k]);
export const formatName = (f) => ({ Draft: t('Draft'), Cube: t('Cube'), Sealed: t('Sealed'), Constructed: t('Constructed'), Other: t('Other') }[f] || f);
/** Tournaments of version 1.0 only have a format. */
export const kindOf = (s) => s.kind || (s.structure === 'pods' ? 'commander' : s.format === 'Draft' ? 'limited' : s.format === 'Sealed' ? 'sealed' : 'constructed');
export const isGiant = (s) => kindOf(s) === 'giant';
export const whatName = (s) => (isGiant(s) ? `${kindName('giant')} · ${formatName(s.format)}` : formatName(s.format));
export const drafts = (s) => s.format === 'Draft' || s.format === 'Cube';
/** What a deck is checked against: { rules: a format of the Collector } or { min }. */
export const deckRules = (s) => (s.format === 'Sealed' || drafts(s) ? { min: 40 } : { rules: isGiant(s) || s.format === 'Other' ? null : s.format });
export const structureName = (s) => ({ swiss: t('Swiss'), cut: t('Swiss and playoffs'), knockout: t('Knockout'), pods: t('Commander tables') }[s]);

export const teamsText = (n) => (n === 1 ? t('1 team') : t('{0} teams', n));
/** "8 players", or teams in Two-Headed Giant. */
export const crowdText = (s) => (isGiant(s) ? teamsText : playersText)(s.players.length);
export const playersText = (n) => (n === 1 ? t('1 player') : t('{0} players', n));
export const pointsText = (n) => (n === 1 ? t('1 point') : t('{0} points', n));

/** The last round's name, or that of round i. */
export function roundName(state, i = state.played.length - 1) {
  const round = state.played[i];
  if (!round) return '';
  if (round.kind !== 'cut') return t('Round {0} of {1}', i + 1, Math.max(roundsOf(state), swissRounds(state).length));
  const n = round.matches.length;
  return n === 1 ? t('Final') : n === 2 || isPods(state) ? t('Semifinals') : n === 4 ? t('Quarterfinals') : t('Round of {0}', n * 2);
}
export function statusText(state) {
  if (state.status === 'signup') return t('Sign-up open');
  return state.status === 'done' ? t('Finished') : roundName(state);
}

export const nameIn = (state) => { const names = new Map(state.players.map((p) => [p.id, p.name])); return (id) => names.get(id) || '?'; };

/** "2–1", seen from one of the seats. */
export function scoreText(m, seat = 0) {
  if (isBye(m)) return '2–0';
  if (!m.res) return '';
  if (isPod(m)) return m.res.w === -1 ? t('Draw') : '';
  const [a, b] = seat ? [m.res.g[1], m.res.g[0]] : m.res.g;
  return a + b === 0 ? t('Draw') : `${a}–${b}${m.res.d && a !== b ? `–${m.res.d}` : ''}`;
}
/** One line for the player: "You won 2–1". */
export function outcome(m, id) {
  const w = winner(m);
  const seat = m.p.indexOf(id);
  const score = isPod(m) || w === -1 && m.res.g[0] === 0 ? '' : ` ${scoreText(m, seat)}`;
  return (w === -1 ? t('Draw') : w === seat ? t('You won') : t('You lost')) + score;
}

export const recordText = (r) => `${r.wins}–${r.losses}${r.draws ? `–${r.draws}` : ''}`;
export const percent = (x) => (x * 100).toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const day = (at) => new Date(at).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });

export function clockText(seconds) {
  const s = Math.abs(seconds < 0 ? Math.ceil(seconds) : Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const two = (n) => String(n).padStart(2, '0');
  return `${seconds < 0 && s ? '+' : ''}${h ? `${h}:${two(Math.floor(s / 60) % 60)}` : two(Math.floor(s / 60))}:${two(s % 60)}`;
}
export { timeLeft };

export function standingsText(state) {
  const rounds = state.played.length;
  const lines = standings(state).map((r) => `${r.place}. ${r.player.name}  ${r.points} (${recordText(r)})`);
  return [state.name, `${whatName(state)}, ${crowdText(state)}${rounds ? `, ${statusText(state)}` : ''}`, '', ...lines].join('\n');
}
export function pairingsText(state) {
  const name = nameIn(state);
  return [`${state.name}, ${roundName(state)}`, '', ...now(state).matches.map((m) => (isBye(m) ? `${name(m.p[0])}: ${t('Bye')}` : `${m.table}. ${m.p.map(name).join(' – ')}`))].join('\n');
}

export const open = (state) => (now(state)?.matches || []).filter((m) => !finished(m) || disputed(m));
export const needsYou = (m) => Boolean(m.call) || disputed(m);

/** The number of rounds is settled when the first one starts, so that it doesn't shrink when people leave. */
export const goOn = (state, kind) => addRound(state.played.length || state.rounds || state.structure === 'knockout' ? state : { ...state, rounds: roundsOf(state), auto: true }, kind);
export function takeBack(state) {
  const back = dropRound(state);
  return back.auto && !back.played.length ? { ...back, rounds: 0, auto: false } : back;
}
/** Players without a decklist, where one is required. */
export const listless = (s) => (s.needList ? active(s).filter((p) => !(s.lists || []).includes(p.id)) : []);
export const stillIn = (state) => active(state).length;
