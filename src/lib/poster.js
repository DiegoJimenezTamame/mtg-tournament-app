// The best of a league on one A4 page, drawn as a picture so that it looks the same on every printer.
import { registerPlugin } from '@capacitor/core';
import { onPhone } from '@/lib/device';
import { oupheSkin } from '@/lib/oupheSkins';
import { loadFace } from '~/lib/faces';
import { agrees, facesOf, isLeague, playerOf, rate, real, results, streak, table } from '~/lib/league';

const Print = registerPlugin('Print');
const W = 1654;
const H = 2339;
const TEAL = '#0E6A63';
const DARK = '#231C2B';
const GOLD = '#C98A17';
const PAPER = '#FBF6EA';
const GREY = '#6E6577';
const SILVER = '#8C95A0';
const BRONZE = '#A5673A';

/** Who is on it, best first. by: the final decides if there was one, then the table; or only the table of the season. */
export function bestOf(league, most = 8, by = 'final') {
  if (!isLeague(league)) return [];
  const rows = table(league);
  const final = by === 'final' && league.events.filter((e) => e.final && e.done).pop();
  const order = final ? [...final.rows].sort((a, b) => a.place - b.place).map((r) => real(league, r.p)) : [];
  const ids = [...new Set([...order, ...rows.map((r) => r.id)])].slice(0, most);
  return ids.map((id, i) => {
    const row = rows.find((r) => r.id === id);
    const p = playerOf(league, id);
    // The poster hangs where everybody sees it: more than the table only of people who agreed, and only what everybody may see (publicView).
    const open = league.players.some((x) => real(league, x.id) === id && agrees(x));
    const deck = open ? p.decks[0]?.key || '' : '';
    return { id, face: facesOf(league)(id), place: i + 1, name: p.name, points: row?.points ?? 0, w: p.w, l: p.l, d: p.d, events: p.rows.length, open, deck, mw: rate(p), firsts: p.rows.filter((r) => r.place === 1).length, streak: open ? streak(p.rows) : 0 };
  });
}
export const crowd = (league) => ({ events: league.events.filter((e) => e.done).length, players: new Set(results(league).map((r) => r.p)).size, matches: league.events.reduce((n, e) => n + (e.matches || 0), 0) });

const load = (src) => new Promise((resolve) => { if (!src) { resolve(null); return; } const i = new Image(); i.onload = () => resolve(i); i.onerror = () => resolve(null); i.src = src; });
const heading = (s) => `700 ${s}px Cinzel, Georgia, serif`;
const plain = (s, w = 500) => `${w} ${s}px Inter, system-ui, sans-serif`;

/**
 * words: { title, span, champion, points(n), record(p), stats(p) -> [[label, value]], crowd: [[label, value]], made }
 * photos: { player id: data URL }. Returns a canvas.
 */
