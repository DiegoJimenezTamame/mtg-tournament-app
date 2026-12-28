// The dice of the table: their shape, their numbers, and how to draw one turned any way.
// Nothing here knows about the app, so it can be copied to another one.
const INK = '#101735';
const PHI = (1 + Math.sqrt(5)) / 2;

const add = (a, b) => a.map((v, i) => v + b[i]);
const times = (a, k) => a.map((v) => v * k);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => times(a, 1 / Math.hypot(...a));

// Turns are 3 x 3 tables, kept as three rows.
const apply = (m, v) => m.map((row) => dot(row, v));
const after = (a, b) => a.map((row) => [0, 1, 2].map((j) => row[0] * b[0][j] + row[1] * b[1][j] + row[2] * b[2][j]));
export function turn(axis, angle) {
  const [x, y, z] = unit(axis);
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const k = 1 - c;
  return [[c + x * x * k, x * y * k - z * s, x * z * k + y * s], [y * x * k + z * s, c + y * y * k, y * z * k - x * s], [z * x * k - y * s, z * y * k + x * s, c + z * z * k]];
}

/** The way every side looks, one of each opposite pair. */
const HALF = {
  4: [[1, 1, 1], [-1, -1, 1], [-1, 1, -1], [1, -1, -1]],
  6: [[0, 0, 1], [0, 1, 0], [1, 0, 0]],
  8: [[1, 1, 1], [-1, 1, 1], [1, -1, 1], [-1, -1, 1]],
  10: [0, 1, 2, 3, 4].map((i) => [Math.cos(i * 0.4 * Math.PI), Math.sin(i * 0.4 * Math.PI), 0.86]),
  12: [[0, 1, PHI], [0, -1, PHI], [1, PHI, 0], [-1, PHI, 0], [PHI, 0, 1], [-PHI, 0, 1]],
  20: [[1, 1, 1], [-1, 1, 1], [1, -1, 1], [-1, -1, 1], [0, 1 / PHI, PHI], [0, -1 / PHI, PHI], [1 / PHI, PHI, 0], [-1 / PHI, PHI, 0], [PHI, 0, 1 / PHI], [-PHI, 0, 1 / PHI]],
};
/** Which numbers share a pair, so that high and low ones are mixed. */
const LOW = { 4: [1, 2, 3, 4], 6: [6, 5, 4], 8: [8, 2, 4, 6], 10: [10, 2, 8, 4, 6], 12: [12, 2, 9, 5, 7, 3], 20: [20, 2, 8, 14, 6, 16, 11, 4, 18, 9] };

function build(sides) {
  const normals = HALF[sides].map(unit);
  const values = [...LOW[sides]];
  if (sides !== 4) { normals.push(...normals.map((n) => times(n, -1))); values.push(...LOW[sides].map((v) => sides + 1 - v)); }
  // Corners: where three sides meet and nothing sticks out.
  const corners = [];
  for (let i = 0; i < normals.length; i += 1) for (let j = i + 1; j < normals.length; j += 1) for (let k = j + 1; k < normals.length; k += 1) {
    const [a, b, c] = [normals[i], normals[j], normals[k]];
    const d = dot(a, cross(b, c));
    if (Math.abs(d) < 1e-6) continue;
    const p = times(add(add(cross(b, c), cross(c, a)), cross(a, b)), 1 / d);
    if (normals.every((n) => dot(n, p) < 1 + 1e-6) && !corners.some((q) => Math.hypot(...add(p, times(q, -1))) < 1e-5)) corners.push(p);
  }
  const far = Math.max(...corners.map((p) => Math.hypot(...p)));
  return normals.map((n, i) => {
    const mine = corners.filter((p) => Math.abs(dot(n, p) - 1) < 1e-6);
    const middle = times(mine.reduce(add), 1 / mine.length);
    // The numbers stand up towards a corner; on a d6 towards an edge; on a d10 towards the tip.
    const tip = sides === 10 ? mine.reduce((a, b) => (Math.abs(b[2]) > Math.abs(a[2]) ? b : a)) : mine[0];
    const up = unit(add(sides === 6 ? times(add(mine[0], mine.find((p) => Math.abs(Math.hypot(...add(p, times(mine[0], -1))) - 2) < 1e-6)), 0.5) : tip, times(middle, -1)));
    const right = cross(up, n);
    const around = (p) => { const d = add(p, times(middle, -1)); return Math.atan2(dot(d, up), dot(d, right)); };
    mine.sort((a, b) => around(a) - around(b));
    const room = Math.min(...mine.map((p, k) => { const e = times(add(p, mine[(k + 1) % mine.length]), 0.5); return Math.hypot(...add(e, times(middle, -1))); }));
    return { value: values[i], normal: n, up, right, middle: times(middle, 1 / far), corners: mine.map((p) => times(p, 1 / far)), room: room / far };
  });
}
const built = {};
/** The sides of a die: { value, normal, up, right, middle, corners, room }. Its corners reach 1 from the middle. */
export const shape = (sides) => { built[sides] ??= build(sides); return built[sides]; };
/** A die with this many sides exists; the others borrow the body of the next bigger one. */
export const bodyOf = (sides) => [4, 6, 8, 10, 12, 20].find((n) => n >= sides) || 20;

