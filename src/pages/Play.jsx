import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { CheckCheck, FileDown, Hand, HeartPulse, ListOrdered, LogIn, LogOut, Rows3, Scale, ScrollText, Share2, Swords, Trophy } from 'lucide-react';
import BottomSheet, { Heading, Plain, Primary } from '@/components/mtg/BottomSheet';
import LoadingOuphe from '@/components/mtg/LoadingOuphe';
import { useToast } from '@/components/ui/use-toast';
import { t } from '@/lib/i18n';
import { ouphe } from '@/lib/mascot';
import { getSettings } from '@/lib/settings';
import Clock from '~/components/Clock';
import DraftTables from '~/components/DraftTables';
import { ListNotice } from '~/components/ListNotice';
import Matches from '~/components/Matches';
import Page, { Big, Field, Note, Row, Sure } from '~/components/Page';
import Podium from '~/components/Podium';
import Result from '~/components/Result';
import ShareSheet from '~/components/ShareSheet';
import Standings from '~/components/Standings';
import { ConsentRow, ConsentSheet, useAnswer, useCanAnswer } from '~/components/Consent';
import { isLeague } from '~/lib/league';
import { follow as followIts, remember, tellAnswer } from '~/lib/leagues';
import Face, { Crowd, Host } from '~/components/Face';
import { faceIn } from '~/lib/faces';
import { saveName, syncAccount, tellFace } from '~/lib/account';
import { call, isCopy, playerLink } from '~/lib/api';
import { CopyNote, FileSheet } from '~/components/Files';
import { disputed, isBye, isPod, now, records, seatOf, standings } from '~/lib/engine';
import { canStart, seatsOf, startLife } from '~/lib/life';
import { useLive } from '~/lib/live';
import { follow } from '~/lib/watch';
import NewsOffer from '~/components/NewsOffer';
import { forgetPlay, markPlay, playOf, savePlay, usePlays } from '~/lib/store';
import { crowdText, inviteOf, isGiant, nameIn, outcome, pointsText, recordText, roundName, statusText, whatName } from '~/lib/words';

const PROBLEMS = {
  closed: t('Sign-up is closed. Ask the organizer.'), taken: t('That name is taken. Is it you? Pick it from the list, or write it differently.'), name: t('Write your name'),
  gone: t('There is no tournament with this code.'), fixed: t('The organizer has already set this result.'), late: t('That match is over. Look again.'), unknown: t('This phone no longer has your name. Join again.'),
};

