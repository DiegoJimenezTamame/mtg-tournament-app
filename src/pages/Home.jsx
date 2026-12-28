import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogIn, Plus, QrCode } from 'lucide-react';
import BottomSheet, { Heading } from '@/components/mtg/BottomSheet';
import OuphePicture from '@/components/mtg/OuphePicture';
import { useToast } from '@/components/ui/use-toast';
import { onPhone, readCode } from '@/lib/device';
import { t } from '@/lib/i18n';
import Main from '~/components/Main';
import Near from '~/components/Near';
import { Big, field, Note, Row, Second } from '~/components/Page';
import { readLink } from '~/lib/api';
import { useMine, usePlays } from '~/lib/store';
import { crowdText, day, statusText, whatName } from '~/lib/words';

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

const useJoining = () => { const [on, setOn] = useState(false); return [on && <Join onClose={() => setOn(false)} />, () => setOn(true)]; };
const mineLine = (r) => `${statusText(r.state)} · ${whatName(r.state)} · ${crowdText(r.state)}${r.state.made ? ` · ${day(r.state.made)}` : ''}`;

/** What goes on now, and what is planned around here. */
export default function Home() {
  const navigate = useNavigate();
  const mine = useMine().filter((r) => r.state.status !== 'done').slice(0, 3);
  const plays = usePlays().filter((p) => Date.now() - p.at < 16 * 60 * 60 * 1000).slice(0, 3);
  const [sheet, join] = useJoining();
  return (
    <Main title={t('Ouphe Tournaments')} temper move="wave">
      <div className="flex gap-2 pt-1"><Second onClick={join}><LogIn size={19} /> {t('Join')}</Second><Big onClick={() => navigate('/new')}><Plus size={20} /> {t('New tournament')}</Big></div>
      {mine.length + plays.length > 0 && <Heading>{t('Going on')}</Heading>}
      {mine.map((r) => <Row key={r.id} title={r.state.name} detail={mineLine(r)} onClick={() => navigate(`/run/${r.id}`)} />)}
      {plays.map((p) => <Row key={p.code} title={p.title || p.code} detail={t('You play as {0}', p.name || '?')} onClick={() => navigate(`/p/${p.code}`)} />)}
      <Heading>{t('Events near you')}</Heading>
      <Near view="events" />
      {sheet}
    </Main>
  );
}
export const Shops = () => <Main title={t('Shops near you')} move="search"><Near view="stores" /></Main>;

export function Tournaments() {
  const navigate = useNavigate();
  const mine = useMine();
  const plays = usePlays();
  const [sheet, join] = useJoining();
  return (
    <Main title={t('Tournaments')} move="sword" action={<><Second onClick={join}><LogIn size={19} /> {t('Join')}</Second><Big onClick={() => navigate('/new')}><Plus size={20} /> {t('New tournament')}</Big></>}>
      {!mine.length && !plays.length && (
        <div className="pt-8 text-center">
          <OuphePicture className="w-36 mx-auto" />
          <h2 className="title mt-6">{t('Who is playing tonight?')}</h2>
          <Note className="mt-2 max-w-xs mx-auto">{t('Start a tournament and let people join with a QR code, or join one with its code. No accounts, nothing to pay.')}</Note>
        </div>
      )}
      {mine.length > 0 && <Heading>{t('My tournaments')}</Heading>}
      {mine.map((r) => <Row key={r.id} title={r.state.name} detail={mineLine(r)} onClick={() => navigate(`/run/${r.id}`)} />)}
      {plays.length > 0 && <Heading>{t('Where I play')}</Heading>}
      {plays.map((p) => <Row key={p.code} title={p.title || p.code} detail={`${p.name || p.code} · ${day(p.at)}`} onClick={() => navigate(`/p/${p.code}`)} />)}
      {sheet}
    </Main>
  );
}
