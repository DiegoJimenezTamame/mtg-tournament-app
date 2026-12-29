// The colors the Ouphe can have. The pictures are in public/ouphe/skins, made by docs/ouphe/source/skins.py.
// colors: his color identity, C for colorless. hair and arms: for the parts that are drawn in code.
import { useSyncExternalStore } from 'react';
import { setOupheIcon } from '@/lib/device';
import { t } from '@/lib/i18n';
import { PICTURES } from '@/lib/pictures';
import { getSettings, saveSettings } from '@/lib/settings';

/** His eyes are the same in every palette. */
export const EYES = '#91F8F3';

export const OUPHE_SKINS = {
  classic: { name: t('Original'), colors: '', hair: '#FA6620', arms: ['#FA6620', '#FA6620'] },
  moss: { name: t('Moss'), colors: '', hair: '#6FA83A', arms: ['#6FA83A', '#6FA83A'] },
  frost: { name: t('Frost'), colors: '', hair: '#5BA9DE', arms: ['#5BA9DE', '#5BA9DE'] },
  berry: { name: t('Berry'), colors: '', hair: '#E0588F', arms: ['#E0588F', '#E0588F'] },
  snow: { name: t('Snow'), colors: '', hair: '#DDE3EA', arms: ['#DDE3EA', '#DDE3EA'] },
  midnight: { name: t('Midnight'), colors: '', hair: '#5A4A8C', arms: ['#5A4A8C', '#5A4A8C'] },
  'solid-gold': { name: t('Solid gold'), colors: '', hair: '#F0B429', arms: ['#F0B429', '#F0B429'] },
  foil: { name: t('Foil'), colors: '', hair: '#A97BF0', arms: ['#A97BF0', '#FFB347'] },
  white: { name: t('White'), colors: 'W', hair: '#F6E7B4', arms: ['#F6E7B4', '#F6E7B4'] },
  blue: { name: t('Blue'), colors: 'U', hair: '#2C7FD0', arms: ['#2C7FD0', '#2C7FD0'] },
  black: { name: t('Black'), colors: 'B', hair: '#554B62', arms: ['#554B62', '#554B62'] },
  red: { name: t('Red'), colors: 'R', hair: '#D32B23', arms: ['#D32B23', '#D32B23'] },
  green: { name: t('Green'), colors: 'G', hair: '#3C9447', arms: ['#3C9447', '#3C9447'] },
  colorless: { name: t('Colorless'), colors: 'C', hair: '#A3ABB8', arms: ['#BDB9CC', '#BDB9CC'] },
  azorius: { name: 'Azorius', colors: 'WU', hair: '#F6E7B4', arms: ['#2C7FD0', '#2C7FD0'] },
  dimir: { name: 'Dimir', colors: 'UB', hair: '#554B62', arms: ['#2C7FD0', '#2C7FD0'] },
  rakdos: { name: 'Rakdos', colors: 'BR', hair: '#D32B23', arms: ['#554B62', '#554B62'] },
  gruul: { name: 'Gruul', colors: 'RG', hair: '#D32B23', arms: ['#3C9447', '#3C9447'] },
  selesnya: { name: 'Selesnya', colors: 'GW', hair: '#3C9447', arms: ['#F6E7B4', '#F6E7B4'] },
  orzhov: { name: 'Orzhov', colors: 'WB', hair: '#F6E7B4', arms: ['#554B62', '#554B62'] },
  izzet: { name: 'Izzet', colors: 'UR', hair: '#2C7FD0', arms: ['#D32B23', '#D32B23'] },
  golgari: { name: 'Golgari', colors: 'BG', hair: '#3C9447', arms: ['#554B62', '#554B62'] },
  boros: { name: 'Boros', colors: 'RW', hair: '#D32B23', arms: ['#F6E7B4', '#F6E7B4'] },
  simic: { name: 'Simic', colors: 'GU', hair: '#3C9447', arms: ['#2C7FD0', '#2C7FD0'] },
  esper: { name: 'Esper', colors: 'WUB', hair: '#F6E7B4', arms: ['#2C7FD0', '#2C7FD0'] },
  grixis: { name: 'Grixis', colors: 'UBR', hair: '#2C7FD0', arms: ['#554B62', '#554B62'] },
  jund: { name: 'Jund', colors: 'BRG', hair: '#554B62', arms: ['#D32B23', '#D32B23'] },
  naya: { name: 'Naya', colors: 'RGW', hair: '#D32B23', arms: ['#3C9447', '#3C9447'] },
  bant: { name: 'Bant', colors: 'GWU', hair: '#3C9447', arms: ['#F6E7B4', '#F6E7B4'] },
  abzan: { name: 'Abzan', colors: 'WBG', hair: '#554B62', arms: ['#F6E7B4', '#F6E7B4'] },
  jeskai: { name: 'Jeskai', colors: 'URW', hair: '#F6E7B4', arms: ['#2C7FD0', '#2C7FD0'] },
  sultai: { name: 'Sultai', colors: 'BGU', hair: '#554B62', arms: ['#3C9447', '#3C9447'] },
  mardu: { name: 'Mardu', colors: 'RWB', hair: '#F6E7B4', arms: ['#D32B23', '#D32B23'] },
  temur: { name: 'Temur', colors: 'GUR', hair: '#3C9447', arms: ['#2C7FD0', '#2C7FD0'] },
  // Four colors: named after the five Nephilim (Yore-Tiller, Glint-Eye, Dune-Brood, Ink-Treader, Witch-Maw). The keys stay: they are saved on phones and name the pictures.
  'without-green': { name: 'Yore', colors: 'WUBR', hair: '#F6E7B4', arms: ['#2C7FD0', '#2C7FD0'] },
  'without-white': { name: 'Glint', colors: 'UBRG', hair: '#3C9447', arms: ['#554B62', '#554B62'] },
  'without-blue': { name: 'Dune', colors: 'BRGW', hair: '#D32B23', arms: ['#F6E7B4', '#F6E7B4'] },
  'without-black': { name: 'Ink', colors: 'RGWU', hair: '#2C7FD0', arms: ['#F6E7B4', '#F6E7B4'] },
  'without-red': { name: 'Witch', colors: 'GWUB', hair: '#554B62', arms: ['#3C9447', '#3C9447'] },
  'all-five-colors': { name: 'WUBRG', colors: 'WUBRG', hair: '#554B62', arms: ['#2C7FD0', '#D32B23'] },
};
for (const [key, skin] of Object.entries(OUPHE_SKINS)) Object.assign(skin, { key, path: `${PICTURES}/skins/${key}` });

/** The one the user has chosen. */
export const oupheSkin = () => OUPHE_SKINS[getSettings().ouphe] || OUPHE_SKINS.classic;
const listen = (changed) => { window.addEventListener('ouphe:settings', changed); return () => window.removeEventListener('ouphe:settings', changed); };
export const useOupheSkin = () => useSyncExternalStore(listen, oupheSkin);

export function wearSkin(key) {
  saveSettings({ ouphe: key });
  setOupheIcon(key);
}
