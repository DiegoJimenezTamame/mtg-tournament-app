import { CapacitorHttp } from '@capacitor/core';
import { onPhone } from '@/lib/device';
import { t } from '@/lib/i18n';

const BASE_URL = 'https://api.scryfall.com';

const delay = (ms) => new Promise(r => setTimeout(r, ms));

// Scryfall allows 2 searches and 10 other requests per second. Requests wait in
// line so that two parts of the app can never go over the limit together.
const SLOW = /\/cards\/(search|named|collection|random)/;
let queue = Promise.resolve();
let nextSlow = 0;
let nextFast = 0;

function waitForTurn(url) {
  const slow = SLOW.test(url);
  queue = queue.then(async () => {
    const wait = Math.max(nextFast, slow ? nextSlow : 0) - Date.now();
    if (wait > 0) await delay(wait);
    nextFast = Date.now() + 100;
    if (slow) nextSlow = Date.now() + 500;
  });
  return queue;
}

async function scryfallFetch(url) {
  await waitForTurn(url);
  const res = await fetch(url);
  if (res.status === 429) nextFast = Date.now() + 30000;   // blocked for 30 seconds
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw Object.assign(new Error(err.details || t('Scryfall error: {0}', res.status)), { status: res.status });
  }
  return res.json();
}

// Asks for up to 75 cards. On the phone this goes through Android itself instead
// of the web view, which can refuse this kind of request ("Failed to fetch").
async function sendCollection(body) {
  const url = `${BASE_URL}/cards/collection`;
  const headers = { 'Content-Type': 'application/json', Accept: 'application/json' };
  if (!onPhone) {
    const res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body) });
    return { status: res.status, data: await res.json().catch(() => null) };
  }
  const res = await CapacitorHttp.post({
    url, data: body, responseType: 'json', connectTimeout: 15000, readTimeout: 30000,
    headers: { ...headers, 'User-Agent': 'OupheCollector/2.1 (Android)' },
  });
  let { data } = res;
  if (typeof data === 'string') { try { data = JSON.parse(data); } catch { data = null; } }
  return { status: res.status, data };
}

async function fetchCollection(body) {
  let problem = '';
  for (let attempt = 0; attempt < 4; attempt++) {
    if (attempt) await delay(attempt * 1500);
    await waitForTurn(`${BASE_URL}/cards/collection`);
    try {
      const { status, data } = await sendCollection(body);
      if (status === 200 && Array.isArray(data?.data)) return data;
      problem = t('Scryfall answered with an error ({0}). Try again in a minute.', status);
      if (status === 429) nextFast = Date.now() + 30000;
      else if (status >= 400 && status < 500) throw Object.assign(new Error(data?.details || problem), { final: true, refused: [400, 404, 422].includes(status) });
    } catch (e) {
      if (e.final) throw e;
      problem = t('Could not reach Scryfall. Check your connection and try again.');
    }
  }
  throw new Error(problem);
}

// If Scryfall refuses a group because of one odd line, only that line is left out.
async function getCollection(identifiers) {
  try {
    return (await fetchCollection({ identifiers })).data;
  } catch (e) {
    if (!e.refused) throw e;
    if (identifiers.length === 1) return [];
    const half = Math.ceil(identifiers.length / 2);
    return [...await getCollection(identifiers.slice(0, half)), ...await getCollection(identifiers.slice(half))];
  }
}

/** sort: { order, dir } in Scryfall's words. */
export async function searchCards(query, page = 1, sort = {}) {
  return scryfallFetch(`${BASE_URL}/cards/search?${new URLSearchParams({ q: query, page, ...sort })}`);
}

// Every matching printing, oldest first, tokens and other extras included.
export async function searchPrintings(query, page = 1) {
  const params = new URLSearchParams({ q: query, unique: 'prints', order: 'released', dir: 'asc', include_extras: 'true', page });
  return scryfallFetch(`${BASE_URL}/cards/search?${params}`);
}

export async function getCardByName(name) {
  return scryfallFetch(`${BASE_URL}/cards/named?exact=${encodeURIComponent(name)}`);
}

export async function getCardByFuzzyName(name) {
  return scryfallFetch(`${BASE_URL}/cards/named?fuzzy=${encodeURIComponent(name)}`);
}

export async function getCardById(id) {
  return scryfallFetch(`${BASE_URL}/cards/${id}`);
}

export async function getCardPrintings(printsSearchUri) {
  return scryfallFetch(printsSearchUri);
}

// Every printing, following Scryfall's pages (175 cards each).
export async function getAllPrintings(printsSearchUri, maxPages = 6) {
  const cards = [];
  let url = printsSearchUri;
  for (let page = 0; url && page < maxPages; page++) {
    const data = await scryfallFetch(url);
    cards.push(...data.data);
    url = data.has_more ? data.next_page : null;
  }
  return cards;
}

const setKey = (set, number) => `${set}/${number}`.toLowerCase();

/**
 * Looks up many cards at once. wanted: [{ id }, { set, number, name }, { name }, ...].
 * Returns a list of the same length with the card, or undefined where nothing was found.
 */
