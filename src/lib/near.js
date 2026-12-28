// Shops and events around a place, from Wizards' Store & Event Locator. Wizards has no official
// door for other apps: these are the addresses its own page uses, so every answer is read with care
// and the locator itself is always one tap away. A browser may not be allowed in; the app is.
// Postcodes become places through OpenStreetMap's Nominatim, only when the person asks.
import { CapacitorHttp } from '@capacitor/core';
import { onPhone } from '@/lib/device';
import { language, locale } from '@/lib/i18n';
import { getSettings, saveSettings } from '@/lib/settings';

const WIZARDS = 'https://api.tabletop.wizards.com';
const PLACES = 'https://nominatim.openstreetmap.org';
const KEPT = 'ouphe_near';
const HOURS = 3 * 60 * 60 * 1000;
export const DAYS = 21;
const MOST = 160000;   // metres: the locator goes no further

async function ask(url, body) {
  const headers = { Accept: 'application/json', ...(body && { 'Content-Type': 'application/json' }) };
  if (!onPhone) {
    const answer = await fetch(url, { method: body ? 'POST' : 'GET', headers, body: body && JSON.stringify(body), signal: AbortSignal.timeout(20000) });
    if (!answer.ok) throw Object.assign(new Error(`HTTP ${answer.status}`), { status: answer.status });
    return answer.json();
  }
  const answer = await CapacitorHttp.request({ url, method: body ? 'POST' : 'GET', data: body, responseType: 'json', connectTimeout: 15000, readTimeout: 25000, headers: { ...headers, 'User-Agent': `OupheTournaments/${__VERSION__} (Android)` } });
  if (answer.status !== 200) throw Object.assign(new Error(`HTTP ${answer.status}`), { status: answer.status });
  return typeof answer.data === 'string' ? JSON.parse(answer.data) : answer.data;
}

// ---------------------------------------------------------------- the place
const CODES = 'AR AT AU BE BG BO BR CA CH CL CN CO CR CY CZ DE DK DO EC EE ES FI FR GB GR GT HK HR HU ID IE IL IN IS IT JP KR LT LU LV MT MX MY NL NO NZ PA PE PH PL PR PT PY RO RS SE SG SI SK SV TH TR TW UA US UY ZA'.split(' ');
export const countries = () => { const names = new Intl.DisplayNames([locale], { type: 'region' }); return CODES.map((id) => ({ id, label: names.of(id) })).sort((a, b) => a.label.localeCompare(b.label)); };
const HOME = { en: 'US', es: 'ES', fr: 'FR', de: 'DE', it: 'IT', pt: 'BR', ja: 'JP', ko: 'KR', 'zh-Hans': 'CN', 'zh-Hant': 'TW' };
export function homeCountry() {
  for (const l of navigator.languages || []) { const code = l.split('-').pop().toUpperCase(); if (l.includes('-') && CODES.includes(code)) return code; }
  return HOME[language] || 'US';
}
export const inMiles = (country) => ['US', 'GB', 'PR'].includes(country);
const PER = { mi: 1609.344, km: 1000 };
/** Unity League has its own calendar of European events. Its terms don't let others show it, so there is only a link. */
export const inEurope = (country) => 'AD AL AT BA BE BG CH CY CZ DE DK EE ES FI FR GB GR HR HU IE IS IT LI LT LU LV MC MD ME MK MT NL NO PL PT RO RS SE SI SK SM UA'.split(' ').includes(country);
export const UNITY = 'https://unityleague.gg/events/';
export const radii = (country) => (inMiles(country) ? [5, 10, 25, 50, 100] : [5, 10, 25, 50, 100, 160]);
export function distanceText(metres, country) {
  if (metres == null) return '';
  const unit = inMiles(country) ? 'mi' : 'km';
  const n = metres / PER[unit];
  return `${n.toLocaleString(locale, { maximumFractionDigits: n < 10 ? 1 : 0 })} ${unit}`;
}
const town = (a = {}) => a.city || a.town || a.village || a.municipality || a.suburb || a.county || a.state || '';

