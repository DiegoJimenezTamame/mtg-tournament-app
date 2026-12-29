import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ClipboardList, LogIn, Plus, QrCode, Swords, Trophy, UserRound } from 'lucide-react';
import BottomSheet, { Heading, Plain } from '@/components/mtg/BottomSheet';
import OuphePicture from '@/components/mtg/OuphePicture';
import { useToast } from '@/components/ui/use-toast';
import { onPhone, readCode } from '@/lib/device';
import { t } from '@/lib/i18n';
import { OpenFile } from '~/components/Files';
import Main from '~/components/Main';
import Near from '~/components/Near';
import Page, { Big, field, Note, Row, Second } from '~/components/Page';
import { elsewhere, openFromAccount, useAccount } from '~/lib/account';
import { readLink } from '~/lib/api';
import { setSide, useSide } from '~/lib/side';
import { isOver, real } from '~/lib/league';
import { useFollows, useLeagues, useMine, usePlays } from '~/lib/store';
import { atText, crowdText, day, eventsText, playersText, spanText, statusText, whatName } from '~/lib/words';

function Join({ onClose }) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [text, setText] = useState('');
  const go = (found) => {
    if (!found) { toast({ title: t('That is not a tournament code') }); return; }
    onClose();
    navigate(found.key ? `/own/${found.code}/${found.key}` : `/p/${found.code}`);
  };
  const scan = async () => {
    try { const read = await readCode(); if (read) go(readLink(read)); } catch { toast({ title: t('The camera is not ready yet. Type the code instead.') }); }
  };
  return (
    <BottomSheet title={t('Join a tournament')} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); go(readLink(text)); }}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="ABC234" aria-label={t('Code')} autoCapitalize="characters" autoCorrect="off" spellCheck={false} autoComplete="off" className={`${field} !h-16 !text-2xl text-center font-bold tracking-[0.2em] uppercase`} />
        <Note className="mt-2 text-center">{t('The organizer has the code: six letters and numbers.')}</Note>
        <div className="flex gap-2 mt-4">
          {onPhone && <Second type="button" onClick={scan}><QrCode size={19} /> {t('Scan')}</Second>}
          <Big type="submit" disabled={!text.trim()}>{t('Join')}</Big>
        </div>
      </form>
    </BottomSheet>
  );
}

const SIDES = [['play', t('Play'), t('Join tournaments, see your matches, and find events near you'), Swords], ['organize', t('Organize'), t('Make tournaments, pair the rounds, and keep the clock and the standings'), ClipboardList]];

/** The first thing somebody new sees. */
const Welcome = () => (
  <Page title={t('Ouphe Tournaments')} left={<span className="w-4" />} temper>
    <div className="pt-6 text-center"><OuphePicture className="w-32 mx-auto" /><h2 className="title mt-5">{t('What are you here for?')}</h2></div>
    <div className="grid gap-3 mt-6">
      {SIDES.map(([id, title, text, Icon]) => <button key={id} onClick={() => setSide(id)} className="w-full p-5 rounded-2xl bg-secondary flex items-center gap-4 text-left"><Icon size={30} className="text-action flex-shrink-0" /><span><span className="block text-lg font-bold">{title}</span><span className="block mt-0.5 text-sm text-muted-foreground">{text}</span></span></button>)}
    </div>
    <Note className="mt-4 text-center">{t('You can switch at any time.')}</Note>
  </Page>
);
const Switcher = ({ side }) => (
  <div role="radiogroup" aria-label={t('Play or organize')} className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-secondary mb-4">
    {SIDES.map(([id, title, , Icon]) => <button key={id} role="radio" aria-checked={side === id} onClick={() => setSide(id)} className={`h-11 rounded-xl text-[15px] font-semibold flex items-center justify-center gap-2 ${side === id ? 'bg-pick text-foreground' : 'text-muted-foreground'}`}><Icon size={18} /> {title}</button>)}
  </div>
);

/** Tournaments of the account that were opened on another phone. A tap opens them here. */
function Elsewhere({ list }) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [busy, setBusy] = useState('');
  const open = async (x) => {
    setBusy(x.code);
    try { const to = await openFromAccount(x); if (to) navigate(to); else toast({ title: t('There is no tournament with this code.') }); } catch { toast({ title: t('No connection. Try again.') }); }
    setBusy('');
  };
  const status = { signup: t('Sign-up open'), done: t('Finished'), 'league-end': t('Finished') };
  return list.map((x) => <div key={x.code + x.player} data-elsewhere className={busy === x.code ? 'opacity-50' : ''}><Row title={x.title} detail={[x.player ? t('You play as {0}', x.name || '?') : status[x.status] || t('Going on'), x.made && day(x.made), t('from your account')].filter(Boolean).join(' · ')} onClick={() => !busy && open(x)} /></div>);
}
const mineLine = (r) => `${statusText(r.state)} · ${whatName(r.state)} · ${crowdText(r.state)}${r.state.made ? ` · ${day(r.state.made)}` : ''}`;
const nextOf = (l) => { const at = Object.values(l.plan || {}).filter(([x, off]) => !off && x > Date.now() - 12 * 36e5).map(([x]) => x).sort((a, b) => a - b)[0]; return at ? t('Next: {0}', atText(at)) : ''; };
const LeagueRow = ({ r }) => { const navigate = useNavigate(); const s = r.state; const n = s.events.filter((e) => e.done).length; return <Row Icon={Trophy} title={s.name} detail={[isOver(s) ? t('Finished') : spanText(s), eventsText(n), playersText(new Set(s.players.map((p) => real(s, p.id))).size)].filter(Boolean).join(' · ')} onClick={() => navigate(`/league/${r.id}`)} />; };
const Invite = ({ children }) => { const navigate = useNavigate(); return <div className="mt-6"><Row Icon={UserRound} title={t('Log in with your Ouphe account')} detail={children} onClick={() => navigate('/profile')} /></div>; };

