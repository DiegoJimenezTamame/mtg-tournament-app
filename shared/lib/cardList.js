// The rules both editors share: which entries are the same, and how lists change.
import { newEntry } from '@/lib/localStore';
import { getImageUrl } from '@/lib/scryfall';
import { t } from '@/lib/i18n';

/** "1 card" or "4 cards" */
export const cardsText = (n) => (n === 1 ? t('1 card') : t('{0} cards', n));

export const BOARDS = [
  { value: 'commander', label: t('Commander'), short: t('Cmdr') }, { value: 'main', label: t('Mainboard'), short: t('Main') },
  { value: 'side', label: t('Sideboard'), short: t('Side') }, { value: 'maybe', label: t('Considering'), short: t('Maybe') },
];
export const boardName = (board) => BOARDS.find((b) => b.value === board)?.label;

// Decks from before there were four boards only know is_sideboard.
export const boardOf = (row) => row.board || (row.is_sideboard ? 'side' : 'main');
export const onBoard = (board) => ({ board, is_sideboard: board === 'side' });

export const tagsOf = (row) => row.tags || [];
export const isGlobal = (tag) => tag.startsWith('!');
export const tagLabel = (tag) => tag.replace(/^!/, '');

const identity = {
  deck: (r) => [r.scryfall_id === 'pending' ? r.card_name : r.scryfall_id, boardOf(r), Boolean(r.is_foil)].join('|'),
  collection: (r) => [r.collection_id, r.scryfall_id, Boolean(r.is_foil), r.condition || 'Near Mint', r.language || 'English', r.photos ? r.id : ''].join('|'),   // photos show one certain copy
};
export const sameEntry = (type, a, b) => identity[type](a) === identity[type](b);

/** Joins identical entries and drops empty ones. */
export function tidy(type, rows) {
  const found = new Map();
  for (const row of rows) {
    if ((row.quantity ?? 1) <= 0) continue;
    const key = identity[type](row);
    const twin = found.get(key);
    if (!twin) { found.set(key, row); continue; }
    const tags = [...new Set([...tagsOf(twin), ...tagsOf(row)])];
    const lent = [...(twin.lent || []), ...(row.lent || [])];
    found.set(key, { ...twin, quantity: (twin.quantity || 1) + (row.quantity || 1), ...(tags.length ? { tags } : {}), ...(lent.length ? { lent } : {}) });
  }
  return [...found.values()];
}

/** The fields that depend on the printing. */
export const printingFields = (card) => ({
  scryfall_id: card.id, card_name: card.name, set_code: card.set, set_name: card.set_name, collector_number: card.collector_number,
  image_url: getImageUrl(card, 'small') || '',
});

const defaults = { quantity: 1, foil: false, condition: 'Near Mint', language: 'English', board: 'main', tags: [] };

/** A new entry for { type: 'deck' | 'collection', id }. */
export function makeEntry(target, card, options = {}) {
  const o = { ...defaults, ...options };
  const row = { ...newEntry(), ...printingFields(card), quantity: o.quantity, is_foil: Boolean(o.foil) };
  if (o.image) row.image_url = o.image;
  if (o.tags?.length) row.tags = o.tags;
  if (target.type === 'deck') return { ...row, deck_id: target.id, ...onBoard(o.board) };
  return {
    ...row, collection_id: target.id, condition: o.condition, language: o.language,
    ...(o.notes ? { notes: o.notes } : {}), ...(o.paid ? { purchase_price: o.paid } : {}), ...(o.trade ? { trade_quantity: o.trade } : {}),
  };
}

/** Nobody keeps track of these, so they never count as missing. */
export const isBasic = (name) => /^(Snow-Covered )?(Plains|Island|Swamp|Mountain|Forest|Wastes)$/.test(name);

export const count = (rows) => rows.reduce((n, r) => n + (r.quantity || 1), 0);

/**
 * Gives the entries of a deck the printings from a collection, splitting an entry when
 * the copies differ: 4 of one printing become 3 normal and 1 foil if that is what is owned.
 * Copies that aren't owned keep their printing. mine: collection entries, of any cards.
 */
export function spreadOwned(rows, mine) {
  const key = (r) => `${r.scryfall_id}|${Boolean(r.is_foil)}`;
  const pool = new Map();   // name -> [{ row, left }]
  for (const row of mine) {
    if (!pool.has(row.card_name)) pool.set(row.card_name, []);
    const list = pool.get(row.card_name);
    const twin = list.find((o) => key(o.row) === key(row));
    if (twin) twin.left += row.quantity || 1;
    else list.push({ row, left: row.quantity || 1 });
  }
  for (const list of pool.values()) list.sort((a, b) => b.left - a.left);
  // What already is an owned printing stays as it is.
  const open = new Map(rows.map((row) => {
    const same = (pool.get(row.card_name) || []).find((o) => key(o.row) === key(row));
    const kept = Math.min(same?.left || 0, row.quantity || 1);
    if (same) same.left -= kept;
    return [row.id, { kept, left: (row.quantity || 1) - kept }];
  }));
  return rows.flatMap((row) => {
    let { kept, left } = open.get(row.id);
    const parts = [];
    for (const owned of pool.get(row.card_name) || []) {
      const copies = Math.min(owned.left, left);
      if (!copies) continue;
      owned.left -= copies;
      left -= copies;
      const { scryfall_id, set_code, set_name = '', collector_number, image_url } = owned.row;
      parts.push({ scryfall_id, set_code, set_name, collector_number, image_url, is_foil: Boolean(owned.row.is_foil), quantity: copies });
    }
    if (!parts.length) return [row];
    kept += left;   // not owned at all
    const { created_date: _c, updated_date: _u, changed_at: _a, ...rest } = row;
    const [first, ...others] = kept ? [{ quantity: kept }, ...parts] : parts;
    return [{ ...row, ...first }, ...others.map((part) => ({ ...rest, ...newEntry(), ...part }))];
  });
}
