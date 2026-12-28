import React, { useEffect, useRef } from 'react';
import heads from './coin-heads.webp';
import tails from './coin-tails.webp';
import { bodyOf, drawDie, facing, shape, turn, turned } from './dice';

const TAU = Math.PI * 2;
const FLY = { coin: 1250, die: 1150 };
const GAP = 45;
const pictures = [heads, tails].map((src) => { const i = new Image(); i.src = src; return i; });
const ready = Promise.allSettled(pictures.map((i) => i.decode()));

const smooth = (k) => 1 - (1 - k) ** 3;
/** How high something is that lands and bounces twice: 1 at the top, 0 on the table. */
function height(k) {
  if (k < 0.56) return Math.sin((k / 0.56) * Math.PI);
  if (k < 0.82) return 0.2 * Math.sin(((k - 0.56) / 0.26) * Math.PI);
  return 0.05 * Math.sin(((k - 0.82) / 0.18) * Math.PI);
}

/** The word on a coin, on a dark ribbon across its lower part. */
function drawWord(g, r, word) {
  g.save();
  g.beginPath(); g.arc(0, 0, r * 0.835, 0, TAU); g.clip();
  g.fillStyle = 'rgba(70,34,8,.93)';
  g.fillRect(-r, r * 0.4, 2 * r, r * 0.36);
  g.fillStyle = '#FCD66A';
  g.fillRect(-r, r * 0.4, 2 * r, r * 0.022);
  g.fillRect(-r, r * 0.738, 2 * r, r * 0.022);
  let size = r * 0.29;
  g.font = `700 ${size}px Cinzel, Georgia, serif`;
  const wide = g.measureText(word).width;
  if (wide > r * 1.06) { size *= (r * 1.06) / wide; g.font = `700 ${size}px Cinzel, Georgia, serif`; }
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#FFF6D6';
  g.fillText(word, 0, r * 0.592);
  g.restore();
}

function drawCoin(g, x, y, r, angle, words) {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const lift = (r * 0.17 * s * (c < 0 ? -1 : 1)) / 2;
  const flat = Math.max(0.02, Math.abs(c));
  // The edge, between the far side and the near one.
  g.fillStyle = '#A8691A';
  g.strokeStyle = '#101735';
  g.lineWidth = r * 0.05;
  const [near, far] = [y - lift, y + lift];
  g.beginPath(); g.ellipse(x, far, r, r * flat, 0, 0, TAU); g.fill(); g.stroke();
  g.fillRect(x - r, Math.min(near, far), 2 * r, Math.abs(far - near));
  g.beginPath(); g.moveTo(x - r, near); g.lineTo(x - r, far); g.moveTo(x + r, near); g.lineTo(x + r, far); g.stroke();
  g.save();
  g.translate(x, near);
  g.scale(1, flat);
  const picture = pictures[c > 0 ? 0 : 1];
  if (picture.naturalWidth) g.drawImage(picture, -r, -r, 2 * r, 2 * r);
  if (words) drawWord(g, r, words[c > 0 ? 0 : 1]);
  // It shines when it lies towards the light.
  g.globalAlpha = 0.45 * Math.max(0, s * c) ** 2 + 0.3 * (1 - flat);
  g.fillStyle = '#FFF6D6';
  g.beginPath(); g.arc(0, 0, r * 0.97, 0, TAU); g.fill();
  g.restore();
}

/** Rows and columns that leave the things as big as possible. */
function places(n, w, h) {
  let best = null;
  for (let across = 1; across <= n; across += 1) {
    const down = Math.ceil(n / across);
    const cell = Math.min(w / across, h / down);
    if (!best || cell > best.cell) best = { cell, across, down };
  }
  const { cell, across, down } = best;
  return Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / across);
    const inRow = row === down - 1 ? n - across * row : across;
    return [w / 2 + ((i % across) - (inRow - 1) / 2) * cell, h / 2 + (row - (down - 1) / 2) * cell, cell];
  });
}

/**
 * Throws coins and dice and lets them land on what they already show: chance is decided before.
 * things: [{ kind: 'coin', heads: true, words: ['Heads', 'Tails'] }, { sides: 20, value: 17, label? }]. A new list is a new throw.
 * room: the part of its height, from the top, where they land; in the air they use all of it.
 * most: the biggest a thing may get, in pixels from its middle.
 * animate: false puts them there at once. wait: ms between one and the next. onLand: when all lie still.
 */
