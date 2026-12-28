// Talks to server/tournaments.sql. Phones ask for news every few seconds instead of
// keeping a line open, so there is no limit to how many can follow a tournament.
import { cloudConfig } from '@/lib/cloudConfig';
import { useClock } from '~/lib/engine';

let ahead = Number(localStorage.getItem('ouphe_clock')) || 0;   // the server's clock compared to this phone's
export const serverNow = () => Date.now() + ahead;
useClock(serverNow);

/** Calls one of the functions. Throws { offline } without a connection, or an error with the server's word for it. */
export async function call(name, args) {
  const before = Date.now();
  let answer;
  try {
    answer = await fetch(`${cloudConfig.url}/rest/v1/rpc/${name}`, {
      method: 'POST',
      headers: { apikey: cloudConfig.key, 'content-type': 'application/json' },
      body: JSON.stringify(args),
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw Object.assign(new Error('offline'), { offline: true });
  }
  const data = await answer.json().catch(() => null);
  if (!answer.ok) throw Object.assign(new Error(data?.message || 'error'), { offline: answer.status >= 500 || answer.status === 429 });
  if (data?.now) {
    const off = data.now - (before + Date.now()) / 2;
    if (Math.abs(off - ahead) > 400) { ahead = Math.round(off); localStorage.setItem('ouphe_clock', ahead); }
  }
  return data;
}

/** A long random secret: whoever has it is the organizer, or that player. */
export const newKey = () => [...crypto.getRandomValues(new Uint8Array(30))].map((n) => (n % 36).toString(36)).join('') + Date.now().toString(36);

/** Where players go. Everything after # stays in the browser and never reaches the web server. */
export const SITE = 'https://diegojimeneztamame.github.io/mtg-tournament-app/';
export const playerLink = (code) => `${SITE}#/${code}`;
export const ownerLink = (code, key) => `${SITE}#/own/${code}/${key}`;
export const screenLink = (code) => `${SITE}#/screen/${code}`;
/** What a QR code or a typed text means: { code } or { code, key }. */
export function readLink(text) {
  const own = /#\/own\/([A-Za-z2-9]{6})\/([a-z0-9]{32,100})/.exec(text);
  if (own) return { code: own[1].toUpperCase(), key: own[2] };
  const code = /(?:#\/|^)(?:screen\/)?([A-Za-z2-9]{6})$/.exec(text.trim());
  return code ? { code: code[1].toUpperCase() } : null;
}
