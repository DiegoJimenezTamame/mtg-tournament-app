// The same t() as in Ouphe Collector, with this app's texts. English unless the user picks another language.
import { getSettings } from '@/lib/settings';

const FILES = import.meta.glob('../locales/*.json');
export const PRINTED = { en: 'English', es: 'Español', fr: 'Français', de: 'Deutsch', it: 'Italiano', pt: 'Português', ja: '日本語', ko: '한국어', ru: 'Русский', 'zh-Hans': '简体中文', 'zh-Hant': '繁體中文' };
const LOCALES = { en: 'en-IE', es: 'es-ES', fr: 'fr-FR', de: 'de-DE', it: 'it-IT', pt: 'pt-BR', ja: 'ja-JP', ko: 'ko-KR', ru: 'ru-RU', 'zh-Hans': 'zh-CN', 'zh-Hant': 'zh-TW' };

export const loadTexts = async (code) => (await FILES[`../locales/${code}.json`]()).default;
/** The texts of a language that this phone translated itself: stand/translate.js. */
export const madeHere = (code) => { try { return JSON.parse(localStorage.getItem(`ouphe_texts_${code}`)); } catch { return null; } };

const wanted = getSettings().language;
const made = PRINTED[wanted] ? null : madeHere(wanted);
export const language = PRINTED[wanted] || made ? wanted : 'en';
export const locale = LOCALES[language] || language;
// The shared rules page also speaks of scanning, which this app doesn't do.
export const SAID = { 'Discussion at the table? Scan or search the card to see exactly what it does, its keywords in plain words and the official rulings.': 'Discussion at the table? Search the card to see exactly what it does, its keywords in plain words and the official rulings.' };
let texts = made || SAID;
/** main.jsx waits for this before it loads anything that has texts. */
export const ready = language === 'en' || made ? Promise.resolve() : loadTexts(language).then((all) => { texts = all; }, () => {});
document.documentElement.lang = language;

/** t('Table {0}', 4) */
export function t(text, ...values) {
  const found = texts[text] || text;
  return values.length ? found.replace(/\{(\d)\}/g, (whole, i) => (i < values.length ? values[i] ?? '' : whole)) : found;
}