export default function Throw({ things, animate = true, wait = GAP, room = 1, most = Infinity, onLand, className = '', ...props }) {
  const canvas = useRef(null);
  const landed = useRef(onLand);
  landed.current = onLand;
  useEffect(() => {
    const c = canvas.current;
    const [w, full] = [c.clientWidth, c.clientHeight];
    const h = full * room;
    const sharp = Math.min(3, window.devicePixelRatio || 1);
    c.width = w * sharp;
    c.height = full * sharp;
    const g = c.getContext('2d');
    const at = places(things.length, w, h);
    const paths = things.map((thing, i) => {
      const luck = (n) => { const x = Math.sin((i + 1) * 91.7 + n * 47.3 + things.length) * 43758.5; return x - Math.floor(x); };
      if (thing.kind === 'coin') return { end: thing.heads ? 0 : Math.PI, spins: (5 + (i % 2)) * TAU, side: (luck(1) - 0.5) * 0.5 };
      const body = bodyOf(thing.sides);
      const front = shape(body).find((s) => s.value === thing.value) || shape(body)[0];
      const axis = [-1, luck(1) - 0.5, (luck(2) - 0.5) * 1.4];
      const other = thing.label || ((v) => String(((v - 1) % thing.sides) + 1));
      return { body, front, way: facing(front), axis, spins: (2 + luck(3)) * TAU, side: (luck(4) < 0.5 ? -1 : 1) * (0.5 + luck(5) * 0.5), label: (v) => (v === front.value ? (thing.label || String)(thing.value) : other(v)) };
    });
    const length = (i) => FLY[things[i].kind === 'coin' ? 'coin' : 'die'];
    const all = Math.max(...things.map((_, i) => i * wait + length(i)));
    const draw = (ms) => {
      g.setTransform(sharp, 0, 0, sharp, 0, 0);
      g.clearRect(0, 0, w, full);
      const order = things.map((_, i) => i).sort((a, b) => at[a][1] - at[b][1]);
      for (const i of order) {
        const k = Math.min(1, (ms - i * wait) / length(i));
        if (k <= 0) continue;
        const [x, y, cell] = at[i];
        const p = paths[i];
        const up = height(k);
        const coin = things[i].kind === 'coin';
        const r = Math.min(cell * (coin ? 0.42 : 0.43), h * 0.42, most);
        const came = 1 - smooth(Math.min(1, k * 1.25));
        const px = x + came * p.side * w * 0.45;
        const py = y - up * h * (coin ? 0.34 : 0.2) + came * h * 0.55;
        const big = r * (1 + up * (coin ? 0.12 : 0.18)) * Math.min(1, k * 7);
        g.fillStyle = `rgba(0,0,0,${0.34 - 0.2 * up})`;
        g.beginPath(); g.ellipse(px, y + r * 0.94 + came * h * 0.55, r * (0.82 + 0.25 * up), r * 0.13, 0, 0, TAU); g.fill();
        if (coin) drawCoin(g, px, py, big, p.end + p.spins * (1 - Math.min(1, k / 0.82)) ** 1.25 + (k > 0.56 && k < 1 ? 0.35 * Math.sin((k - 0.56) * 30) * (1 - k) : 0), things[i].words);
        else {
          const best = things[i].sides === 20 && things[i].value === 20 && k === 1 ? 1 : 0;
          drawDie(g, p.body, px, py, big, turned(turn(p.axis, p.spins * (1 - smooth(k))), p.way), { label: p.label, win: best });
        }
      }
    };
    let frame;
    let stopped = false;
    const finish = () => { draw(Infinity); landed.current?.(); };
    if (!animate) { finish(); ready.then(() => { if (!stopped) draw(Infinity); }); return () => { stopped = true; }; }
    let start = null;
    const step = (now) => {
      start ??= now;
      if (now - start >= all) { finish(); return; }
      draw(now - start);
      frame = requestAnimationFrame(step);
    };
    ready.then(() => { if (!stopped) frame = requestAnimationFrame(step); });
    return () => { stopped = true; cancelAnimationFrame(frame); };
  }, [things]);   // eslint-disable-line react-hooks/exhaustive-deps
  return <canvas ref={canvas} aria-hidden="true" className={className} {...props} />;
}

/** The things of a d100: one die for the tens and one for the ones. */
export const hundred = (value) => [
  { sides: 10, value: Math.floor((value % 100) / 10) || 10, label: (v) => `${v % 10}0` },
  { sides: 10, value: value % 10 || 10, label: (v) => String(v % 10) },
];
