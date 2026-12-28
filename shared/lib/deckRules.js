// Deck construction rules per format. Which cards are legal comes from Scryfall.
import { boardOf, count } from '@/lib/cardList';
import { t } from '@/lib/i18n';

const sixty = (key) => ({ key, min: 60, copies: 4, side: 15 });
const commander = (key, size = 100) => ({ key, exact: size, copies: 1, commander: true });
export const RULES = {
  Standard: sixty('standard'), Pioneer: sixty('pioneer'), Modern: sixty('modern'), Legacy: sixty('legacy'), Vintage: sixty('vintage'),
  Commander: commander('commander'), Pauper: sixty('pauper'), Brawl: commander('brawl'), 'Standard Brawl': commander('standardbrawl', 60),
  Historic: sixty('historic'), Timeless: sixty('timeless'), Alchemy: sixty('alchemy'), Premodern: sixty('premodern'), 'Old School': sixty('oldschool'),
  'Penny Dreadful': sixty('penny'), Oathbreaker: commander('oathbreaker', 60), 'Duel Commander': commander('duel'), 'Pauper Commander': commander('paupercommander'),
  PreDH: commander('predh'), Gladiator: { key: 'gladiator', exact: 100, copies: 1 }, 'Canadian Highlander': { key: 'vintage', min: 100, copies: 1, points: true },
  Other: {},
};
export const FORMATS = Object.keys(RULES);

const NUMBERS = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
function copiesAllowed(facts, rules) {
  if (/\bBasic\b.*\bLand\b/.test(facts.type) || /deck can have any number of cards named/i.test(facts.text)) return Infinity;
  const own = facts.text.match(/deck can have up to (\w+) cards named/i);
  if (own) return NUMBERS[own[1].toLowerCase()] || rules.copies;
  return !rules.points && facts.legal[rules.key] === 'restricted' ? 1 : rules.copies;
}

export const canLead = (f) => (/Legendary/.test(f.type) && /Creature|Vehicle|Spacecraft/.test(f.type.split(' // ')[0])) || /can be your commander/i.test(f.text);
const pairs = (f) => /\bpartner\b|friends forever|choose a background|doctor's companion|Background|Time Lord Doctor/i.test(`${f.text} ${f.type} ${f.keywords.join(' ')}`);

/** The colours the commanders allow, or null without a commander. */
export function deckIdentity(rows, facts) {
  const leaders = rows.filter((r) => boardOf(r) === 'commander').map((r) => facts.get(r.scryfall_id)).filter(Boolean);
  return leaders.length ? [...new Set(leaders.flatMap((f) => f.identity))] : null;
}

/** Returns { problems: [text], cards: Map(row id → text) }. */
export function checkDeck(format, rows, facts) {
  const rules = RULES[format] || {};
  const problems = [];
  const cards = new Map();
  if (!rules.key || !rows.length) return { problems, cards, rules };
  const on = (...boards) => rows.filter((r) => boards.includes(boardOf(r)));
  const size = count(on('main', 'commander'));
  if (rules.exact && size !== rules.exact) problems.push(t('Needs exactly {0} cards, has {1}', rules.exact, size));
  if (rules.min && size < rules.min) problems.push(t('Needs at least {0} cards, has {1}', rules.min, size));
  if (rules.side && count(on('side')) > rules.side) problems.push(t('Sideboard has {0} cards, the limit is {1}', count(on('side')), rules.side));

  const leaders = on('commander');
  if (rules.commander) {
    const known = leaders.map((r) => facts.get(r.scryfall_id)).filter(Boolean);
    const limit = 2;
    if (!leaders.length) problems.push(t('No commander chosen'));
    if (count(leaders) > limit) problems.push(t('Too many commanders'));
    if (format !== 'Oathbreaker' && format !== 'Pauper Commander') {
      for (const r of leaders) {
        const f = facts.get(r.scryfall_id);
        if (f && !canLead(f) && !/Background/.test(f.type)) cards.set(r.id, t('Can\'t be a commander'));
      }
      if (known.length === 2 && !known.every(pairs)) problems.push(t('These two commanders can\'t be paired'));
    }
  }

  const identity = rules.commander ? deckIdentity(rows, facts) : null;
  const byName = new Map();
  for (const r of on('main', 'side', 'commander')) byName.set(r.card_name, [...(byName.get(r.card_name) || []), r]);
  for (const [name, list] of byName) {
    const f = facts.get(list[0].scryfall_id);
    if (!f) continue;
    let text = '';
    const status = f.legal[rules.key];
    const allowed = copiesAllowed(f, rules);
    if (status === 'banned') text = t('Banned in {0}', format);
    else if (status === 'not_legal') text = t('Not legal in {0}', format);
    else if (count(list) > allowed) text = t('{0} copies, {1} allowed', count(list), allowed);
    else if (identity && f.identity.some((c) => !identity.includes(c))) text = t('Outside the commander\'s colors');
    if (!text) continue;
    list.forEach((r) => cards.set(r.id, text));
    problems.push(`${name}: ${text}`);
  }
  for (const r of leaders) if (cards.get(r.id) === t('Can\'t be a commander')) problems.push(t('{0}: can\'t be a commander', r.card_name));
  return { problems, cards, rules };
}

/** Guesses the format of an imported list. */
export function guessFormat(rows, facts) {
  const deck = rows.filter((r) => boardOf(r) !== 'maybe');
  const main = deck.filter((r) => boardOf(r) !== 'side');
  const known = deck.map((r) => facts.get(r.scryfall_id)).filter(Boolean);
  if (deck.some((r) => boardOf(r) === 'commander')) return count(main) <= 61 ? 'Standard Brawl' : 'Commander';
  if (count(main) >= 98 && main.every((r) => (r.quantity || 1) === 1 || /\bBasic\b/.test(facts.get(r.scryfall_id)?.type || ''))) return 'Commander';
  if (!known.length) return 'Other';
  return ['Standard', 'Pioneer', 'Pauper', 'Modern', 'Legacy', 'Vintage']
    .find((format) => known.every((f) => ['legal', 'restricted'].includes(f.legal[RULES[format].key]))) || 'Other';
}
