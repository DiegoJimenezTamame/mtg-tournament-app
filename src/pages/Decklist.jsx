import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ClipboardPaste, Layers, Loader2, Minus, Pencil, Plus, Search, Share2, TriangleAlert } from 'lucide-react';
import BottomSheet, { Plain, Primary } from '@/components/mtg/BottomSheet';
import LoadingOuphe from '@/components/mtg/LoadingOuphe';
import ManaSymbol from '@/components/mtg/ManaSymbol';
import { Choices } from '@/components/play/Stepper';
import { useToast } from '@/components/ui/use-toast';
import { parseDeck } from '@/lib/deckImport';
import { t } from '@/lib/i18n';
import { ouphe } from '@/lib/mascot';
import { autocomplete } from '@/lib/scryfall';
import Page, { Big, Field, field, Note, Row, Second, Sure } from '~/components/Page';
import { add, boardTitle, factsOf, fromParsed, groups, listText, loadList, look, problems, saveList, total } from '~/lib/decks';
import { useAccount } from '~/lib/account';
import { cloudDeck, cloudDecks } from '~/lib/cloudDecks';
import { useLive } from '~/lib/live';
import { useSend } from '~/lib/send';
import { playOf, sync, useRecord } from '~/lib/store';
import { deckRules, kindOf } from '~/lib/words';

const PROBLEMS = { locked: t('The tournament has started: only the organizer can change it now.'), gone: t('There is no tournament with this code.'), unknown: t('This phone no longer has your name. Join again.') };
const draftKey = (code, player) => `ouphe_list_${code}_${player}`;
const readDraft = (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
const keepDraft = (key, list) => { try { if (list) localStorage.setItem(key, JSON.stringify(list)); else localStorage.removeItem(key); } catch { /* then it isn't kept */ } };

function Paste({ onRead, onClose }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const go = async () => {
    const parsed = parseDeck(text);
    if (!parsed.cards.length) { setError(t('No cards found in that text.')); return; }
    setBusy(true);
    try { onRead({ ...await fromParsed(parsed.cards), name: parsed.name }); onClose(); } catch { setError(t('Could not reach Scryfall. Check your connection and try again.')); setBusy(false); }
  };
  return (
    <BottomSheet title={t('Paste a list')} onClose={onClose} footer={<Primary className="w-full !h-12" disabled={busy || !text.trim()} onClick={go}>{busy ? <Loader2 size={18} className="animate-spin mx-auto" /> : t('Use this list')}</Primary>}>
      <Note className="mb-2">{t('From Ouphe Collector, Arena, MTGO, Moxfield or by hand: one card in each line. It replaces what is here.')}</Note>
      <textarea value={text} onChange={(e) => { setText(e.target.value); setError(''); }} aria-label={t('Paste a list')} placeholder={'4 Lightning Bolt\n20 Mountain\n\nSideboard\n2 Smash to Smithereens'} rows={9} spellCheck={false} className={`${field} !h-auto py-3 text-sm`} />
      {error && <p role="alert" className="mt-2 text-sm text-bad">{error}</p>}
    </BottomSheet>
  );
}

/** The decks somebody keeps in Ouphe Collector. */
function FromCollector({ format, onRead, onClose }) {
  const [decks, setDecks] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  useEffect(() => { let here = true; cloudDecks(format).then((d) => here && setDecks(d), () => here && setError(t('No connection. Try again.'))); return () => { here = false; }; }, [format]);
  const pick = async (deck) => {
    setBusy(deck.id);
    setError('');
    try {
      const read = await cloudDeck(deck.id);
      if (read.cards.length) { onRead({ ...read, name: deck.name }); onClose(); return; }
      setError(t('This deck has no cards.'));
    } catch { setError(t('Could not reach Scryfall. Check your connection and try again.')); }
    setBusy('');
  };
  return (
    <BottomSheet title={t('From Ouphe Collector')} onClose={onClose}>
      <Note className="mb-2">{t('It replaces what is here. Your deck in Ouphe Collector stays as it is.')}</Note>
      {error && <p role="alert" className="mb-2 text-sm text-bad">{error}</p>}
      {!decks && !error && <Loader2 size={22} className="animate-spin mx-auto my-6" />}
      {decks?.length === 0 && <Note className="py-6 text-center">{t('No decks in your account yet. Log in to Ouphe Collector with it, and they appear here.')}</Note>}
      {decks?.map((d) => <div key={d.id} data-deck className={busy === d.id ? 'opacity-50' : ''}><Row title={d.name} detail={d.format} onClick={() => !busy && pick(d)} right={d.colors ? <ManaSymbol manaCost={[...d.colors].map((c) => `{${c}}`).join('')} size={14} /> : undefined} /></div>)}
    </BottomSheet>
  );
}

function Finder({ onAdd }) {
  const [query, setQuery] = useState('');
  const [names, setNames] = useState([]);
  const [error, setError] = useState('');
  const box = useRef(null);
  useEffect(() => {
    if (query.trim().length < 2) { setNames([]); return undefined; }
    let here = true;
    const timer = setTimeout(() => autocomplete(query.trim()).then(({ data }) => { if (here) { setNames((data || []).slice(0, 6)); setError(data?.length ? '' : t('No card has that name.')); } }, () => here && setError(t('Could not search. Check your connection.'))), 220);
    return () => { here = false; clearTimeout(timer); };
  }, [query]);
  const pick = (name) => { onAdd(name); setQuery(''); setNames([]); box.current?.focus(); };
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (names[0]) pick(names[0]); }}>
      <div className="relative">
        <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-field-muted" />
        <input ref={box} value={query} onChange={(e) => { setQuery(e.target.value); setError(''); }} placeholder={t('Add a card')} aria-label={t('Add a card')} autoComplete="off" autoCorrect="off" maxLength={80} enterKeyHint="done" className={`${field} !pl-11`} />
      </div>
      {names.length > 0 && <div className="mt-2 rounded-xl bg-secondary overflow-hidden">{names.map((n) => <button key={n} type="button" onClick={() => pick(n)} className="block w-full min-h-[46px] px-4 text-left text-[15px] border-b border-border/60 last:border-0">{n}</button>)}</div>}
      {error && <p role="alert" className="mt-2 text-sm text-bad">{error}</p>}
    </form>
  );
}

