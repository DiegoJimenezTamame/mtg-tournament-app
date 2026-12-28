// The opening: the Ouphe wakes a circle of runes, five orbs rise and spin faster and faster,
// melt together above his hands, and burst. Everything here is a function of the time in
// seconds, so any moment can be drawn by itself. Sizes are the Ouphe's own: he is 400 wide
// and 384 high, and (200, 384) is the ground between his feet.
export const END = 5.3;
const BURST = 3.25;
const TAU = Math.PI * 2;
const COLORS = ['255,240,176', '92,178,255', '178,132,255', '255,104,70', '104,226,136'];
const AQUA = '145,248,243';
const GOLD = '255,206,96';
const CENTER = [200, -34];   // where the orbs meet

const clamp = (x) => Math.max(0, Math.min(1, x));
const part = (t, a, b) => clamp((t - a) / (b - a));
const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - 2 * (1 - x) * (1 - x));
const out = (x) => 1 - (1 - x) ** 3;
const mix = (a, b, x) => a + (b - a) * x;
const chance = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

export function layout(w, h, up = 0) {
  const s = Math.min((w * 0.68) / 400, (h * 0.37) / (384 + up * 0.5));
  return { w, h, s, x: w / 2, y: h * 0.63 };
}

/** Where his hands, ears and eyes are. */
export function pose(t) {
  const call = ease(part(t, 0.75, 1.5));    // the hands open at his sides
  const lift = ease(part(t, 2.0, 2.9));     // and rise above his head
  const boom = out(part(t, BURST, BURST + 0.25));
  const rest = ease(part(t, BURST + 0.35, BURST + 1.1));
  const charge = part(t, 2.3, BURST) * (t < BURST ? 1 : 0);
  const shake = charge * charge * 3 * Math.sin(t * 95);
  const hand = (side) => {
    let [x, y, a] = [mix(side < 0 ? 157 : 241, 200 + side * 128, call), mix(314, 232, call), 0];
    x = mix(x, 200 + side * 88, lift); y = mix(y, 62, lift); a = side * 14 * lift;
    x = mix(x, 200 + side * 158, boom); y = mix(y, 96, boom); a = mix(a, side * 34, boom);
    x = mix(x, 200 + side * 132, rest); y = mix(y, 206 + 6 * Math.sin(t * 3 + side), rest); a = mix(a, side * 10, rest);
    return [x, y + 3 * call * Math.sin(t * 4 + side), a];
  };
  const float = ease(part(t, 1.9, 2.9));
  return {
    hand1: hand(-1), hand2: hand(1), shake,
    hop: float * (34 + 7 * Math.sin(t * 2.6)) + 26 * Math.sin(Math.PI * part(t, BURST, BURST + 0.55)),
    lean: 1.6 * Math.sin(t * 2.1) * float,
    ear1: 5 * call + 13 * lift + 5 * float * Math.sin(t * 9) + 10 * boom * (1 - rest), ear2: -(5 * call + 13 * lift + 5 * float * Math.sin(t * 9 + 1) + 10 * boom * (1 - rest)),
    open: out(part(t, 1.62, 1.8)), glow: glowOf(t),
    title: part(t, BURST + 0.12, BURST + 0.95), fade: 1 - ease(part(t, END - 0.4, END)),
  };
}
const glowOf = (t) => out(part(t, 1.62, 2.0)) * (0.75 + 0.25 * part(t, 2.2, BURST) + 0.1 * Math.sin(t * 17)) * (1 - 0.35 * part(t, BURST + 0.8, END));
/** From one drawing at rest to another: his place on the screen, with floating. */
const eyesAt = (t) => { const p = pose(t); return [157.4, 237.7].map((x) => [x + p.shake, 149.4 - p.hop]); };

