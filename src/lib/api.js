// Talks to server/tournaments.sql. Phones ask for news every few seconds instead of
// keeping a line open, so there is no limit to how many can follow a tournament.
import { cloudConfig } from '@/lib/cloudConfig';
import { useClock } from '~/lib/engine';

let ahead = Number(localStorage.getItem('ouphe_clock')) || 0;   // the server's clock compared to this phone's
export const serverNow = () => Date.now() + ahead;
useClock(serverNow);

/** A league or tournament from a file: lib/files.js. */
export const isCopy = (code) => /^FILE-/.test(code || '');
/** The example league: lib/demo.js. */
export const isDemo = (code) => /^DEMO/.test(code || '');

/** Calls one of the functions. Throws { offline } without a connection, or an error with the server's word for it. */
export async function call(name, args) {
  if (isDemo(args?.p_code)) return (await import('~/lib/demo')).answer(name, args);
  if (/^FILE-/.test(args?.p_code || '')) return (await import('~/lib/files')).answer(name, args);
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
// The repository is about to be called Ouphe-Tournaments, and its page moves with it. The page knows where it is;
// the app looks which of the two addresses answers and remembers it.
const PAGES = 'https://diegojimeneztamame.github.io/';
const OLD = `${PAGES}mtg-tournament-app/`;
const NEW = `${PAGES}Ouphe-Tournaments/`;
let site = OLD;
if (location.href.startsWith(PAGES)) site = location.origin + location.pathname.replace(/[^/]*$/, '');
else {
  try { if (localStorage.getItem('ouphe_site') === NEW) site = NEW; } catch { /* asked again below */ }
  if (site === OLD && !location.port) fetch(`${NEW}index.html`, { cache: 'no-store' }).then((r) => { if (r.ok) { site = NEW; localStorage.setItem('ouphe_site', NEW); } }).catch(() => {});
}
export const playerLink = (code) => `${site}#/${code}`;
export const ownerLink = (code, key) => `${site}#/own/${code}/${key}`;
export const leagueLink = (code) => `${site}#/l/${code}`;
/** For people who don't have the app yet: public/invite. */
export const inviteLink = () => `${site}invite/`;
/** Short enough for the remote of a TV. */
export const tvAddress = () => `${site.replace('https://', '')}tv`;
export const screenLink = (code) => `${site}#/screen/${code}`;
/** What a QR code or a typed text means: { code } or { code, key }. */
export function readLink(text) {
  const own = /#\/own\/([A-Za-z2-9]{6})\/([a-z0-9]{32,100})/.exec(text);
  if (own) return { code: own[1].toUpperCase(), key: own[2] };
  const code = /(?:#\/|^)(?:(?:screen|l)\/)?([A-Za-z2-9]{6})$/.exec(text.trim());
  return code ? { code: code[1].toUpperCase() } : null;
}