export async function lookUpCards(wanted) {
  const byId = new Map();
  const byNumber = new Map();
  const bySet = new Map();
  const byName = new Map();
  const ask = async (identifiers) => {
    const unique = [...new Map(identifiers.map((i) => [JSON.stringify(i), i])).values()];
    for (let i = 0; i < unique.length; i += 75) {
      const cards = await getCollection(unique.slice(i, i + 75));
      for (const card of cards) {
        byId.set(card.id, card);
        byNumber.set(setKey(card.set, card.collector_number), card);
        for (const name of [card.name, ...card.name.split(' // ')]) {
          if (!bySet.has(setKey(card.set, name))) bySet.set(setKey(card.set, name), card);
          if (!byName.has(name.toLowerCase())) byName.set(name.toLowerCase(), card);
        }
      }
    }
  };
  const plain = (name) => name.split(/ \/\/? /)[0].trim();
  const exact = (w) => (w.id && byId.get(w.id)) || (w.set && w.number && byNumber.get(setKey(w.set, w.number)))
    || (w.set && w.name && bySet.get(setKey(w.set, plain(w.name))));
  await ask(wanted.filter((w) => w.id || (w.set && (w.number || w.name))).map((w) => {
    if (w.id) return { id: w.id };
    const set = w.set.toLowerCase();
    return w.number ? { set, collector_number: String(w.number) } : { set, name: plain(w.name) };
  }));
  await ask(wanted.filter((w) => !exact(w) && w.name).map((w) => ({ name: plain(w.name) })));
  return wanted.map((w) => exact(w) || (w.name ? byName.get(w.name.toLowerCase()) || byName.get(plain(w.name).toLowerCase()) : undefined));
}

/** Cards that do something, the most played first (one page, 175 cards). None is an answer too. */
export async function searchByUse(query) {
  try {
    return (await scryfallFetch(`${BASE_URL}/cards/search?${new URLSearchParams({ q: query, order: 'edhrec' })}`)).data;
  } catch (e) {
    if (e.status === 404) return [];
    throw e;
  }
}

/** Every printing of a card, newest first. */
export async function getPrintingsOf({ oracle, name }, onPage) {
  const query = oracle ? `oracleid:${oracle}` : `!"${name}"`;
  const params = new URLSearchParams({ q: query, unique: 'prints', order: 'released', dir: 'desc', include_extras: 'true', include_variations: 'true' });
  const cards = [];
  let url = `${BASE_URL}/cards/search?${params}`;
  for (let page = 0; url && page < 6; page++) {
    const data = await scryfallFetch(url);
    cards.push(...data.data);
    if (onPage && onPage([...cards]) === false) break;
    url = data.has_more ? data.next_page : null;
  }
  return cards;
}

let sets;
/** Every card of a set in order, special versions included. */
export async function getSetCards(code) {
  const params = new URLSearchParams({ q: `e:${code}`, unique: 'prints', order: 'set', include_variations: 'true' });
  return getAllPrintings(`${BASE_URL}/cards/search?${params}`, 12);
}

/**
 * Every set with paper or digital cards, newest first: [{ code, name, released, count, main, icon }].
 * main is the size printed on the cards, 0 if there is none.
 */
export function getSets() {
  sets ||= scryfallFetch(`${BASE_URL}/sets`).then(({ data }) => data.filter((s) => s.card_count).map((s) => ({ code: s.code, name: s.name, released: s.released_at, count: s.card_count, main: s.printed_size || 0, icon: s.icon_svg_uri })));
  sets.catch(() => { sets = null; });
  return sets;
}

export async function getRulings(id) {
  return (await scryfallFetch(`${BASE_URL}/cards/${id}/rulings`)).data;
}

// The same printing in every language Scryfall has a picture of.
export async function getLanguages(card) {
  const query = `set:${card.set} cn:"${card.collector_number}" lang:any`;
  const params = new URLSearchParams({ q: query, unique: 'prints', include_multilingual: 'true', include_extras: 'true', include_variations: 'true' });
  return (await scryfallFetch(`${BASE_URL}/cards/search?${params}`)).data;
}

export async function autocomplete(query) {
  return scryfallFetch(`${BASE_URL}/cards/autocomplete?q=${encodeURIComponent(query)}`);
}

/** A picture of the card. 'art_crop' is the artwork alone, and never falls back to the whole card. */
export function getImageUrl(card, size = 'normal') {
  const images = card.image_uris || card.card_faces?.[0]?.image_uris;
  return images?.[size] || (size === 'art_crop' ? null : images?.normal) || null;
}

export function getManaSymbols(manaCost) {
  if (!manaCost) return [];
  const regex = /\{([^}]+)\}/g;
  const symbols = [];
  let match;
  while ((match = regex.exec(manaCost)) !== null) {
    symbols.push(match[1]);
  }
  return symbols;
}

export function getManaSymbolUrl(symbol) {
  const code = symbol.replace('/', '').toUpperCase();
  return `https://svgs.scryfall.io/card-symbols/${code}.svg`;
}

export function formatLegalities(legalities) {
  if (!legalities) return [];
  return Object.entries(legalities).map(([format, status]) => ({
    format: format.replace(/_/g, ' '),
    status,
  }));
}

export const COLORS = {
  W: { name: 'White', hex: '#F9FAF4', bg: '#F9F5E7' },
  U: { name: 'Blue', hex: '#0E68AB', bg: '#0E68AB' },
  B: { name: 'Black', hex: '#150B00', bg: '#2B2B2B' },
  R: { name: 'Red', hex: '#D3202A', bg: '#D3202A' },
  G: { name: 'Green', hex: '#00733E', bg: '#00733E' },
};