/** Asks the phone where it is. Throws { denied } when the person says no. */
export function whereAmI() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) { reject(Object.assign(new Error('none'), { denied: true })); return; }
    navigator.geolocation.getCurrentPosition(({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude }), (e) => reject(Object.assign(new Error(e.message), { denied: e.code === 1 })), { timeout: 20000, maximumAge: 600000 });
  });
}
/** { zip, country } there. About 100 metres are exact enough. */
export async function zipAt({ lat, lng }) {
  const { address = {} } = await ask(`${PLACES}/reverse?${new URLSearchParams({ format: 'jsonv2', lat: lat.toFixed(3), lon: lng.toFixed(3), zoom: 18, addressdetails: 1 })}`);
  return { zip: address.postcode || '', country: (address.country_code || '').toUpperCase() };
}
/** Where a postcode is: { lat, lng, town }, or null. */
export async function findZip(zip, country) {
  const list = await ask(`${PLACES}/search?${new URLSearchParams({ format: 'jsonv2', limit: 1, addressdetails: 1, postalcode: zip, countrycodes: country.toLowerCase(), 'accept-language': locale })}`);
  const found = list?.[0];
  return found ? { lat: Number(found.lat), lng: Number(found.lon), town: town(found.address) } : null;
}
/** { zip, country, radius, lat, lng, town } or null. */
export const nearPlace = () => getSettings().near || null;
export const setNearPlace = (near) => { saveSettings({ near }); };

// ---------------------------------------------------------------- shops and events
const text = (x) => (typeof x === 'string' ? x.trim() : '');
const FORMATS = { SEALED_DECK: 'Sealed', BOOSTER_DRAFT: 'Draft', DRAFT: 'Draft', TWO_HEADED_GIANT: 'Two-Headed Giant' };
const nice = (f) => { const s = text(f?.name || f); return FORMATS[s.toUpperCase()] || (/^[A-Z0-9_]+$/.test(s) ? s.toLowerCase().replace(/_/g, ' ').replace(/(^|\s)\S/g, (c) => c.toUpperCase()) : s); };

