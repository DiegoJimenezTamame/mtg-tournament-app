// Small per-device preferences.
const KEY = 'ouphe_settings';
const DEFAULTS = {
  language: 'auto',          // 'auto' or a code from src/lib/i18n.js or translate.js
  languageOffered: false,
  skin: 'plum',              // see src/lib/look.js
  font: 'classic',
  ouphe: 'classic',          // his colors, see src/lib/oupheSkins.js
  wear: {},                  // what he has on: { head, face, neck, hands }, see src/lib/wardrobe.js
  sound: true,
  vibrate: true,
  mascot: true,              // all animations: the Ouphe moves, confetti
  detectLanguage: true,
  checkMode: 'table',        // checking a real deck: table | single
  scanMode: 'single',        // single | continuous
  scanTarget: null,          // { type: 'collection' | 'deck', id }
  scanCondition: 'Near Mint',
  scanFoil: false,
  lock: false,
  lockAfterMinutes: 1,
  hideInRecents: false,
  currency: 'eur',           // eur | usd | tix
  conditionScale: 'cardmarket',   // cardmarket | tcgplayer: how conditions are graded
  conditionLabels: true,     // the grade of a copy on its picture
  hideValue: false,          // what the collections are worth, covered like in a bank app
  priceAlerts: null,         // true | false, null until the user has chosen
  alertNotifications: true,  // price alerts also as Android notifications, not only on Home
  preferOwned: true,         // cards added by name use a printing you own
  deckView: { view: 'text', group: 'type', sort: 'name', price: true, mana: true, set: false },
  cubeView: { view: 'text', group: 'color', sort: 'cmc', price: false, mana: true, set: false },
  packSize: 15,              // cards in a sample pack of a cube
  game: null,                // last game set up on the life counter
  binderSort: 'color',
  collectionView: { view: 'text', group: 'none', sort: 'new' },
  deckSort: '-updated_date', // or 'mine': as the user dragged them
  dragged: false,            // has put something in another place by dragging
  wishSort: { sort: 'new' },
  setSort: { sort: 'number' },
  searchSort: { sort: 'name' },
};

// Asked for thousands of times when a big list is drawn, so it is read only once.
let current = null;
export function getSettings() {
  if (!current) {
    try {
      current = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
    } catch {
      current = { ...DEFAULTS };
    }
  }
  return { ...current };
}
window.addEventListener('storage', () => { current = null; });

export function saveSettings(changes) {
  const next = { ...getSettings(), ...changes };
  localStorage.setItem(KEY, JSON.stringify(next));
  current = next;
  window.dispatchEvent(new Event('ouphe:settings'));
  return next;
}
