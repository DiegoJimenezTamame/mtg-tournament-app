// A tournament somebody else runs, as players and the TV see it.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { feedback, onPhone } from '@/lib/device';
import { getSettings } from '@/lib/settings';
import { call } from '~/lib/api';
import { timeLeft } from '~/lib/engine';
import { unfold } from '~/lib/league';
import { allPlays, followOf, useEvery } from '~/lib/store';

const seen = new Map();
const EMPTY = { version: 0, mark: 0, state: null };
const withMatch = (state, match) => {
  const last = state.played[state.played.length - 1];
  if (!last?.matches.some((m) => m.id === match.id)) return state;
  return { ...state, played: [...state.played.slice(0, -1), { ...last, matches: last.matches.map((m) => (m.id === match.id ? match : m)) }] };
};

const listeners = new Set();
const subscribe = (f) => { listeners.add(f); return () => listeners.delete(f); };
const hearers = new Set();
/** f(code, { state, gone, offline }) whenever something new is known about a tournament. */
export const onLive = (f) => { hearers.add(f); };
export const seenOf = (code) => seen.get(code);
const turns = new Map();
const looked = new Map();
const turnOf = (code) => turns.get(code) || 0;
function keep(code, next) {
  const fresh = next.state !== seen.get(code)?.state;
  seen.set(code, next);
  listeners.forEach((f) => f());
  if (fresh) hearers.forEach((f) => f(code, next));
}
/** The league of a code opens a little further for somebody who plays in one of its events. */
const passFor = (code) => { const lid = seen.get(code)?.state?.lid || followOf(code)?.lid; return (lid && allPlays().filter((p) => p.player && p.league === lid).sort((a, b) => (b.at || 0) - (a.at || 0))[0]?.token) || null; };
/** Asks for news. mine: only about this player's match, as long as nothing big happens. every: not again within these ms. */
export async function look(code, mine = null, every = 0) {
  if (Date.now() - (looked.get(code) || 0) < every) return;
  looked.set(code, Date.now());
  const me = turnOf(code);
  const pass = passFor(code);
  const old = seen.get(code) || EMPTY;
  const had = (old.pass || null) === pass ? old : { ...old, version: 0 };
  try {
    const news = await call('tour_get', { p_code: code, p_version: had.version, p_mark: had.mark, p_mine: had.state ? mine : null, ...(pass && { p_key: pass }) });
    if (me !== turnOf(code)) return;   // something was reported while asking: this is old
    const last = seen.get(code) || EMPTY;
    if (news.gone) keep(code, { ...EMPTY, gone: true });
    else if (news.state) { keep(code, { version: news.version, mark: news.mark, state: unfold(news.state), pass }); if (passFor(code) !== pass) look(code, mine); }
    else if (news.match) keep(code, { ...last, offline: false, state: withMatch(last.state, news.match) });
    else if (last.offline) keep(code, { ...last, offline: false });
  } catch (e) {
    if (!e.offline) console.error(e);
    keep(code, { ...(seen.get(code) || EMPTY), offline: true });
  }
}
/** { state, gone, offline, look, put }. mine: see look. */
export function useLive(code, { mine = null, ms = 8000 } = {}) {
  const live = useSyncExternalStore(subscribe, () => seen.get(code) || EMPTY);
  const again = useCallback(() => look(code, mine), [code, mine]);
  useEvery(ms, again, [again, ms]);
  const put = useCallback((match) => { turns.set(code, turnOf(code) + 1); const old = seen.get(code); if (match && old?.state) keep(code, { ...old, offline: false, state: withMatch(old.state, match) }); }, [code]);
  return { ...live, look: again, put };
}

/** Draws again every second while the clock runs. Seconds left, or null. */
export function useClockOf(round) {
  const [, tick] = useState(0);
  const running = Boolean(round?.start && round.left == null && round.minutes);
  useEffect(() => {
    if (!running) return undefined;
    const timer = setInterval(() => tick((n) => n + 1), 500);
    return () => clearInterval(timer);
  }, [running]);
  return timeLeft(round);
}

/** A buzz and a sound: the time is up, or the next round is here. */
export function signal(long) {
  const { sound, vibrate } = getSettings();
  if (onPhone) {
    for (const ms of long ? [0, 350, 700] : [0]) setTimeout(() => feedback({ sound: false, vibrate }), ms);
  } else if (vibrate) navigator.vibrate?.(long ? [300, 150, 300, 150, 500] : 200);
  if (!sound) return;
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    (long ? [660, 660, 880] : [660, 880]).forEach((pitch, i) => {
      const at = ctx.currentTime + 0.05 + i * 0.28;
      const tone = ctx.createOscillator();
      const volume = ctx.createGain();
      tone.type = 'triangle';
      tone.frequency.value = pitch;
      volume.gain.setValueAtTime(0.0001, at);
      volume.gain.linearRampToValueAtTime(0.35, at + 0.02);
      volume.gain.exponentialRampToValueAtTime(0.0001, at + 0.26);
      tone.connect(volume).connect(ctx.destination);
      tone.start(at);
      tone.stop(at + 0.28);
    });
    setTimeout(() => ctx.close(), 1500);
  } catch { /* a missing sound is fine */ }
}
/** Signals once when the clock passes zero with the page open. */
export function useTimeUp(left) {
  const before = useRef(left);
  useEffect(() => {
    if (before.current > 0 && left != null && left <= 0 && left > -5) signal(true);
    before.current = left;
  }, [left]);
}
