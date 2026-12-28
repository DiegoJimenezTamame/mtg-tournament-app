import { locale, t } from '@/lib/i18n';
import { getSettings } from '@/lib/settings';

// Cardmarket and TCGplayer grade cards differently. A card keeps the grade it was
// given; on the other scale it is shown as the nearest one. "Light Played" is
// Cardmarket's and worse than TCGplayer's "Lightly Played".
const SCALES = {
  cardmarket: { Mint: 'MT', 'Near Mint': 'NM', Excellent: 'EX', Good: 'GD', 'Light Played': 'LP', Played: 'PL', Poor: 'PO' },
  tcgplayer: { Mint: 'M', 'Near Mint': 'NM', 'Lightly Played': 'LP', 'Moderately Played': 'MP', 'Heavily Played': 'HP', Damaged: 'D' },
};
const NEAREST = {
  cardmarket: { 'Lightly Played': 'Excellent', 'Moderately Played': 'Good', 'Heavily Played': 'Played', Damaged: 'Poor' },
  tcgplayer: { Excellent: 'Lightly Played', Good: 'Moderately Played', 'Light Played': 'Moderately Played', Played: 'Heavily Played', Poor: 'Damaged' },
};
const scale = () => (getSettings().conditionScale === 'tcgplayer' ? 'tcgplayer' : 'cardmarket');
export const CONDITION_SCALES = [{ value: 'cardmarket', label: 'Cardmarket (NM, EX, GD, LP, PL)' }, { value: 'tcgplayer', label: 'TCGplayer (NM, LP, MP, HP)' }];
/** Every grade of a scale, best first. */
export const gradesOf = (name) => Object.keys(SCALES[name]);
/** A grade as the user reads it, or on the scale of one store. */
export const gradeIn = (condition, name = scale()) => (SCALES[name][condition] ? condition : NEAREST[name][condition] || 'Near Mint');
export const conditionCode = (condition) => SCALES[scale()][gradeIn(condition)];
/** Cardmarket uses the English names in every language. */
export const conditionName = (condition) => (scale() === 'cardmarket' ? gradeIn(condition) : t(gradeIn(condition)));
export const conditionOptions = () => gradesOf(scale()).map((value) => ({ value, label: scale() === 'cardmarket' ? `${value} (${conditionCode(value)})` : t(value) }));
/** The grades to choose from when buying: this one or better. Nobody asks for Mint, and the worst is any copy. */
export const buyConditions = () => gradesOf(scale()).slice(1, -1);

// Scryfall's language codes.
export const LANGUAGES = {
  en: 'English', es: 'Spanish', fr: 'French', de: 'German', it: 'Italian', pt: 'Portuguese',
  ja: 'Japanese', ko: 'Korean', ru: 'Russian', zhs: 'Chinese (Simplified)', zht: 'Chinese (Traditional)', ph: 'Phyrexian',
};
export const LANGUAGE_NAMES = Object.values(LANGUAGES);

export const canBeFoil = (card) => !card.finishes || card.finishes.some((f) => f !== 'nonfoil');
export const canBeNonFoil = (card) => !card.finishes || card.finishes.includes('nonfoil');

// Price of one copy in some currency, or null when Scryfall has none.
export function priceIn(currency, prices, foil) {
  if (currency === 'tix') return prices?.tix == null ? null : Number(prices.tix);
  const normal = prices?.[currency];
  const shiny = prices?.[`${currency}_foil`];
  const value = foil ? shiny ?? normal : normal ?? shiny;
  return value == null ? null : Number(value);
}
/** The same in the chosen currency. */
export const euroPrice = (prices, foil) => priceIn(getSettings().currency, prices, foil);

export const CURRENCIES = [
  { value: 'eur', label: t('Euros (Cardmarket)') }, { value: 'usd', label: t('Dollars (TCGplayer)') }, { value: 'tix', label: t('Tix (Magic Online)') },
];
export const marketName = () => ({ eur: 'Cardmarket', usd: 'TCGplayer', tix: 'Cardhoarder' }[getSettings().currency]);

export function euros(value) {
  const { currency } = getSettings();
  if (currency === 'tix') return `${Number(value).toFixed(2)} tix`;
  return new Intl.NumberFormat(locale, { style: 'currency', currency: currency.toUpperCase(), currencyDisplay: 'narrowSymbol' }).format(value);
}