function Join({ code, state, look, watch }) {
  const { toast } = useToast();
  const [name, setName] = useState(getSettings().playerName || '');
  const [mate, setMate] = useState('');
  const [deck, setDeck] = useState('');
  const team = isGiant(state);
  const whole = team ? `${name.trim().slice(0, 18)} & ${mate.trim().slice(0, 18)}` : name.trim();
  const [busy, setBusy] = useState(false);
  const phones = state.phones || [];
  const free = state.players.filter((p) => !phones.includes(p.id) && p.out == null);
  const closed = state.closed || state.status === 'done' || now(state)?.kind === 'cut';
  const tag = state.league;
  const can = useCanAnswer(code, Boolean(tag));
  const answered = useAnswer(tag?.lid);
  const [asking, setAsking] = useState(null);
  const [open, setOpen] = useState(true);   // whoever opens the link is asked right away
  // An event of a league: first the question about the statistics, then in. Either answer lets him in.
  const join = (args, called) => { if (tag && can && answered == null) setAsking([args, called]); else enter(args, called); };
  const enter = async (args, called) => {
    setBusy(true);
    try {
      const { token } = playOf(code) || savePlay(code, {});
      const answer = await call('tour_join', { p_code: code, p_token: token, ...args });
      if (answer.problem) toast({ title: PROBLEMS[answer.problem] });
      else {
        await look();
        savePlay(code, { player: answer.player, name: called, title: state.name, ...(tag && { league: tag.lid }) });
        tellFace(code).then(look).catch(() => {});
        if (tag) { followIts(state, called); tellAnswer(code).catch(() => {}); }
        if (args.p_name && !getSettings().playerName) saveName(name.trim()).catch(() => {});   // the first time; later the profile decides
        ouphe('hop');
      }
    } catch { toast({ title: t('No connection. Try again.') }); }
    setBusy(false);
  };
  const what = inviteOf(state);
  const listed = free.length > 0 && state.status !== 'done' && (
      <>
        <Heading>{t('Already on the list?')}</Heading>
        <Note className="mb-2">{t('Tap your name to follow your matches here.')}</Note>
        <div className="flex flex-wrap gap-2">{[...free].sort((a, b) => a.name.localeCompare(b.name)).map((p) => <Plain key={p.id} disabled={busy} className="!h-11" onClick={() => join({ p_player: p.id }, p.name)}>{p.name}</Plain>)}</div>
      </>
    );
  return (
    <>
      {asking && <ConsentSheet league={tag} onClose={() => setAsking(null)} onAnswer={(yes) => { remember(tag.lid, yes); const [args, called] = asking; setAsking(null); enter(args, called); }} />}
      <div className="p-4 rounded-2xl bg-secondary">
        <p className="text-[15px] font-bold first-letter:uppercase">{what.when}</p>
        <p className="mt-0.5 text-sm text-muted-foreground">{what.what}</p>
        <p className="mt-0.5 text-sm text-muted-foreground">{crowdText(state)}</p>
        <Host host={state.host} className="mt-3" />
        {tag && <p className="mt-2 text-sm flex items-center gap-2"><Trophy size={16} className="text-action flex-shrink-0" /> {t('Part of the league {0}', tag.name)}</p>}
        {state.needList && <div className="mt-3"><ListNotice /></div>}
      </div>
      {!closed && <div className="flex mt-4"><Big onClick={() => setOpen(true)}><LogIn size={19} /> {t('Join tournament')}</Big></div>}
      {open && !closed && !asking && (
        <BottomSheet title={t('Join tournament')} onClose={() => setOpen(false)}>
        {state.needList && <div className="mb-4"><ListNotice /><Note className="mt-1.5">{t('After joining you write it here, or paste it. Only the organizer can read it.')}{tag && can && ` ${t('In a league, others see it afterwards only if you agree to the statistics.')}`}</Note></div>}
        <form onSubmit={(e) => { e.preventDefault(); join({ p_name: whole, p_deck: deck }, whole); }} className="grid gap-4 pt-1">
          <Field label={t('Your name')} value={name} onChange={(e) => setName(e.target.value)} maxLength={40} autoComplete="name" autoCapitalize="words" />
          {team && <Field label={t('Your teammate\'s name')} value={mate} onChange={(e) => setMate(e.target.value)} maxLength={18} autoCapitalize="words" hint={t('One phone for the team is enough.')} />}
          <Field label={t('Deck (optional)')} value={deck} onChange={(e) => setDeck(e.target.value)} maxLength={60} hint={t('Only the organizer sees it until the end.')} />
          <Primary type="submit" disabled={busy || !name.trim() || (team && !mate.trim())} className="!h-[52px] !text-base">{t('Join')}</Primary>
          {state.status !== 'signup' && <Note>{t('It has already started: you play from the next round.')}</Note>}
        </form>
        {listed}
        </BottomSheet>
      )}
      {closed && state.status !== 'done' && <Note className="pt-2">{t('Sign-up is closed. Ask the organizer.')}</Note>}
      {closed && listed}
      <Plain className="w-full !h-12 mt-8" onClick={watch}>{t('Just watch')}</Plain>
    </>
  );
}

