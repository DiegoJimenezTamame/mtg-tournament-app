import React, { useEffect, useMemo, useState } from 'react';
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { CalendarRange, ChartNoAxesCombined, Crown, Eye, FileDown, FlagOff, GitMerge, KeyRound, Link2, ListOrdered, MoreHorizontal, Plus, Printer, Repeat, Share2, SlidersHorizontal, Trash2, Trophy } from 'lucide-react';
import BottomSheet, { Heading, Plain, Primary } from '@/components/mtg/BottomSheet';
import LoadingOuphe from '@/components/mtg/LoadingOuphe';
import { Choices } from '@/components/play/Stepper';
import { t } from '@/lib/i18n';
import { ConsentRow } from '~/components/Consent';
import NewsOffer from '~/components/NewsOffer';
import Face, { Host } from '~/components/Face';
import { CopyNote, FileSheet } from '~/components/Files';
import LeagueCalendar from '~/components/LeagueCalendar';
import LeagueStats, { ListSheet, Placed, PlayerSheet, Table } from '~/components/LeagueStats';
import ShareSheet from '~/components/ShareSheet';
import WhoSees, { itemName, ruleText } from '~/components/WhoSees';
import Page, { Big, Field, field, Note, Row, Second, Sure } from '~/components/Page';
import { call, isCopy, isDemo, leagueLink, ownerLink } from '~/lib/api';
import { agrees, answer, champion, dropEvent, ended, facesOf, isLeague, isOver, joinPlayers, isOpen, ITEMS, listOf, maySee, nextPeriod, nextUp, partPlayers, plain, rate, real, renamePlayer, rulesOf, setLeague, table, worth } from '~/lib/league';
import { newEid, nextSeason, refresh, tagOf } from '~/lib/leagues';
import { useLive } from '~/lib/live';
import { dropPhotos } from '~/lib/poster';
import { followLeague, followOf, forget, unfollow, update, useEvery, useMine, usePlays, useRecord } from '~/lib/store';
import { atText, day, eventsText, formatName, playersText, pointsText, share, spanText, wld } from '~/lib/words';
import { LinkSheet } from '~/pages/run/More';
import { LeagueRules } from '~/pages/LeagueForm';
import { orders } from '~/pages/Poster';

const lineOf = (s) => [s.format && formatName(s.format), spanText(s), isOver(s) && t('Finished')].filter(Boolean).join(' · ');

