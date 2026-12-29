import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ExternalLink, Loader2, LocateFixed, MapPin, Phone, RefreshCw } from 'lucide-react';
import BottomSheet, { Heading, Plain, Primary } from '@/components/mtg/BottomSheet';
import LoadingOuphe from '@/components/mtg/LoadingOuphe';
import { Choices } from '@/components/play/Stepper';
import { onPhone } from '@/lib/device';
import { getSettings, saveSettings } from '@/lib/settings';
import { t } from '@/lib/i18n';
import { Field, field, Note } from '~/components/Page';
import { countries, costText, dayOf, DAYS, distanceText, eventLink, findZip, formatOf, homeCountry, inEurope, inMiles, keptNear, locatorLink, lookAround, mapLink, nearPlace, radii, setNearPlace, storeLink, timeOf, typeOf, UNITY, whereAmI, zipAt } from '~/lib/near';

const Out = ({ href, children }) => <a href={href} target="_blank" rel="noreferrer" className="w-full min-h-[48px] px-4 rounded-xl bg-secondary text-sm font-medium inline-flex items-center justify-center gap-2 text-center">{children}</a>;

const plain = (x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const ALSO = { US: 'usa america estados unidos', GB: 'uk england scotland wales great britain', NL: 'holland', CZ: 'czech republic', TR: 'turkey turkiye', KR: 'korea', AE: 'uae emirates' };
/** A country by typing or by scrolling: a tap opens the whole list, and what is typed makes it shorter. */
function CountryPick({ value, onChange, list }) {
  const [text, setText] = useState(null);   // null: closed
  const chosen = useRef(null);
  const known = useMemo(() => { const names = [...new Set(['en', navigator.language])].map((l) => { try { return new Intl.DisplayNames([l], { type: 'region' }); } catch { return null; } }).filter(Boolean); return list.map((c) => ({ ...c, words: plain([c.label, ...names.map((n) => n.of(c.id)), ALSO[c.id] || ''].join(' ')) })); }, [list]);
  const open = text != null;
  const typed = plain((text || '').trim());
  const shown = known.filter((c) => c.words.includes(typed) || c.id.toLowerCase() === typed).sort((a, b) => (typed ? plain(b.label).startsWith(typed) - plain(a.label).startsWith(typed) : 0));
  const label = list.find((c) => c.id === value)?.label || value;
  useEffect(() => { if (open) { const box = chosen.current?.parentElement; if (box) box.scrollTop = chosen.current.offsetTop - box.offsetTop - 60; } }, [open]);
  const pick = (id) => { onChange(id); setText(null); document.activeElement?.blur(); };
  return (
    <div onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setText(null); }}>
      <label className="block"><span className="text-sm font-medium mb-1.5 block">{t('Country')}</span>
        <span className="relative block">
          <input role="combobox" aria-expanded={open} aria-controls="countries" autoComplete="off" autoCorrect="off" spellCheck={false} value={open ? text : label} placeholder={label} onFocus={() => setText('')} onClick={() => setText((x) => x ?? '')} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (shown[0]) pick(shown[0].id); } if (e.key === 'Escape' && open) { e.stopPropagation(); setText(null); } }} data-country={value} className={`${field} pr-11`} />
          <ChevronDown size={18} className={`absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-field-muted transition-transform ${open ? 'rotate-180' : ''}`} />
        </span>
      </label>
      {open && (
        <div id="countries" role="listbox" aria-label={t('Country')} tabIndex={-1} className="mt-1.5 max-h-56 overflow-y-auto overscroll-contain rounded-xl bg-secondary">
          {shown.map((c) => <button key={c.id} ref={c.id === value ? chosen : null} type="button" role="option" aria-selected={c.id === value} onClick={() => pick(c.id)} className={`w-full min-h-[46px] px-4 text-left text-[15px] border-b border-border/60 last:border-b-0 ${c.id === value ? 'font-bold text-action' : ''}`}>{c.label}</button>)}
          {!shown.length && <p className="px-4 py-3 text-sm text-muted-foreground">{t('No country with that name.')}</p>}
        </div>
      )}
    </div>
  );
}

