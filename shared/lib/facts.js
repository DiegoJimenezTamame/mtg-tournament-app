// What the editors need to know about the cards in front of them: type, mana,
// price, legality. It always comes from Scryfall; answers are remembered for a
// day (as Scryfall asks apps to do) and forgotten when they aren't used.
import { getImageUrl, lookUpCards } from '@/lib/scryfall';

const DAY = 24 * 60 * 60 * 1000;
const memory = new Map();
let database;

function open() {
  database ||= new Promise((resolve, reject) => {
    const request = indexedDB.open('ouphe-card-facts', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('cards', { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return database;
}

async function work(mode, job) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('cards', mode);
    job(tx.objectStore('cards'));
    tx.oncomplete = resolve;
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}

const union = (faces, key) => [...new Set(faces.flatMap((f) => f[key] || []))];

function summarise(card) {
  const faces = card.card_faces || [];
  const prices = card.prices || {};
  return {
    id: card.id, at: Date.now(), oracle: card.oracle_id || faces[0]?.oracle_id || '', name: card.name,
    type: card.type_line || faces.map((f) => f.type_line).join(' // '), cost: card.mana_cost || faces[0]?.mana_cost || '',
    text: card.oracle_text ?? faces.map((f) => f.oracle_text).join('\n'), cmc: card.cmc ?? faces[0]?.cmc ?? 0,
    colors: card.colors || union(faces, 'colors'), identity: card.color_identity || [], produced: card.produced_mana || union(faces, 'produced_mana'),
    keywords: card.keywords || [], rarity: card.rarity, set: card.set, set_name: card.set_name, number: card.collector_number, released: card.released_at,
    power: card.power ?? faces[0]?.power, finishes: card.finishes, legal: card.legalities || {}, gameChanger: Boolean(card.game_changer),
    tokens: (card.all_parts || []).filter((p) => p.component === 'token').map((p) => p.id),
    image: getImageUrl(card, 'small') || '', art: getImageUrl(card, 'art_crop') || '',
    eur: prices.eur ?? null, eur_foil: prices.eur_foil ?? null, usd: prices.usd ?? null, usd_foil: prices.usd_foil ?? prices.usd_etched ?? null, tix: prices.tix ?? null,
    tcg: card.tcgplayer_id ?? null, mkm: card.cardmarket_id ?? null,
  };
}

/** Keeps the answer of a request that was made anyway. */
export function remember(cards) {
  const facts = cards.filter(Boolean).map(summarise);
  facts.forEach((f) => memory.set(f.id, f));
  if (facts.length) work('readwrite', (store) => facts.forEach((f) => store.put(f))).catch(() => {});
  return facts;
}

export const knownFacts = (id) => memory.get(id);

const isId = (id) => /^[0-9a-f-]{36}$/i.test(id || '');

/**
 * Returns a Map from Scryfall id to facts. onProgress receives it as soon as
 * part of it is known. Without a connection the last answers are used.
 */
export async function getFacts(ids, onProgress) {
  const wanted = [...new Set(ids)].filter(isId);
  const result = () => new Map(wanted.filter((id) => memory.has(id)).map((id) => [id, memory.get(id)]));
  const absent = wanted.filter((id) => !memory.has(id));
  if (absent.length) {
    await work('readonly', (store) => absent.forEach((id) => {
      const read = store.get(id);
      read.onsuccess = () => { if (read.result && !memory.has(id)) memory.set(id, read.result); };
    })).catch(() => {});
  }
  const old = wanted.filter((id) => !(Date.now() - memory.get(id)?.at < DAY) || memory.get(id).tcg === undefined);
  if (!old.length) return result();
  if (old.length < wanted.length) onProgress?.(result());
  try {
    let told = 0;
    for (let i = 0; i < old.length; i += 75) {
      remember(await lookUpCards(old.slice(i, i + 75).map((id) => ({ id }))));
      // Every answer redraws the whole list, so with thousands of cards not each batch is worth one.
      if (i < 150 || Date.now() - told > 2000) { told = Date.now(); onProgress?.(result()); }
    }
  } catch {
    // Offline: what is known stays on screen.
  }
  return result();
}

// Forget cards that haven't been looked at for two weeks.
setTimeout(() => work('readwrite', (store) => {
  const cursor = store.openCursor();
  cursor.onsuccess = () => {
    const at = cursor.result;
    if (!at) return;
    if (Date.now() - at.value.at > 14 * DAY) at.delete();
    at.continue();
  };
}).catch(() => {}), 20000);