function PlayHome() {
  const navigate = useNavigate();
  const [joining, setJoining] = useState(false);
  const account = useAccount();
  const mine = useMine();
  const plays = usePlays();
  const follows = useFollows();
  const recent = plays.filter((p) => Date.now() - p.at < 16 * 60 * 60 * 1000).slice(0, 3);
  const there = elsewhere(account, mine, plays).filter((x) => x.player && x.status !== 'done').slice(0, 5);
  return (
    <Main title={t('Ouphe Tournaments')} temper move="wave">
      <Switcher side="play" />
      <div className="flex"><Big onClick={() => setJoining(true)}><LogIn size={19} /> {t('Join a tournament')}</Big></div>
      {recent.length + there.length > 0 && <Heading>{t('Going on')}</Heading>}
      {recent.map((p) => <Row key={p.code} title={p.title || p.code} detail={t('You play as {0}', p.name || '?')} onClick={() => navigate(`/p/${p.code}`)} />)}
      <Elsewhere list={there} />
      {follows.length > 0 && <><Heading>{t('My leagues')}</Heading>{follows.slice(0, 5).map((l) => <Row key={l.code} Icon={Trophy} title={l.name} detail={(l.file && t('From a file, as it was on {0}.', day(l.file))) || nextOf(l) || (l.as && t('You play as {0}', l.as))} onClick={() => navigate(`/l/${l.code}`)} />)}</>}
      <OpenFile />
      <Heading>{t('Events near you')}</Heading>
      <Near view="events" />
      {joining && <Join onClose={() => setJoining(false)} />}
    </Main>
  );
}

function OrganizeHome() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const account = useAccount();
  const mine = useMine();
  const plays = usePlays();
  const [all, setAll] = useState(false);
  const leagues = useLeagues();
  const away = elsewhere(account, [...mine, ...leagues], plays).filter((x) => !x.player);
  const there = away.filter((x) => !/^league/.test(x.status || ''));
  const others = away.filter((x) => /^league/.test(x.status || ''));
  const shown = all ? there : there.filter((x) => x.status !== 'done').concat(there.filter((x) => x.status === 'done').slice(0, 5));
  const help = async () => {
    try {
      const read = await readCode();
      const found = read && readLink(read);
      if (found?.key) navigate(`/own/${found.code}/${found.key}`); else if (read) toast({ title: t('That is not the code of an organizer') });
    } catch { toast({ title: t('The camera is not ready yet. Try again in a moment.') }); }
  };
  return (
    <Main title={t('Ouphe Tournaments')} temper move="sword" action={<Big onClick={() => navigate('/new')}><Plus size={20} /> {t('New tournament')}</Big>}>
      <Switcher side="organize" />
      {!mine.length && !there.length ? (
        <div className="pt-4 text-center">
          <OuphePicture className="w-32 mx-auto" />
          <h2 className="title mt-5">{t('Who is playing tonight?')}</h2>
          <Note className="mt-2 max-w-xs mx-auto">{t('Start a tournament and let people join with a QR code. No account needed, nothing to pay.')}</Note>
        </div>
      ) : <Heading>{t('My tournaments')}</Heading>}
      {mine.map((r) => <Row key={r.id} title={r.state.name} detail={mineLine(r)} onClick={() => navigate(`/run/${r.id}`)} />)}
      <Elsewhere list={shown} />
      {shown.length < there.length && <Plain className="w-full !h-12 mt-3" onClick={() => setAll(true)}>{t('Show more')}</Plain>}
      <Heading>{t('Leagues')}</Heading>
      {leagues.map((r) => <LeagueRow key={r.id} r={r} />)}
      <Elsewhere list={others} />
      <Row Icon={Plus} title={t('New league')} detail={t('Several events, one table')} onClick={() => navigate('/league')} />
      <OpenFile />
      {onPhone && <div className="mt-6"><Row Icon={QrCode} title={t('Help another organizer')} detail={t('Scan the code on the other phone, under More')} onClick={help} /></div>}
      {!account.user && <Invite>{t('Optional. Then your tournaments open on every phone.')}</Invite>}
    </Main>
  );
}

export default function Home() {
  const side = useSide();
  if (!side) return <Welcome />;
  return side === 'organize' ? <OrganizeHome /> : <PlayHome />;
}
export const Shops = () => <Main title={t('Shops near you')} move="search"><Near view="stores" /></Main>;
