// The Ouphe reacts to what happens in the app. Any part of the app can call
// ouphe('hop'); whoever is on screen (src/components/mtg/Ouphe.jsx) does it.
import { getSettings } from '@/lib/settings';

/** How long each move takes, in ms. They are drawn in src/index.css. */
export const MOVES = { blink: 220, look: 1300, twitch: 520, pop: 620, hop: 620, cash: 1700, shake: 700 };

export const ouphe = (move) => window.dispatchEvent(new CustomEvent('ouphe:move', { detail: move }));
export const still = () => !getSettings().mascot || window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Poking him this often without a pause makes him lose his temper, for RAGE ms. */
export const PATIENCE = 30;
export const PAUSE = 1500;
export const RAGE = 4600;

/** A growl that swells into a roar, made here like the other sounds. */
export function rageSound() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const now = ctx.currentTime + 0.05;
    const volume = ctx.createGain();
    const throat = ctx.createBiquadFilter();
    throat.type = 'lowpass';
    throat.Q.value = 6;
    throat.frequency.setValueAtTime(260, now);
    throat.frequency.linearRampToValueAtTime(420, now + 2.1);
    throat.frequency.linearRampToValueAtTime(1500, now + 2.35);
    throat.frequency.linearRampToValueAtTime(300, now + 3.6);
    volume.gain.setValueAtTime(0.0001, now);
    volume.gain.linearRampToValueAtTime(0.12, now + 1.2);
    volume.gain.linearRampToValueAtTime(0.18, now + 2.1);
    volume.gain.linearRampToValueAtTime(0.5, now + 2.3);
    volume.gain.linearRampToValueAtTime(0.0001, now + 3.7);
    const rattle = ctx.createGain();
    const shake = ctx.createOscillator();
    const depth = ctx.createGain();
    rattle.gain.value = 0.6;
    shake.frequency.value = 27;
    depth.gain.value = 0.4;
    shake.connect(depth).connect(rattle.gain);
    for (const detune of [-18, 0, 23]) {
      const voice = ctx.createOscillator();
      voice.type = 'sawtooth';
      voice.detune.value = detune;
      voice.frequency.setValueAtTime(62, now);
      voice.frequency.linearRampToValueAtTime(84, now + 2.1);
      voice.frequency.linearRampToValueAtTime(190, now + 2.35);
      voice.frequency.exponentialRampToValueAtTime(55, now + 3.7);
      voice.connect(throat);
      voice.start(now);
      voice.stop(now + 3.8);
    }
    throat.connect(rattle).connect(volume).connect(ctx.destination);
    shake.start(now);
    shake.stop(now + 3.8);
    setTimeout(() => ctx.close(), 4500);
  } catch { /* no sound is fine */ }
}
