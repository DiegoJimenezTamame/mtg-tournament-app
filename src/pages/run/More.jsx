import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Armchair, ArrowLeftRight, HeartPulse, Scale, DoorClosed, DoorOpen, FileDown, Flag, FlagOff, KeyRound, MonitorPlay, RotateCcw, Share2, Shuffle, SlidersHorizontal, Trash2, Trophy } from 'lucide-react';
import BottomSheet, { Heading, Plain, Primary } from '@/components/mtg/BottomSheet';
import { useToast } from '@/components/ui/use-toast';
import { t } from '@/lib/i18n';
import { Field, field, Note, Row, Sure, Toggle } from '~/components/Page';
import HostToggle from '~/components/HostToggle';
import Kind from '~/components/Kind';
import Qr from '~/components/Qr';
import { FileSheet } from '~/components/Files';
import ShareSheet from '~/components/ShareSheet';
import { ownerLink, playerLink, screenLink, tvAddress } from '~/lib/api';
import { dropRound, finish, isBye, now, reopen, setUp, swapPlayers } from '~/lib/engine';
import { useSend } from '~/lib/send';
import { forget, update, useLeagues } from '~/lib/store';
import { drafts, goOn, inviteOf, kindOf, nameIn, pairingsText, roundName, takeBack, toField } from '~/lib/words';
import { Rules } from '~/pages/New';

export function LinkSheet({ title, text, link, onClose, open }) {
  const send = useSend();
  return (
    <BottomSheet title={title} onClose={onClose}>
      <Note>{text}</Note>
      <Qr text={link} className="w-[min(60vw,14rem)] mx-auto my-4" />
      <p className="text-xs text-muted-foreground text-center break-all select-text mb-4">{link}</p>
      <div className="flex gap-2">
        {open && <Plain className="flex-1 !h-12" onClick={open}>{t('Open here')}</Plain>}
        <Primary className="flex-1 !h-12" onClick={() => send(title, link)}>{t('Share')}</Primary>
      </div>
    </BottomSheet>
  );
}

function SwapSheet({ id, state, onClose }) {
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const name = nameIn(state);
  const free = now(state).matches.filter((m) => !m.res);
  const seat = (m) => (isBye(m) ? t('Bye') : t('Table {0}', m.table));
  const pick = (value, set, not) => (
    <select value={value} onChange={(e) => set(e.target.value)} aria-label={t('Player')} className={field}>
      <option value="">{t('Player')}</option>
      {free.filter((m) => !not || !m.p.includes(not)).flatMap((m) => m.p.map((x) => <option key={x} value={x}>{name(x)} ({seat(m)})</option>))}
    </select>
  );
  return (
    <BottomSheet title={t('Swap two players')} onClose={onClose} footer={<Primary className="w-full !h-12" disabled={!a || !b} onClick={() => { update(id, (s) => swapPlayers(s, a, b)); onClose(); }}>{t('Swap')}</Primary>}>
      <Note className="mb-3">{t('They change places in this round. Only matches without a result.')}</Note>
      <div className="grid gap-2">{pick(a, (v) => { setA(v); setB(''); })}{pick(b, setB, a)}</div>
    </BottomSheet>
  );
}

function EditSheet({ id, state, onClose }) {
  const [value, setValue] = useState(state);
  const set = (changes) => setValue((old) => ({ ...old, ...changes }));
  const started = state.played.length > 0;
  const save = () => {
    const { name, when, host, kind, format, structure, cut, rounds, bestOf, minutes, points, fee, alone, needList } = value;
    update(id, (s) => setUp(s, { name: name.trim() || s.name, when: when || null, host: host || null, kind: kind || kindOf(value), format, structure, needList: Boolean(needList && !alone), draft: drafts(value) ? s.draft : null, cut, rounds, bestOf, minutes, points, fee: fee.trim(), alone, ...(rounds !== s.rounds && { auto: false }) }));
    onClose();
  };
  return (
    <BottomSheet title={t('Change the tournament')} tall onClose={onClose} footer={<Primary className="w-full !h-12" onClick={save}>{t('Save')}</Primary>}>
      <Field label={t('Name')} value={value.name} onChange={(e) => set({ name: e.target.value })} maxLength={60} />
      <div className="mt-4"><Field label={t('Date and time')} type="datetime-local" value={value.when ? toField(value.when) : ''} onChange={(e) => set({ when: Date.parse(e.target.value) || null })} /></div>
      <Kind value={value} set={set} started={started} />
      <Rules value={value} set={set} started={started} />
      <HostToggle value={value.host} set={(host) => set({ host })} />
      {started && <Note className="mt-3">{t('New minutes count from the next round.')}</Note>}
      <div className="mt-5"><Field label={t('Entry fee')} value={value.fee || ''} onChange={(e) => set({ fee: e.target.value })} placeholder={t('Free')} maxLength={40} /></div>
      {state.alone && <div className="mt-3"><Toggle label={t('Players can join with their phone')} checked={!value.alone} onChange={(on) => set({ alone: !on })} /></div>}
      {!value.alone && <div className="mt-3"><Toggle label={t('Decklist required')} hint={t('Said next to the code. Players write their list on their phone, and only you can read it.')} checked={Boolean(value.needList)} onChange={(needList) => set({ needList })} /></div>}
    </BottomSheet>
  );
}