function Ranks({ league, me, onPlayer }) {
  const rows = useMemo(() => table(league), [league]);
  const winner = champion(league);
  const cut = league.finalists && rows.length > league.finalists ? league.finalists : 0;
  if (!rows.length) return <Note className="pt-6 text-center">{t('The table fills up when the first event is over.')}</Note>;
  const events = league.events.filter((e) => e.done && !e.final).reverse();
  return (
    <>
      {winner && <div data-champion className="mb-4 p-4 rounded-2xl bg-pick flex items-center gap-3"><Crown size={26} className="text-action" /><Face face={facesOf(league)(winner.id)} name={winner.name} className="w-14 h-14 text-2xl ring-4 ring-action" /><span><span className="block text-xs">{t('Champion of the league')}</span><b className="title !text-[1.35rem]">{winner.name}</b></span></div>}
      <Table
        label={t('Standings')} first={<><span className="inline-block w-7 mr-2 text-center">#</span>{t('Player')}</>} rows={rows} onRow={(r) => onPlayer(r.id)} mark={(r) => r.id === me}
        name={(r) => <Placed place={r.place} name={r.name} face={facesOf(league)(r.id)} small={cut && r.place <= cut && !winner ? t('In the final') : ''} />}
        columns={[[t('Points'), (r) => <b className="text-base">{r.points}</b>], [t('Events'), (r) => r.events], [t('Record'), wld], [t('Won'), (r) => share(rate(r))], [t('1st'), (r) => r.firsts || '–'], ['OMW', (r) => share(r.omw)],
          ...events.map((e, i) => [`${day(e.at).replace(/,? ?\d{4}.*$/, '')}${' '.repeat(i)}`, (r) => { const x = r.rows.find((y) => y.event.id === e.id); return x ? <span className={r.counted.has(e.id) ? '' : 'opacity-50 line-through'}>{x.points}</span> : '–'; }])]}
      />
      <p className="mt-4 text-xs text-muted-foreground">
        {t('{0} for taking part, {1} for a win, {2} for a draw.', league.points.play, league.points.win, league.points.draw)}
        {(league.points.first || league.points.second || league.points.semi) ? ` ${t('Extra: {0} for 1st, {1} for 2nd, {2} for 3rd and 4th.', league.points.first, league.points.second, league.points.semi)}` : ''}
        {league.best ? ` ${t('The best {0} events count.', league.best)}` : ''} {t('When level: first places, matches won, OMW.')}
      </p>
    </>
  );
}

function EventSheet({ league, event, onPlayer, onOpen, onRemove, onClose }) {
  const names = new Map(league.players.map((p) => [p.id, p.name]));
  const [list, setList] = useState(null);
  const [sure, setSure] = useState(false);
  return (
    <BottomSheet title={event.name} tall onClose={onClose}>
      <p className="text-sm text-muted-foreground">{[day(event.at), event.format && formatName(event.format), playersText(event.rows.length), event.final && t('Final')].filter(Boolean).join(' · ')}</p>
      <div className="mt-3">
        {event.rows.map((r) => {
          const had = listOf(league, r.p, event.id);
          return (
            <div key={r.p} className="flex items-center gap-3 min-h-[52px] py-1.5 border-b border-border/60 last:border-b-0">
              <b className="w-7 text-center text-base">{r.place}</b><Face face={facesOf(league)(real(league, r.p))} name={names.get(real(league, r.p))} className="w-8 h-8 text-sm" />
              <button onClick={() => onPlayer(real(league, r.p))} className="flex-1 min-w-0 min-h-[40px] text-left"><span className="block text-[15px] font-medium truncate">{names.get(real(league, r.p))}</span>{r.deck && <span className="block text-xs text-muted-foreground truncate">{r.deck}</span>}</button>
              {had && <Plain className="!h-9 !text-xs" onClick={() => setList({ title: r.deck || event.name, line: names.get(real(league, r.p)), list: had })}>{t('Decklist')}</Plain>}
              <span className="text-right text-sm tabular-nums"><b className="block">{wld({ ...r, w: r.w + r.b })}</b>{!event.final && <span className="text-xs text-muted-foreground">{pointsText(worth(league.points, r))}</span>}</span>
            </div>
          );
        })}
      </div>
      <div className="flex gap-2 mt-5">
        {onOpen && <Plain className="flex-1 !h-12" onClick={onOpen}>{t('Open the tournament')}</Plain>}
        {onRemove && <Plain className="flex-1 !h-12 !text-bad" onClick={() => setSure(true)}>{t('Take it out of the league')}</Plain>}
      </div>
      {sure && <Sure title={t('Take it out of the league?')} text={t('Its results no longer count. The tournament itself stays.')} yes={t('Take it out')} onYes={() => { onRemove(); onClose(); }} onClose={() => setSure(false)} />}
      {list && <ListSheet {...list} onClose={() => setList(null)} />}
    </BottomSheet>
  );
}

function Events({ league, own, onPlayer }) {
  const navigate = useNavigate();
  const runs = useMine();
  const plays = usePlays();
  const [open, setOpen] = useState('');
  const event = league.events.find((e) => e.id === open);
  const here = (e) => { const r = runs.find((x) => x.state.eid === e.id); return r ? `/run/${r.id}` : null; };
  const go = (e) => here(e) || (e.code ? `/p/${e.code}` : null);
  const calendar = <LeagueCalendar league={league} own={own} />;
  if (!league.events.length) return <>{calendar}<Note className="pt-6 text-center">{own ? t('No events yet. Make the first one with the button below.') : t('No events yet.')}</Note></>;
  const names = new Map(league.players.map((p) => [p.id, p.name]));
  const remove = own && ((e) => { const r = runs.find((x) => x.state.eid === e.id); update(own.id, (s) => dropEvent(s, e.id)); if (r) update(r.id, (s) => { const { league: _, eid: __, ...rest } = s; return { ...rest, edit: (s.edit || 0) + 1 }; }); });
  return (
    <>
      {calendar}
      <Heading>{t('Events')}</Heading>
      {[...league.events].reverse().map((e) => {
        const first = e.rows.find((r) => r.place === 1);
        const mine = plays.some((p) => p.code === e.code);
        return <Row key={e.id} Icon={e.final ? Trophy : undefined} title={e.name} detail={[day(e.at), e.format && formatName(e.format), e.done ? playersText(e.rows.length) : t('Going on'), first && t('{0} won', names.get(real(league, first.p))), !e.done && mine && t('You are in')].filter(Boolean).join(' · ')} onClick={() => (e.done ? setOpen(e.id) : go(e) && navigate(go(e)))} />;
      })}
      {event && <EventSheet league={league} event={event} onPlayer={onPlayer} onOpen={go(event) && (() => navigate(go(event)))} onRemove={remove && (() => remove(event))} onClose={() => setOpen('')} />}
    </>
  );
}

function OwnPlayer({ record, id, onClose }) {
  const { state: league } = record;
  const p = league.players.find((x) => x.id === id);
  const [name, setName] = useState(p.name);
  const [into, setInto] = useState('');
  const others = league.players.filter((x) => real(league, x.id) === x.id && x.id !== id).sort((a, b) => a.name.localeCompare(b.name));
  const joined = league.players.filter((x) => x.id !== id && real(league, x.id) === id);
  return (
    <>
      <Heading>{t('For the organizer')}</Heading>
      <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); const next = name.trim().replace(/\s+/g, ' '); if (next && next !== p.name) update(record.id, (s) => renamePlayer(s, id, next, Date.now())); }}>
        <div className="flex-1"><Field label={t('Name')} value={name} onChange={(e) => setName(e.target.value)} maxLength={40} /></div><Primary type="submit" className="!h-12" disabled={!name.trim() || name.trim() === p.name}>{t('Save')}</Primary>
      </form>
      {others.length > 0 && (
        <div className="mt-4">
          <span className="text-sm font-medium mb-1.5 block">{t('The same person as')}</span>
          <div className="flex gap-2"><select aria-label={t('The same person as')} value={into} onChange={(e) => setInto(e.target.value)} className={field}><option value="">–</option>{others.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select><Primary className="!h-12" disabled={!into} onClick={() => { update(record.id, (s) => joinPlayers(s, id, into)); onClose(); }}>{t('Join')}</Primary></div>
          <Note className="mt-1.5">{t('For somebody who signed up with two names. The results are added up.')}</Note>
        </div>
      )}
      {joined.map((x) => <Row key={x.id} Icon={GitMerge} title={t('Also {0}', x.name)} detail={t('Tap to separate them again')} onClick={() => update(record.id, (s) => partPlayers(s, x.id))} />)}
      {agrees(p) && <Plain className="w-full !h-auto min-h-[48px] py-2 mt-4" onClick={() => update(record.id, (s) => answer(s, id, false, 'org', Date.now()))}>{t('Take the data out of the statistics')}</Plain>}
    </>
  );
}

