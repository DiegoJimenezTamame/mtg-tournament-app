// The picture that is sent with an invitation: the Ouphe, the name, when it is, the QR code and the letters.
import qrcode from 'qrcode-generator';
import { oupheSkin } from '@/lib/oupheSkins';
import { loadFace } from '~/lib/faces';

const W = 1080;
const H = 1440;
const TEAL = '#0E6A63';
const DARK = '#231C2B';
const GOLD = '#E3AA3B';
const CREAM = '#F4E8D0';
const load = (src) => new Promise((resolve) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = () => resolve(null); i.src = src; });

function lines(g, text, width, most) {
  const out = [];
  let line = '';
  // Languages without spaces break anywhere.
  const words = /\s/.test(text) ? text.split(/\s+/).map((w) => `${w} `) : [...text];
  for (const w of words) { if (line && g.measureText((line + w).trim()).width > width) { out.push(line.trim()); line = w; } else line += w; }
  if (line.trim()) out.push(line.trim());
  if (out.length > most) { out.length = most; out[most - 1] = `${out[most - 1].slice(0, -1)}…`; }
  return out;
}
function fit(g, text, font, size, width, most) {
  let s = size;
  for (; s > size * 0.55; s -= 4) { g.font = font(s); if (lines(g, text, width, 9).length <= most && Math.max(...lines(g, text, width, 9).map((l) => g.measureText(l).width)) <= width) break; }
  g.font = font(s);
  return { size: s, rows: lines(g, text, width, most) };
}

/** A PNG as bytes. { title, when, what, call: "Scan to join", codeLabel, code, link, app } */
export async function invitation({ title, host, when, what, call, codeLabel, code, link, app }) {
  await Promise.all([document.fonts?.load('700 60px Cinzel'), document.fonts?.load('600 40px Inter'), document.fonts?.load('500 40px Inter')].map((p) => p?.catch?.(() => {})));
  const [ouphe, logo] = await Promise.all([load(`${oupheSkin().path}/full.png`), loadFace(host?.face)]);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d');
  const heading = (s) => `700 ${s}px Cinzel, Georgia, serif`;
  const text = (s, w = 500) => `${w} ${s}px Inter, system-ui, sans-serif`;
  g.fillStyle = DARK; g.fillRect(0, 0, W, H);
  g.fillStyle = TEAL; g.beginPath(); g.moveTo(0, 0); g.lineTo(W, 0); g.lineTo(W, 540); g.lineTo(0, 610); g.fill();
  if (ouphe) { const w = 330; g.drawImage(ouphe, W - w - 36, 44, w, (w * ouphe.height) / ouphe.width); }
  g.textBaseline = 'alphabetic';
  // Who invites, with the logo; the name of the app goes to the foot then.
  const shown = Boolean(host?.name || logo);
  let top = 100;
  if (shown) {
    if (logo) { g.save(); g.beginPath(); g.arc(119, 105, 55, 0, 7); g.fillStyle = '#fff'; g.fill(); g.clip(); const k = 110 / Math.min(logo.width, logo.height); g.drawImage(logo, 119 - (logo.width * k) / 2, 105 - (logo.height * k) / 2, logo.width * k, logo.height * k); g.restore(); }
    g.fillStyle = CREAM; const h = fit(g, host.name || app, (s) => text(s, 600), 38, W - 64 - 400 - (logo ? 130 : 0), 1); g.fillText(h.rows[0], logo ? 194 : 64, 118);
    top = logo ? 150 : 110;
  } else { g.fillStyle = CREAM; g.globalAlpha = 0.85; g.font = text(34, 600); g.fillText(app, 64, 100); g.globalAlpha = 1; }
  const name = fit(g, title, heading, shown ? 76 : 84, W - 64 - 400, shown ? 3 : 4);
  let y = top + name.size + 24;
  for (const row of name.rows) { g.fillText(row, 64, y); y += name.size * 1.12; }
  y = Math.max(y + 6, 420);
  if (when) { const d = fit(g, when, (s) => text(s, 600), 42, W - 128, 1); g.fillStyle = CREAM; g.fillText(d.rows[0], 64, y); y += 54; }
  if (what) { const d = fit(g, what, text, 36, W - 128, 1); g.fillStyle = CREAM; g.globalAlpha = 0.85; g.fillText(d.rows[0], 64, y); g.globalAlpha = 1; }
  // The QR code, on whole pixels so that every camera reads it
  const qr = qrcode(0, 'M'); qr.addData(link); qr.make();
  const n = qr.getModuleCount();
  const cell = Math.floor(500 / (n + 6));
  const side = cell * (n + 6);
  const x0 = Math.round((W - side) / 2);
  const y0 = 650;
  g.fillStyle = '#fff'; g.beginPath(); g.roundRect ? g.roundRect(x0, y0, side, side, 28) : g.rect(x0, y0, side, side); g.fill();
  g.fillStyle = '#000';
  for (let r = 0; r < n; r += 1) for (let c = 0; c < n; c += 1) if (qr.isDark(r, c)) g.fillRect(x0 + (c + 3) * cell, y0 + (r + 3) * cell, cell, cell);
  g.textAlign = 'center';
  let bottom = y0 + side + 62;
  g.fillStyle = CREAM; const c1 = fit(g, call, (s) => text(s, 600), 38, W - 128, 1); g.fillText(c1.rows[0], W / 2, bottom);
  bottom += 118;
  g.fillStyle = GOLD; g.font = heading(104); g.fillText([...code].join(' '), W / 2, bottom);
  g.fillStyle = CREAM; g.globalAlpha = 0.7; const c2 = fit(g, codeLabel, text, 30, W - 128, 1); g.fillText(c2.rows[0], W / 2, bottom + 50); g.globalAlpha = 1;
  if (shown) { g.globalAlpha = 0.6; g.font = text(28, 600); g.fillText(app, W / 2, H - 44); g.globalAlpha = 1; }
  const blob = await new Promise((done) => { canvas.toBlob(done, 'image/png'); });
  return new Uint8Array(await blob.arrayBuffer());
}