export async function drawPoster(people, photos, words, host) {
  await Promise.all([heading(60), plain(40), plain(40, 600)].map((f) => document.fonts?.load(f).catch(() => {})));
  const pictures = await Promise.all(people.map(async (p) => await load(photos[p.id]) || loadFace(p.face)));
  const logo = await loadFace(host?.face);
  const ouphe = await load(`${oupheSkin().path}/full.png`);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d');
  const write = (text, x, y, font, size, color, width, align = 'left') => {
    let s = size;
    g.font = font(s);
    while (s > size * 0.5 && g.measureText(text).width > width) { s -= 2; g.font = font(s); }
    let shown = text;
    while (shown.length > 1 && g.measureText(shown).width > width) shown = `${shown.replace(/…$/, '').slice(0, -1)}…`;
    g.fillStyle = color; g.textAlign = align; g.fillText(shown, x, y);
  };
  const box = (x, y, w, h, r) => { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); };
  const face = (picture, name, x, y, r, ring, color) => {
    g.fillStyle = color; g.beginPath(); g.arc(x, y, r + ring, 0, 7); g.fill();
    g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.clip();
    if (picture) { const k = Math.max((2 * r) / picture.width, (2 * r) / picture.height); g.drawImage(picture, x - (picture.width * k) / 2, y - (picture.height * k) / 2, picture.width * k, picture.height * k); } else { g.fillStyle = '#E9DFCB'; g.fillRect(x - r, y - r, 2 * r, 2 * r); g.textBaseline = 'middle'; write([...name][0]?.toUpperCase() || '?', x, y + r * 0.06, heading, r * 1.05, TEAL, 2 * r, 'center'); g.textBaseline = 'alphabetic'; }
    g.restore();
  };

  g.fillStyle = PAPER; g.fillRect(0, 0, W, H);
  g.fillStyle = TEAL; g.beginPath(); g.moveTo(0, 0); g.lineTo(W, 0); g.lineTo(W, 330); g.lineTo(0, 400); g.fill();
  if (ouphe) g.drawImage(ouphe, W - 420, 26, 350, (350 * ouphe.height) / ouphe.width);
  const tx0 = logo ? 330 : 90;
  if (logo) { g.save(); g.beginPath(); g.arc(195, 185, 105, 0, 7); g.fillStyle = '#fff'; g.fill(); g.clip(); const k = 210 / Math.min(logo.width, logo.height); g.drawImage(logo, 195 - (logo.width * k) / 2, 185 - (logo.height * k) / 2, logo.width * k, logo.height * k); g.restore(); }
  if (host?.name) write(host.name, tx0, 92, (s) => plain(s, 600), 38, '#F4E8D0', W - tx0 - 460);
  write(words.title, tx0, 190, heading, 104, '#F4E8D0', W - tx0 - 460);
  write(words.span, tx0 + 2, 262, (s) => plain(s, 600), 42, '#F4E8D0', W - tx0 - 460);

  const [first, ...rest] = people;
  if (first) {
    face(pictures[0], first.name, 330, 690, 210, 16, GOLD);
    const x = 620;
    const width = W - x - 90;
    write(words.champion, x, 555, (s) => plain(s, 600), 42, GOLD, width);
    write(first.name, x, 655, heading, 100, DARK, width);
    if (first.deck) write(first.deck, x, 718, (s) => plain(s, 600), 44, TEAL, width);
    const y = first.deck ? 762 : 716;
    const tiles = [[words.pointsLabel, String(first.points)], ...words.stats(first)].slice(0, 5);
    const w = (width - 18 * (tiles.length - 1)) / tiles.length;
    tiles.forEach(([label, value], i) => { const tx = x + i * (w + 18); g.fillStyle = '#EFE6D3'; box(tx, y, w, 132, 20); g.fill(); write(value, tx + w / 2, y + 66, heading, 50, DARK, w - 16, 'center'); write(label, tx + w / 2, y + 108, plain, 27, GREY, w - 14, 'center'); });
  }
  const columns = 2;
  const gap = 34;
  const cw = (W - 180 - gap) / columns;
  const lines = Math.max(1, Math.ceil((rest.length + 1) / columns));
  const top = 985;
  const ch = Math.min(320, (H - 95 - top - gap * (lines - 1)) / lines);
  rest.forEach((p, i) => {
    const x = 90 + (i % columns) * (cw + gap);
    const y = top + Math.floor(i / columns) * (ch + gap);
    g.fillStyle = '#fff'; box(x, y, cw, ch, 28); g.fill(); g.strokeStyle = '#E2D7C0'; g.lineWidth = 3; g.stroke();
    const r = Math.min(100, ch / 2 - 42);
    const color = p.place === 2 ? SILVER : p.place <= 4 ? BRONZE : TEAL;
    face(pictures[i + 1], p.name, x + 40 + r, y + ch / 2, r, 8, color);
    g.fillStyle = color; g.beginPath(); g.arc(x + 40 + r * 1.75, y + ch / 2 + r * 0.72, 36, 0, 7); g.fill();
    g.textBaseline = 'middle'; write(String(p.place), x + 40 + r * 1.75, y + ch / 2 + r * 0.72 + 3, heading, 42, '#fff', 60, 'center'); g.textBaseline = 'alphabetic';
    const tx = x + 40 + 2 * r + 48;
    const tw = cw - (tx - x) - 26;
    const mid = y + ch / 2;
    write(p.name, tx, mid - (p.deck ? 58 : 36), heading, 50, DARK, tw);
    if (p.deck) write(p.deck, tx, mid - 12, (s) => plain(s, 600), 31, TEAL, tw);
    write(`${words.points(p.points)}  ·  ${words.record(p)}`, tx, mid + (p.deck ? 40 : 18), (s) => plain(s, 600), 34, DARK, tw);
    write(words.stats(p).slice(1).map(([label, value]) => `${label} ${value}`).join('  ·  '), tx, mid + (p.deck ? 88 : 66), plain, 27, GREY, tw);
  });
  // What is left of the grid: the league in numbers
  const x = 90 + (rest.length % columns) * (cw + gap);
  const y = top + Math.floor(rest.length / columns) * (ch + gap);
  const w = rest.length % columns ? cw : W - 180;
  g.fillStyle = TEAL; box(x, y, w, ch, 28); g.fill();
  words.crowd.forEach(([label, value], i) => { const cx = x + (w * (i + 0.5)) / words.crowd.length; write(String(value), cx, y + ch / 2 + 8, heading, 78, '#F4E8D0', w / 3 - 20, 'center'); write(label, cx, y + ch / 2 + 62, plain, 31, '#F4E8D0', w / 3 - 20, 'center'); });
  write(words.made, W / 2, H - 38, plain, 26, GREY, W - 200, 'center');
  return canvas;
}

