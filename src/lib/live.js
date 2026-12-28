// A tournament somebody else runs, as players and the TV see it.
import { useCallback, useEffect, useRef, useState } from 'react';
import { feedback, onPhone } from '@/lib/device';
import { getSettings } from '@/lib/settings';
import { call } from '~/lib/api';
import { timeLeft } from '~/lib/engine';
import { useEvery } from '~/lib/store';

const seen = new Map();
const EMPTY = { version: 0, mark: 0, state: null };
const withMatch = (state, match) => {
  const last = state.played[state.played.length - 1];
  if (!last?.matches.some((m) => m.id === match.id)) return state;
  return { ...state, played: [...state.played.slice(0, -1), { ...last, matches: last.matches.map((m) => (m.id === match.id ? match : m)) }] };
};

/** { state, gone, offline, look, put }. mine: only news about this player's match, as long as nothing big happens. */
export function useLive(code, { mine = null, ms = 8000 } = {}) {
  const [live, setLive] = useState(() => seen.get(code) || EMPTY);
  const turn = useRef(0);
  const keep = useCallback((next) => { seen.set(code, next); setLive(next); }, [code]);
  const look = useCallback(async () => {
    const me = turn.current;
    const had = seen.get(code) || EMPTY;
    try {
      const news = await call('tour_get', { p_code: code, p_version: had.version, p_mark: had.mark, p_mine: had.state ? mine : null });
      if (me !== turn.current) return;   // something was reported while asking: this is old
      const old = seen.get(code) || EMPTY;
      if (news.gone) keep({ ...EMPTY, gone: true });
      else if (news.state) keep({ version: news.version, mark: news.mark, state: news.state });
      else if (news.match) keep({ ...old, offline: false, state: withMatch(old.state, news.match) });
      else if (old.offline) keep({ ...old, offline: false });
    } catch (e) {
      if (!e.offline) console.error(e);
      keep({ ...(seen.get(code) || EMPTY), offline: true });
    }
  }, [code, mine, keep]);
  useEvery(ms, look, [look, ms]);
  const put = useCallback((match) => { turn.current += 1; const old = seen.get(code); if (match && old?.state) keep({ ...old, offline: false, state: withMatch(old.state, match) }); }, [code, keep]);
  return { ...live, look, put };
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