const seenText = (league) => { const rules = rulesOf(league); const all = [...new Set(ITEMS.map((x) => ruleText(x, rules[x])))]; return all.length === 1 ? all[0] : ITEMS.filter((x) => !isOpen({ ...rulesOf({}), [x]: rules[x] })).map((x) => `${itemName(x)}: ${ruleText(x, rules[x])}`).slice(0, 2).join('; '); };
function OwnMore({ record }) {
  const navigate = useNavigate();
  const { id, code, key, state: league } = record;
  const runs = useMine();
  const [sheet, setSheet] = useState('');
  const [value, setValue] = useState(league);
  const [title, setTitle] = useState('');
  const close = () => setSheet('');
  const free = runs.filter((r) => !r.state.league && r.state.players.length && !r.lost);
  const over = isOver(league);
  const locked = league.players.some(agrees) ? rulesOf(league) : null;
  const save = () => { const { name, host, format, best, finalists, points, period, from, to } = value; update(id, (s) => setLeague(s, { name: name.trim() || s.name, host: host || null, format, best, finalists, points, period, from, to })); close(); };
  const saveSee = () => { const { show, private: closed, order } = value; update(id, (s) => setLeague(s, { ...(show && { show, private: closed }), order: order || 'final' })); close(); };
  const next = nextPeriod(league);
  const usual = next.from ? `${league.name.split(' · ')[0]} · ${spanText({ ...next, period: league.period }, true)}` : `${league.name} 2`;
  return (
    <>
      {code && (
        <>
          <Heading>{t('Share')}</Heading>
          <Row Icon={Share2} title={t('Show the league to the players')} detail={t('Code {0}: table, events and statistics', code)} onClick={() => setSheet('share')} />
          <Row Icon={KeyRound} title={t('Second organizer')} detail={t('Another phone that can do everything')} onClick={() => setSheet('owner')} />
        </>
      )}
      <Heading>{t('League')}</Heading>
      <Row Icon={Printer} title={t('Poster of the best')} detail={t('To print, with their stats and photos')} onClick={() => navigate(`/league/${id}/poster`)} />
      <Row Icon={SlidersHorizontal} title={t('Change the league')} detail={t('Name, duration, points')} onClick={() => { setValue(league); setSheet('edit'); }} />
      <Row Icon={Eye} title={t('Who sees what')} detail={seenText(league)} onClick={() => { setValue(league); setSheet('see'); }} />
      <Row Icon={FileDown} title={t('Save as a file')} detail={t('A copy to send around, or a backup')} onClick={() => setSheet('file')} />
      {free.length > 0 && <Row Icon={Link2} title={t('Add a tournament you already ran')} detail={t('Its results count too')} onClick={() => setSheet('add')} />}
      <Row Icon={Repeat} title={t('Start the next season')} detail={t('The same people and rules, and a new table')} onClick={() => { setTitle(usual); setSheet('next'); }} />
      <Row Icon={over ? FlagOff : Trophy} title={over ? t('Open it again') : t('End the league')} detail={over ? undefined : t('With the table as it is')} right={<span />} onClick={() => update(id, (s) => setLeague(s, { status: over ? 'league' : 'league-end' }))} />
      <Row Icon={Trash2} bad title={t('Delete')} onClick={() => setSheet('delete')} />
      {sheet === 'file' && <FileSheet record={record} onClose={close} />}
      {sheet === 'share' && <ShareSheet kind="league" host={league.host} title={league.name} when={spanText(league)} what={league.format ? formatName(league.format) : ''} code={code} link={leagueLink(code)} onClose={close} />}
      {sheet === 'owner' && <LinkSheet title={t('Second organizer')} text={t('Whoever opens this link can change everything, even delete it. Only show it to someone you trust.')} link={ownerLink(code, key)} onClose={close} />}
      {sheet === 'edit' && <BottomSheet title={t('Change the league')} tall onClose={close} footer={<Primary className="w-full !h-12" onClick={save}>{t('Save')}</Primary>}><Field label={t('Name')} value={value.name} onChange={(e) => setValue({ ...value, name: e.target.value })} maxLength={60} /><LeagueRules value={value} set={(c) => setValue((old) => ({ ...old, ...c }))} /></BottomSheet>}
      {sheet === 'see' && <BottomSheet title={t('Who sees what')} tall onClose={close} footer={<Primary className="w-full !h-12" onClick={saveSee}>{t('Save')}</Primary>}><WhoSees value={value} set={(c) => setValue((old) => ({ ...old, ...c }))} locked={locked} /><Heading>{t('Order on the poster')}</Heading><Choices label={t('Order on the poster')} value={value.order || 'final'} onChange={(order) => setValue((old) => ({ ...old, order }))} options={orders()} /><Note className="mt-2">{t('Whoever looks at the poster can switch between both.')}</Note></BottomSheet>}
      {sheet === 'add' && <BottomSheet title={t('Add a tournament you already ran')} tall onClose={close}>{free.map((r) => <Row key={r.id} title={r.state.name} detail={[r.state.made && day(r.state.made), playersText(r.state.players.length)].filter(Boolean).join(' · ')} right={<Plus size={18} className="text-action" />} onClick={() => { update(r.id, (s) => ({ ...s, eid: newEid(), league: tagOf(record), edit: (s.edit || 0) + 1 })); close(); }} />)}<Note className="mt-3">{t('Its players haven\'t been asked, so nothing of them goes into the statistics until they agree.')}</Note></BottomSheet>}
      {sheet === 'next' && <BottomSheet title={t('Start the next season')} onClose={close}><Note className="mb-4">{t('This league ends and stays as it is. In the new one everybody is asked again about the statistics.')}</Note><Field label={t('Name')} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} /><Primary className="w-full !h-[52px] !text-base mt-4" onClick={() => navigate(`/league/${nextSeason(record, title.trim() || usual)}`, { replace: true })}>{t('Start')}</Primary></BottomSheet>}
      {sheet === 'delete' && <Sure title={t('Delete this league?')} text={t('The table and all statistics are gone for good. Its tournaments stay.')} yes={t('Delete')} onYes={() => { runs.filter((r) => r.state.league?.lid === league.lid).forEach((r) => update(r.id, (s) => { const { league: _, eid: __, ...rest } = s; return { ...rest, edit: (s.edit || 0) + 1 }; })); dropPhotos(league.lid); forget(id); navigate('/', { replace: true }); }} onClose={close} />}
    </>
  );
}

