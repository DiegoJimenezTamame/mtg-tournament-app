import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, CircleDollarSign, Plus, ScrollText, Smartphone, Users } from 'lucide-react';
import BottomSheet, { Plain, Primary } from '@/components/mtg/BottomSheet';
import { useToast } from '@/components/ui/use-toast';
import { t } from '@/lib/i18n';
import { ouphe } from '@/lib/mascot';
import Face from '~/components/Face';
import { faceIn } from '~/lib/faces';
import { useCanAnswer } from '~/components/Consent';
import { Field, field, Note, Toggle } from '~/components/Page';
import { call } from '~/lib/api';
import { addPlayer, newId, now, records, removePlayer, returnPlayer, setPlayer } from '~/lib/engine';
import { real } from '~/lib/league';
import { knownNames, rememberName, sync, update, useLeagues } from '~/lib/store';
import { crowdText, isGiant, recordText } from '~/lib/words';

const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Who usually plays in the league: tick who is here. */
function Regulars({ id, names, onClose }) {
  const [here, setHere] = useState([]);
  const save = () => { update(id, (s) => here.filter((n) => !s.players.some((p) => same(p.name, n))).reduce((x, n) => addPlayer(x, { id: newId(), name: n }), s)); onClose(); };
  return (
    <BottomSheet title={t('Players of the league')} tall onClose={onClose} footer={<Primary className="w-full !h-12" disabled={!here.length} onClick={save}>{here.length ? t('Add {0}', here.length) : t('Add')}</Primary>}>
      <Note className="mb-2">{t('Tick who is here tonight.')}</Note>
      {names.map((n) => { const on = here.includes(n); return <button key={n} role="checkbox" aria-checked={on} onClick={() => setHere(on ? here.filter((x) => x !== n) : [...here, n])} className="w-full min-h-[52px] flex items-center gap-3 text-left text-[15px] font-medium border-b border-border/60 last:border-b-0"><span className={`w-6 h-6 rounded-md grid place-items-center flex-shrink-0 ${on ? 'bg-action text-action-on' : 'bg-secondary'}`}>{on && <Check size={16} strokeWidth={3} />}</span>{n}</button>; })}
    </BottomSheet>
  );
}

function Add({ id, state }) {
  const { toast } = useToast();
  const [asking, setAsking] = useState(false);
  const league = useLeagues().find((r) => state.league && r.state.lid === state.league.lid)?.state;
  const [name, setName] = useState('');
  const team = isGiant(state);
  const taken = (n) => state.players.some((p) => same(p.name, n));
  const typed = name.trim().toLowerCase();
  const ideas = typed ? knownNames().filter((n) => n.toLowerCase().includes(typed) && !same(n, name) && !taken(n)).slice(0, 5) : [];
  const regulars = !league || isGiant(state) ? [] : [...new Set([...league.players.filter((p) => real(league, p.id) === p.id).map((p) => p.name), ...(league.known || [])])].filter((n, i, all) => !taken(n) && all.findIndex((x) => same(x, n)) === i).sort((a, b) => a.localeCompare(b));
  const add = (given) => {
    const clean = given.replace(/\s+/g, ' ').trim().slice(0, 40);
    if (!clean) return;
    if (taken(clean)) { toast({ title: t('There is already a {0}', clean) }); return; }
    if (state.players.length >= 500) { toast({ title: t('A tournament can have 500 players') }); return; }
    update(id, (s) => addPlayer(s, { id: newId(), name: clean }));
    rememberName(clean);
    setName('');
    ouphe('twitch');
  };
  return (
    <form onSubmit={(e) => { e.preventDefault(); add(name); }} className="mb-3">
      <div className="flex gap-2">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder={team ? t('Add a team: Ana & Bruno') : t('Add a player')} aria-label={team ? t('Add a team: Ana & Bruno') : t('Add a player')} maxLength={40} autoComplete="off" autoCapitalize="words" enterKeyHint="done" className={field} />
        <Primary type="submit" aria-label={t('Add')} disabled={!typed} className="!h-12 !px-0 w-12 flex-shrink-0 grid place-items-center"><Plus size={21} /></Primary>
      </div>
      {ideas.length > 0 && <div className="flex flex-wrap gap-2 mt-2">{ideas.map((n) => <Plain key={n} type="button" onClick={() => add(n)}>{n}</Plain>)}</div>}
      {regulars.length > 0 && <Plain type="button" className="w-full !h-12 mt-2 inline-flex items-center justify-center gap-2" onClick={() => setAsking(true)}><Users size={17} /> {t('Players of the league')} ({regulars.length})</Plain>}
      {asking && <Regulars id={id} names={regulars} onClose={() => setAsking(false)} />}
      {state.status !== 'signup' && <Note className="mt-2">{t('Whoever comes now plays from the next round. Missed rounds count as lost.')}</Note>}
    </form>
  );
}

