// Adding, moving, importing and exporting cards.
import { entities, saveMany } from '@/lib/localStore';
import { boardOf, makeEntry, sameEntry, tagsOf, tidy } from '@/lib/cardList';
import { logDeck } from '@/lib/deckStore';
import { remember } from '@/lib/facts';
import { lookUpCards } from '@/lib/scryfall';
import { gradesOf, LANGUAGES, LANGUAGE_NAMES } from '@/lib/cardOptions';
import { getSettings } from '@/lib/settings';
import { t } from '@/lib/i18n';

const storeOf = (type) => (type === 'deck' ? entities.DeckCard : entities.CollectionCard);
const contentsOf = (target) => storeOf(target.type).filter(target.type === 'deck' ? { deck_id: target.id } : { collection_id: target.id });

/** Adds copies to { type: 'collection' | 'deck', id }. Identical copies share one entry. */
export async function addCard(target, card, options = {}) {
  if (card.type_line) remember([card]);
  const row = makeEntry(target, card, options);
  const twin = (await contentsOf(target)).find((r) => sameEntry(target.type, r, row));
  if (target.type === 'deck') logDeck(target.id, [{ name: row.card_name, board: boardOf(row), change: row.quantity }]);
  if (twin) return storeOf(target.type).update(twin.id, { quantity: (twin.quantity || 1) + row.quantity });
  await saveMany(target.type === 'deck' ? 'DeckCard' : 'CollectionCard', [row]);
  return row;
}

/** Takes copies out again; the entry disappears with its last copy. */
export async function removeCopies(type, id, quantity) {
  const record = await storeOf(type).get(id);
  if (!record) return;
  if (type === 'deck') logDeck(record.deck_id, [{ name: record.card_name, board: boardOf(record), change: -Math.min(quantity, record.quantity || 1) }]);
  if ((record.quantity || 1) > quantity) await storeOf(type).update(id, { quantity: record.quantity - quantity });
  else await storeOf(type).delete(id);
}

// ------------------------------------------------------------------ CSV

