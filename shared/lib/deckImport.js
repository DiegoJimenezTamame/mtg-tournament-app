// Decklists from text, files and links.
import { CapacitorHttp } from '@capacitor/core';
import { onPhone } from '@/lib/device';
import { parseCsv } from '@/lib/collectionTools';
import { t } from '@/lib/i18n';

const HEADINGS = {
  deck: 'main', main: 'main', maindeck: 'main', 'main deck': 'main', mainboard: 'main',
  commander: 'commander', commanders: 'commander', oathbreaker: 'commander', 'signature spell': 'commander', 'signature spells': 'commander',
  companion: 'side', companions: 'side', side: 'side', sideboard: 'side',
  maybeboard: 'maybe', maybe: 'maybe', considering: 'maybe', consider: 'maybe',
  tokens: 'skip', 'tokens & extras': 'skip', stickers: 'skip', attractions: 'skip', 'token': 'skip',
};
const TYPES = /^(creatures?|planeswalkers?|instants?|sorcer(y|ies)|instants? and sorcer(y|ies)|artifacts?|enchantments?|lands?|battles?|spells?|other( spells)?)\b/i;

export const cleanTag = (text) => text.replace(/[#,\n]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 30);

/**
 * One line such as "4 Lightning Bolt", "4x Bolt (M10) 146 *F* #Burn #!Staple" or
 * "SB: 2 Pyroblast". A tag that starts with "!" belongs to the card in every deck.
 */
export function parseCardLine(line) {
  let text = line.trim().replace(/\u00a0/g, ' ');
  if (!text || /^(\/\/|#)/.test(text)) return null;
  const prefix = text.match(/^(SB|side|sideboard|maybe|maybeboard|consider|considering|commander|cmdr):\s*/i);
  let board = '';
  if (prefix) {
    text = text.slice(prefix[0].length);
    board = { s: 'side', m: 'maybe', c: /^co?m/i.test(prefix[1]) && !/^consider/i.test(prefix[1]) ? 'commander' : 'maybe' }[prefix[1][0].toLowerCase()];
  }
  const match = text.match(/^(?:(\d{1,4})\s*x?\s+)?(.+)$/i);
  if (!match) return null;
  let name = match[2];
  let set = '';
  let number = '';
  const tags = [];
  const hash = name.search(/\s#\S/);
  if (hash >= 0) {
    for (const part of name.slice(hash).split(/\s#(?=\S)/)) {
      const everywhere = part.startsWith('!');
      const tag = cleanTag(part.replace(/^!/, ''));
      if (tag) tags.push(everywhere ? `!${tag}` : tag);
    }
    name = name.slice(0, hash);
  }
  let foil = /\*(F|E)\*/i.test(name);
  name = name.replace(/\s+#.*$/, '').replace(/\s*\^.*\^\s*$/, '').replace(/\s*\*[A-Z]+\*/gi, '').trim();
  // Archidekt writes categories at the end: [Ramp,Draw{noDeck}]
  const category = name.match(/\s*\[([^\]]*)\]\s*$/);
  if (category && (/[({ ,]/.test(category[1]) || /[([][A-Za-z0-9_]{2,8}[)\]].*\[/.test(name))) {
    for (const part of category[1].split(',')) {
      const tag = cleanTag(part.replace(/\{.*/, ''));
      const place = HEADINGS[tag.toLowerCase()];
      if (place && place !== 'skip') board = place;
      else if (tag) tags.push(tag);
    }
    name = name.slice(0, category.index).trim();
  }
  const printing = name.match(/\s+[([]([A-Za-z0-9_]{2,8})[)\]](?:\s+([^\s[\]()*]*\d[^\s[\]()*]*|[A-Za-z0-9★†-]+))?(?:\s+(F|E))?(?:\s+.*)?$/);
  if (printing) {
    [, set, number = ''] = printing;
    if (printing[3]) foil = true;   // ManaBox writes a plain F
    name = name.slice(0, printing.index);
  } else {
    const before = name.match(/^\[([A-Za-z0-9]{2,8})(?::([A-Za-z0-9★†-]+))?\]\s+(.+)$/);   // [M10:146] Name
    if (before) [, set, number = '', name] = before;
  }
  name = name.replace(/\s*\[[^\]]*\]\s*$/, '').trim();
  if (!name || !/[\p{L}]/u.test(name)) return null;
  return { quantity: Math.max(1, parseInt(match[1] || '1', 10)), counted: Boolean(match[1]), name, set, number, board, foil, tags };
}

/** Reads a pasted or downloaded list: { name, headed, cards: [{ quantity, name, set, number, board, foil, tags }] }. */
export function parseDeck(text) {
  if (/<Deck[\s>]/i.test(text) && /<Cards\s/i.test(text)) return parseMtgoXml(text);
  const first = text.replace(/^\uFEFF/, '').split(/\r?\n/, 1)[0].toLowerCase();
  if (/[,;\t]/.test(first) && /(^|[,;\t"])(name|card name|card)(["\s]*[,;\t]|["\s]*$)/.test(first)) return parseDeckCsv(text);

  const cards = [];
  let name = '';
  let section = 'main';
  let headed = false;
  let blank = false;
  let nameNext = false;
  for (const raw of text.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) { blank = cards.length > 0; continue; }
    const title = line.replace(/^(\/\/|#)\s*/, '').replace(/[:\s]*(\(\d+\))?:?$/, '').toLowerCase();
    if (title === 'about') { nameNext = true; continue; }
    if (nameNext && /^name\s+/i.test(line)) { name = line.replace(/^name\s+/i, ''); nameNext = false; continue; }
    const named = line.match(/^\/\/\s*NAME\s*:\s*(.+)$/i);
    if (named) { name = named[1].trim(); continue; }
    if (HEADINGS[title]) { section = HEADINGS[title]; headed = true; blank = false; continue; }
    if (!/^\d/.test(line) && TYPES.test(title) && /(\(\d+\)|:)$|^\/\//.test(line)) continue;
    const card = parseCardLine(line);
    if (!card || (!card.counted && !headed && !cards.length && /:$/.test(line))) continue;
    // MTGO and MTGGoldfish separate the sideboard with one empty line, Arena
    // the deck from the commander.
    if (blank && section === 'commander') section = 'main';
    else if (blank && !headed && !card.board && looksLikeMain(cards)) section = 'side';
    blank = false;
    if (section === 'skip') continue;
    cards.push({ ...card, board: card.board || section });
  }
  return { name, headed, cards };
}

const looksLikeMain = (cards) => cards.reduce((n, c) => n + (c.board === 'main' ? c.quantity : 0), 0) >= 40;

function parseMtgoXml(text) {
  const doc = new DOMParser().parseFromString(text, 'text/xml');
  const cards = [...doc.querySelectorAll('Cards')].map((c) => ({
    quantity: parseInt(c.getAttribute('Quantity'), 10) || 1, name: (c.getAttribute('Name') || '').replace(/\//g, ' // ').replace(/\s+/g, ' '),
    set: '', number: '', foil: false, tags: [], board: c.getAttribute('Sideboard') === 'true' ? 'side' : 'main',
  })).filter((c) => c.name);
  return { name: '', headed: false, cards };
}

function parseDeckCsv(text) {
  const [header, ...rows] = parseCsv(text);
  const titles = header.map((h) => h.trim().toLowerCase());
  const find = (...names) => names.map((n) => titles.indexOf(n)).find((i) => i >= 0) ?? -1;
  const at = {
    quantity: find('quantity', 'count', 'qty', 'amount'), name: find('name', 'card name', 'card'), set: find('set code', 'edition code', 'set', 'edition'),
    number: find('collector number', 'number'), board: find('board', 'section', 'sideboard', 'category'), maybe: find('maybeboard'), foil: find('foil', 'finish'), tags: find('tags', 'tag'),
  };
  const get = (row, key) => (at[key] >= 0 ? (row[at[key]] || '').trim() : '');
  const cards = rows.map((r) => {
    const board = get(r, 'board').toLowerCase();
    return {
      quantity: parseInt(get(r, 'quantity'), 10) || 1, name: get(r, 'name'), set: /^[a-z0-9]{2,8}$/i.test(get(r, 'set')) ? get(r, 'set') : '', number: get(r, 'number'),
      foil: /foil|etched|true|yes/i.test(get(r, 'foil')) && !/non|normal/i.test(get(r, 'foil')), tags: get(r, 'tags').split(/[,;]/).map(cleanTag).filter(Boolean),
      board: /^true$/i.test(get(r, 'maybe')) ? 'maybe' : HEADINGS[board] && HEADINGS[board] !== 'skip' ? HEADINGS[board] : /side|true/.test(board) ? 'side' : 'main',
    };
  }).filter((c) => c.name);
  return { name: '', headed: at.board >= 0, cards };
}

// ---------------------------------------------------------------- links

/** Thrown when a site doesn't let apps read decks. `open` is where a person can get the text. */
export class NeedsExport extends Error {
  constructor(message, open) { super(message); this.open = open; }
}

async function read(url, type = 'text') {
  if (!onPhone) throw new Error(t('Importing from links works in the Android app.'));
  const response = await CapacitorHttp.get({
    url, responseType: type, connectTimeout: 10000, readTimeout: 15000,
    headers: { 'User-Agent': 'OupheCollector/2.0 (Android; deck import)', Accept: type === 'json' ? 'application/json' : 'text/plain,*/*' },
  });
  if (response.status === 404) throw new Error(t('That deck was not found. It may be private or deleted.'));
  if (response.status !== 200) return null;
  if (type === 'json') return typeof response.data === 'string' ? JSON.parse(response.data) : response.data;
  const text = String(response.data);
  return /^\s*<(!doctype|html)/i.test(text) ? null : text;
}

const FORMATS = ['Standard', 'Modern', 'Legacy', 'Vintage', 'Commander', 'Pioneer', 'Pauper', 'Historic', 'Brawl'];
const formatIn = (text) => FORMATS.find((f) => new RegExp(`\\b${f}\\b`, 'i').test((text || '').replace(/[-_/]/g, ' ')));
const words = (slug) => decodeURIComponent(slug || '').replace(/[-_]+/g, ' ').trim().replace(/\b\w/g, (c) => c.toUpperCase());

const SITES = [
  {
    host: /(^|\.)archidekt\.com$/, name: 'Archidekt', path: /\/(?:api\/)?decks\/(\d+)/,
    load: async (id) => {
      const deck = await read(`https://archidekt.com/api/decks/${id}/`, 'json');
      if (!deck?.cards) return null;
      const outside = new Set((deck.categories || []).filter((c) => !c.includedInDeck).map((c) => c.name));
      const cards = deck.cards.map((c) => {
        const categories = (c.categories || []).map(cleanTag);
        const places = categories.map((x) => HEADINGS[x.toLowerCase()]).filter((x) => x && x !== 'skip');
        return {
          quantity: c.quantity || 1, name: c.card?.oracleCard?.name || c.card?.displayName || '', set: c.card?.edition?.editioncode || '', number: c.card?.collectorNumber || '',
          foil: /foil/i.test(c.modifier || '') , tags: categories.filter((x) => x && !HEADINGS[x.toLowerCase()] && !TYPES.test(x)),
          board: places[0] || (categories.length && outside.has(c.categories[0]) ? 'maybe' : 'main'),
        };
      }).filter((c) => c.name);
      const formats = { 1: 'Standard', 2: 'Modern', 3: 'Commander', 4: 'Legacy', 5: 'Vintage', 6: 'Pauper' };
      return { name: deck.name, format: formats[deck.deckFormat], cards, headed: true };
    },
    open: (id) => `https://archidekt.com/decks/${id}`,
  },
  {
    host: /(^|\.)mtggoldfish\.com$/, name: 'MTGGoldfish', path: /\/deck\/(?:download\/|visual\/|arena_download\/)?(\d+)/,
    load: async (id) => { const text = await read(`https://www.mtggoldfish.com/deck/download/${id}`); return text && parseDeck(text); },
    open: (id) => `https://www.mtggoldfish.com/deck/download/${id}`, file: true,
  },
  {
    host: /(^|\.)mtgtop8\.com$/, name: 'MTGTop8', path: /[?&]d=(\d+)/,
    load: async (id) => { const text = await read(`https://mtgtop8.com/mtgo?d=${id}`); return text && parseDeck(text); },
    open: (id) => `https://mtgtop8.com/mtgo?d=${id}`, file: true,
  },
  {
    host: /(^|\.)tappedout\.net$/, name: 'TappedOut', path: /\/mtg-decks\/([^/?#]+)/,
    load: async (id) => { const text = await read(`https://tappedout.net/mtg-decks/${id}/?fmt=txt`); return text && { name: words(id), ...withName(parseDeck(text)) }; },
    open: (id) => `https://tappedout.net/mtg-decks/${id}/?fmt=txt`, file: true,
  },
  {
    host: /(^|\.)deckstats\.net$/, name: 'Deckstats', path: /\/decks\/([^?#]+)/,
    load: async (id) => { const text = await read(`https://deckstats.net/decks/${id}?export_txt=1`); return text && { name: words(id.split('/')[1]?.replace(/^\d+-/, '')), ...withName(parseDeck(text)) }; },
    open: (id) => `https://deckstats.net/decks/${id}`,
  },
  // These only hand out lists to people, not to apps.
  { host: /(^|\.)moxfield\.com$/, name: 'Moxfield', path: /\/decks\/([\w-]+)/, open: (id) => `https://moxfield.com/decks/${id}`, how: t('open it, tap More → Export → Copy for Moxfield, which keeps your printings') },
  { host: /(^|\.)mtgdecks\.net$/, name: 'MTGDecks', path: /\/(.+-\d+)/, open: (id) => `https://mtgdecks.net/${id}`, how: t('open it and use its export or download button') },
];

const withName = (deck) => (deck.name ? deck : { cards: deck.cards, headed: deck.headed });

/** Loads a deck from a link. Returns { name, format, cards }. */
export async function loadDeckLink(input) {
  const found = input.match(/https?:\/\/\S+/) || [`https://${input.trim()}`];
  let url;
  try { url = new URL(found[0]); } catch { throw new Error(t('That is not a link.')); }
  const site = SITES.find((s) => s.host.test(url.hostname));
  if (!site) {
    throw new NeedsExport(t('Links from {0} are not supported. Copy the decklist there and paste it below.', url.hostname), url.href);
  }
  const id = (url.pathname + url.search).match(site.path)?.[1];
  if (!id) throw new Error(t('Open a single deck on {0} and copy that link.', site.name));
  const address = site.open(id);
  if (!site.load) {
    throw new NeedsExport(t('{0} does not let apps read its decks. To import it: {1}, then paste it below.', site.name, site.how), address);
  }
  let deck = null;
  try {
    deck = await site.load(id);
  } catch (e) {
    if (!/connect|resolve|timeout|network/i.test(e.message || '')) throw e;
    throw new Error(t('{0} could not be reached. Check your connection.', site.name));
  }
  if (!deck?.cards?.length) {
    throw new NeedsExport(site.file
      ? t('{0} is checking for robots right now. Open the download in your browser, then choose the saved file here.', site.name)
      : t('{0} did not let the app read this deck. Open it, copy its text export and paste it below.', site.name), address);
  }
  return { format: formatIn(url.pathname + url.search), ...deck, name: deck.name || '' };
}
