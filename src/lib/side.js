// The two sides of the app: playing and organizing. It opens with the one used last.
import { useSyncExternalStore } from 'react';
import { allMine, allPlays } from '~/lib/store';

const KEY = 'ouphe_side';
const listeners = new Set();
const subscribe = (f) => { listeners.add(f); return () => listeners.delete(f); };
let side = localStorage.getItem(KEY);
/** 'play', 'organize', or null for somebody new. */
const sideNow = () => side || (allMine().length ? 'organize' : allPlays().length ? 'play' : null);
export const useSide = () => useSyncExternalStore(subscribe, sideNow);
export function setSide(next) {
  side = next;
  localStorage.setItem(KEY, next);
  listeners.forEach((f) => f());
}