function readStore(s) {
  const id = text(String(s?.id ?? ''));
  const name = text(s?.name);
  if (!id || !name) return null;
  const site = text(s.website);
  return { id, name, address: text(s.postalAddress), distance: Number.isFinite(s.distance) ? s.distance : null, phone: text(s.phoneNumber), site: /^https?:\/\//i.test(site) ? site : /^[\w-]+(\.[\w-]+)+/.test(site) ? `https://${site}` : '', lat: s.latitude, lng: s.longitude };
}
function readEvent(e) {
  const at = Date.parse(e?.startDatetime || e?.scheduledStartTime || '');
  const id = text(String(e?.eventId ?? e?.id ?? ''));
  if (!id || !Number.isFinite(at)) return null;
  const cost = Number(e.cost?.amount ?? e.cost);
  return { id, at, name: text(e.name) || text(e.title) || nice(e.format), store: String(e.organizationId ?? ''), format: nice(e.format).replace(/(\D)\d$/, '$1').trim(),   // Wizards calls one of them Commander2
    zone: text(e.timeZone), address: text(e.streetAddress) || text(e.address), cost: cost > 0 ? cost : 0, currency: text(e.currency || e.costCurrency || e.cost?.currency), about: text(e.description).slice(0, 1200), tags: (Array.isArray(e.tags) ? e.tags : []).map(String), status: text(e.status) };
}
// Wizards has no field for the type of an event: its name and its tags say it.
const TYPES = [
  ['prerelease', /pre-?release|presentaci[oó]n|avant-premi[eè]re|プレリリース/i], ['launch', /release (event|party|weekend)|launch (party|event)|lanzamiento/i], ['store', /store champion|campeonato de tienda/i],
  ['qualifier', /\brcq\b|qualifier|regional champ|clasificatori|qualif/i], ['fnm', /friday night|\bfnm\b/i], ['showdown', /showdown/i], ['learn', /learn to play|\blearn\b|academy|beginner|aprende/i],
  ['commander', /commander (party|night)|command(er)?fest/i], ['league', /league|\bliga\b/i], ['open', /open play|casual|juego libre/i],
];
export const typeOf = (e) => TYPES.find(([, is]) => is.test(`${e.name} ${e.tags.join(' ')}`))?.[0] || 'other';
const NAMED = ['Standard', 'Pioneer', 'Modern', 'Legacy', 'Vintage', 'Pauper', 'Premodern', 'Commander', 'Draft', 'Sealed', 'Cube'];
/** The format, or what the name says when Wizards only has a general one. */
export const formatOf = (e) => (e.format && !/^(constructed|limited|casual|other|booster|magic)/i.test(e.format) ? e.format : NAMED.find((f) => new RegExp(`\\b${f}\\b`, 'i').test(e.name)) || e.format);
const isMagic = (e) => !/dungeons|d&d|\bdnd\b|adventurers league/i.test(`${e.format} ${e.name} ${e.tags.join(' ')}`);

async function getStores(place, metres) {
  const query = 'query getStoresByLocation($latitude: Float!, $longitude: Float!, $maxMeters: Int!, $pageSize: Int, $page: Int) { storesByLocation(input: {latitude: $latitude, longitude: $longitude, maxMeters: $maxMeters, pageSize: $pageSize, page: $page}) { stores { id name postalAddress latitude longitude distance phoneNumber website } pageInfo { page pageSize totalResults } } }';
  const stores = [];
  for (let page = 0; page < 4; page += 1) {
    const answer = await ask(`${WIZARDS}/silverbeak-griffin-service/graphql`, { operationName: 'getStoresByLocation', query, variables: { latitude: place.lat, longitude: place.lng, maxMeters: metres, pageSize: 100, page } });
    const part = answer?.data?.storesByLocation;
    if (!Array.isArray(part?.stores)) throw new Error('unreadable');
    stores.push(...part.stores);
    if (part.stores.length < 100 || stores.length >= (part.pageInfo?.totalResults ?? Infinity)) break;
  }
  return [...new Map(stores.map(readStore).filter(Boolean).map((s) => [s.id, s])).values()].sort((a, b) => (a.distance ?? 1e9) - (b.distance ?? 1e9));
}
async function getEvents(place, metres) {
  const events = [];
  const from = new Date();
  const to = new Date(from.getTime() + DAYS * 24 * 60 * 60 * 1000);
  let more = false;
  for (let page = 0; page < 5; page += 1) {
    const answer = await ask(`${WIZARDS}/event-reservations-service/events/search?${new URLSearchParams({ lat: place.lat, lng: place.lng, maxMeters: metres, pageSize: 100, page, startDate: from.toISOString(), endDate: to.toISOString() })}`);
    if (!Array.isArray(answer?.results)) throw new Error('unreadable');
    events.push(...answer.results);
    more = events.length < (answer.totalResults ?? 0) && answer.results.length > 0;
    if (!more) break;
  }
  const seen = new Map(events.map(readEvent).filter((e) => e && isMagic(e) && !/cancel/i.test(e.status) && e.at > from.getTime() - 2 * 60 * 60 * 1000).map((e) => [e.id, e]));
  return { events: [...seen.values()].sort((a, b) => a.at - b.at), more };
}

const keyOf = (p) => [p.lat, p.lng, p.radius, p.country].join();
export function keptNear(place) {
  try { const kept = JSON.parse(localStorage.getItem(KEPT)); return kept?.key === keyOf(place) ? kept : null; } catch { return null; }
}
/** { at, events, stores, more, failed }. Asked at most every three hours, unless the person wants it fresh. */
export async function lookAround(place, fresh) {
  const kept = keptNear(place);
  if (kept && !fresh && Date.now() - kept.at < HOURS) return kept;
  const metres = Math.min(MOST, Math.round(place.radius * PER[inMiles(place.country) ? 'mi' : 'km']));
  const [stores, found] = await Promise.allSettled([getStores(place, metres), getEvents(place, metres)]);
  if (stores.status === 'rejected' && found.status === 'rejected') throw stores.reason;
  const failed = [stores, found].filter((x) => x.status === 'rejected').map((x) => x.reason);
  failed.forEach((e) => console.error('locator', e.message));
  const next = { key: keyOf(place), at: Date.now(), stores: stores.value || kept?.stores || null, events: found.value?.events || kept?.events || null, more: Boolean(found.value?.more) };
  if (!failed.length) try { localStorage.setItem(KEPT, JSON.stringify(next)); } catch { /* too many to keep */ }
  return next;
}

const locator = (params) => `https://locator.wizards.com/search?${new URLSearchParams(params)}`;
export const locatorLink = (place, what = 'magic-events') => locator({ searchType: what, query: place ? `${place.zip}${place.town ? ` ${place.town}` : ''}` : '', distance: place?.radius || 10, page: 1 });
export const eventLink = (e) => locator({ searchType: 'magic-events', query: '', distance: 10, eventId: e.id, page: 1 });
export const storeLink = (s) => `https://locator.wizards.com/store/${s.id}`;
export const mapLink = (s) => `https://www.openstreetmap.org/search?${new URLSearchParams({ query: s.address || s.name })}`;
const when = (at, zone, options) => { try { return new Date(at).toLocaleString(locale, { ...options, ...(zone && { timeZone: zone }) }); } catch { return new Date(at).toLocaleString(locale, options); } };
export const dayOf = (e) => when(e.at, e.zone, { weekday: 'long', day: 'numeric', month: 'long' });
export const timeOf = (e) => when(e.at, e.zone, { hour: '2-digit', minute: '2-digit' });
export function costText(e) {
  if (!e.cost) return '';
  try { return e.currency ? (e.cost / 100).toLocaleString(locale, { style: 'currency', currency: e.currency }) : (e.cost / 100).toLocaleString(locale, { minimumFractionDigits: 2 }); } catch { return ''; }
}
