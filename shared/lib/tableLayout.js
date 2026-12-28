import { t } from '@/lib/i18n';
// Where everyone sits around the phone. Seats are listed clockwise, starting with
// the one nearest to you, so the turn passes the way it does at a real table.
// `turn` is how far the seat is rotated to face its player.
const cell = (col, row, turn, colSpan = 1, rowSpan = 1) => ({ col, row, turn, colSpan, rowSpan });
const range = (n) => Array.from({ length: n }, (_, i) => i);

function sides(n) {
  if (n === 2) return { cols: 2, rows: 1, seats: [cell(1, 1, 90), cell(2, 1, -90)] };
  const rows = Math.ceil(n / 2);
  const pairs = Math.floor(n / 2);
  const seats = [
    ...range(pairs).map((i) => cell(1, pairs - i, 90)),
    ...range(pairs).map((i) => cell(2, i + 1, -90)),
  ];
  if (n % 2) seats.unshift(cell(1, rows, 0, 2));
  return { cols: 2, rows, seats };
}

function ends(n) {
  const near = Math.ceil(n / 2);
  const far = Math.floor(n / 2);
  const cols = near === far ? near : near * far;
  return {
    cols, rows: 2,
    seats: [
      ...range(near).map((i) => cell(cols - ((i + 1) * cols) / near + 1, 2, 0, cols / near)),
      ...range(far).map((i) => cell((i * cols) / far + 1, 1, 180, cols / far)),
    ],
  };
}

function heads(n) {
  const pairs = (n - 2) / 2;
  const rows = pairs + 2;
  return {
    cols: 2, rows,
    seats: [
      cell(1, rows, 0, 2),
      ...range(pairs).map((i) => cell(1, rows - 1 - i, 90)),
      cell(1, 1, 180, 2),
      ...range(pairs).map((i) => cell(2, i + 2, -90)),
    ],
  };
}

function oneWay(n) {
  if (n <= 2) return { cols: 1, rows: n, seats: range(n).map((i) => cell(1, n - i, 0)) };
  const { cols, rows, seats } = sides(n);
  return { cols, rows, seats: seats.map((s) => ({ ...s, turn: 0 })) };
}

/** The layouts that make sense for `n` seats, best one first. */
export function layoutsFor(n, teams = false) {
  if (n === 1) return [{ id: 'oneway', label: t('You'), ...oneWay(1) }];
  const list = [{ id: 'sides', label: t('Along the sides'), ...sides(n) }];
  if (n <= 6) list.push({ id: 'ends', label: t('At both ends'), ...ends(n) });
  if (n >= 4 && n % 2 === 0 && !teams) list.push({ id: 'heads', label: t('All around'), ...heads(n) });
  list.push({ id: 'oneway', label: t('All facing you'), ...oneWay(n) });
  if (n === 2) list.unshift(list.splice(1, 1)[0]);
  return list;
}

export const layoutOf = (n, id, teams) => layoutsFor(n, teams).find((l) => l.id === id) || layoutsFor(n, teams)[0];
