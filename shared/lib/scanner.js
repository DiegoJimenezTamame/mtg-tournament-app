// Card scanner: talks to the native camera and to Scryfall.
//
// 1. The phone recognises the artwork and reports a Scryfall id.
// 2. Scryfall supplies the card and all of its printings.
// 3. The phone compares the scan with the pictures of the printings that share
//    that artwork and reports which one it is, or that it can't be sure.
// 4. The same comparison against that printing's other languages finds the language.
import { Capacitor, registerPlugin } from '@capacitor/core';
import { getAllPrintings, getCardById, getImageUrl, getLanguages, searchPrintings } from '@/lib/scryfall';
import { LANGUAGES } from '@/lib/cardOptions';

export const CardScanner = registerPlugin('CardScanner');
export const scannerAvailable = Capacitor.getPlatform() === 'android';

const MAX_CANDIDATES = 40;

const artworks = (card) =>
  [card.illustration_id, ...(card.card_faces || []).map((f) => f.illustration_id)].filter(Boolean);

// Printings that could look like the scanned card, likeliest first.
export function candidatePrintings(card, printings, similarIds = []) {
  const art = new Set(artworks(card));
  const similar = new Map(similarIds.map((id, i) => [id, i]));
  const rank = (p) => (p.id === card.id ? -1 : similar.get(p.id) ?? similar.size);
  return [card, ...printings.filter((p) => p.id !== card.id)]
    .filter((p) => p.id === card.id || similar.has(p.id) || artworks(p).some((a) => art.has(a)))
    .filter((p) => p.id === card.id || ((p.games || ['paper']).includes('paper') && !p.oversized))
    .filter((p) => getImageUrl(p, 'normal'))
    .sort((a, b) => rank(a) - rank(b) || (b.released_at || '').localeCompare(a.released_at || ''))
    .slice(0, MAX_CANDIDATES);
}

// Remembered while the app is open, so scanning a pile of similar cards stays fast.
const remembered = new Map();
function once(key, load) {
  if (!remembered.has(key)) {
    const promise = load();
    remembered.set(key, promise);
    promise.catch(() => remembered.delete(key));
    if (remembered.size > 400) remembered.delete(remembered.keys().next().value);
  }
  return remembered.get(key);
}

async function compare(ticket, cards) {
  const verdict = await CardScanner.matchPrinting({
    ticket,
    candidates: cards.map((c) => ({ id: c.id, image: getImageUrl(c, 'normal') })),
  });
  const byId = new Map(cards.map((c) => [c.id, c]));
  const ranked = verdict.ranking.map((r) => byId.get(r.id)).filter(Boolean);
  return { certain: verdict.certain, ordered: [...ranked, ...cards.filter((c) => !ranked.includes(c))] };
}

/** Finds the language of the scanned card. Returns { language, image } or null if unsure. */
export async function detectLanguage(ticket, card) {
  const all = await once(`languages ${card.id}`, () => getLanguages(card));
  const readable = all.filter((c) => LANGUAGES[c.lang] && !['missing', 'placeholder'].includes(c.image_status) && getImageUrl(c, 'normal'));
  if (readable.length < 2) return null;
  const { certain, ordered } = await compare(ticket, readable);
  if (!certain) return null;
  return { language: LANGUAGES[ordered[0].lang], image: getImageUrl(ordered[0], 'small') };
}

/**
 * Turns a recognised card into full Scryfall data.
 * onUpdate gets { card, printing: 'checking' | 'certain' | 'choose', options, language, image }
 * several times: once the card is known, once the printing is settled, and once
 * the language is known. Resolves with the last of them.
 */
export async function lookUp(hit, onUpdate, { isCurrent = () => true, language = true } = {}) {
  let state = { card: await once(`card ${hit.id}`, () => getCardById(hit.id)), printing: 'checking', options: [], language: '', image: '' };
  const first = state.card;
  const update = (changes) => { state = { ...state, ...changes }; if (isCurrent()) onUpdate(state); };
  update({});

  let options = [first];
  try {
    if (first.prints_search_uri) {
      const printings = await once(`prints ${first.oracle_id || first.id}`, () => getAllPrintings(first.prints_search_uri));
      options = candidatePrintings(first, printings, hit.printings);
    }
    if (!isCurrent()) return state;
    if (options.length === 1) {
      update({ printing: 'certain', options });
    } else {
      const { certain, ordered } = await compare(hit.ticket, options);
      update({ card: ordered[0], printing: certain ? 'certain' : 'choose', options: ordered });
    }
  } catch (e) {
    // The card itself is known, so never lose it because this step failed.
    console.error(e);
    update({ printing: 'choose', options });
  }

  if (language && isCurrent()) {
    try {
      const found = await detectLanguage(hit.ticket, state.card);
      if (found) update(found);
    } catch (e) {
      console.error(e);   // no other languages on Scryfall, or offline
    }
  }
  return state;
}

// ---------------------------------------------------------------- new sets

const CURSOR = 'ouphe_new_cards_until';
const CHECKED = 'ouphe_new_cards_checked';
const DAY = 24 * 60 * 60 * 1000;
const MOBILE_DATA_LIMIT = 250;   // about 4 MB of thumbnails

const isoDate = (ms) => new Date(ms).toISOString().slice(0, 10);

// One entry per printing: its id, a number shared by all printings of the card
// (same formula as tools/card-index/build_index.py) and a thumbnail per side.
function toLearn(card) {
  if (card.digital || ['missing', 'placeholder'].includes(card.image_status)) return null;
  const faces = card.image_uris ? [card] : (card.card_faces || []).filter((f) => f.image_uris);
  if (!faces.length) return null;
  const oracle = card.oracle_id || faces[0].oracle_id || card.id;
  return { id: card.id, group: parseInt(oracle.slice(0, 8), 16), images: faces.map((f) => f.image_uris.small) };
}

/** Teaches the scanner cards released since the app was built. Checks once a day. */
export async function learnNewCards() {
  if (!scannerAvailable || Date.now() - Number(localStorage.getItem(CHECKED) || 0) < DAY) return;
  const { date, metered } = await CardScanner.info();
  const built = `${date}`.replace(/(\d{4})(\d{2})(\d{2})/, '$1-$2-$3');
  const cursor = localStorage.getItem(CURSOR) || built;
  // Pictures sometimes appear weeks after the release date: look back a little.
  const since = isoDate(Date.parse(cursor > built ? cursor : built) - 45 * DAY);
  const started = Date.now();
  let learned = 0;
  let failed = 0;
  for (let page = 1; ; page++) {
    const result = await searchPrintings(`game:paper date>=${since}`, page);
    const answer = await CardScanner.learn({ cards: result.data.map(toLearn).filter(Boolean) });
    learned += answer.learned;
    failed += answer.failed;
    if (!result.has_more) {
      if (!failed) localStorage.setItem(CURSOR, isoDate(started));
      break;
    }
    if (metered && learned >= MOBILE_DATA_LIMIT) break;   // the rest comes another day
  }
  localStorage.setItem(CHECKED, String(started));
}