/** The editor and, with editing off, the list to read. */
function Editor({ code, secret, player, state, owner, title }) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const send = useSend();
  const key = draftKey(code, player);
  const [list, setList] = useState(null);        // { name, cards }
  const [saved, setSaved] = useState(null);      // what the server has, or false
  const [failed, setFailed] = useState(false);
  const [editing, setEditing] = useState(false);
  const [board, setBoard] = useState('m');
  const [pasting, setPasting] = useState(false);
  const [fetching, setFetching] = useState(false);
  const { user } = useAccount();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [, known] = useState(0);
  const commander = kindOf(state) === 'commander' || state.format === 'Duel Commander';
  const person = state.players.find((p) => p.id === player);

  const load = () => {
    setFailed(false);
    loadList(code, secret, player).then(({ list: there }) => {
      const draft = readDraft(key);
      const open = owner || state.status === 'signup' || !there;
      setSaved(there || false);
      setList((open && draft) || there || { name: person?.deck || '', cards: [] });
      setEditing(Boolean(open && (draft || (!there && !owner))));
    }, () => { const draft = readDraft(key); if (draft) { setList(draft); setSaved(false); setEditing(true); } else setFailed(true); });
  };
  useEffect(load, [code, secret, player]);   // eslint-disable-line react-hooks/exhaustive-deps
  const names = list?.cards.map((c) => c[1]).join('|') || '';
  useEffect(() => { let here = true; if (names) look(names.split('|')).then(() => here && known((n) => n + 1), () => {}); return () => { here = false; }; }, [names]);

  const rules = deckRules(state);
  const wrong = list ? problems(list.cards, rules) : [];
  const change = (next) => { const now = { ...list, ...next }; setList(now); keepDraft(key, now); };
  const count = (name, by, where = board) => change({ cards: add(list.cards, name, where, by) });
  const fill = ({ cards, unknown, name }) => { change({ cards, ...(name && !list.name && { name: name.slice(0, 60) }) }); if (unknown.length) toast({ title: t('Not found: {0}', unknown.join(', ')) }); };
  const hand = async () => {
    setBusy(true);
    try {
      const clean = { name: list.name.trim().slice(0, 60), cards: list.cards };
      const answer = await saveList(code, secret, player, clean);
      if (answer.problem) toast({ title: PROBLEMS[answer.problem] });
      else {
        keepDraft(key, null);
        toast({ title: owner ? t('Saved') : t('Decklist handed in') });
        ouphe('hop');
        if (owner) { setSaved(clean); setEditing(false); } else navigate(`/p/${code}`, { replace: true });
      }
    } catch (e) { toast({ title: e.offline ? t('No connection. Your list is kept on this phone. Try again.') : t('That did not work. Look again.') }); }
    setBusy(false);
  };

  const back = owner ? `/run/${owner}?tab=players` : `/p/${code}`;
  const here = owner ? `/run/${owner}/deck/${player}` : `/p/${code}/deck`;
  if (failed) return <Page title={title} back={back} move="scroll" action={<Big onClick={load}>{t('Try again')}</Big>}><Note className="pt-6 text-center">{t('No connection. Try again.')}</Note></Page>;
  if (!list) return <Page title={title} back={back} move="scroll"><LoadingOuphe /></Page>;
  const locked = !owner && state.status !== 'signup' && saved;
  const empty = !list.cards.length;
  const action = editing
    ? <Big disabled={busy || empty} onClick={() => (wrong.length ? setAsking(true) : hand())}>{owner ? t('Save') : t('Hand in the decklist')}</Big>
    : <>{!empty && <Second onClick={() => send(list.name || title, listText(list))}><Share2 size={18} /> {t('Share')}</Second>}{!locked && <Big onClick={() => setEditing(true)}><Pencil size={18} /> {empty ? t('Write the list') : t('Change it')}</Big>}</>;
  return (
    <Page title={title} line={owner ? person?.name : state.name} back={back} move="scroll" action={empty && locked ? undefined : action}>
      {editing ? (
        <>
          <Field label={t('Name of the deck')} value={list.name} onChange={(e) => change({ name: e.target.value })} maxLength={60} placeholder={t('Mono-Red Burn')} />
          <div className="mt-4 mb-3"><Choices label={t('Where the card goes')} value={board} onChange={setBoard} options={[...(commander ? ['c'] : []), 'm', 's'].map((b) => ({ id: b, label: `${boardTitle(b)} ${total(list.cards, b)}` }))} /></div>
          <Finder onAdd={(name) => count(name, 1)} />
          <div className="grid grid-cols-2 gap-2 mt-2">
            <Plain className="!h-11 inline-flex items-center justify-center gap-2" onClick={() => setPasting(true)}><ClipboardPaste size={17} className="flex-shrink-0" /> <span className="truncate">{t('Paste a list')}</span></Plain>
            <Plain aria-label={t('From Ouphe Collector')} className="!h-11 inline-flex items-center justify-center gap-2" onClick={() => (user ? setFetching(true) : navigate('/account', { state: { back: here } }))}><Layers size={17} className="flex-shrink-0" /> <span className="truncate">{t('My decks')}</span></Plain>
          </div>
        </>
      ) : (
        <><h2 className="title">{list.name || (empty ? t('No decklist yet') : t('Decklist'))}</h2>{locked && <Note className="mt-1">{t('The tournament has started: only the organizer can change it now.')}</Note>}</>
      )}
      {!empty && (wrong.length > 0 ? (
        <div data-problems className="mt-4 text-sm text-bad"><p className="font-bold flex items-center gap-2"><TriangleAlert size={16} /> {rules.rules ? t('Not legal in {0} yet', rules.rules) : t('Not finished yet')}</p><ul className="mt-1 list-disc pl-6">{wrong.slice(0, 12).map((w) => <li key={w}>{w}</li>)}</ul></div>
      ) : list.cards.every((c) => factsOf(c[1])) && (rules.rules || rules.min) && <p data-fine className="mt-4 text-sm text-good font-medium">{rules.rules ? t('Legal in {0}', rules.rules) : t('Enough cards')}</p>)}
      {groups(list.cards).map((g) => (
        <section key={g.title}>
          <h3 className="group-name mt-5 mb-1">{g.title}</h3>
          {g.cards.map(([n, name, b]) => (
            <div key={name + b} className="min-h-[46px] flex items-center gap-2 border-b border-border/60 last:border-b-0">
              <span className="w-7 text-center font-bold tabular-nums">{n}</span>
              <span className="flex-1 min-w-0 text-[15px] truncate">{name}</span>
              {editing ? (
                <span className="flex flex-shrink-0">
                  <button aria-label={t('One {0} less', name)} onClick={() => count(name, -1, b)} className="w-11 h-11 grid place-items-center"><Minus size={18} /></button>
                  <button aria-label={t('One {0} more', name)} onClick={() => count(name, 1, b)} className="w-11 h-11 grid place-items-center"><Plus size={18} /></button>
                </span>
              ) : factsOf(name)?.cost && <ManaSymbol manaCost={factsOf(name).cost} size={14} />}
            </div>
          ))}
        </section>
      ))}
      {empty && editing && <Note className="mt-8 text-center">{t('Search the cards one by one, or paste a list you already have.')}</Note>}
      {pasting && <Paste onClose={() => setPasting(false)} onRead={fill} />}
      {fetching && <FromCollector format={state.format} onClose={() => setFetching(false)} onRead={fill} />}
      {asking && <Sure title={t('Hand it in like this?')} text={wrong.slice(0, 4).join('. ')} yes={owner ? t('Save') : t('Hand in the decklist')} onYes={hand} onClose={() => setAsking(false)} />}
    </Page>
  );
}

/** A player writes or reads his own list. */
export function MyDecklist() {
  const code = useParams().code.toUpperCase();
  const navigate = useNavigate();
  const play = playOf(code);
  const { state, gone } = useLive(code);
  useEffect(() => { if (gone || !play?.player || (state && !state.players.some((p) => p.id === play.player))) navigate(`/p/${code}`, { replace: true }); }, [gone, play, state, code, navigate]);
  if (!state || !play?.player) return <Page title={t('My decklist')} back={`/p/${code}`}><LoadingOuphe /></Page>;
  return <Editor code={code} secret={play.token} player={play.player} state={state} title={t('My decklist')} />;
}
/** The organizer reads one, or writes it for somebody without a phone. */
export function TheirDecklist() {
  const { id, player } = useParams();
  const record = useRecord(id);
  useEffect(() => () => sync(id), [id]);
  if (!record?.code) return <Page title={t('Decklist')} back={`/run/${id}`}><Note className="pt-6 text-center">{t('No connection. Try again.')}</Note></Page>;
  return <Editor code={record.code} secret={record.key} player={player} state={record.state} owner={id} title={t('Decklist')} />;
}
