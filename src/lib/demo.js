// The example league: a whole year of weekly events, played here in the browser by the app's own rules. It never
// touches the server. api.js asks this file for every code that starts with DEMO; real codes have no letter O.
import { addRound, finish, isBye, nextStep, now, setResult, useDice } from './engine.js';
import { listFor } from './demoDecks.js';
import { idOf, makeLeague, takeIn } from './league.js';

export const DEMO = 'DEMO24';
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const WEEKS = 52;
const NAME = 'Monday Night Modern · Example';
const art = (id, at) => `https://cards.scryfall.io/art_crop/front/${id[0]}/${id[1]}/${id}.jpg?${at}`;
export const codeOf = (week) => `DEMO${LETTERS[Math.floor(week / LETTERS.length)]}${LETTERS[week % LETTERS.length]}`;
// Invented people: name, how well they play, the deck they start with, the one they change to and in which week, picture.
const PEOPLE = [
  ['Ana B.', 0.66, 'Izzet Murktide', 'Azorius Control', 30, art('20c4aae1-7665-4df7-bd51-a1d95bf8a17d', 1783926875)],
  ['Bruno S.', 0.6, 'Burn', 'Jund Midrange', 40, art('3c0f5411-1940-410f-96ce-6f92513f753a', 1783930165)],
  ['Carla M.', 0.63, 'Golgari Yawgmoth', 'Golgari Yawgmoth', 0, art('ed2ca825-b029-495f-83fc-54366229d417', 1783908083)],
  ['Emil K.', 0.58, 'Hammer Time', 'Hammer Time', 0, art('4d3473d0-b46f-41f5-ac1e-ba217f7747d4', 1783930209)],
  ['Farid N.', 0.52, 'Mono-Green Tron', 'Mono-Green Tron', 0, art('4b0c6662-4dde-40a2-97e0-0318478c0367', 1783930222)],
  ['Greta L.', 0.55, 'Merfolk', 'Merfolk', 0, art('6b48dc56-667c-4fde-8175-952463e233cc', 1783913884)],
  ['Hugo P.', 0.47, 'Elves', 'Elves', 0, art('006ff5a3-355b-4a7d-b402-bb3c8d32a585', 1785497593)],
  ['Ines R.', 0.57, 'Azorius Control', 'Azorius Control', 0, art('5d10b752-d9cb-419d-a5c4-d4ee1acb655e', 1783934963)],
  ['Jonas W.', 0.49, 'Jund Midrange', 'Izzet Murktide', 20, art('a9738cda-adb1-47fb-9f4c-ecd930228c4d', 1791803835)],
  ['Kira T.', 0.61, 'Jund Midrange', 'Jund Midrange', 0, art('efbb7256-9337-4183-8bda-a419f3f2c501', 1783907977)],
  ['Leo V.', 0.44, 'Burn', 'Burn', 0, art('d6bfa227-4309-40ed-952c-279595eab17e', 1783920066)],
  ['Mina O.', 0.5, 'Golgari Yawgmoth', 'Elves', 26, art('39704000-65d3-4d39-849e-a3b617376bbc', 1783915632)],
  ['Nils H.', 0.42, 'Mono-Green Tron', 'Burn', 33, art('beda7acd-e970-4222-9577-5133765d6052', 1783923239)],
  ['Olga D.', 0.54, 'Izzet Murktide', 'Izzet Murktide', 0, art('22b36ad5-bf4d-436a-9c3c-fa4acd0052fe', 1783907976)],
  ['Pau C.', 0.46, 'Hammer Time', 'Merfolk', 18, art('f3537373-ef54-4578-9d05-6216420ee349', 1783926893)],
  ['Rosa F.', 0.48, 'Elves', 'Jund Midrange', 36, art('bb6a56ec-4b16-46d4-a1fc-4688e7a89574', 1783908609)],
];
const host = { name: 'The Guildhall', face: art('085107a2-c1ec-473c-81d8-23e5a7197776', 1783933099) };
const evening = (week) => new Date(2026, 0, 5 + 7 * week, 19, 0).getTime();   // Mondays, 5 January to 28 December
const deckOf = (person, week) => (week >= person[4] ? person[3] : person[2]);
const variantOf = (i, week) => (Math.floor(week / 13) + i) % 4;