/** One orb: [x, y, depth, size]. They rise from the circle, spin, meet, and go their ways after the burst. */
function orb(i, t) {
  const rise = out(part(t, 0.85 + i * 0.09, 1.65 + i * 0.09));
  const fast = Math.max(0, Math.min(t, BURST) - 1.3);
  const angle = (i / 5) * TAU + Math.min(t, BURST) * 0.9 + fast * fast * 2.5 + Math.max(0, t - BURST) * 1.5;
  const meet = ease(part(t, 2.45, 3.02));
  const again = out(part(t, BURST, BURST + 0.7));
  const wide = t < BURST ? mix(205, 236, rise) * (1 - meet) : 262 * again;
  const cy = t < BURST ? mix(384, mix(176 - 22 * Math.sin(t * 2 + i), CENTER[1], meet), rise) : mix(CENTER[1], 178 + 12 * Math.sin(t * 2.4 + i), again);
  const near = Math.sin(angle);
  const flat = t < BURST ? mix(0.3, 0.24, rise) : 0.24;
  return [mix(200, CENTER[0], meet) + Math.cos(angle) * wide, cy + near * wide * flat, near, (t < BURST ? rise * (1 - 0.35 * meet) : 0.95 * again) * (1 + 0.24 * near)];
}

// ---------------------------------------------------------------- brushes
const glows = new Map();
/** A soft light, made once for each color. */
function glow(color) {
  if (!glows.has(color)) {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const g = c.getContext('2d');
    const f = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    f.addColorStop(0, `rgba(${color},1)`); f.addColorStop(0.22, `rgba(${color},.6)`); f.addColorStop(0.55, `rgba(${color},.16)`); f.addColorStop(1, `rgba(${color},0)`);
    g.fillStyle = f;
    g.fillRect(0, 0, 128, 128);
    glows.set(color, c);
  }
  return glows.get(color);
}
function light(g, x, y, r, color, alpha = 1, flat = 1) {
  if (alpha <= 0.004 || r <= 0) return;
  g.globalAlpha = Math.min(1, alpha);
  g.drawImage(glow(color), x - r, y - r * flat, r * 2, r * 2 * flat);
}
function begin(g, { w, h, s, x, y }) {
  g.save();
  g.clearRect(0, 0, w, h);
  g.translate(x, y);
  g.scale(s, s);
  g.translate(-200, -384);
  g.globalCompositeOperation = 'lighter';
  g.lineCap = 'round';
  g.lineJoin = 'round';
}
const end = (g) => { g.restore(); g.globalAlpha = 1; };
/** A line of light: wide and faint, then thin and bright. */
function shine(g, color, width, alpha, path) {
  if (alpha <= 0.01) return;
  for (const [w, a] of [[width * 4.5, 0.16], [width * 2, 0.3], [width, 0.95]]) { g.beginPath(); path(); g.lineWidth = w; g.globalAlpha = Math.min(1, alpha * a); g.strokeStyle = `rgb(${color})`; g.stroke(); }
}

// Letters nobody can read, each a few strokes in a box of 20 by 28.
const RUNES = ['M-6 14V-14L8 -4L-6 4', 'M0 14V-14M-9 -6L0 -14L9 -6', 'M-7 14V-14M7 14V-14M-7 -5L7 5', 'M-8 -14L8 0L-8 14', 'M-7 14L0 -14L7 14M-10 2H10', 'M0 14V-14M0 -6L9 -14M0 4L-9 -4', 'M-8 -14V6L0 14L8 6V-14', 'M-8 -12H8L-8 12H8', 'M0 -14L9 0L0 14L-9 0Z', 'M-7 -14V14M-7 0L8 -12M-7 0L8 12'].map((d) => (typeof Path2D === 'undefined' ? null : new Path2D(d)));

