// Decklists. A list travels as { name, cards: [[4, 'Lightning Bolt', 'm']] } with the boards m, s and c.
// Everything else about a card comes from Scryfall.
import { checkDeck } from '@/lib/deckRules';
import { remember } from '@/lib/facts';
import { t } from '@/lib/i18n';
import { lookUpCards, searchCards } from '@/lib/scryfall';
import { call } from '~/lib/api';

const LONG = { m: 'main', s: 'side', c: 'commander' };
const SHORT = { main: 'm', side: 's', commander: 'c', maybe: null };
const TYPES = [['Creature', t('Creatures')], ['Planeswalker', t('Planeswalkers')], ['Battle', t('Battles')], ['Instant', t('Instants')], ['Sorcery', t('Sorceries')], ['Artifact', t('Artifacts')], ['Enchantment', t('Enchantments')], ['Land', t('Lands')]];
export const boardTitle = (b) => ({ c: t('Commander'), m: t('Main deck'), s: t('Sideboard') }[b]);

// name in lower case -> Scryfall id. The facts themselves are kept by the Collector's code.
const ids = new Map();
const facts = new Map();
const learn = (cards) => remember(cards).forEach((f) => { facts.set(f.id, f); for (const n of [f.name, ...f.name.split(' // ')]) ids.set(n.toLowerCase(), f.id); });
export const factsOf = (name) => facts.get(ids.get(name.toLowerCase()));

/** Fetches what isn't known yet. Returns the names Scryfall doesn't have. */
export async function look(names) {
  const wanted = [...new Set(names)].filter((n) => !factsOf(n));
  if (!wanted.length) return [];
  let found;
  try {
    found = (await lookUpCards(wanted.map((name) => ({ name })))).filter(Boolean);
  } catch {
    // Some browsers refuse that kind of request: ask the usual way, a few cards at a time.
    found = [];
    for (let i = 0; i < wanted.length; i += 12) {
      const query = wanted.slice(i, i + 12).map((n) => `!"${n.split(' // ')[0].replace(/"/g, '')}"`).join(' or ');
      const more = await searchCards(query).then((r) => r.data, (e) => { if (e.status === 404) return []; throw e; });
      found.push(...more);
    }
  }
  learn(found);
  return wanted.filter((n) => !factsOf(n));
}
export const add = (cards, name, board, by = 1) => {
  const at = cards.findIndex((c) => c[1] === name && c[2] === board);
  if (at < 0) return by > 0 ? [...cards, [by, name, board]] : cards;
  const n = Math.min(250, cards[at][0] + by);
  return n > 0 ? cards.map((c, i) => (i === at ? [n, name, board] : c)) : cards.filter((_, i) => i !== at);
};
/** From what the Collector's parser read. The names become Scryfall's. */
export async function fromParsed(parsed) {
  const unknown = await look(parsed.map((c) => c.name));
  let cards = [];
  for (const c of parsed) if (SHORT[c.board] && !unknown.includes(c.name)) cards = add(cards, factsOf(c.name).name, SHORT[c.board], c.quantity);
  return { cards, unknown };
}
export const total = (cards, board) => cards.reduce((n, c) => n + (c[2] === board ? c[0] : 0), 0);

/** What is wrong with a list, in words. rules: see deckRules in words.js. Cards that aren't known yet don't count. */
export function problems(cards, { rules, min }) {
  if (min) { const n = total(cards, 'm'); return n < min ? [t('Needs at least {0} cards, has {1}', min, n)] : []; }
  if (!rules) return [];
  const rows = cards.map(([quantity, name, board], i) => ({ id: i, quantity, card_name: name, board: LONG[board], scryfall_id: ids.get(name.toLowerCase()) || 'pending' }));
  return checkDeck(rules, rows, facts).problems;
}
/** [{ title, cards }] by board and, once the cards are known, by type. */
export function groups(cards) {
  const byName = (a, b) => a[1].localeCompare(b[1]);
  const out = [];
  for (const board of ['c', 'm', 's']) {
    const list = cards.filter((c) => c[2] === board).sort(byName);
    if (!list.length) continue;
    if (board !== 'm' || !list.every((c) => factsOf(c[1]))) { out.push({ title: `${boardTitle(board)} (${total(cards, board)})`, cards: list }); continue; }
    const typeOf = (c) => { const type = factsOf(c[1]).type.split(' // ')[0]; return /Land/.test(type) ? 'Land' : TYPES.find(([key]) => type.includes(key))?.[0]; };
    for (const [key, title] of [...TYPES, [undefined, t('Other')]]) { const some = list.filter((c) => typeOf(c) === key); if (some.length) out.push({ title: `${title} (${total(some, 'm')})`, cards: some }); }
  }
  return out;
}
export function listText({ name, cards }) {
  const of = (board) => cards.filter((c) => c[2] === board).map((c) => `${c[0]} ${c[1]}`);
  return [name && `// NAME: ${name}`, ...(of('c').length ? ['Commander', ...of('c'), '', 'Deck'] : []), ...of('m'), ...(of('s').length ? ['', 'Sideboard', ...of('s')] : [])].filter((x) => x !== false && x != null).join('\n');
}
export const loadList = (code, secret, player) => call('tour_list_get', { p_code: code, p_secret: secret, p_player: player });
export const saveList = (code, secret, player, list) => call('tour_list_save', { p_code: code, p_secret: secret, p_player: player, p_list: list });
