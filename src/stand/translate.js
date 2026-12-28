// The Collector's translate.js, without 'auto': this app is in English until somebody picks a language.
// Languages without a translation of our own: Android's on-device translator
// (Google ML Kit) turns the app's texts into them once. It needs a download of
// about 30 MB per language; no text leaves the phone.
import { onPhone, removeTranslator, translateTexts } from '@/lib/device';
import { language, loadTexts, madeHere, PRINTED, SAID } from '@/lib/i18n';
import { saveSettings } from '@/lib/settings';

const CODES = 'af ar be bg bn ca cs cy da el eo et fa fi ga gl gu he hi hr ht hu id is ka kn lt lv mk mr ms mt nl no pl ro sk sl sq sv sw ta te th tl tr uk ur vi'.split(' ');
export const nameOfLanguage = (code) => {
  if (PRINTED[code]) return PRINTED[code];
  let name = code;
  try { name = new Intl.DisplayNames([code], { type: 'language' }).of(code) || code; } catch { /* the code will do */ }
  return name[0].toUpperCase() + name.slice(1);
};
export const OTHERS = CODES.length;
/** [{ value, label }] of the languages that are made on the phone. */
export const otherLanguages = () => (onPhone ? CODES.map((value) => ({ value, label: nameOfLanguage(value) })).sort((a, b) => a.label.localeCompare(b.label)) : []);
export const canMake = (code) => onPhone && CODES.includes(code);

const holes = (text) => (text.match(/\{\d\}/g) || []).sort().join();
const tidy = (text) => text.replace(/[｛{]\s*(\d)\s*[}｝]/g, '{$1}').trim();

/** Translates the app's texts. A text whose {0} got lost is done again in pieces. */
async function make(code, list) {
  const first = await translateTexts(code, list.map((s) => (SAID[s] || s).trim()));
  const made = {};
  const broken = [];
  list.forEach((text, i) => {
    const got = tidy(first[i] || '');
    if (got && holes(got) === holes(text)) made[text] = got;
    else broken.push(text);
  });
  const pieces = broken.map((text) => text.trim().split(/(\{\d\})/));
  const loose = pieces.flat().filter((p) => /\p{L}/u.test(p) && !/^\{\d\}$/.test(p));
  const second = new Map((await translateTexts(code, loose.map((p) => p.trim()))).map((got, i) => [loose[i], got]));
  broken.forEach((text, i) => {
    made[text] = pieces[i].map((p) => (second.get(p) ? `${p.match(/^\s*/)[0]}${second.get(p).trim()}${p.match(/\s*$/)[0]}` : p)).join('');
  });
  // The spaces around a text belong to the sentence it goes into.
  for (const text of list) made[text] = text.match(/^\s*/)[0] + made[text].trim() + text.match(/\s*$/)[0];
  return made;
}

async function complete(code) {
  const have = madeHere(code) || {};
  const list = Object.keys(await loadTexts('es')).filter((text) => !(text in have));
  if (!list.length) return false;
  localStorage.setItem(`ouphe_texts_${code}`, JSON.stringify({ ...have, ...await make(code, list) }));
  return true;
}

/** Changes the app's language and starts it again. */
export async function setLanguage(code) {
  if (!PRINTED[code] && canMake(code)) await complete(code);
  if (!PRINTED[language] && language !== code) removeTranslator(language).catch(() => {});
  saveSettings({ language: code });
  window.location.reload();
}

/** After an update of the app: the new texts, for the next start. */
export async function topUp() {
  if (canMake(language)) await complete(language);
}
