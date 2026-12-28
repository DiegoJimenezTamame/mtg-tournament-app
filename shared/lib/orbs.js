// The orbs around the Ouphe: one for each color of his palette. Our own drawings, 50 by 50.
const INK = '#101735';
const STONES = {
  W: ['#F6E7B4', '<circle r="7.5" fill="#E8A51E"/><path d="M0 -15V-11M0 15V11M-15 0H-11M15 0H11M-10.6 -10.600L-8 -8M10.6 -10.600L8 -8M-10.6 10.600L-8 8M10.6 10.600L8 8" stroke="#E8A51E" stroke-width="4" stroke-linecap="round"/>'],
  U: ['#5FB0EA', '<path d="M0 -15C6 -6 10 -1 10 5A10 10 0 0 1 -10 5C-10 -1 -6 -6 0 -15Z" fill="#12467F"/><path d="M-5 5A5 5 0 0 0 -1 10" stroke="#BFE4FF" stroke-width="3" fill="none" stroke-linecap="round"/>'],
  B: ['#8D819C', '<path d="M-11 -3A11 11 0 0 1 11 -3C11 2 9 4 6 6V12H-6V6C-9 4 -11 2 -11 -3Z" fill="#1D1728"/><circle cx="-4.5" cy="-2" r="3" fill="#CFC5DC"/><circle cx="4.5" cy="-2" r="3" fill="#CFC5DC"/><path d="M0 7V11" stroke="#CFC5DC" stroke-width="2.5"/>'],
  R: ['#F0674A', '<path d="M1 -15C3 -7 11 -4 10 4A10 10 0 0 1 -10 5C-10 0 -7 -3 -6 -7C-4 -5 -3 -4 -2 -2C1 -6 1 -10 1 -15Z" fill="#8C1711"/><path d="M0 12A4.5 4.5 0 0 1 -4 7C-4 4 -1 3 0 0C2 3 4 4 4 7A4.5 4.5 0 0 1 0 12Z" fill="#FFC23D"/>'],
  G: ['#8ED08F', '<path d="M-2.5 2L-3 9C-4 11 -7 12 -10 13C-5 14 -3 13 0 12C3 13 5 14 10 13C7 12 4 11 3 9L2.5 2Z" fill="#0F4A22"/><path d="M0 -15.500C4 -16 7 -13.5 7.5 -11C11 -11 13.5 -8 13 -5C15.5 -2.5 14 2.5 10 3.500C8 6 4 6 2.5 4.500C1 5.5 -1 5.5 -2.5 4.500C-4 6 -8 6 -10 3.500C-14 2.5 -15.5 -2.5 -13 -5C-13.5 -8 -11 -11 -7.5 -11C-7 -13.5 -4 -16 0 -15.500Z" fill="#0F4A22"/><path d="M-8 -5C-7 -8 -4 -10 -1 -10" stroke="#5BB266" stroke-width="2.8" stroke-linecap="round" fill="none"/>'],
  C: ['#C4C6D2', '<path d="M0 -14L9 0L0 14L-9 0Z" fill="#7C6F98"/><path d="M0 -14L9 0H-9Z" fill="#E9E1F7"/>'],
};
const stone = ([color, sign]) => `<svg viewBox="-25 -25 50 50" width="100%" height="100%"><circle r="21" fill="${color}" stroke="${INK}" stroke-width="7"/><path d="M-13 -9A16 16 0 0 1 -5 -15" stroke="#fff" stroke-width="3.5" stroke-linecap="round" fill="none" opacity=".75"/>${sign}</svg>`;

/** The drawings for a palette. One without a color identity gets two plain orbs in its main color. */
export function orbsOf({ colors, arms }) {
  if (colors) return [...colors].map((c) => stone(STONES[c]));
  const plain = stone([arms[0], '<circle r="8" fill="#fff" opacity=".28"/>']);
  return [plain, plain];
}

/**
 * The way of one orb around him, as steps for element.animate. Sizes are parts of his width.
 * front: the half in front of him or the one behind; each half has its own orb, and one is always hidden.
 */
export function orbit(index, count, width, front) {
  const steps = 48;
  return Array.from({ length: steps + 1 }, (_, i) => {
    const turn = (i / steps + index / count) * Math.PI * 2;
    const angle = turn + 0.45 * Math.cos(turn);   // faster behind him, so that he hides them only briefly
    const near = Math.sin(angle);
    const x = (0.5 + 0.49 * Math.cos(angle)) * width;
    const y = (0.48 + 0.13 * near - 0.03 * Math.cos(angle)) * width;
    return { transform: `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) translate(-50%, -50%) scale(${(1 + 0.2 * near).toFixed(3)})`, opacity: near >= 0 === front ? 1 : 0 };
  });
}