/** First the permission, then the postcode, then how far. */
function PlaceSheet({ place, onDone, onClose }) {
  const [zip, setZip] = useState(place?.zip || '');
  const [country, setCountry] = useState(place?.country || homeCountry());
  const [radius, setRadius] = useState(place?.radius || 25);
  const [step, setStep] = useState(place ? 'zip' : 'ask');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const list = useMemo(countries, []);
  const sizes = radii(country);
  const locate = async () => {
    setBusy(true);
    setNote('');
    try {
      const found = await zipAt(await whereAmI());
      if (found.zip) setZip(found.zip);
      if (list.some((c) => c.id === found.country)) setCountry(found.country);
      if (!found.zip) setNote(t('Your postcode wasn\'t found. Write it yourself.'));
    } catch (e) { setNote(e.denied ? t('Without the permission it works too: write your postcode.') : t('Your location wasn\'t found. Write your postcode.')); }
    setStep('zip');
    setBusy(false);
  };
  const save = async () => {
    setBusy(true);
    setNote('');
    try {
      const found = await findZip(zip.trim(), country);
      if (found) { const next = { zip: zip.trim(), country, radius: sizes.includes(radius) ? radius : 25, ...found }; setNearPlace(next); onDone(next); return; }
      setNote(t('That postcode wasn\'t found in this country.'));
    } catch { setNote(t('No connection. Try again.')); }
    setBusy(false);
  };
  if (step === 'ask') {
    return (
      <BottomSheet title={t('Where do you play?')} onClose={onClose}>
        <Note className="mb-4">{t('Your phone asks if the app may know where you are. It is only used to look up your postcode at OpenStreetMap.')}</Note>
        <div className="grid gap-2">
          <Primary disabled={busy} className="!h-[52px] !text-base inline-flex items-center justify-center gap-2" onClick={locate}>{busy ? <Loader2 size={19} className="animate-spin" /> : <LocateFixed size={19} />} {t('Use my location')}</Primary>
          <Plain className="!h-12" onClick={() => setStep('zip')}>{t('Write my postcode')}</Plain>
        </div>
      </BottomSheet>
    );
  }
  return (
    <BottomSheet title={t('Where do you play?')} onClose={onClose} footer={<Primary className="w-full !h-12" disabled={busy || !zip.trim()} onClick={save}>{busy ? <Loader2 size={18} className="animate-spin mx-auto" /> : t('Show what is around')}</Primary>}>
      <div className="grid gap-4 pt-1">
        {note && <p role="status" className="text-sm text-action">{note}</p>}
        <Field label={t('ZIP or postcode')} value={zip} onChange={(e) => setZip(e.target.value)} maxLength={12} autoComplete="postal-code" autoCapitalize="characters" />
        <CountryPick value={country} onChange={setCountry} list={list} />
        <div><span className="text-sm font-medium mb-1.5 block">{t('How far')}</span><Choices label={t('How far')} value={sizes.includes(radius) ? radius : 25} onChange={setRadius} options={sizes.map((n) => ({ id: n, label: `${n} ${inMiles(country) ? 'mi' : 'km'}` }))} /></div>
        <Plain disabled={busy} className="!h-11 inline-flex items-center justify-center gap-2" onClick={locate}><LocateFixed size={17} /> {t('Use my location')}</Plain>
      </div>
    </BottomSheet>
  );
}

