import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Camera, ExternalLink, Flashlight, Languages, Loader2, Search, Trash2, X } from 'lucide-react';
import { Plain } from '@/components/mtg/BottomSheet';
import ManaSymbol from '@/components/mtg/ManaSymbol';
import OracleText from '@/components/mtg/OracleText';
import { useScannerCamera } from '@/hooks/use-scanner-camera';
import { feedback, onPhone, translateTexts } from '@/lib/device';
import { remember } from '@/lib/facts';
import { explain } from '@/lib/glossary';
import { language, t } from '@/lib/i18n';
import { scannerAvailable } from '@/lib/scanner';
import { autocomplete, getCardById, getCardByName, getImageUrl, getRulings } from '@/lib/scryfall';
import { getSettings } from '@/lib/settings';
import { nameOfLanguage } from '@/lib/translate';

// The cards that were looked up last, also after the app was closed: { id, oracle_id, name, type, image }.
const KEEP = 12;
const SEEN = 'ouphe_rules_seen';
const whole = new Map();   // while the app is open: an argument is usually about two cards
let recent = (() => { try { const x = JSON.parse(localStorage.getItem(SEEN)); return Array.isArray(x) ? x.filter((c) => c?.id && typeof c.name === 'string').slice(0, KEEP) : []; } catch { return []; } })();
const keepSeen = (next) => { recent = next; try { if (next.length) localStorage.setItem(SEEN, JSON.stringify(next)); else localStorage.removeItem(SEEN); } catch { /* full: it stays until the app closes */ } return next; };
const short = (c) => ({ id: c.id, oracle_id: c.oracle_id, name: c.name, type: c.type_line || '', image: getImageUrl(c, 'small') || '' });

const facesOf = (card) => (card.card_faces?.some((f) => f.oracle_text) ? card.card_faces : [card]);
const Title = ({ children }) => <h2 className="group-name mt-6 mb-2">{children}</h2>;