/** The circle on the ground. near: only its front half, which lies before his feet. */
function circle(g, t, near) {
  const on = part(t, 0.15, 1.15);
  if (!on) return;
  const power = (0.55 + 0.45 * part(t, 1.6, 2.6)) * on * (1 + 0.6 * Math.exp(-Math.max(0, t - BURST) * 4) * (t > BURST ? 1 : 0));
  const spin = t * 0.35 + 1.6 * part(t, 1.6, BURST) ** 2;
  g.save();
  g.beginPath();
  if (near) g.rect(-300, 392, 1000, 400); else g.rect(-300, -400, 1000, 792);
  g.clip();
  light(g, 200, 392, 330, AQUA, 0.3 * power, 0.32);
  g.translate(200, 392);
  g.scale(1, 0.3);
  const ring = (r, from, share, width) => shine(g, AQUA, width, power, () => g.arc(0, 0, r, from, from + TAU * share));
  ring(238, -Math.PI / 2, out(on), 5);
  ring(196, Math.PI / 2, -out(on), 3);
  ring(104, spin, out(part(t, 0.5, 1.2)), 3);
  const shape = part(t, 0.6, 1.3);
  if (shape) {
    // A pentagon, one corner for each orb, and lines between all of them.
    const corner = (i) => [Math.cos(spin * 0.6 + (i / 5) * TAU) * 196, Math.sin(spin * 0.6 + (i / 5) * TAU) * 196];
    shine(g, GOLD, 3, power * 0.8 * shape, () => { for (let i = 0; i < 5; i += 1) for (const by of [1, 2]) { const [a, b] = [corner(i), corner(i + by)]; g.moveTo(...a); g.lineTo(mix(a[0], b[0], shape), mix(a[1], b[1], shape)); } });
    for (let i = 0; i < 5; i += 1) { const [x, y] = corner(i); light(g, x, y, 46, COLORS[i], power * shape); }
  }
  for (let i = 0; i < 20; i += 1) {
    const k = part(t, 0.35 + i * 0.035, 0.6 + i * 0.035);
    if (!k) continue;
    const a = -spin * 0.5 + (i / 20) * TAU;
    g.save();
    g.rotate(a);
    g.translate(217, 0);
    g.rotate(Math.PI / 2);
    g.scale(0.95, 0.95);
    for (const [w, al] of [[9, 0.2], [3.4, 0.95]]) { g.lineWidth = w; g.globalAlpha = Math.min(1, al * power * k * (0.7 + 0.3 * Math.sin(t * 6 + i * 2))); g.strokeStyle = `rgb(${i % 2 ? GOLD : AQUA})`; g.stroke(RUNES[i % RUNES.length]); }
    g.restore();
  }
  g.restore();
}
function orbs(g, t, near) {
  if (t > 3.03 && t < BURST) return;
  for (let i = 0; i < 5; i += 1) {
    const color = COLORS[i];
    const [x, y, depth, size] = orb(i, t);
    if (size <= 0.02) continue;
    // Each piece of the tail is on its own side of him.
    for (let j = 16; j > 0; j -= 1) {
      const then = t - j * 0.017;
      if (then < 0.85 || (t > BURST && then < BURST)) continue;
      const [a, b, d, z] = orb(i, then);
      if (d >= 0 === near) light(g, a, b, 34 * z * (1 - j / 19), color, 0.42 * (1 - j / 17));
    }
    if (depth >= 0 !== near) continue;
    light(g, x, y, 78 * size, color, 0.85);
    light(g, x, y, 36 * size, color, 1);
    light(g, x, y, 21 * size, '255,255,255', 1);
    // A small spark turns inside.
    const a = t * 9 + i;
    light(g, x + Math.cos(a) * 9 * size, y + Math.sin(a) * 7 * size, 9 * size, '255,255,255', 0.9);
  }
}

