import React, { useState } from 'react';
import { Armchair, Pause, Play, Share2, Shuffle } from 'lucide-react';
import BottomSheet, { Heading, Plain } from '@/components/mtg/BottomSheet';
import Stepper from '@/components/play/Stepper';
import { useToast } from '@/components/ui/use-toast';
import { t } from '@/lib/i18n';
import { ouphe } from '@/lib/mascot';
import Clock from '~/components/Clock';
import DraftTables from '~/components/DraftTables';
import { ListNotice } from '~/components/ListNotice';
import Matches from '~/components/Matches';
import { Big, Note, Second, Sure } from '~/components/Page';
import Podium from '~/components/Podium';
import { Crowd } from '~/components/Face';
import { faceIn } from '~/lib/faces';
import Qr from '~/components/Qr';
import ShareSheet from '~/components/ShareSheet';
import Result from '~/components/Result';
import Standings from '~/components/Standings';
import { playerLink } from '~/lib/api';
import { active, addMinutes, answerCall, disputed, enough, finish, isPods, nextStep, now, pauseClock, removePlayer, returnPlayer, seatDraft, seatless, seatRest, setExtra, setResult, startClock, swapSeats } from '~/lib/engine';
import { update } from '~/lib/store';
import { crowdText, drafts, goOn, inviteOf, isGiant, listless, nameIn, open as unfinished, roundName, scoreText } from '~/lib/words';

/** The one big button: whatever comes next. */
export function NextStep({ record: { id, state } }) {
  const [asking, setAsking] = useState(false);
  const step = nextStep(state);
  const last = now(state);
  const left = last ? unfinished(state).length : 0;
  const go = (how, move = 'hop') => { update(id, how); ouphe(move); };
  if (state.status === 'signup') {
    if (!enough(state)) return <Big disabled>{isPods(state) ? t('Three players needed') : isGiant(state) ? t('Two teams needed') : t('Two players needed')}</Big>;
    const missing = listless(state);
    const pair = () => (missing.length ? setAsking(true) : go(goOn));
    const ask = asking && <Sure title={t('Start without all decklists?')} text={t('Still missing: {0}. They can hand it in later.', missing.map((p) => p.name).join(', '))} yes={t('Pair the first round')} onYes={() => go(goOn)} onClose={() => setAsking(false)} />;
    if (drafts(state) && !state.draft) return <><Second onClick={pair}>{t('Pair round {0}', 1)}</Second><Big onClick={() => go(seatDraft, 'shuffle')}><Armchair size={19} /> {t('Seat the draft')}</Big>{ask}</>;
    if (state.draft && seatless(state).length) return <Big onClick={() => go(seatRest)}>{t('Seat the newcomers ({0})', seatless(state).length)}</Big>;
    return <><Big onClick={pair}>{t('Pair the first round')}</Big>{ask}</>;
  }
  if (last?.minutes && !last.start && step === null) return <Big onClick={() => go(startClock)}><Play size={19} /> {t('Start the clock')}</Big>;
  if (step === null) return <Big disabled>{left === 1 ? t('1 match still playing') : t('{0} matches still playing', left)}</Big>;
  if (step === 'end' || (step === 'swiss' && !enough(state))) {
    return (
      <>
        <Big onClick={() => setAsking(true)}>{t('Finish the tournament')}</Big>
        {asking && <Sure title={t('Finish the tournament?')} text={t('Everybody sees the final standings. You can open it again under More.')} yes={t('Finish')} onYes={() => go(finish, 'cash')} onClose={() => setAsking(false)} />}
      </>
    );
  }
  return <Big onClick={() => go((s) => goOn(s, step))}>{step === 'swiss' ? t('Pair round {0}', state.played.length + 1) : last?.kind === 'cut' ? t('Pair the next round') : t('Start the playoffs')}</Big>;
}

function MatchSheet({ record: { id, state }, match, onClose }) {
  const { toast } = useToast();
  const name = nameIn(state);
  const round = now(state);
  const pick = (res) => {
    update(id, (s) => answerCall(setResult(s, match.id, res), match.id));
    onClose();
  };
  const drop = (player) => {
    update(id, (s) => (player.out == null ? removePlayer(s, player.id) : returnPlayer(s, player.id)));
    toast({ title: player.out == null ? t('{0} gets no more matches', player.name) : t('{0} is back', player.name) });
  };
  const { res } = match;
  const claim = res && res.by !== 'org' && match.p.includes(res.by);
  return (
    <BottomSheet title={t('Table {0}', match.table)} onClose={onClose}>
      {match.call && <div className="mb-4 flex items-center gap-3"><p className="flex-1 text-sm text-bad font-medium">{t('{0} is calling', name(match.call.by))}</p><Plain onClick={() => { update(id, (s) => answerCall(s, match.id)); onClose(); }}>{t('Done')}</Plain></div>}
      {claim && <Note className="mb-4">{t('{0} reported this result.', name(res.by))} {disputed(match) && <span className="text-bad">{t('{0} doesn\'t agree. Tap the right result.', res.no.map(name).join(', '))}</span>}</Note>}
      <Result match={match} cut={round.kind === 'cut'} bestOf={state.bestOf} name={name} onPick={pick} />
      {res && <Plain className="w-full !h-12 mt-4" onClick={() => pick(null)}>{t('Remove the result')}{scoreText(match) && ` ${scoreText(match)}`}</Plain>}
      {round.minutes > 0 && (
        <>
          <Heading>{t('Extra time')}</Heading>
          <div className="flex gap-2">{[0, 3, 5, 10].map((n) => <Plain key={n} active={(match.extra || 0) === n} className="flex-1 !h-12" onClick={() => update(id, (s) => setExtra(s, match.id, n))}>{n ? `+${n}` : t('None')}</Plain>)}</div>
        </>
      )}
      <Heading>{t('Leaving the tournament')}</Heading>
      <div className="grid gap-2">{match.p.map((x) => state.players.find((p) => p.id === x)).filter(Boolean).map((p) => <Plain key={p.id} className="!h-12 truncate" onClick={() => drop(p)}>{p.out == null ? t('{0} drops out', p.name) : t('{0} comes back', p.name)}</Plain>)}</div>
    </BottomSheet>
  );
}