const tabsOf = (own, stats) => [
  { id: 'table', label: t('Standings'), Icon: ListOrdered }, { id: 'events', label: t('Events'), Icon: CalendarRange },
  ...(stats ? [{ id: 'stats', label: t('Statistics'), Icon: ChartNoAxesCombined }] : []), ...(own ? [{ id: 'more', label: t('More'), Icon: MoreHorizontal }] : []),
];
const MOVES = { table: 'star', events: 'scroll', stats: 'search', more: 'gear' };

/** The league of the organizer. */
export function OwnLeague() {
  const { id } = useParams();
  const navigate = useNavigate();
  const record = useRecord(id);
  const [params, setParams] = useSearchParams();
  const [player, setPlayer] = useState('');
  useEvery(8000, () => refresh(id), [id]);
  if (!record || !isLeague(record.state)) return <Navigate to="/" replace />;
  const { state: league } = record;
  if (record.lost) return <Page title={league.name} action={<Big onClick={() => { forget(id); navigate('/', { replace: true }); }}>{t('Remove it from this phone')}</Big>}><Note className="pt-6 text-center">{t('This league was deleted on another phone.')}</Note></Page>;
  const tab = params.get('tab') || 'table';
  const ranks = league.finalists ? table(league) : [];
  const over = ended(league, Date.now());
  const final = league.finalists && ranks.length >= 2 && !league.events.some((e) => e.final) && league.events.every((e) => e.done);
  const add = <Big onClick={() => navigate(`/new?league=${id}`)}><Plus size={20} /> {t('New event')}</Big>;
  const play = final && <Second onClick={() => navigate(`/new?league=${id}&final=1`)}><Trophy size={18} /> {t('Final')}</Second>;
  return (
    <Page title={league.name} line={lineOf(league)} move={MOVES[tab]} offline={record.offline ? t('No connection. Everything is kept on this phone and sent later.') : false} tabs={tabsOf(true, true)} tab={tab} onTab={(x) => setParams(x === 'table' ? {} : { tab: x }, { replace: true })} action={tab === 'table' || tab === 'events' ? (!isOver(league) || play) && <>{play}{!isOver(league) && add}</> : false}>
      {over && !isOver(league) && tab === 'table' && <Note className="mb-3">{t('The time of this league is up. Play the final, or start the next season under More.')}</Note>}
      {tab === 'table' && <Ranks league={league} onPlayer={setPlayer} />}
      {tab === 'table' && champion(league) && <Plain className="w-full !h-12 mt-5 inline-flex items-center justify-center gap-2" onClick={() => navigate(`/league/${id}/poster`)}><Printer size={17} /> {t('Poster of the best')}</Plain>}
      {tab === 'events' && <Events league={league} own={record} onPlayer={setPlayer} />}
      {tab === 'stats' && <LeagueStats league={league} onPlayer={setPlayer} />}
      {tab === 'more' && <OwnMore record={record} />}
      {player && <PlayerSheet key={player} league={league} id={player} onClose={() => setPlayer('')}><OwnPlayer record={record} id={player} onClose={() => setPlayer('')} /></PlayerSheet>}
    </Page>
  );
}

