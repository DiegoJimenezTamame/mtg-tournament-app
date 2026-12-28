// Skins (colours and shapes) and fonts. Both are chosen in Settings and work in
// any combination. Components only use the names below, never fixed colours.
import { setBackground } from '@/lib/device';
import { getSettings } from '@/lib/settings';

/**
 * shape: slant  slanted headers, tilted tags, quantities as little cards
 *        flat   square blocks, full-width rows with thin lines
 *        plate  bevelled name plates, deck header built like a card
 */
export const SKINS = {
  plum: {
    label: 'Plum and gold', shape: 'slant',
    colors: {
      background: '#231C2C', surface: '#2D2439', raised: '#3A2F47', line: '#4A3C5B', text: '#F0E6CF', muted: '#BDB0CA',
      action: '#E3A93B', 'action-on': '#231C2C', pick: '#6B5786', 'pick-text': '#D9C6F0', good: '#6FD3C2', bad: '#F0876F',
      header: '#0E6A63', 'header-on': '#F0E6CF', field: '#F0E6CF', 'field-on': '#231C2C', 'field-muted': '#655775', tag: '#4F4162', 'tag-on': '#F0E6CF',
    },
  },
  ink: {
    label: 'Ouphe ink', shape: 'slant',
    colors: {
      background: '#151B35', surface: '#1D2443', raised: '#252D54', line: '#36406E', text: '#F7EBD3', muted: '#B4BAD6',
      action: '#F4702C', 'action-on': '#151B35', pick: '#3D6F8C', 'pick-text': '#BDEFF4', good: '#9DE3EA', bad: '#FF8F7A',
      header: '#0C756D', 'header-on': '#F7EBD3', field: '#F7EBD3', 'field-on': '#151B35', 'field-muted': '#5A6180', tag: '#9DE3EA', 'tag-on': '#151B35',
    },
  },
  teal: {
    label: 'Teal workbench', shape: 'flat',
    colors: {
      background: '#0B2422', surface: '#103431', raised: '#184541', line: '#21504B', text: '#E9F1EC', muted: '#9DBDB6',
      action: '#F5A524', 'action-on': '#1D1602', pick: '#256D65', 'pick-text': '#BFF0E7', good: '#5FD6C6', bad: '#FF9180',
      header: '#0F6F67', 'header-on': '#EFF7F3', field: '#0B2422', 'field-on': '#E9F1EC', 'field-muted': '#9DBDB6', tag: '#184541', 'tag-on': '#E9F1EC',
    },
  },
  frame: {
    label: 'Old card frame', shape: 'plate',
    colors: {
      background: '#231C2C', surface: '#2D2439', raised: '#3A2F47', line: '#75618C', text: '#F0E6CF', muted: '#BDB0CA',
      action: '#E3A93B', 'action-on': '#231C2C', pick: '#6B5786', 'pick-text': '#D9C6F0', good: '#6FD3C2', bad: '#F0876F',
      header: '#0E6A63', 'header-on': '#F0E6CF', field: '#1A1421', 'field-on': '#F0E6CF', 'field-muted': '#BDB0CA', tag: '#3A2F47', 'tag-on': '#F0E6CF',
    },
  },
};

export const FONTS = {
  classic: { label: 'Classic', hint: 'Cinzel and Inter', display: "'Cinzel', serif" },
  magic: { label: 'Old Magic cards', hint: 'Fondamento and Alegreya Sans', display: "'Fondamento', serif" },
  plain: { label: 'Neutral', hint: 'Arimo, like Arial', display: "'Arimo Variable', Arial, sans-serif" },
};

const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(' ');

export function currentLook() {
  const { skin, font } = getSettings();
  const name = SKINS[skin] ? skin : 'plum';
  return { skin: name, font: FONTS[font] ? font : 'classic', shape: SKINS[name].shape };
}

export function applyLook() {
  const { skin, font, shape } = currentLook();
  const root = document.documentElement;
  for (const [name, hex] of Object.entries(SKINS[skin].colors)) root.style.setProperty(`--${name}`, channels(hex));
  root.dataset.skin = skin;
  root.dataset.shape = shape;
  root.dataset.font = font;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', SKINS[skin].colors.header);
  setBackground(SKINS[skin].colors.background);
}

applyLook();
window.addEventListener('ouphe:settings', applyLook);