export function drawBack(g, place, t) {
  const { w, h, s, x, y } = place;
  begin(g, place);
  // The room gets light with him.
  const wake = part(t, 0.1, 1.4);
  light(g, 200, 200, 760, '96,58,170', 0.85 * wake);
  light(g, 200, 170, 520, '20,150,142', 0.75 * part(t, 1.6, 2.8));
  const after = t > BURST ? out(part(t, BURST, BURST + 0.5)) : 0;
  if (after) {
    // Rays from behind him.
    const long = (Math.max(w, h) / s) * 0.8;
    for (let i = 0; i < 26; i += 1) {
      const a = (i / 26) * TAU + t * 0.16 * (i % 2 ? 1 : -1);
      const wide = 0.02 + 0.045 * chance(i);
      const f = g.createRadialGradient(200, 150, 40, 200, 150, long * after);
      const color = [GOLD, AQUA, ...COLORS.slice(1)][i % 6];
      f.addColorStop(0, `rgba(${color},.42)`); f.addColorStop(0.45, `rgba(${color},.12)`); f.addColorStop(1, `rgba(${color},0)`);
      g.globalAlpha = 0.75 * after;
      g.fillStyle = f;
      g.beginPath(); g.moveTo(200, 150); g.lineTo(200 + Math.cos(a - wide) * long, 150 + Math.sin(a - wide) * long); g.lineTo(200 + Math.cos(a + wide) * long, 150 + Math.sin(a + wide) * long); g.fill();
    }
    light(g, 200, 150, 430, GOLD, 0.7 * after);
  }
  // Dust in the air, far away.
  for (let i = 0; i < 46; i += 1) {
    const px = (chance(i) * w - x) / s + 200;
    const py = (((chance(i + 60) * h - t * (12 + 30 * chance(i + 90))) % h + h) % h - y) / s + 384;
    light(g, px, py, 5 + 9 * chance(i + 30), i % 3 ? AQUA : GOLD, wake * (0.25 + 0.35 * Math.sin(t * 2.4 + i * 1.7) ** 2));
  }
  circle(g, t, false);
  orbs(g, t, false);
  end(g);
}

/** A bolt from a to b that looks different 22 times a second. */
function bolt(g, [ax, ay], [bx, by], seed, color, alpha) {
  const points = [[ax, ay]];
  for (let i = 1; i < 7; i += 1) { const k = i / 7; const off = 30 * Math.sin(Math.PI * k); points.push([mix(ax, bx, k) + (chance(seed + i) - 0.5) * off * 2, mix(ay, by, k) + (chance(seed + i + 50) - 0.5) * off * 2]); }
  points.push([bx, by]);
  shine(g, color, 3.4, alpha, () => points.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))));
}

