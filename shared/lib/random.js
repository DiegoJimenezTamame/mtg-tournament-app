/** Whole number from 1 to `sides`, every one equally likely. */
export function roll(sides) {
  const limit = Math.floor(2 ** 32 / sides) * sides;
  const box = new Uint32Array(1);
  do crypto.getRandomValues(box); while (box[0] >= limit);
  return (box[0] % sides) + 1;
}

export const flip = () => (roll(2) === 1 ? 'Heads' : 'Tails');

export function shuffle(list) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = roll(i + 1) - 1;
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Everyone rolls a d20; ties roll again until one is highest. Returns { rolls: [[...], ...], winner }. */
export function highRoll(count) {
  let playing = Array.from({ length: count }, (_, i) => i);
  const rolls = playing.map(() => []);
  while (playing.length > 1) {
    const now = playing.map(() => roll(20));
    playing.forEach((p, i) => rolls[p].push(now[i]));
    const best = Math.max(...now);
    playing = playing.filter((_, i) => now[i] === best);
  }
  return { rolls, winner: playing[0] };
}