export default function More({ record }) {
  const { id, code, key, state } = record;
  const navigate = useNavigate();
  const { toast } = useToast();
  const send = useSend();
  const [sheet, setSheet] = useState('');
  const close = () => setSheet('');
  const league = useLeagues().find((r) => state.league && r.state.lid === state.league.lid);
  const round = now(state);
  const signup = state.status === 'signup';
  const playing = state.status === 'playing';
  const results = round?.matches.some((m) => m.res);
  const firstOfKind = round && (round.kind === 'swiss' || state.played.length === 1);
  const again = () => { update(id, (s) => goOn(dropRound(s), round.kind)); toast({ title: t('Paired again') }); };
  const link = (Icon, title, detail, name) => <Row Icon={Icon} title={title} detail={detail} onClick={() => setSheet(name)} />;
  return (
    <>
      {code && !state.alone && (
        <>
          <Heading>{t('Share')}</Heading>
          {link(Share2, t('Share the tournament'), t('A picture with the QR code and the link, for WhatsApp and others'), 'invite')}
          {link(MonitorPlay, t('Show it on a TV'), t('Clock, pairings and standings, big'), 'tv')}
          {link(KeyRound, t('Second organizer'), t('Another phone that can do everything'), 'owner')}
        </>
      )}
      {league && <><Heading>{t('League')}</Heading><Row Icon={Trophy} title={league.state.name} detail={t('Table, events and statistics')} onClick={() => navigate(`/league/${league.id}`)} /></>}
      <Heading>{t('At hand')}</Heading>
      <Row Icon={Scale} title={t('Rules')} detail={t('What a card does, and its rulings')} onClick={() => navigate('/rules', { state: { back: true } })} />
      <Row Icon={HeartPulse} title={t('Life counter')} onClick={() => navigate('/play', { state: { back: true } })} />
      <Heading>{t('Tournament')}</Heading>
      {state.players.length > 0 && link(FileDown, t('Save as a file'), t('A copy to send around, or a backup'), 'file')}
      {playing && <Row Icon={Share2} title={t('Share the pairings as text')} onClick={() => send(state.name, pairingsText(state))} />}
      {link(SlidersHorizontal, t('Change the tournament'), t('Name, rounds, minutes, entry fee'), 'edit')}
      {signup && state.draft && <Row Icon={Armchair} title={t('Undo the draft seats')} right={<span />} onClick={() => update(id, (s) => setUp(s, { draft: null }))} />}
      {playing && round.matches.filter((m) => !m.res).length > 1 && link(ArrowLeftRight, t('Swap two players'), t('In this round'), 'swap')}
      {playing && firstOfKind && link(Shuffle, t('Pair this round again'), t('New opponents for everybody'), 'again')}
      {playing && link(RotateCcw, t('Undo this round'), t('Back to how it was before'), 'undo')}
      {state.status !== 'done' && !state.alone && <Row Icon={state.closed ? DoorOpen : DoorClosed} title={state.closed ? t('Open sign-up') : t('Close sign-up')} detail={state.closed ? t('Only you can add players now') : t('Nobody else can join by phone')} right={<span />} onClick={() => update(id, (s) => setUp(s, { closed: !s.closed }))} />}
      {playing && link(Flag, t('Finish now'), t('With the standings as they are'), 'finish')}
      {state.status === 'done' && state.played.length > 0 && <Row Icon={FlagOff} title={t('Open it again')} right={<span />} onClick={() => update(id, reopen)} />}
      <Row Icon={Trash2} bad title={t('Delete')} onClick={() => setSheet('delete')} />

      {sheet === 'file' && <FileSheet record={record} onClose={close} />}
      {sheet === 'invite' && <ShareSheet {...inviteOf(state)} code={code} link={playerLink(code)} onClose={close} />}
      {sheet === 'tv' && <LinkSheet title={t('Show it on a TV')} text={`${t('Open this link on the computer or TV of the shop.')} ${t('Or type {0} on the TV, and there the code {1}.', tvAddress(), code)}`} link={screenLink(code)} onClose={close} open={() => navigate(`/screen/${code}`)} />}
      {sheet === 'owner' && <LinkSheet title={t('Second organizer')} text={t('Whoever opens this link can change everything, even delete it. Only show it to someone you trust.')} link={ownerLink(code, key)} onClose={close} />}
      {sheet === 'edit' && <EditSheet id={id} state={state} onClose={close} />}
      {sheet === 'swap' && <SwapSheet id={id} state={state} onClose={close} />}
      {sheet === 'again' && <Sure title={t('Pair this round again?')} text={results ? t('The results of this round are lost.') : t('Everybody gets a new opponent. Tell them if they already sat down.')} yes={t('Pair again')} onYes={again} onClose={close} />}
      {sheet === 'undo' && <Sure title={t('Undo this round?')} text={results ? t('The results of this round are lost.') : t('The pairings disappear from all phones.')} yes={t('Undo {0}', roundName(state))} onYes={() => update(id, takeBack)} onClose={close} />}
      {sheet === 'finish' && <Sure title={t('Finish the tournament?')} text={t('Everybody sees the final standings. You can open it again under More.')} yes={t('Finish')} onYes={() => update(id, finish)} onClose={close} />}
      {sheet === 'delete' && <Sure title={t('Delete this tournament?')} text={state.alone ? t('It is gone for good.') : t('It is gone for good, also for the players.')} yes={t('Delete')} onYes={() => { forget(id); navigate('/', { replace: true }); }} onClose={close} />}
    </>
  );
}