/** Who sits where before the first round. Tap two people to change their places. */
function Seating({ record: { id, state } }) {
  const [chosen, setChosen] = useState(null);
  const n = active(state).length;
  const tables = state.draft.length;
  const tap = (x) => { if (chosen && chosen !== x) update(id, (s) => swapSeats(s, chosen, x)); setChosen(chosen ? null : x); };
  return (
    <section data-seating>
      <h2 className="group-name mb-1">{t('Draft seats')}</h2>
      <Note className="mb-3">{chosen ? t('Now tap who changes places with {0}.', nameIn(state)(chosen)) : t('Everybody sees their seat on their phone. Tap two people to change their places. In round 1 you play the person farthest from you.')}</Note>
      <Plain className="w-full max-w-sm mx-auto !h-12 mb-4 flex items-center justify-center gap-2" onClick={() => { update(id, (s) => seatDraft(s, tables)); setChosen(null); ouphe('shuffle'); }}><Shuffle size={17} /> {t('Shuffle the seats')}</Plain>
      <DraftTables state={state} chosen={chosen} onSeat={tap} />
      <div className="grid gap-2 mt-5 text-left">
        <Stepper label={t('Tables')} hint={t('Changing this shuffles the seats')} value={tables} onChange={(by) => { const next = Math.min(Math.max(1, Math.floor(n / 2)), Math.max(1, tables + by)); if (next !== tables) { update(id, (s) => seatDraft(s, next)); setChosen(null); } }} />
      </div>
    </section>
  );
}

function SignUp({ record }) {
  const [sharing, setSharing] = useState(false);
  const { code, state } = record;
  const missing = listless(state).length;
  return (
    <div className="text-center">
      {state.draft && <div className="mb-10"><Seating record={record} /></div>}
      {state.alone ? <Note className="pt-6">{t('Add the players under Players. Everything stays on this phone.')}</Note> : code ? (
        <>
          <Qr text={playerLink(code)} className="w-[min(66vw,16rem)] mx-auto mt-2" />
          <p className="title mt-4 tracking-[0.14em]" data-code>{code}</p>
          {state.needList && <p className="mt-2 mb-2"><ListNotice /></p>}
          <Note className="mt-1">{t('Players scan this with their camera. They don\'t need the app.')}</Note>
          <Plain className="!h-12 mt-3 px-5 inline-flex items-center justify-center gap-2" onClick={() => setSharing(true)}><Share2 size={17} /> {t('Share the tournament')}</Plain>
          {sharing && <ShareSheet {...inviteOf(state)} code={code} link={playerLink(code)} onClose={() => setSharing(false)} />}
        </>
      ) : <Note className="pt-6">{t('The code appears as soon as there is a connection. You can already add players by hand.')}</Note>}
      <p className="group-name mt-6">{crowdText(state)}</p>
      {state.needList && state.players.length > 0 && <p className="mt-1 text-sm">{missing ? t('{0} without a decklist', missing) : t('All decklists are in')}</p>}
      <Crowd people={state.players.slice(-40).reverse().map((p) => ({ id: p.id, name: p.name, face: faceIn(state)(p.id) }))} />
    </div>
  );
}

export default function Round({ record, open, setOpen }) {
  const { id, state } = record;
  const round = now(state);
  if (state.status === 'done') return <><Podium state={state} id={id} /><Standings state={state} /></>;
  if (!round) return <SignUp record={record} />;
  const match = open && round.matches.find((m) => m.id === open);
  const running = round.start && round.left == null;
  return (
    <>
      <Clock round={round}>
        {(round.start || round.left != null) && (
          <div className="flex justify-center gap-2 mt-3">
            <Plain onClick={() => update(id, running ? pauseClock : startClock)} className="!h-11 inline-flex items-center gap-2">{running ? <Pause size={16} /> : <Play size={16} />} {running ? t('Pause') : t('Continue')}</Plain>
            {[-1, 1, 5].map((n) => <Plain key={n} className="!h-11 min-w-[48px]" aria-label={t('{0} minutes', n > 0 ? `+${n}` : n)} onClick={() => update(id, (s) => addMinutes(s, n))}>{n > 0 ? `+${n}` : '−1'}</Plain>)}
          </div>
        )}
      </Clock>
      <h2 className="group-name mt-5 mb-1">{roundName(state)}</h2>
      <Matches state={state} round={round} onPick={setOpen} unfinishedFirst />
      {match && <MatchSheet record={record} match={match} onClose={() => setOpen(null)} />}
    </>
  );
}
