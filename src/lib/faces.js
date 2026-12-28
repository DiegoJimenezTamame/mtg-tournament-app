// Pictures of people. What travels with a tournament is only a short text, the "face": the address of a
// card's artwork at Scryfall, or 'pic:' and the id of an uploaded picture, which is fetched once and kept.
import { useEffect, useSyncExternalStore } from 'react';
import { call } from '~/lib/api';

const KEPT = 'ouphe_pictures';
const FRESH = 12 * 36e5;   // the id stays when somebody changes his picture, so look again now and then
const MOST = 80;
const read = () => { try { return JSON.parse(localStorage.getItem(KEPT)) || {}; } catch { return {}; } };
let kept = read();   // id -> { data, at }
const listeners = new Set();
const subscribe = (f) => { listeners.add(f); return () => listeners.delete(f); };
function keep(more) {
  kept = Object.fromEntries(Object.entries({ ...kept, ...more }).sort((a, b) => b[1].at - a[1].at).slice(0, 400));
  try { localStorage.setItem(KEPT, JSON.stringify(Object.fromEntries(Object.entries(kept).slice(0, MOST)))); } catch { /* full: they stay in memory */ }
  listeners.forEach((f) => f());
}
export const keepPicture = (id, data) => keep({ [id]: { data, at: Date.now() } });

const SCRYFALL = 'https://cards.scryfall.io/';
export const isPicture = (data) => /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/]+=*$/.test(data || '');
/** What others get of a profile picture: { url } is an artwork, { pic } an uploaded one. */
export const faceOf = (art) => (art?.pic ? `pic:${art.pic}` : art?.url?.startsWith(SCRYFALL) ? art.url : '');

let wanted = new Set();
let timer = null;
const asked = new Map();
async function fetchThem() {
  timer = null;
  const ids = [...wanted];
  wanted = new Set();
  for (let i = 0; i < ids.length; i += 40) {
    const part = ids.slice(i, i + 40);
    part.forEach((id) => asked.set(id, Date.now()));
    try {
      const found = await call('tour_pictures', { p_ids: part });
      const at = Date.now();
      keep(Object.fromEntries(part.map((id) => [id, { data: isPicture(found[id]) ? found[id] : '', at }])));
    } catch { /* the letter stays; asked again in a minute */ }
  }
}
function want(id) {
  const have = kept[id];
  if ((have && Date.now() - have.at < FRESH) || Date.now() - (asked.get(id) || 0) < 60000) return;
  wanted.add(id);
  timer ||= setTimeout(fetchThem, 50);
}
/** The address of a face for an <img>, or '' while there is none. */
export function srcOf(face) {
  if (!face) return '';
  if (face.startsWith('pic:')) return kept[face.slice(4)]?.data || '';
  return face.startsWith(SCRYFALL) ? face : '';
}
export function useFace(face) {
  const src = useSyncExternalStore(subscribe, () => srcOf(face));
  useEffect(() => { if (face?.startsWith('pic:')) want(face.slice(4)); }, [face]);
  return src;
}
/** For drawing: waits for the picture. */
export async function loadFace(face) {
  if (!face) return null;
  if (face.startsWith('pic:') && !srcOf(face)) { wanted.add(face.slice(4)); clearTimeout(timer); await fetchThem(); }
  const src = srcOf(face);
  if (!src) return null;
  return new Promise((resolve) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => resolve(i); i.onerror = () => resolve(null); i.src = src; });
}
export const faceIn = (state) => (id) => state.faces?.[id] || '';

/** A photo or a logo as a small square. whole: all of it fits into the circle, on its own background. */
export async function makePicture(file, whole) {
  const picture = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const { width: w, height: h } = picture;
  const canvas = document.createElement('canvas');
  const draw = (size) => {
    canvas.width = size;
    canvas.height = size;
    const g = canvas.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingQuality = 'high';
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, size, size);
    if (!whole) { const side = Math.min(w, h); g.drawImage(picture, (w - side) / 2, (h - side) * 0.35, side, side, 0, 0, size, size); return; }
    // The color of the corner goes on around it; a transparent logo gets white.
    const probe = document.createElement('canvas');
    probe.width = 1; probe.height = 1;
    const p = probe.getContext('2d');
    p.drawImage(picture, 0, 0, Math.max(1, w * 0.02), Math.max(1, h * 0.02), 0, 0, 1, 1);
    const [r, gr, b, a] = p.getImageData(0, 0, 1, 1).data;
    if (a > 250) { g.fillStyle = `rgb(${r},${gr},${b})`; g.fillRect(0, 0, size, size); }
    const k = (size * 0.97) / Math.hypot(w, h);
    g.drawImage(picture, (size - w * k) / 2, (size - h * k) / 2, w * k, h * k);
  };
  let best = '';
  for (const [size, quality] of [[320, 0.86], [320, 0.72], [256, 0.74], [224, 0.6], [160, 0.6]]) {
    draw(size);
    best = canvas.toDataURL('image/webp', quality);
    if (!best.startsWith('data:image/webp')) best = canvas.toDataURL('image/jpeg', quality);   // Safari
    if (best.length <= 40000) break;
  }
  picture.close();
  if (!isPicture(best) || best.length > 60000) throw new Error('picture');
  return best;
}