/** The turn that brings a side to the front, its number upright, leaning back a little so that it looks solid. */
export function facing(side) {
  return after(turn([1, 0.35, 0], 0.2), [side.right, side.up, side.normal]);
}
export const turned = after;

// Body and number of each kind.
const LOOK = { 4: ['#2FA893', '#FFF6D6'], 6: ['#F3E3B8', '#A3301C'], 8: ['#7C62D6', '#FFE9A0'], 10: ['#D9492F', '#FFF1C9'], 12: ['#3E86D8', '#FFF6D6'], 20: ['#F26B21', '#FFF6D6'] };
const LIGHT = unit([-0.45, 0.75, 0.75]);
const parts = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const lit = (hex, k) => `rgb(${parts(hex).map((v) => Math.round(k < 1 ? v * k : v + (255 - v) * (k - 1))).join()})`;

/**
 * Draws a die around x, y. label(value): what stands on a side, its number if left out.
 * win: 0 to 1, how golden the side in front glows.
 */
export function drawDie(g, sides, x, y, size, way, { label = String, win = 0 } = {}) {
  const [body, ink] = LOOK[sides];
  const seen = shape(sides).map((s) => ({ ...s, to: apply(way, s.normal) })).filter((s) => s.to[2] > 0.01).sort((a, b) => a.to[2] - b.to[2]);
  const spot = (p) => { const [a, b] = apply(way, p); return [x + a * size, y - b * size]; };
  const trace = (s) => { g.beginPath(); s.corners.forEach((c, i) => (i ? g.lineTo(...spot(c)) : g.moveTo(...spot(c)))); g.closePath(); };
  g.lineJoin = 'round';
  g.strokeStyle = INK;
  g.lineWidth = size * 0.17;
  for (const s of seen) { trace(s); g.stroke(); }
  for (const s of seen) {
    const bright = 0.62 + 0.62 * Math.max(0, dot(s.to, LIGHT));
    trace(s);
    g.fillStyle = win && s === seen[seen.length - 1] ? '#FFD45E' : lit(body, bright);
    g.fill();
    g.lineWidth = size * 0.045;
    g.stroke();
    const text = label(s.value);
    if (!text || s.to[2] < 0.12) continue;
    const [right, up, at] = [apply(way, s.right), apply(way, s.up), spot(s.middle)];
    g.save();
    g.transform(right[0], -right[1], -up[0], up[1], ...at);
    const tall = s.room * size * (text.length > 2 ? 0.72 : text.length > 1 ? 1.02 : 1.24) * (sides === 4 ? 0.95 : 1);
    g.font = `800 ${tall}px Inter, system-ui, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = win && s === seen[seen.length - 1] ? '#7A2A08' : ink;
    g.fillText(text, 0, tall * 0.06);
    if (sides > 8 && (text === '6' || text === '9')) g.fillRect(-tall * 0.27, tall * 0.44, tall * 0.54, tall * 0.09);
    g.restore();
  }
}