/** The league as everybody else sees it. */
export default function League() {
  const code = useParams().code.toUpperCase();
  const navigate = useNavigate();
  const [sharing, setSharing] = useState(false);
  const [saving, setSaving] = useState(false);
  const { state: league, gone, offline } = useLive(code, { ms: 20000 });
  const plays = usePlays();
  const [params, setParams] = useSearchParams();
  const [player, setPlayer] = useState('');
  const follow = followOf(code);
  useEffect(() => { if (league && isLeague(league) && !isDemo(code) && !isCopy(code)) followLeague(code, { name: league.name, lid: league.lid }); }, [code, league]);
  if (gone) return <Page title={t('Nothing here')} move="search" action={<Big onClick={() => { unfollow(code); navigate('/', { replace: true }); }}>{t('Back to the start')}</Big>}><Note className="pt-6 text-center">{t('There is no league with this code any more.')}</Note></Page>;
  if (!league) return <Page title={follow?.name || code} offline={offline ? t('No connection. It tries again by itself.') : false}><LoadingOuphe /></Page>;
  if (!isLeague(league)) return <Navigate to={`/p/${code}`} replace />;
  const tab = params.get('tab') || 'table';
  const found = follow?.as && league.players.find((p) => plain(p.name) === plain(follow.as) || (p.also || []).includes(plain(follow.as)));
  const me = found && real(league, found.id);
  const row = me && table(league).find((r) => r.id === me);
  const mine = plays.find((p) => p.player && p.league === league.lid);
  const next = nextUp(league, Date.now());
  const group = league.within ? 'in' : 'all';
  const rules = rulesOf(league);
  const stats = ITEMS.some((x) => x !== 'poster' && (rules[x].who === 'all' || (league.within && rules[x].who === 'in')));
  return (
    <Page title={league.name} line={lineOf(league)} move={MOVES[tab]} offline={offline ? t('No connection. This is how it was a moment ago.') : false} tabs={tabsOf(false, stats)} tab={tab} onTab={(x) => setParams(x === 'table' ? {} : { tab: x }, { replace: true })}>
      {tab === 'table' && <Host host={league.host} className="mb-4" />}
      {tab === 'table' && follow?.as && league.plan?.length > 0 && <NewsOffer league />}
      {tab === 'table' && next && <p data-next className="mb-4 text-sm flex items-center gap-2"><CalendarRange size={17} className="text-action flex-shrink-0" /> {t('Next: {0}', atText(next.at))}</p>}
      {tab === 'table' && row && <button onClick={() => setPlayer(me)} data-me className="w-full mb-4 p-4 rounded-2xl bg-secondary flex items-center gap-4 text-left"><b className="title !text-[1.7rem]">{row.place}</b><Face face={facesOf(league)(me)} name={row.name} className="w-11 h-11 text-lg" /><span className="flex-1"><span className="block text-[15px] font-medium">{row.name}</span><span className="block text-xs text-muted-foreground">{pointsText(row.points)} · {eventsText(row.events)} · {wld(row)}</span></span></button>}
      {tab === 'table' && <Ranks league={league} me={me} onPlayer={setPlayer} />}
      {tab === 'table' && champion(league) && maySee(league, 'poster', group, Date.now()) && <Plain className="w-full !h-12 mt-5 inline-flex items-center justify-center gap-2" onClick={() => navigate(`/l/${code}/poster`)}><Printer size={17} /> {t('Poster of the best')}</Plain>}
      {tab === 'events' && <Events league={league} onPlayer={setPlayer} />}
      {tab === 'stats' && stats && <LeagueStats league={league} onPlayer={setPlayer} />}
      {tab === 'table' && <div className="mt-6">{mine && <ConsentRow code={mine.code} league={league} />}{!isCopy(code) && <Row Icon={Share2} title={t('Share the league')} onClick={() => setSharing(true)} />}<Row Icon={FileDown} title={t('Save as a file')} detail={t('A copy to send around')} onClick={() => setSaving(true)} /></div>}
      {tab === 'table' && isCopy(code) && <CopyNote made={league.copied} code={code} />}
      {saving && <FileSheet state={async () => (league.within ? (await call('tour_get', { p_code: code })).state : league)} onClose={() => setSaving(false)} />}
      {sharing && <ShareSheet kind="league" host={league.host} title={league.name} when={spanText(league)} what={league.format ? formatName(league.format) : ''} code={code} link={leagueLink(code)} onClose={() => setSharing(false)} />}
      {player && <PlayerSheet key={player} league={league} id={player} onClose={() => setPlayer('')} />}
    </Page>
  );
}