export function drawFront(g, place, t) {
  begin(g, place);
  const p = pose(t);
  circle(g, t, true);
  // Light climbs out of the circle.
  const climb = part(t, 0.8, 1.6) * (1 - 0.6 * part(t, BURST, END));
  for (let i = 0; i < 34 && climb; i += 1) {
    const speed = 0.55 + 0.6 * chance(i + 7);
    const k = (t * speed + chance(i)) % 1;
    const a = chance(i + 20) * TAU;
    light(g, 200 + Math.cos(a + k) * 215 * (1 - 0.25 * k), 392 + Math.sin(a + k) * 62 - k * (170 + 160 * chance(i + 40)), 12 * (1 - k * 0.6), COLORS[i % 5], climb * 0.85 * Math.sin(Math.PI * k));
  }
  // Little stones leave the ground with him.
  g.globalCompositeOperation = 'source-over';
  const up = ease(part(t, 1.9, 2.9));
  for (let i = 0; i < 9 && up; i += 1) {
    const away = t > BURST ? out(part(t, BURST, BURST + 0.7)) : 0;
    const side = i % 2 ? 1 : -1;
    const px = 200 + side * (112 + 88 * chance(i + 3)) * (1 + 1.6 * away);
    const py = 398 - up * (26 + 92 * chance(i + 5)) + 7 * Math.sin(t * 3 + i) - 150 * away * chance(i + 9);
    const r = 6 + 8 * chance(i + 11);
    g.save(); g.globalAlpha = up * (1 - away); g.translate(px, py); g.rotate(t * (chance(i) - 0.5) * 4 + i);
    g.beginPath(); g.moveTo(-r, -r * 0.3); g.lineTo(-r * 0.2, -r); g.lineTo(r, -r * 0.4); g.lineTo(r * 0.7, r * 0.8); g.lineTo(-r * 0.6, r * 0.9); g.closePath();
    g.fillStyle = '#5B5472'; g.strokeStyle = '#101735'; g.lineWidth = 4; g.fill(); g.stroke(); g.restore();
  }
  g.globalCompositeOperation = 'lighter';
  orbs(g, t, true);
  // Magic in his hands.
  const hands = part(t, 1.1, 1.6) * (1 - 0.45 * part(t, BURST + 0.6, END));
  const palm = (hand) => [hand[0] + p.shake, hand[1] - p.hop];
  for (const [i, hand] of [p.hand1, p.hand2].entries()) { const [hx, hy] = palm(hand); light(g, hx, hy - 6, 62 + 8 * Math.sin(t * 13 + i), AQUA, 0.75 * hands); light(g, hx, hy - 6, 22, '255,255,255', 0.6 * hands); }
  const seed = Math.floor(t * 22);
  const charge = part(t, 2.5, BURST) * (t < BURST ? 1 : 0);
  const [cx, cy] = [CENTER[0], CENTER[1]];
  if (charge) {
    for (const [i, hand] of [p.hand1, p.hand2].entries()) for (const n of [0, 1]) bolt(g, palm(hand), [cx, cy], seed * 7 + i * 100 + n * 31, n ? AQUA : '205,170,255', charge * (0.45 + 0.55 * chance(seed + n + i)));
    COLORS.forEach((c, i) => { const a = t * 16 + (i / 5) * TAU; light(g, cx + Math.cos(a) * 20 * charge, cy + Math.sin(a) * 20 * charge, 100 * charge, c, 0.75); });
    light(g, cx, cy, (150 + 14 * Math.sin(t * 60)) * charge ** 1.5, AQUA, 0.8);
    light(g, cx, cy, 74 * charge, '255,255,255', 1);
    // Everything around is drawn in.
    for (let i = 0; i < 26; i += 1) { const k = (t * 2.2 + chance(i)) % 1; const a = chance(i + 70) * TAU; const r = 260 * (1 - k); light(g, cx + Math.cos(a) * r, cy + Math.sin(a) * r, 13 * k, COLORS[i % 5], charge * k); }
  }
  const since = t - BURST;
  if (since >= 0) {
    const size = Math.max(place.w, place.h) / place.s;
    for (const [i, c] of [AQUA, GOLD, '178,132,255'].entries()) { const k = out(clamp((since - i * 0.07) / 0.95)); shine(g, c, 12 * (1 - k) + 1, (1 - k) * 1.1, () => g.arc(cx, cy, 12 + size * 0.62 * k, 0, TAU)); }
    for (let i = 0; i < 110; i += 1) {
      const life = 0.8 + 1.1 * chance(i + 13);
      const k = since / life;
      if (k >= 1) continue;
      const a = chance(i + 1) * TAU;
      const far = out(k) * (130 + 420 * chance(i + 2));
      const [sx, sy] = [cx + Math.cos(a) * far, cy + Math.sin(a) * far + 130 * k * k];
      light(g, sx, sy, (8 + 15 * chance(i + 4)) * (1 - k * 0.7), COLORS[i % 5], 1 - k);
      if (i % 3 === 0) shine(g, COLORS[i % 5], 2.4, (1 - k) * 0.7, () => { g.moveTo(sx, sy); g.lineTo(sx - Math.cos(a) * 34 * (1 - k), sy - Math.sin(a) * 34 * (1 - k)); });
    }
    light(g, cx, cy, 520, '255,255,255', Math.exp(-since * 5));
  }
  // His eyes.
  const power = p.glow;
  if (power > 0) for (const [ex, ey] of eyesAt(t)) {
    light(g, ex, ey, 74 * power, AQUA, 0.95 * power);
    light(g, ex, ey, 26 * power, '255,255,255', power);
    light(g, ex, ey, 128 * power, AQUA, 0.6 * power * part(t, 2.0, 2.9), 0.09);
    // A wisp of light trails upwards from the outside of each eye.
    const side = ex < 200 ? -1 : 1;
    for (let j = 0; j < 9; j += 1) { const k = j / 9; light(g, ex + side * (18 + 44 * k), ey - 46 * k * k - 8 * k + 5 * Math.sin(t * 8 + j * 0.8), 17 * (1 - k), AQUA, 0.5 * power * (1 - k)); }
  }
  end(g);
  if (since >= 0 && since < 0.7) { g.globalAlpha = 0.9 * Math.exp(-since * 9); g.fillStyle = '#F4FFFE'; g.fillRect(0, 0, place.w, place.h); g.globalAlpha = 1; }
}