function StoreSheet({ store, events, place, onEvent, onClose }) {
  const [most, setMost] = useState(5);
  return (
    <BottomSheet title={store.name} tall onClose={onClose}>
      <p className="text-sm select-text">{store.address}</p>
      {store.distance != null && <Note className="mt-1">{t('{0} away', distanceText(store.distance, place.country))}</Note>}
      <div className="grid grid-cols-2 gap-2 mt-4">
        <Out href={mapLink(store)}><MapPin size={16} /> {t('Map')}</Out>
        {store.phone && <Out href={`tel:${store.phone.replace(/[^+\d]/g, '')}`}><Phone size={16} /> {t('Call')}</Out>}
        {store.site && <Out href={store.site}><ExternalLink size={16} /> {t('Website')}</Out>}
        <Out href={storeLink(store)}><ExternalLink size={16} /> Wizards</Out>
      </div>
      <Heading>{t('Events here')}</Heading>
      {events.length ? <div data-list-top>{events.slice(0, most).map((e) => <EventRow key={e.id} e={e} withDay onClick={() => onEvent(e)} />)}<MoreLess most={most} all={events.length} few={5} set={setMost} /></div> : <Note>{t('None in the next {0} days.', DAYS)}</Note>}
    </BottomSheet>
  );
}
function EventSheet({ e, store, place, onStore, onClose }) {
  return (
    <BottomSheet title={e.name} onClose={onClose}>
      <p className="text-lg font-bold first-letter:uppercase">{dayOf(e)}, {timeOf(e)}</p>
      <p className="mt-1 text-sm text-muted-foreground">{[formatOf(e), typeOf(e) !== 'other' && typeName(typeOf(e)), costText(e)].filter(Boolean).join(' · ')}</p>
      <p className="mt-3 text-[15px] font-medium">{store?.name}</p>
      <p className="text-sm text-muted-foreground select-text">{store?.address || e.address}{store?.distance != null && ` · ${distanceText(store.distance, place.country)}`}</p>
      {e.about && <p className="mt-3 text-sm whitespace-pre-line select-text max-h-48 overflow-y-auto">{e.about}</p>}
      <div className="grid gap-2 mt-4">
        <Out href={eventLink(e)}><ExternalLink size={16} /> {t('Open in Wizards\' locator')}</Out>
        {store ? <Plain className="!h-12" onClick={onStore}>{t('About the shop')}</Plain> : <Out href={mapLink(e)}><MapPin size={16} /> {t('Map')}</Out>}
      </div>
    </BottomSheet>
  );
}
const EventRow = ({ e, store, withDay, onClick }) => (
  <button data-event={e.id} onClick={onClick} className="w-full min-h-[60px] py-2.5 flex items-start gap-3.5 text-left border-b border-border/60 last:border-b-0">
    <span className="w-[52px] flex-shrink-0 font-bold tabular-nums text-action pt-px">{timeOf(e)}</span>
    <span className="flex-1 min-w-0"><span className="block text-[15px] font-medium leading-snug">{e.name}</span><span className="block text-xs text-muted-foreground mt-0.5">{[withDay && dayOf(e), formatOf(e), costText(e), store?.name || (!withDay && e.address)].filter(Boolean).join(' · ')}</span></span>
  </button>
);

const typeName = (id) => ({ fnm: 'Friday Night Magic', prerelease: t('Prerelease'), launch: t('Release event'), store: t('Store Championship'), qualifier: t('Qualifier'), showdown: 'Showdown', learn: t('Learn to play'), commander: t('Commander night'), league: t('League'), open: t('Open play'), other: t('Other') }[id]);
const counted = (events, of) => { const n = new Map(); events.forEach((e) => { const k = of(e); if (k) n.set(k, (n.get(k) || 0) + 1); }); return [...n].sort((a, b) => b[1] - a[1]); };
/** Two lists to choose from. What is chosen stays for the next time, in events and in shops. */
function Filters({ events, type, format, set }) {
  const pick = (label, value, key, list, name) => (
    <label className="flex-1 min-w-0"><span className="sr-only">{label}</span>
      <select aria-label={label} value={value} onChange={(e) => set({ [key]: e.target.value })} className={`w-full h-11 px-3 rounded-xl text-sm font-medium truncate focus:outline-none focus:ring-2 focus:ring-action ${value ? 'bg-pick text-foreground' : 'bg-secondary'}`}>
        <option value="">{label}: {t('All')}</option>
        {(value && !list.some(([k]) => k === value) ? [[value, 0], ...list] : list).map(([k, n]) => <option key={k} value={k}>{name(k)} ({n})</option>)}
      </select>
    </label>
  );
  return (
    <div data-filters className="flex gap-2 mb-2">
      {pick(t('Type'), type, 'type', counted(events.filter((e) => !format || formatOf(e) === format), typeOf), typeName)}
      {pick(t('Format'), format, 'format', counted(events.filter((e) => !type || typeOf(e) === type), formatOf), (f) => f)}
    </div>
  );
}