/** Settles arguments: scan or search a card for its Oracle text, its keywords in plain words and its rulings. */
export default function Rules() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [cards, setCards] = useState(recent);
  const [card, setCard] = useState(null);
  const [rulings, setRulings] = useState(null);
  const [query, setQuery] = useState('');
  const [names, setNames] = useState([]);
  const [find, setFind] = useState('');
  const [live, setLive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [translated, setTranslated] = useState(null);   // Map from English
  const box = useRef(null);
  const job = useRef(0);
  const wanted = params.get('id');

  const show = useCallback(async (load) => {
    const mine = ++job.current;
    setBusy(true);
    setError('');
    setNames([]);
    setQuery('');
    try {
      const next = await load();
      if (job.current !== mine) return;
      remember([next]);
      setLive(false);
      setCard(next);
      setFind('');
      setRulings(null);
      setTranslated(null);
      whole.set(next.id, next);
      setCards(keepSeen([short(next), ...recent.filter((c) => c.oracle_id !== next.oracle_id)].slice(0, KEEP)));
      getRulings(next.id).then((list) => job.current === mine && setRulings(list), () => job.current === mine && setRulings(false));
    } catch (e) {
      if (job.current === mine) setError(e instanceof TypeError ? t('No connection. Check your internet and try again.') : e.message);
    }
    if (job.current === mine) setBusy(false);
  }, []);
  useEffect(() => { if (wanted) { show(() => getCardById(wanted)); setParams({}, { replace: true }); } }, [wanted, show, setParams]);
  useEffect(() => () => { job.current++; }, []);

  useEffect(() => {
    if (query.trim().length < 3) { setNames([]); return undefined; }
    let current = true;
    const timer = setTimeout(() => autocomplete(query.trim()).then(({ data }) => current && setNames((data || []).slice(0, 7)), () => current && setError(t('Could not search. Check your connection.'))), 220);
    return () => { current = false; clearTimeout(timer); };
  }, [query]);

  const { hasTorch, torch, toggleTorch } = useScannerCamera(box, {
    active: live,
    onCard: (hit) => { feedback(getSettings()); show(() => getCardById(hit.id)); },
    onError: (message) => { setLive(false); setError(message); },
  });

  const again = (c) => show(async () => whole.get(c.id) || getCardById(c.id));
  const clear = (id) => setCards(keepSeen(id ? recent.filter((c) => c.id !== id) : []));

  const words = useMemo(() => (card ? explain(card) : []), [card]);
  const shown = useMemo(() => (rulings || []).filter((r) => r.comment.toLowerCase().includes(find.trim().toLowerCase())), [rulings, find]);
  const say = (text) => translated?.get(text) || text;
  const translate = async () => {
    if (translated) { setTranslated(null); return; }
    setBusy(true);
    try {
      const texts = [...new Set([...facesOf(card).map((f) => f.oracle_text).filter(Boolean), ...words.map((w) => w.text), ...(rulings || []).map((r) => r.comment)])];
      const done = await translateTexts(language, texts);
      setTranslated(new Map(texts.map((text, i) => [text, done[i] || text])));
    } catch {
      setError(t('Could not translate. The first time, your phone has to download the language.'));
    }
    setBusy(false);
  };

  return (
    <div className="px-4 sm:px-6 py-4 max-w-2xl mx-auto pb-12">
      <div className="flex gap-2">
        <div className="relative flex-1 min-w-0">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input aria-label={t('Card')} value={query} onChange={(e) => { setQuery(e.target.value); setError(''); }} placeholder={t('Card name...')} autoComplete="off" autoCorrect="off" maxLength={80} className="w-full h-12 pl-10 pr-3 rounded-xl bg-secondary text-sm focus:outline-none focus:ring-2 focus:ring-action/50" />
        </div>
        {scannerAvailable && <button aria-label={live ? t('Close the camera') : t('Scan a card')} onClick={() => { setError(''); setLive(!live); }} className="w-14 h-12 rounded-xl bg-action text-action-on flex items-center justify-center">{live ? <X size={21} /> : <Camera size={21} />}</button>}
      </div>
      {names.length > 0 && <div className="mt-2 rounded-xl bg-secondary overflow-hidden">{names.map((n) => <button key={n} onClick={() => show(() => getCardByName(n))} className="block w-full min-h-[44px] px-4 text-left text-sm border-b border-border/60 last:border-0">{n}</button>)}</div>}
      {live && (
        <div ref={box} className="relative mt-3 aspect-[3/4] max-h-[52vh] mx-auto border-2 border-dashed border-action/40 rounded-2xl overflow-hidden">
          {hasTorch && <button onClick={toggleTorch} aria-label={t('Flashlight')} className={`absolute top-3 right-3 w-11 h-11 rounded-full flex items-center justify-center ${torch ? 'bg-action text-action-on' : 'bg-black/60 text-white'}`}><Flashlight size={18} /></button>}
          <span className="absolute inset-x-0 bottom-3 mx-auto w-fit px-3 py-1.5 rounded-full bg-black/60 text-xs font-medium text-white">{busy ? t('Card found') : t('Hold the card inside the frame')}</span>
        </div>
      )}
      {card && cards.length > 1 && !live && (
        <div className="flex gap-1.5 overflow-x-auto -mx-4 px-4 mt-3 [scrollbar-width:none]">
          {cards.map((c) => <button key={c.id} aria-pressed={c.id === card?.id} onClick={() => again(c)} className={`h-9 px-3 rounded-full text-xs whitespace-nowrap ${c.id === card?.id ? 'bg-pick text-foreground' : 'bg-secondary text-muted-foreground'}`}>{c.name}</button>)}
          <button onClick={() => clear()} className="h-9 px-3 rounded-full text-xs whitespace-nowrap bg-secondary text-bad inline-flex items-center gap-1.5"><Trash2 size={13} /> {t('Clear history')}</button>
        </div>
      )}
      {error && <p role="alert" className="mt-4 text-sm text-bad">{error}</p>}
      {busy && !card && !live && <Loader2 size={28} className="animate-spin text-action mx-auto mt-14" />}
      {!card && !live && !busy && cards.length > 0 && (
        <section aria-label={t('Last looked up')} className="mt-2">
          <div className="flex items-end justify-between gap-3"><Title>{t('Last looked up')}</Title><button onClick={() => clear()} className="min-h-[44px] px-2 -mr-2 text-sm text-muted-foreground inline-flex items-center gap-1.5"><Trash2 size={15} /> {t('Clear history')}</button></div>
          {cards.map((c) => (
            <div key={c.id} data-seen className="flex items-center border-b border-border/60 last:border-b-0">
              <button onClick={() => again(c)} className="flex-1 min-w-0 min-h-[60px] py-2 flex items-center gap-3 text-left">
                {c.image?.startsWith('https://cards.scryfall.io/') ? <img src={c.image} alt="" loading="lazy" className="w-9 rounded flex-shrink-0" /> : <span className="w-9 flex-shrink-0" />}
                <span className="min-w-0"><span className="block text-[15px] font-medium truncate">{c.name}</span><span className="block text-xs text-muted-foreground truncate">{c.type}</span></span>
              </button>
              <button onClick={() => clear(c.id)} aria-label={t('Remove {0}', c.name)} className="w-11 h-11 -mr-2 grid place-items-center text-muted-foreground"><X size={17} /></button>
            </div>
          ))}
        </section>
      )}
      {!card && !live && !busy && !cards.length && <p className="py-14 text-center text-sm text-muted-foreground max-w-xs mx-auto">{t('Discussion at the table? Scan or search the card to see exactly what it does, its keywords in plain words and the official rulings.')}</p>}

      {card && !live && (
        <article className="mt-5">
          {facesOf(card).map((f, i) => (
            <section key={f.name} className={`p-4 rounded-xl bg-card ${i ? 'mt-2' : ''}`}>
              <div className="flex gap-3">
                <button onClick={() => navigate(`/card/${card.id}`)} aria-label={t('Card details')} className="w-20 flex-shrink-0 self-start">{(f.image_uris?.small || (!i && getImageUrl(card, 'small'))) && <img src={f.image_uris?.small || getImageUrl(card, 'small')} alt="" className="w-full rounded" />}</button>
                <div className="flex-1 min-w-0">
                  <h2 className="card-name !text-lg">{f.name}</h2>
                  {f.mana_cost && <ManaSymbol manaCost={f.mana_cost} size={17} />}
                  <p className="mt-1 text-xs text-muted-foreground">{f.type_line}</p>
                  {(f.power || f.loyalty || f.defense) && <p className="mt-1 text-sm font-semibold">{f.power ? `${f.power} / ${f.toughness}` : f.loyalty || f.defense}</p>}
                </div>
              </div>
              {f.oracle_text ? <div className="mt-3 text-[15px] leading-relaxed whitespace-pre-line select-text"><OracleText text={say(f.oracle_text)} /></div> : <p className="mt-3 text-sm text-muted-foreground">{t('No rules text.')}</p>}
            </section>
          ))}
          {onPhone && language !== 'en' && <Plain disabled={busy} className="mt-3 flex items-center gap-2" onClick={translate}>{busy ? <Loader2 size={16} className="animate-spin" /> : <Languages size={16} />} {translated ? t('Show in English') : t('Translate to {0}', nameOfLanguage(language))}</Plain>}
          {translated && <p className="mt-2 text-xs text-muted-foreground">{t('Translated by your phone. Only the English text is official.')}</p>}

          {words.length > 0 && <Title>{t('In plain words')}</Title>}
          <dl className="space-y-2">
            {words.map((w) => <div key={w.word} className="p-3 rounded-xl bg-secondary"><dt className="text-sm font-semibold">{w.word}</dt><dd className="mt-0.5 text-sm text-muted-foreground"><OracleText text={say(w.text)} /></dd></div>)}
          </dl>

          <Title>{t('Official rulings')}{rulings?.length > 0 && ` (${rulings.length})`}</Title>
          {rulings === null && <p className="text-sm text-muted-foreground flex items-center gap-2"><Loader2 size={16} className="animate-spin" /> {t('Loading...')}</p>}
          {rulings === false && <p className="text-sm text-bad">{t('Could not load the rulings. Check your connection.')}</p>}
          {rulings?.length === 0 && <p className="text-sm text-muted-foreground">{t('There are no rulings for this card: it does what its text says.')}</p>}
          {rulings?.length > 4 && <input aria-label={t('Search the rulings')} value={find} onChange={(e) => setFind(e.target.value)} placeholder={t('Search the rulings')} className="w-full h-11 px-3 mb-2 rounded-xl bg-secondary text-sm focus:outline-none focus:ring-2 focus:ring-action/50" />}
          <ul className="space-y-2">{shown.map((r) => <li key={r.comment} className="p-3 rounded-xl bg-secondary text-sm leading-relaxed select-text"><OracleText text={say(r.comment)} /><span className="block mt-1 text-[11px] text-muted-foreground">{r.published_at}</span></li>)}</ul>
          {rulings?.length > 0 && !shown.length && <p className="text-sm text-muted-foreground">{t('No ruling mentions that.')}</p>}
          <a href="https://magic.wizards.com/en/rules" target="_blank" rel="noreferrer" className="mt-5 min-h-[44px] inline-flex items-center gap-2 text-sm text-pick-text">{t('The complete rules of Magic')} <ExternalLink size={15} /></a>
        </article>
      )}
    </div>
  );
}