const quote = (v) => (/[",\n\r]/.test(String(v ?? '')) ? `"${String(v).replace(/"/g, '""')}"` : String(v ?? ''));

export function toCsv(cards) {
  const columns = [
    ['Quantity', (c) => c.quantity || 1], ['Name', (c) => c.card_name], ['Set code', (c) => (c.set_code || '').toUpperCase()],
    ['Set name', (c) => c.set_name], ['Collector number', (c) => c.collector_number], ['Foil', (c) => (c.is_foil ? 'foil' : '')],
    ['Condition', (c) => c.condition || 'Near Mint'], ['Language', (c) => c.language || 'English'], ['Scryfall ID', (c) => c.scryfall_id], ['Notes', (c) => c.notes],
    ['Tags', (c) => tagsOf(c).join(', ')], ['Tradelist count', (c) => c.trade_quantity || 0], ['Purchase price', (c) => c.purchase_price ?? ''],
  ];
  return [columns.map(([title]) => title), ...cards.map((c) => columns.map(([, get]) => get(c)))].map((row) => row.map(quote).join(',')).join('\r\n');
}

export function parseCsv(text) {
  const clean = text.replace(/^\uFEFF/, '').replace(/^"?sep=.*\r?\n/i, '');
  const first = clean.split(/\r?\n/, 1)[0];
  const separator = [',', ';', '\t'].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < clean.length; i++) {
    const c = clean[i];
    if (quoted) {
      if (c === '"' && clean[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') quoted = false; else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === separator) { row.push(cell); cell = ''; } else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; } else if (c !== '\r') cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((v) => v.trim()));
}

// Column names used by Moxfield, ManaBox, Delver Lens, Archidekt, Deckbox, MTGGoldfish and this app.
const COLUMNS = {
  quantity: ['quantity', 'count', 'qty', 'amount', 'quantityx'],
  name: ['name', 'card name', 'card'],
  set: ['set code', 'edition code', 'set id', 'setcode', 'edition', 'set'],
  number: ['collector number', 'card number', 'number', 'collector_number', 'collector #'],
  foil: ['foil', 'finish', 'printing', 'is foil'],
  condition: ['condition'],
  language: ['language', 'lang'],
  id: ['scryfall id', 'scryfall_id', 'scryfallid'],
  notes: ['notes', 'comment', 'comments'],
  tags: ['tags', 'tag'],
  trade: ['tradelist count', 'trade quantity', 'for trade'],
  paid: ['purchase price', 'price paid', 'acquired price'],
};

function readCondition(text) {
  const t = (text || '').toLowerCase().replace(/[_-]/g, ' ').trim();
  if (!t) return 'Near Mint';
  const found = [...gradesOf('cardmarket'), ...gradesOf('tcgplayer')].find((c) => c.toLowerCase() === t);
  if (found) return found;
  if (/^(m|mt)$/.test(t)) return 'Mint';
  if (/^nm|near/.test(t)) return 'Near Mint';
  if (/^ex/.test(t)) return 'Excellent';
  if (t === 'gd') return 'Good';
  // The one code both scales have, for different grades.
  if (t === 'lp') return getSettings().conditionScale === 'tcgplayer' ? 'Lightly Played' : 'Light Played';
  if (/^sp|light|slight|good/.test(t)) return 'Lightly Played';   // "Good (Lightly Played)"
  if (/^mp$|moderate/.test(t)) return 'Moderately Played';
  if (/^hp|heav/.test(t)) return 'Heavily Played';
  if (/^pl/.test(t)) return 'Played';
  if (/^po/.test(t)) return 'Poor';
  if (/^(d|dmg)$|damag/.test(t)) return 'Damaged';
  return 'Near Mint';
}

function readLanguage(text) {
  const t = (text || '').toLowerCase().trim();
  const codes = { sp: 'es', jp: 'ja', kr: 'ko', cs: 'zhs', ct: 'zht', zh: 'zhs', zh_cn: 'zhs', 'zh-hans': 'zhs', 'zh-hant': 'zht' };
  const names = { 'simplified chinese': 'zhs', 'traditional chinese': 'zht', chinese: 'zhs' };
  return LANGUAGES[codes[t] || names[t] || t] || LANGUAGE_NAMES.find((n) => n.toLowerCase() === t) || 'English';
}

/** Turns a collection export from this or another app into rows. */
export function readCollectionCsv(text) {
  const [header, ...lines] = parseCsv(text);
  if (!header) throw new Error(t('The file is empty'));
  const titles = header.map((h) => h.trim().toLowerCase());
  const at = Object.fromEntries(Object.entries(COLUMNS).map(([key, names]) => [key, names.map((n) => titles.indexOf(n)).find((i) => i >= 0) ?? -1]));
  if (at.name < 0 && at.id < 0) throw new Error(t('No card names found. The first line must have column titles such as "Name" and "Quantity".'));
  const get = (line, key) => (at[key] >= 0 ? (line[at[key]] || '').trim() : '');
  return lines.map((line) => {
    const set = get(line, 'set');
    return {
      name: get(line, 'name'),
      id: /^[0-9a-f-]{36}$/i.test(get(line, 'id')) ? get(line, 'id') : '',
      set: /^[a-z0-9_]{2,8}$/i.test(set) ? set : '',
      number: get(line, 'number'),
      quantity: Math.min(9999, Math.max(1, parseInt(get(line, 'quantity'), 10) || 1)),
      foil: /foil|etched|true|yes|^1$/i.test(get(line, 'foil')) && !/non|normal/i.test(get(line, 'foil')),
      condition: readCondition(get(line, 'condition')),
      language: readLanguage(get(line, 'language')),
      notes: get(line, 'notes'),
      tags: get(line, 'tags').split(',').map((t) => t.trim().slice(0, 30)).filter(Boolean).slice(0, 20),
      trade: Math.max(0, parseInt(get(line, 'trade'), 10) || 0),
      paid: Math.max(0, parseFloat(get(line, 'paid').replace(',', '.')) || 0),
    };
  }).filter((r) => r.name || r.id);
}

/** Imports rows into a collection. Returns how many copies were added and which names failed. */
export async function importIntoCollection(collectionId, lines) {
  const cards = await lookUpCards(lines);
  remember(cards);
  const existing = await entities.CollectionCard.filter({ collection_id: collectionId });
  const target = { type: 'collection', id: collectionId };
  const missing = [];
  const added = [];
  lines.forEach((line, i) => {
    if (cards[i]) added.push(makeEntry(target, cards[i], line));
    else missing.push(line.name || line.id);
  });
  const before = new Set(existing);
  await saveMany('CollectionCard', tidy('collection', [...existing, ...added]).filter((r) => !before.has(r)));
  return { copies: added.reduce((n, r) => n + r.quantity, 0), missing };
}