function MyMatch({ state, me, match, act, busy }) {
  const [editing, setEditing] = useState(false);
  useEffect(() => setEditing(false), [match.id, match.res?.at]);
  const name = nameIn(state);
  const round = now(state);
  const all = records(state);
  const others = match.p.filter((x) => x !== me);
  const { res } = match;
  const report = (data) => act('result', match.id, data);
  const mine = res?.by === me;
  const agreed = res?.ok?.includes(me);
  const against = res?.no?.includes(me);
  const show = !res || editing;
  return (
    <div key={match.id} className="new-round">
      <div className="mt-5 flex items-center gap-4">
        <div className="text-center flex-shrink-0">
          <p className="text-xs text-muted-foreground mb-1">{t('Table')}</p>
          <p data-table className="table-card title !text-[2.6rem] !min-w-[74px] !h-[84px] !rounded-xl">{match.table}</p>
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs text-muted-foreground">{t('You play against')}</p>
          {(isPod(match) ? match.p : others).map((x, i) => (
            <div key={x} className={`flex items-center leading-snug ${isPod(match) ? `gap-2 mt-1 text-base ${x === me ? 'text-action font-bold' : 'font-medium'}` : 'gap-3 mt-1 text-2xl font-bold'}`}><Face face={faceIn(state)(x)} name={name(x)} className={isPod(match) ? 'w-7 h-7 text-xs' : 'w-14 h-14 text-2xl'} /><p className="min-w-0 truncate">{isPod(match) && `${i + 1}. `}{name(x)}{!isPod(match) && <span className="block text-sm font-normal text-muted-foreground">{pointsText(all.get(x)?.points ?? 0)} · {recordText(all.get(x))}</span>}</p></div>
          ))}
          {isPod(match) && <p className="text-xs text-muted-foreground mt-1">{t('Seats in this order. The first one starts.')}</p>}
        </div>
      </div>
      {match.extra > 0 && <p className="mt-3 text-sm text-action font-medium">{t('Your table has {0} more minutes', match.extra)}</p>}
      <div className="mt-6">
        {res && !editing && (
          <div className="text-center border-y border-border/60 py-5" data-result>
            <p className="title">{outcome(match, me)}</p>
            <p className={`mt-1.5 text-sm ${disputed(match) ? 'text-bad' : 'text-muted-foreground'}`}>
              {disputed(match) ? t('You don\'t agree. The organizer decides.') : res.by === 'org' ? t('Set by the organizer') : mine ? (res.ok?.length ? t('Confirmed') : t('Reported by you. It counts unless somebody disagrees.')) : agreed ? t('Confirmed') : t('{0} reported this. Is it right?', name(res.by))}
              {!disputed(match) && (res.by === 'org' || agreed || res.ok?.length > 0) && <CheckCheck size={16} className="inline ml-1.5 text-good" />}
            </p>
            {!mine && res.by !== 'org' && !agreed && (
              <div className="flex gap-2 mt-4">
                {!against && <Plain disabled={busy} className="flex-1 !h-[52px] !text-base" onClick={() => act('no', match.id)}>{t('No')}</Plain>}
                <Big disabled={busy} onClick={() => act('ok', match.id)}>{against ? t('It is right after all') : t('Yes, right')}</Big>
              </div>
            )}
            {mine && <Plain disabled={busy} className="mt-3 !h-11" onClick={() => setEditing(true)}>{t('Change it')}</Plain>}
          </div>
        )}
        {show && (
          <>
            <Heading>{t('How did it go?')}</Heading>
            <Result match={match} cut={round.kind === 'cut'} bestOf={state.bestOf} name={name} me={match.p.indexOf(me)} onPick={report} disabled={busy} />
            {editing && <Plain className="w-full !h-11 mt-3" onClick={() => setEditing(false)}>{t('Cancel')}</Plain>}
          </>
        )}
      </div>
      <Plain disabled={busy} className={`w-full !h-12 mt-6 inline-flex items-center justify-center gap-2 ${match.call ? '!text-bad' : ''}`} onClick={() => act(match.call ? 'quiet' : 'call', match.id)}><Hand size={17} /> {match.call ? t('The organizer is coming. Cancel?') : t('Call the organizer')}</Plain>
    </div>
  );
}

const Say = ({ title, children }) => <div className="pt-8 text-center"><h2 className="title">{title}</h2>{children && <Note className="mt-2 max-w-sm mx-auto">{children}</Note>}</div>;

function Mine({ state, code, me, act, busy }) {
  const player = state.players.find((p) => p.id === me);
  const round = now(state);
  if (state.status === 'done') {
    const place = standings(state).find((r) => r.id === me)?.place;
    return <><Podium state={state} id={code} />{place && <p className="text-center text-lg font-medium">{t('You finished in place {0}', place)}</p>}</>;
  }
  if (player.out != null) return <Say title={t('You dropped out')}>{t('Thanks for playing! Tell the organizer if you want to come back.')}</Say>;
  if (!round) {
    const seat = seatOf(state, me);
    const name = nameIn(state);
    return (
      <>
        <Say title={t('You are in, {0}!', player.name)}>{t('Leave this page open. Your table appears here as soon as the round is paired.')}</Say>
        {seat && <div className="mt-6 text-center border-y border-border/60 py-5"><p className="text-sm text-muted-foreground">{t('Your seat in the draft')}</p><p className="title mt-1">{t('Table {0}, seat {1}', seat.table, seat.seat)}</p><p className="mt-1.5 text-sm text-muted-foreground">{t('Left: {0}. Right: {1}.', name(seat.left), name(seat.right))}</p><div className="mt-4"><DraftTables state={state} only={seat.table} me={me} /></div></div>}
        <p className="group-name mt-8 text-center">{crowdText(state)}</p>
        <div className="text-center"><Crowd people={state.players.slice(0, 80).map((p) => ({ id: p.id, name: p.name, face: faceIn(state)(p.id) }))} /></div>
      </>
    );
  }
  const match = round.matches.find((m) => m.p.includes(me));
  return (
    <>
      <Clock round={round} />
      {!match ? (
        round.kind === 'cut' ? <Say title={t('You are out of the playoffs')}>{t('You can follow the rest under Standings.')}</Say> : <Say title={t('You are on the list')}>{t('You play from the next round. Leave this page open.')}</Say>
      ) : isBye(match) ? <Say title={t('You have a bye')}>{t('Nobody is left to play you this round. It counts as a win, so take a break.')}</Say> : <MyMatch state={state} me={me} match={match} act={act} busy={busy} />}
    </>
  );
}