function PlayerSheet({ record: { id, code, key, state }, player, onClose }) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [name, setName] = useState(player.name);
  const [deck, setDeck] = useState(player.deck || '');
  const taken = state.players.some((p) => p.id !== player.id && same(p.name, name));
  const save = () => {
    const changes = { name: name.replace(/\s+/g, ' ').trim() || player.name, deck: deck.trim() };
    if (changes.name !== player.name || changes.deck !== (player.deck || '')) update(id, (s) => ({ ...setPlayer(s, player.id, changes), edit: (s.edit || 0) + 1 }));
    onClose();
  };
  const free = async () => {
    try { await call('tour_release', { p_code: code, p_key: key, p_player: player.id }); sync(id); toast({ title: t('{0} can now pick this name on another phone', player.name) }); onClose(); } catch { toast({ title: t('No connection. Try again.') }); }
  };
  const hidden = (state.hiddenFaces || []).includes(player.id);
  const hide = async () => { try { await call('tour_face', { p_code: code, p_secret: key, p_player: player.id, p_face: hidden ? 'show' : 'hide' }); sync(id); } catch { toast({ title: t('No connection. Try again.') }); } };
  const said = state.agreed?.[player.id];
  const can = useCanAnswer(code, Boolean(state.league));
  const consent = async (yes) => { try { await call('tour_consent', { p_code: code, p_secret: key, p_player: player.id, p_agreed: yes }); sync(id); } catch { toast({ title: t('No connection. Try again.') }); } };
  const leave = () => { update(id, (s) => (player.out == null ? removePlayer(s, player.id) : returnPlayer(s, player.id))); onClose(); };
  const signup = state.status === 'signup';
  return (
    <BottomSheet title={player.name} onClose={onClose} footer={<Primary className="w-full !h-12" disabled={taken} onClick={save}>{taken ? t('There is already a {0}', name.trim()) : t('Save')}</Primary>}>
      <div className="grid gap-4 pt-1">
        {(state.faces?.[player.id] || hidden) && <div className="flex items-center gap-4"><Face face={faceIn(state)(player.id)} name={player.name} className="w-16 h-16 text-2xl" /><Plain className="!h-11 flex-1" onClick={hide}>{hidden ? t('Show the picture again') : t('Hide this picture')}</Plain></div>}
        <Toggle label={t('Has paid')} hint={state.fee} checked={Boolean(player.paid)} onChange={(paid) => update(id, (s) => setPlayer(s, player.id, { paid }))} />
        <Field label={t('Name')} value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
        <Field label={t('Deck')} value={deck} onChange={(e) => setDeck(e.target.value)} maxLength={60} hint={t('The others only see it at the end.')} />
        {state.league && code && !state.alone && can && (
          <Toggle label={t('Agrees to the statistics of the league')} hint={said?.by === 'player' ? t('Answered on their own phone. Only they can change it.') : t('Ask first. Only switch it on if they say yes.')} checked={Boolean(said?.yes)} onChange={(yes) => said?.by !== 'player' && consent(yes)} />
        )}
        {code && !state.alone && (state.needList || (state.lists || []).includes(player.id)) && <Plain className="!h-12 inline-flex items-center justify-center gap-2" onClick={() => navigate(`/run/${id}/deck/${player.id}`)}><ScrollText size={17} /> {(state.lists || []).includes(player.id) ? t('Read the decklist') : t('Write the decklist for them')}</Plain>}
        {(state.phones || []).includes(player.id) && code && <Plain className="!h-12" onClick={free}>{t('New phone: free this name')}</Plain>}
        {state.status !== 'done' && <Plain className="!h-12 !text-bad" onClick={leave}>{signup ? t('Remove from the list') : player.out == null ? t('Drops out') : t('Comes back')}</Plain>}
      </div>
    </BottomSheet>
  );
}

export default function Players({ record, open, setOpen }) {
  const { id, state } = record;
  const [query, setQuery] = useState('');
  const all = records(state);
  const player = open && state.players.find((p) => p.id === open);
  const paid = state.players.filter((p) => p.paid).length;
  const wanted = query.trim().toLowerCase();
  const list = state.players.filter((p) => !wanted || p.name.toLowerCase().includes(wanted)).sort((a, b) => (a.out != null) - (b.out != null) || a.name.localeCompare(b.name));
  return (
    <>
      {state.status !== 'done' && now(state)?.kind !== 'cut' && <Add id={id} state={state} />}
      <p className="text-sm text-muted-foreground mb-1">{crowdText(state)}{(state.fee || paid > 0) && ` · ${t('{0} paid', paid)}`}</p>
      {state.players.length > 20 && <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('Search')} aria-label={t('Search')} className={`${field} my-2`} />}
      {list.map((p) => (
        <div key={p.id} className={`flex items-center border-b border-border/60 last:border-b-0 ${p.out != null ? 'opacity-60' : ''}`}>
          <Face face={faceIn(state)(p.id)} name={p.name} className="w-9 h-9 text-base mr-3" />
          <button onClick={() => setOpen(p.id)} className="flex-1 min-w-0 min-h-[56px] py-2 text-left">
            <span className="flex items-center gap-2 text-[15px] font-medium"><span className="truncate">{p.name}</span>{(state.phones || []).includes(p.id) && <Smartphone size={14} aria-label={t('Joined with a phone')} className="text-muted-foreground flex-shrink-0" />}</span>
            <span className="block text-xs text-muted-foreground truncate">{[p.out != null ? t('Dropped') : state.played.length ? recordText(all.get(p.id)) : '', state.needList && ((state.lists || []).includes(p.id) ? t('Decklist in') : t('No decklist yet')), p.deck].filter(Boolean).join(' · ')}</span>
          </button>
          <button role="switch" aria-checked={Boolean(p.paid)} aria-label={`${p.name}: ${t('Has paid')}`} onClick={() => update(id, (s) => setPlayer(s, p.id, { paid: !p.paid }))} className={`w-12 h-14 grid place-items-center flex-shrink-0 ${p.paid ? 'text-good' : 'text-muted-foreground/50'}`}><CircleDollarSign size={22} /></button>
        </div>
      ))}
      {player && <PlayerSheet key={player.id} record={record} player={player} onClose={() => setOpen(null)} />}
    </>
  );
}