const FEW = 8;     // so that what is below stays close
const STEP = 20;
/** Below a list that starts short: { most, all } and how it changes. */
const MoreLess = ({ most, all, few = FEW, set }) => all > few && (
  <div className="flex gap-2 mt-3">
    {most < all && <Plain className="flex-1 !h-12" onClick={() => set(most + STEP)}>{t('Show more')} ({all - most})</Plain>}
    {most > few && <Plain className="flex-1 !h-12" onClick={(e) => { const list = e.currentTarget.closest('[data-list-top]'); set(few); setTimeout(() => list?.scrollIntoView({ block: 'nearest' }), 0); }}>{t('Show less')}</Plain>}
  </div>
);
/** Events or shops around the person's postcode. view: 'events' | 'stores' */
export default function Near({ view }) {
  const [place, setPlace] = useState(nearPlace);
  const [data, setData] = useState(() => place && keptNear(place));
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [changing, setChanging] = useState(false);
  const [{ type = '', format = '' }, setFilter] = useState(() => getSettings().nearFilter || {});
  const set = (changes) => { const next = { type, format, ...changes }; setFilter(next); saveSettings({ nearFilter: next }); setMost(FEW); };
  const [most, setMost] = useState(FEW);
  const [event, setEvent] = useState(null);
  const [store, setStore] = useState(null);
  const load = useCallback((fresh) => {
    if (!place) return;
    setBusy(true);
    setFailed(false);
    lookAround(place, fresh).then(setData, () => setFailed(true)).finally(() => setBusy(false));
  }, [place]);
  useEffect(() => load(false), [load]);

  const stores = useMemo(() => new Map((data?.stores || []).map((s) => [s.id, s])), [data]);
  const events = useMemo(() => (data?.events || []).filter((e) => e.at > Date.now() - 7200000), [data]);
  const shown = events.filter((e) => (!type || typeOf(e) === type) && (!format || formatOf(e) === format));
  const filtered = Boolean(type || format);
  const sheet = changing && <PlaceSheet place={place} onClose={() => setChanging(false)} onDone={(next) => { setChanging(false); setData(keptNear(next)); setPlace(next); }} />;
  const searchType = view === 'stores' ? 'stores' : 'magic-events';

  if (!place) {
    return (
      <div className="py-4 text-center">
        <Note className="max-w-xs mx-auto">{view === 'stores' ? t('See the shops around you that play Magic.') : t('See which Magic events the shops around you have planned.')}</Note>
        <Primary className="mt-4 !h-[52px] !text-base inline-flex items-center justify-center gap-2 px-6" onClick={() => setChanging(true)}><MapPin size={19} /> {t('Choose where')}</Primary>
        {sheet}
      </div>
    );
  }
  const hosts = new Set(shown.map((e) => e.store));
  const list = view === 'stores' ? data?.stores : data?.events;
  const shops = view === 'stores' ? (list || []).filter((s) => !filtered || hosts.has(s.id)) : [];
  let last = '';
  return (
    <div data-near={view} data-list-top className="scroll-mt-2">
      <div className="flex items-center gap-1 -mr-3">
        <button onClick={() => setChanging(true)} className="flex-1 min-w-0 min-h-[48px] flex items-center gap-2 text-left text-sm"><MapPin size={17} className="text-action flex-shrink-0" /><span className="truncate"><b>{place.zip}{place.town && ` ${place.town}`}</b>, {place.radius} {inMiles(place.country) ? 'mi' : 'km'}</span></button>
        <button onClick={() => load(true)} disabled={busy} aria-label={t('Look again')} className="w-12 h-12 grid place-items-center text-muted-foreground"><RefreshCw size={18} className={busy ? 'animate-spin' : ''} /></button>
      </div>
      {!list && busy && <LoadingOuphe />}
      {!list && !busy && (
        <div data-blocked className="py-3">
          <Note className="mb-3">{onPhone || !failed ? t('Wizards\' locator doesn\'t answer right now. Try again later, or open it yourself.') : t('Wizards\' locator doesn\'t let web pages in. It works in the Android app, or open it yourself.')}</Note>
          <Out href={locatorLink(place, searchType)}><ExternalLink size={16} /> {t('Open Wizards\' locator')}</Out>
        </div>
      )}
      {list && failed && <Note className="mb-2">{t('No connection. This is how it was a moment ago.')}</Note>}
      {view === 'events' && list && (
        <>
          {events.length > 0 && <Filters events={events} type={type} format={format} set={set} />}
          {shown.slice(0, most).map((e) => { const day = dayOf(e); const head = day !== last; last = day; return <React.Fragment key={e.id}>{head && <h3 className="group-name mt-5 mb-0.5 first-letter:uppercase">{day}</h3>}<EventRow e={e} store={stores.get(e.store)} onClick={() => setEvent(e)} /></React.Fragment>; })}
          <MoreLess most={most} all={shown.length} set={setMost} />
          {!shown.length && (filtered ? <div className="py-8 text-center"><Note className="mb-3">{t('No events like that around here in the next {0} days.', DAYS)}</Note><Plain onClick={() => set({ type: '', format: '' })}>{t('Show all')}</Plain></div> : <Note className="py-8 text-center">{t('No events in the next {0} days. Try a larger area.', DAYS)}</Note>)}
        </>
      )}
      {view === 'events' && inEurope(place.country) && (list || !busy) && <div className="mt-4"><Out href={UNITY}><ExternalLink size={16} /> {t('More events on Unity League')}</Out></div>}
      {view === 'stores' && list && (
        <>
          {events.length > 0 && <Filters events={events} type={type} format={format} set={set} />}
          <p className="text-sm text-muted-foreground mb-1">{shops.length === 1 ? t('1 shop') : t('{0} shops', shops.length)}{filtered && ` · ${t('with events like that')}`}</p>
          {shops.slice(0, most).map((s) => {
            const n = shown.filter((e) => e.store === s.id).length;
            return (
              <button key={s.id} data-store={s.id} onClick={() => setStore(s)} className="w-full min-h-[64px] py-2.5 flex items-center gap-3 text-left border-b border-border/60 last:border-b-0">
                <span className="flex-1 min-w-0"><span className="block text-[15px] font-medium leading-snug">{s.name}</span><span className="block text-xs text-muted-foreground mt-0.5">{s.address}</span>{n > 0 && <span className="block text-xs text-action mt-0.5">{n === 1 ? t('1 event') : t('{0} events', n)}</span>}</span>
                <span className="text-sm font-bold tabular-nums flex-shrink-0">{distanceText(s.distance, place.country)}</span>
              </button>
            );
          })}
          <MoreLess most={most} all={shops.length} set={setMost} />
          {!shops.length && (filtered && list.length ? <div className="py-8 text-center"><Note className="mb-3">{t('No shop around here has events like that in the next {0} days.', DAYS)}</Note><Plain onClick={() => set({ type: '', format: '' })}>{t('Show all')}</Plain></div> : <Note className="py-8 text-center">{t('No shops in this area. Try a larger one.')}</Note>)}
        </>
      )}
      {list && <p className="mt-6 text-xs text-muted-foreground">{t('From Wizards\' Store & Event Locator. Ask the shop before you travel far.')} {t('Postcodes: © OpenStreetMap contributors.')}</p>}
      {sheet}
      {store && !event && <StoreSheet store={store} place={place} events={shown.filter((e) => e.store === store.id)} onEvent={setEvent} onClose={() => setStore(null)} />}
      {event && <EventSheet e={event} store={stores.get(event.store)} place={place} onClose={() => setEvent(null)} onStore={() => { setStore(stores.get(event.store)); setEvent(null); }} />}
    </div>
  );
}