function season() {
  let seed = 2026;
  const dice = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  const events = [];
  let league = makeLeague({ name: NAME, host, format: 'Modern', finalists: 8, period: 'year', from: new Date(2026, 0, 1).getTime(), to: new Date(2027, 0, 1).getTime() - 1, points: { first: 3, second: 2, semi: 1 } }, 'demoleague2026ab', evening(0));
  const tag = { lid: league.lid, name: NAME, code: DEMO, private: false };
  useDice(dice);
  try {
    for (let week = 0; week < WEEKS; week += 1) {
      const final = week === WEEKS - 1;
      const at = evening(week);
      const here = PEOPLE.map((p, i) => [p, i]).filter(() => final || dice() > 0.1);
      let t = {
        eid: `demo-${week}`, plan: `plan-${week}`, league: tag, host, name: final ? 'Final · Swiss and Top 4' : `Monday Night Modern #${week + 1}`, made: at, when: at, kind: 'constructed', format: 'Modern',
        structure: final ? 'cut' : 'swiss', cut: final ? 4 : 0, rounds: 4, bestOf: 3, minutes: 50, points: { win: 5, draw: 1 }, final, needList: true, status: 'playing', played: [],
        players: here.map(([p, i]) => ({ id: `p${i}`, name: p[0], deck: deckOf(p, week), in: 0, out: null })),
      };
      for (let step = nextStep(t); step !== 'end'; step = nextStep(t)) {
        t = addRound(t, step);
        for (const m of now(t).matches) {
          if (isBye(m)) continue;
          const [a, b] = m.p.map((id) => PEOPLE[id.slice(1)][1]);
          const chance = a / (a + b) + (a - b) * 0.7;
          const g = [0, 0];
          const most = step === 'cut' || dice() > 0.05 ? 3 : 2;   // now and then the clock wins: 1-1
          for (let k = 0; k < most && Math.max(...g) < 2; k += 1) g[most === 2 ? k : dice() < chance ? 0 : 1] += 1;
          t = setResult(t, m.id, { g, d: 0, at });
        }
      }
      t = { ...finish(t), faces: Object.fromEntries(here.map(([p, i]) => [`p${i}`, p[5]])), lists: here.map(([, i]) => `p${i}`), phones: [] };
      events.push(t);
      league = takeIn(league, { ...t, agreed: Object.fromEntries(t.players.map((p) => [p.id, { yes: true, by: 'player', at }])) }, codeOf(week), at);
    }
  } finally { useDice(Math.random); }
  // The decklists as the league keeps them: a list that was played before is only a hint to it.
  const players = league.players.map(({ paid, ...p }) => {
    const i = PEOPLE.findIndex((x) => idOf(x[0]) === p.id);
    const lists = {};
    const had = new Map();
    events.forEach((t, week) => {
      if (!t.players.some((x) => x.id === `p${i}`)) return;
      const deck = deckOf(PEOPLE[i], week);
      const key = `${deck} ${variantOf(i, week)}`;
      lists[t.eid] = had.get(key) || listFor(deck, variantOf(i, week));
      if (!had.has(key)) had.set(key, t.eid);
    });
    return { ...p, lists };
  });
  const plan = events.map((t, week) => ({ id: `plan-${week}`, at: evening(week), stamp: 1 }));
  return { league: { ...league, players, plan, status: 'league-end' }, events };
}

let made = null;
/** Answers like the server, for everybody who only looks. */
export function answer(name, { p_code: code, p_version: version }) {
  made ||= season();
  if (name !== 'tour_get') return { problem: 'over' };
  const state = code === DEMO ? made.league : made.events.find((_, week) => codeOf(week) === code);
  if (!state) return { gone: true };
  return version === 1 ? { version: 1, mark: 1 } : { version: 1, mark: 1, state };
}