/** Opens the print screen of the phone or the browser. */
export async function printPoster(canvas, name) {
  const url = canvas.toDataURL('image/jpeg', 0.93);
  if (onPhone) { await Print.picture({ name, data: url.slice(url.indexOf(',') + 1) }); return; }
  const frame = document.createElement('iframe');
  frame.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0';
  document.body.appendChild(frame);
  const page = frame.contentDocument;
  const style = page.createElement('style');
  style.textContent = '@page{size:A4 portrait;margin:0}html,body{margin:0}img{display:block;width:210mm;height:296.5mm;object-fit:contain}';
  const image = page.createElement('img');
  image.src = url;
  page.head.appendChild(style);
  page.body.appendChild(image);
  await image.decode();
  frame.contentWindow.addEventListener('afterprint', () => setTimeout(() => frame.remove(), 500));
  frame.contentWindow.print();
}

// ---------------------------------------------------------------- photos: only on this phone, never on the server
const keyOf = (lid) => `ouphe_photos_${lid}`;
export const photosOf = (lid) => { try { return JSON.parse(localStorage.getItem(keyOf(lid))) || {}; } catch { return {}; } };
export function savePhoto(lid, id, url) {
  const all = photosOf(lid);
  if (url) all[id] = url; else delete all[id];
  if (Object.keys(all).length) localStorage.setItem(keyOf(lid), JSON.stringify(all)); else localStorage.removeItem(keyOf(lid));
  return all;
}
export const dropPhotos = (lid) => localStorage.removeItem(keyOf(lid));
/** A photo as a small square: the middle, a little towards the top, where faces are. */
export async function readPhoto(file) {
  const picture = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const side = Math.min(picture.width, picture.height);
  const canvas = document.createElement('canvas');
  canvas.width = 480;
  canvas.height = 480;
  const g = canvas.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(picture, (picture.width - side) / 2, (picture.height - side) * 0.35, side, side, 0, 0, 480, 480);
  picture.close();
  return canvas.toDataURL('image/jpeg', 0.82);
}