/** What a player sees, in the app or in any browser. */
export default function Play() {
  const { code: given } = useParams();
  const code = given.toUpperCase();
  const navigate = useNavigate();
  const { toast } = useToast();
  usePlays();
  const play = playOf(code);
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'mine';
  const [watching, setWatching] = useState(isCopy(code));   // a copy is only to look at
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [sharing, setSharing] = useState(false);
  const { state, gone, offline, look, put } = useLive(code, { mine: tab === 'mine' ? play?.player : null });
  const me = state && play?.player && state.players.some((p) => p.id === play.player) && (state.phones || []).includes(play.player) ? play.player : null;

  // A new round: a sound, a buzz and a hop.
  const rounds = useRef(null);
  useEffect(() => {
    if (!state) return;
    if (rounds.current != null && state.played.length > rounds.current && me) { ouphe('hop'); if (tab !== 'mine') setParams({}, { replace: true }); }
    rounds.current = state.played.length;
  }, [state, me, tab, setParams]);

  useEffect(() => { if (me) { follow(code); tellFace(code).catch(() => {}); } }, [me, code]);
  useEffect(() => { if (me && state.league) { if (play.league !== state.league.lid) markPlay(code, { league: state.league.lid }); followIts(state, play.name); tellAnswer(code).catch(() => {}); } }, [me, code, state?.league?.code, play?.name]);   // eslint-disable-line react-hooks/exhaustive-deps
  // Over: it goes into the history of whoever is logged in.
  const over = Boolean(me && state.status === 'done');
  useEffect(() => { if (over) syncAccount(); }, [over]);

  const act = useCallback(async (what, match, data = null) => {
    setBusy(true);
    try {
      const answer = await call('tour_act', { p_code: code, p_token: playOf(code).token, p_do: what, p_match: match || null, p_data: data });
      if (answer.match) put(answer.match);
      if (answer.problem) { toast({ title: PROBLEMS[answer.problem] }); look(); } else if (what === 'result' || what === 'ok') ouphe('hop');
      return !answer.problem;
    } catch (e) { toast({ title: e.offline ? t('No connection. Try again.') : t('That did not work. Look again.') }); return false; } finally { setBusy(false); }
  }, [code, put, look, toast]);
  const leave = async () => {
    if (!await act('drop')) return;
    if (state.status === 'signup') { forgetPlay(code); navigate('/', { replace: true }); }
    look();
  };

  const warning = offline ? t('No connection. This is how it was a moment ago.') : false;
  if (gone) return <Page title={t('Nothing here')} move="search" action={<Big onClick={() => { forgetPlay(code); navigate('/', { replace: true }); }}>{t('Back to the start')}</Big>}><Note className="pt-6 text-center">{t('There is no tournament with this code.')} {t('Check it with the organizer.')}</Note></Page>;
  if (!state) return <Page title={code} offline={offline ? t('No connection. It tries again by itself.') : false}><LoadingOuphe /></Page>;
  if (isLeague(state)) return <Navigate to={`/l/${code}`} replace />;
  const line = `${whatName(state)} · ${statusText(state)}${state.fee && state.status === 'signup' ? ` · ${state.fee}` : ''}`;
  if (!me && !watching && state.status !== 'done') return <Page title={state.name} line={line} offline={warning}><Join code={code} state={state} look={look} watch={() => setWatching(true)} /></Page>;

  const round = now(state);
  const match = me && round?.matches.find((m) => m.p.includes(me));
  const handed = (state.lists || []).includes(me);
  const writes = tab === 'mine' && me && state.needList && !handed && state.status === 'signup';
  const tabs = [
    { id: 'mine', label: me ? t('My match') : t('Now'), Icon: Swords },
    { id: 'pairings', label: t('Pairings'), Icon: Rows3 },
    { id: 'standings', label: t('Standings'), Icon: ListOrdered },
  ];
  return (
    <Page title={state.name} line={line} offline={warning} move={{ mine: 'sword', pairings: 'shuffle', standings: 'star' }[tab]} action={writes && <Big onClick={() => navigate(`/p/${code}/deck`)}><ScrollText size={19} /> {t('Write my decklist')}</Big>} tabs={tabs} tab={tab} onTab={(next) => setParams(next === 'mine' ? {} : { tab: next }, { replace: true })}>
      {tab === 'mine' && me && state.status !== 'done' && <NewsOffer />}
      {tab === 'mine' && (me ? <Mine state={state} code={code} me={me} act={act} busy={busy} /> : (
        <>
          {state.status === 'done' ? <Podium state={state} id={code} /> : round ? <Clock round={round} /> : <Say title={crowdText(state)}>{t('The first round hasn\'t been paired yet.')}</Say>}
          {state.status !== 'done' && !isCopy(code) && <Plain className="w-full !h-12 mt-8" onClick={() => setWatching(false)}>{t('I\'m playing too')}</Plain>}
        </>
      ))}
      {tab === 'mine' && me && state.status !== 'done' && (
        <div className="mt-8">
          {(state.needList || handed) && <Row Icon={ScrollText} title={t('My decklist')} detail={handed ? t('Handed in') : t('Still missing')} onClick={() => navigate(`/p/${code}/deck`)} />}
          {match && canStart(match) && <Row Icon={HeartPulse} title={t('Life counter for this match')} onClick={() => { startLife(seatsOf(state, match, me)); navigate('/play/table'); }} />}
          {state.status === 'signup' && <Row Icon={Share2} title={t('Share the tournament')} detail={t('Bring somebody along')} onClick={() => setSharing(true)} />}
          <Row Icon={Scale} title={t('Rules')} detail={t('What a card does, and its rulings')} onClick={() => navigate('/rules', { state: { back: true } })} />
        </div>
      )}
      {tab === 'mine' && state.league && (
        <div className="mt-6">
          {state.league.code && <Row Icon={Trophy} title={state.league.name} detail={t('Table, events and statistics')} onClick={() => navigate(`/l/${state.league.code}`)} />}
          {me && <ConsentRow code={code} league={state.league} />}
        </div>
      )}
      {tab === 'mine' && me && state.status !== 'done' && state.players.find((p) => p.id === me).out == null && <div><Row Icon={LogOut} bad title={state.status === 'signup' ? t('Leave the tournament') : t('Drop from the tournament')} detail={state.status === 'signup' ? undefined : t('No more rounds for you. Your results stay.')} onClick={() => setLeaving(true)} /></div>}
      {tab === 'mine' && state.status === 'done' && <div className={state.league ? '' : 'mt-6'}><Row Icon={FileDown} title={t('Save as a file')} detail={t('A copy to send around')} onClick={() => setSaving(true)} /></div>}
      {tab === 'mine' && isCopy(code) && !state.league && <CopyNote made={state.copied} code={code} />}
      {saving && <FileSheet state={state} onClose={() => setSaving(false)} />}
      {tab === 'pairings' && (round ? <><h2 className="group-name mb-1">{roundName(state)}</h2><Matches state={state} round={round} me={me} /></> : <Note className="pt-6 text-center">{t('The first round hasn\'t been paired yet.')}</Note>)}
      {tab === 'standings' && <Standings state={state} me={me} />}
      {sharing && <ShareSheet {...inviteOf(state)} code={code} link={playerLink(code)} onClose={() => setSharing(false)} />}
      {leaving && <Sure title={t('Drop out?')} text={state.status === 'signup' ? t('Your name leaves the list.') : t('You get no more matches. Report your current one first.')} yes={state.status === 'signup' ? t('Leave') : t('Drop out')} onYes={leave} onClose={() => setLeaving(false)} />}
    </Page>
  );
}
